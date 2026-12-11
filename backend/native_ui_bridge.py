"""author:dengwei; date:2026-10-13 09:39:05; desc:精确匹配原生普通询问并经 UIA 回传，缺少唯一控件时安全失败，不修改 Codex 数据。"""
import json
import sys
import time
import uuid
import os
import re
from pathlib import Path
from datetime import datetime, timezone


class BridgeError(Exception):
    def __init__(self, code, message):
        self.code = code
        super().__init__(message)


class NativeWindowLock:
    """Windows 内核互斥锁跨进程保护同一原生窗口；退出/崩溃自动释放，不排队。"""
    def __init__(self):
        self.handle = None
        self.acquired = False

    def acquire(self):
        import ctypes
        from ctypes import wintypes
        kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        kernel.CreateMutexW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.LPCWSTR]
        kernel.CreateMutexW.restype = wintypes.HANDLE
        kernel.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
        kernel.WaitForSingleObject.restype = wintypes.DWORD
        kernel.ReleaseMutex.argtypes = [wintypes.HANDLE]
        kernel.CloseHandle.argtypes = [wintypes.HANDLE]
        self.kernel = kernel
        # 同一 Windows 桌面会话共享，独立 CODEX_HOME 或服务实例也无法抢同一窗口。
        self.handle = kernel.CreateMutexW(None, False, 'Local\\CodexBoardNativeQuestionWindow')
        if not self.handle:
            raise BridgeError('native_lock_unavailable', '无法创建原生窗口互斥锁，未操作')
        status = kernel.WaitForSingleObject(self.handle, 0)
        if status in (0, 0x80):  # WAIT_OBJECT_0 或前一个持有进程退出后的 WAIT_ABANDONED。
            self.acquired = True
            return True
        self.close()
        if status == 0x102:
            return False
        raise BridgeError('native_lock_unavailable', '无法核验原生窗口互斥锁，未操作')

    def close(self):
        if self.handle:
            if self.acquired:
                self.kernel.ReleaseMutex(self.handle)
            self.kernel.CloseHandle(self.handle)
        self.handle, self.acquired = None, False


def dispatch_native(payload, adapter_factory=None, lock_factory=None):
    """先取得全局原生窗口锁再创建 UIA 适配器；锁忙零动作返回，异常也释放。"""
    adapter_factory = adapter_factory or WindowsUIAdapter
    lock_factory = lock_factory or NativeWindowLock
    lock = None
    try:
        if payload.get('mode') != 'diagnose':
            lock = lock_factory()
            if not lock.acquire():
                return {'submitted': False, 'nativeCallId': payload.get('nativeCallId'), 'code': 'native_bridge_busy', 'stage': 'acquire_lock', 'error': '[native_bridge_busy@acquire_lock] 原生窗口正在处理另一条提交，请待其完成后重新确认；未执行界面操作'}
        return submit_native(payload, adapter_factory(allow_navigation=payload.get('mode') != 'diagnose'))
    except BridgeError as error:
        return {'submitted': False, 'nativeCallId': payload.get('nativeCallId'), 'code': error.code, 'stage': 'acquire_lock', 'error': str(error)}
    finally:
        if lock is not None:
            lock.close()


def unique(items, code):
    if len(items) != 1:
        raise BridgeError(code, '原生控件缺失或不唯一，请前往原会话回答')
    return items[0]


def single_line_answer(value):
    """单行原生输入保留可逆换行标记；先转义反斜杠，避免混淆用户原文。"""
    if '\r' not in value and '\n' not in value:
        return value
    return value.replace('\\', '\\\\').replace('\r', '\\r').replace('\n', '\\n')


class NativeDeliveryWitness:
    """只读本次动作后新增的原生用户消息交付，不等待模型运行、不接受别的 call/答案。"""
    def __init__(self, thread_id, call_id, tool):
        self.path, self.offset = None, 0
        self.call_id, self.tool = call_id, tool
        self.stats = {'sessionAvailable': False, 'sessionCandidateCount': 0, 'baselineOffset': 0, 'readAttempts': 0}
        try:
            if str(uuid.UUID(thread_id)) != thread_id.lower() or tool not in ('request_user_input', 'request_user_input_async'):
                return
            root = Path(os.environ.get('CODEX_HOME') or (Path.home() / '.codex')) / 'sessions'
            candidates = list(root.rglob('*' + thread_id + '.jsonl'))
            self.stats['sessionCandidateCount'] = len(candidates)
            if len(candidates) == 1:
                self.path = candidates[0]
                self.offset = self.path.stat().st_size
                self.stats.update({'sessionAvailable': True, 'sessionFile': self.path.name, 'baselineOffset': self.offset})
        except (OSError, ValueError, TypeError, AttributeError):
            self.path = None

    def delivered(self, expected_answer):
        self.stats['readAttempts'] += 1
        if self.path is None:
            return False
        try:
            size = self.path.stat().st_size
            self.stats.update({'currentSize': size, 'newBytes': size - self.offset, 'userRecords': 0, 'sameCallCandidates': 0, 'exactAnswer': False})
            if size < self.offset or size - self.offset > 262144:
                self.stats['rejectedRange'] = True
                return False
            with self.path.open('rb') as stream:
                stream.seek(self.offset)
                data = stream.read(262145)
            for line in data.splitlines():
                try:
                    record = json.loads(line)
                except (ValueError, UnicodeDecodeError):
                    continue
                payload = record.get('payload', {})
                if not isinstance(payload, dict):
                    continue
                if record.get('type') == 'event_msg' and payload.get('type') == 'user_message':
                    texts = [payload.get('message', '')]
                elif record.get('type') == 'response_item' and payload.get('type') == 'message' and payload.get('role') == 'user':
                    texts = [part.get('text', '') for part in payload.get('content', []) if isinstance(part, dict)]
                else:
                    continue
                self.stats['userRecords'] += 1
                for text in texts:
                    if not isinstance(text, str):
                        continue
                    for body in re.findall(r'<send_user_message_question_reply>\s*(.*?)\s*</send_user_message_question_reply>', text, re.S):
                        try:
                            replies = json.loads(body)
                            if not isinstance(replies, list):
                                continue
                            for reply in replies:
                                identity = json.loads(reply.get('questionItemId', ''))
                                if isinstance(identity, list) and len(identity) == 3 and type(identity[2]) is int and identity == [self.tool, self.call_id, 0]:
                                    self.stats['sameCallCandidates'] += 1
                                    if reply.get('answer') == expected_answer.strip():
                                        self.stats.update({'exactAnswer': True, 'recordTimestamp': record.get('timestamp')})
                                        return True
                        except (ValueError, TypeError, AttributeError):
                            continue
        except OSError:
            self.stats['readFailure'] = True
        return False


def append_unavailable_receipt(thread_id, call_id, reason):
    """追加看板侧可用性证据，不写入或伪造 Codex 原生回答。"""
    try:
        if str(uuid.UUID(thread_id)) != thread_id.lower() or not call_id:
            return False
        codex_home = Path(os.environ.get('CODEX_HOME') or (Path.home() / '.codex'))
        path = codex_home / 'codex-board' / 'native-unavailable.jsonl'
        path.parent.mkdir(parents=True, exist_ok=True)
        record = {'version': 1, 'threadId': thread_id, 'nativeCallId': call_id, 'reason': reason, 'observedAt': datetime.now(timezone.utc).isoformat(), 'verifiedThread': True, 'verifiedHostDocument': True}
        if reason == 'native_ui_skipped':
            record['verifiedNativeDismissed'] = True
        if reason == 'native_ui_submitted':
            record['verifiedNativeSubmitted'] = True
        with path.open('a', encoding='utf-8') as stream:
            stream.write(json.dumps(record, ensure_ascii=True) + '\n')
        return True
    except (OSError, ValueError, TypeError, AttributeError):
        return False


def submit_native(payload, adapter):
    """注入适配器用于无副作用测试；submitted 仅表示 UI 提交，宿主还须确认原生结果。"""
    call_id = payload.get('nativeCallId')
    stage = 'validate'
    trace = []
    scope = None
    trace_started = time.monotonic()
    last_trace_time = trace_started

    def record_state(label):
        nonlocal last_trace_time
        state = {}
        if scope is not None and hasattr(adapter, 'read_state'):
            try:
                state = adapter.read_state(scope, text)
            except Exception:
                state = {'questionVisible': None}
        now = time.monotonic()
        trace.append({'stage': label, 'elapsedMs': round((now - trace_started) * 1000), 'stageMs': round((now - last_trace_time) * 1000), 'state': state, 'ui': json.loads(json.dumps(getattr(adapter, 'diagnostics', {})))})
        last_trace_time = now

    def confirm_ui(expected_answer, freeform, mode):
        nonlocal stage
        stage = 'post_dispatch'
        verifier = getattr(adapter, 'verify_ui_submitted', None)
        confirmed = bool(verifier and verifier(scope, text, expected_answer if freeform else None))
        record_state('after_ui_submission_check')
        if not confirmed:
            return {'submitted': False, 'dispatched': True, 'nativeCallId': call_id,
                    'code': 'dispatch_unconfirmed', 'stage': stage,
                    'error': '[dispatch_unconfirmed@post_dispatch] 原控件已操作一次，但同原题尚未出现已提交状态，未重发', 'trace': trace}
        if getattr(adapter, 'host_document', None) is not None and not append_unavailable_receipt(getattr(adapter, 'thread_id', None), call_id, 'native_ui_submitted'):
            raise BridgeError('submission_receipt_failed', '原生已提交状态已确认，但回执保存失败；未重发')
        return {'submitted': True, 'dispatched': True, 'nativeUiSubmitted': True,
                'nativeCallId': call_id, 'resolution': 'native-ui-submitted',
                'awaitingNativeConfirmation': False, 'dispatchMode': mode,
                'submissionEvidence': getattr(adapter, 'diagnostics', {}).get('submissionEvidence', 'same-question-send-update'),
                'expectedAnswerLength': len(expected_answer), 'trace': trace}
    try:
        if not isinstance(call_id, str) or not call_id:
            raise BridgeError('invalid_identity', '缺少原生请求标识')
        if payload.get('kind', 'question') != 'question':
            raise BridgeError('unsupported_request', '权限或审批请求必须在 Codex 原生界面处理')
        prompt = payload.get('prompt', payload)
        questions = prompt.get('questions', [])
        answers = payload.get('answers', [])
        diagnose = payload.get('mode') == 'diagnose'
        verify_availability = payload.get('mode') == 'verify_availability'
        if len(questions) != 1 or (not diagnose and not verify_availability and len(answers) != 1):
            raise BridgeError('unsupported_multiple', '多问题暂不自动操作，避免提交到错误题目')
        question = questions[0]
        answer = answers[0] if answers else {}
        if not diagnose and not verify_availability and answer.get('id') != question.get('id'):
            raise BridgeError('invalid_answer', '回答与原问题标识不一致')
        text = question.get('question') or question.get('title')
        if not isinstance(text, str) or not text.strip():
            raise BridgeError('invalid_question', '原问题正文为空')
        stage = 'locate'
        adapter.thread_id = prompt.get('threadId')
        adapter.native_call_id = call_id
        adapter.verify_availability = verify_availability
        scope = adapter.locate(text, payload.get('threadTitle'))
        stage = 'controls'
        controls = adapter.controls(scope)
        record_state('located')
        if verify_availability:
            adapter.check(scope, text)
            return {'submitted': False, 'nativeCallId': call_id, 'availability': 'available', 'actions': 0, 'trace': trace}
        if diagnose:
            adapter.check(scope, text)
            capabilities = []
            for control in controls:
                if control['visible'] and control['role'] in ('Button', 'RadioButton', 'Edit'):
                    try:
                        if control['role'] == 'Edit':
                            adapter.require_value(control)
                        else:
                            adapter.require_invoke(control)
                        supported = True
                    except BridgeError:
                        supported = False
                    capabilities.append({'role': control['role'], 'enabled': control['enabled'], 'supported': supported})
            state_reader = getattr(adapter, 'read_state', None)
            state = state_reader(scope, text) if state_reader else {}
            return {'submitted': False, 'diagnosed': True, 'nativeCallId': call_id,
                    'questionVisible': True, 'controls': capabilities, 'state': state, 'actions': 0, 'trace': trace}
        usable = lambda node: node['visible'] and node['enabled']
        buttons = [node for node in controls if usable(node) and node['role'] == 'Button']
        if any(node['visible'] and node['role'] == 'Button' and node['name'] in ('发送更新', 'Send update') for node in controls):
            raise BridgeError('native_question_already_submitted', '原问题已进入回答更新模式，未改动更新草稿；请核验同请求原生回执')
        if answer.get('skipped'):
            if question.get('required') or answer.get('selected') or answer.get('answer', '').strip():
                raise BridgeError('invalid_skip', '必填或含答案的问题不能跳过')
            skip = unique([node for node in buttons if node['name'] in ('跳过', 'Skip')], 'skip_unavailable')
            adapter.check(scope, text)
            stage = 'skip'
            record_state('before_skip')
            skipper = getattr(adapter, 'send_once', None)
            if skipper:
                skipper(skip, scope, text)
            else:
                adapter.invoke(skip)
            record_state('after_skip_once')
        else:
            selected = answer.get('selected')
            entered = answer.get('answer', '')
            options = question.get('options') or []
            if selected is not None and selected not in [option.get('label') for option in options]:
                raise BridgeError('invalid_selection', '选项不属于原问题')
            if not isinstance(entered, str) or len(entered) > 6000 or (not entered.strip() and selected is None):
                raise BridgeError('invalid_answer', '回答为空或超长')
            if selected and entered.startswith(selected + '\n'):
                entered = entered[len(selected) + 1:]
            immediate_option = prompt.get('nativeTool') == 'request_user_input_async'
            # 原生 async 单选 180ms 后即时提交；附加文本必须合成一次自由输入，不能先点选项。
            combined_freeform = bool(immediate_option and selected and entered.strip() and entered.strip() != selected.strip())
            if combined_freeform:
                entered = single_line_answer(selected) + '；补充说明：' + single_line_answer(entered)
            elif entered.strip() and (selected is None or entered.strip() != selected.strip()):
                entered = single_line_answer(entered)
            if isinstance(adapter, WindowsUIAdapter):
                adapter.delivery_expected_answer = entered if combined_freeform or selected is None else selected
                adapter.delivery_witness = NativeDeliveryWitness(prompt.get('threadId'), call_id, prompt.get('nativeTool'))
                adapter.diagnostics['deliveryWitness'] = dict(adapter.delivery_witness.stats)
            option = None
            if selected is not None and not combined_freeform:
                description = next(option.get('description', '') for option in options if option.get('label') == selected)
                names = {selected, selected + '\n' + description} if description else {selected}
                option = unique([node for node in controls if usable(node) and node['role'] in ('Button', 'RadioButton') and node['name'] in names], 'option_unavailable')
            # 只有附加文本才写入问题局部输入框，不触及聊天编辑器。
            editor = None
            if entered.strip() and entered.strip() != (selected or '').strip():
                editor = unique([node for node in controls if usable(node) and node['role'] == 'Edit'], 'input_unavailable')
            submit_names = ('提交', '发送', 'Submit', 'Send', '提交回答', '发送回答')
            send = unique([node for node in controls if node['visible'] and node['role'] == 'Button' and node['name'] in submit_names], 'submit_unavailable')
            # 先确认所有动作能力，避免选完以后才发现不能发送。
            for button in (option, send):
                if button is not None:
                    adapter.require_invoke(button)
            if editor is not None:
                adapter.require_value(editor)
            adapter.check(scope, text)
            if option is not None:
                stage = 'select'
                record_state('before_select')
                selector = getattr(adapter, 'send_once', None)
                if immediate_option and selector:
                    # 原生即时单选只能一次真实激活；不先 Invoke 再补点造成双重自动提交。
                    selector(option, scope, text)
                else:
                    adapter.invoke(option)
                    verifier = getattr(adapter, 'ensure_selected', None)
                    if verifier:
                        verifier(option, scope, text)
                record_state('after_select')
                if immediate_option:
                    return confirm_ui(selected, False, 'native-immediate-option')
            if editor is not None:
                stage = 'input'
                record_state('before_input')
                writer = getattr(adapter, 'type_literal', None)
                if writer:
                    writer(editor, entered, scope, text)
                else:
                    adapter.set_value(editor, entered)
                verifier = getattr(adapter, 'verify_value', None)
                if verifier:
                    verifier(editor, entered)
                record_state('after_input')
            adapter.check(scope, text)
            # 原生 React 状态在 Invoke/Value 返回后才刷新，短暂等待启用，不重复选择或输入。
            stage = 'submit_wait'
            record_state('before_submit_wait')
            for attempt in range(6):
                adapter.check(scope, text)
                refreshed = adapter.controls(scope)
                if any(node['visible'] and node['role'] == 'Button' and node['name'] in ('发送更新', 'Send update') for node in refreshed):
                    raise BridgeError('native_question_already_submitted', '原问题已提交并进入更新模式，未发送更新；请核验同请求原生回执')
                candidates = [node for node in refreshed if usable(node) and node['role'] == 'Button' and node['name'] in submit_names]
                if candidates or attempt == 5:
                    send = unique(candidates, 'submit_disabled')
                    break
                time.sleep(0.1)
            # 发送只走一次原生点击，不先 Invoke 再二次发送。
            stage = 'submit'
            sender = getattr(adapter, 'send_once', None)
            if sender:
                sender(send, scope, text)
            else:
                adapter.invoke(send)
            record_state('after_send_once')
            return confirm_ui(entered if editor is not None else selected or entered, editor is not None, 'native-single-send')
        state_reader = getattr(adapter, 'read_state', None)
        if state_reader:
            stage = 'post_dispatch'
            state = None
            for attempt in range(5):
                try:
                    state = state_reader(scope, text)
                except Exception:
                    state = {'questionVisible': None}
                if state.get('questionVisible') is False:
                    break
                if attempt < 4:
                    time.sleep(0.15)
            if state.get('questionVisible') is not False:
                return {'submitted': False, 'dispatched': True, 'nativeCallId': call_id,
                        'code': 'dispatch_unconfirmed', 'stage': 'post_dispatch', 'state': state,
                        'error': '[dispatch_unconfirmed@post_dispatch] 原生发送已执行一次，但原问题卡仍存在或状态不可确认，未重复发送', 'trace': trace}
        if answer.get('skipped') and state_reader and state.get('questionVisible') is False:
            # 单题 Skip 的原生语义是关闭卡片；没有 user reply，不能补造空回答。
            if getattr(adapter, 'host_document', None) is not None:
                if not append_unavailable_receipt(getattr(adapter, 'thread_id', None), call_id, 'native_ui_skipped'):
                    raise BridgeError('dismissal_receipt_failed', '原生卡已关闭，但跳过证据未能持久保存；未重复操作')
            return {'submitted': True, 'nativeDismissed': True, 'nativeCallId': call_id,
                    'awaitingNativeConfirmation': False, 'resolution': 'native-ui-dismissed', 'trace': trace}
        return {'submitted': True, 'nativeCallId': call_id, 'awaitingNativeConfirmation': True, 'trace': trace}
    except BridgeError as error:
        record_state('failed')
        result = {'submitted': False, 'nativeCallId': call_id, 'code': error.code, 'stage': stage, 'error': f'[{error.code}@{stage}] {error}', 'trace': trace}
        if getattr(adapter, 'historical_unavailable', False):
            result['availability'] = 'historical'
        return result
    except Exception:
        return {'submitted': False, 'nativeCallId': call_id, 'code': 'uia_failure', 'stage': stage, 'error': '原生页面暂不可访问，请在 Codex 回答'}


class WindowsUIAdapter:
    def find_nodes(self, scope, roles, title=None):
        """UIA 服务端精确筛选，避免获取整棵树再逐节点跨进程读属性。"""
        started = time.perf_counter()
        if hasattr(scope.element_info.element, 'FindAll'):
            from pywinauto.uia_defines import IUIA
            from pywinauto.controls.uiawrapper import UIAWrapper
            uia = IUIA()
            conditions = [uia.build_condition(control_type=role) for role in roles]
            condition = conditions[0] if len(conditions) == 1 else uia.iuia.CreateOrConditionFromArray(conditions)
            if title is not None:
                condition = uia.iuia.CreateAndCondition(condition, uia.build_condition(title=title))
            infos = scope.element_info._get_elements(uia.tree_scope['descendants'], condition, False)
            nodes = [UIAWrapper(info) for info in infos]
        else:
            # 仅离线注入树使用；真实 Windows 控件走 FindAll 条件查询。
            nodes = [node for node in scope.descendants() if node.element_info.control_type in roles and (title is None or node.window_text() == title)]
        diagnostic = getattr(self, 'diagnostics', None)
        if diagnostic is not None:
            diagnostic.setdefault('queries', []).append({'roles': list(roles), 'exactName': title is not None, 'count': len(nodes), 'elapsedMs': round((time.perf_counter() - started) * 1000)})
        return nodes

    def main_documents(self, nodes):
        """只取宿主页面 Document；内置浏览器的嵌套 Document 不是当前会话。"""
        documents = []
        for node in nodes:
            if node.element_info.control_type != 'Document' or not node.is_visible():
                continue
            parent = node.parent()
            nested = False
            while parent is not None and parent.element_info.control_type != 'Window':
                if parent.element_info.control_type == 'Document':
                    nested = True
                    break
                parent = parent.parent()
            if not nested:
                documents.append(node)
        return documents

    def target_documents(self, nodes, title):
        """并列浏览器 Document 不参与会话标题唯一性；只匹配目标宿主。"""
        return [node for node in self.main_documents(nodes) if title is None or node.window_text() == title]

    def document_diagnostics(self, nodes):
        records = []
        for node in self.main_documents(nodes):
            try:
                records.append({'name': node.window_text(), 'runtimeId': list(node.element_info.element.GetRuntimeId()), 'visible': node.is_visible()})
            except Exception:
                records.append({'unavailable': True})
        self.diagnostics['hostDocuments'] = records

    def resolve_scope(self, scope):
        return getattr(self, 'scope_replacements', {}).get(id(scope), scope)

    def recover_stale_scope(self, scope, text, reason):
        """最多一次无动作重定位：不切会话、不聚焦、不选答、不重新发送。"""
        if getattr(self, 'scope_recovery_attempted', False):
            raise BridgeError('uia_scope_unstable', '原问题可访问性对象持续失效，未继续操作')
        self.scope_recovery_attempted = True
        previous = self.diagnostics
        navigation = getattr(self, 'allow_navigation', False)
        self.allow_navigation = False
        try:
            fresh = self.locate(text, self.thread_title)
        except BridgeError as error:
            self.diagnostics['scopeRecovery'] = {'reason': reason, 'recovered': False, 'code': error.code}
            raise BridgeError('original_scope_unavailable', '只读重新定位未找到同会话唯一原问题，未操作')
        finally:
            self.allow_navigation = navigation
        replacements = getattr(self, 'scope_replacements', {})
        replacements[id(scope)] = fresh
        self.scope_replacements = replacements
        self.diagnostics['scopeRecovery'] = {'reason': reason, 'recovered': True}
        self.diagnostics['previousHostDocuments'] = previous.get('hostDocuments', [])
        return fresh

    def scope_document(self, scope, title):
        """由原卡最近 Document 祖先绑定宿主，拒绝嵌套网页或其它会话的同正文。"""
        node = scope
        while node is not None and node.element_info.control_type != 'Window':
            if node.element_info.control_type == 'Document':
                if not node.is_visible() or (title and node.window_text() != title) or node not in self.main_documents([node]):
                    raise BridgeError('host_document_mismatch', '原问题卡不属于目标会话宿主，未操作')
                return node
            node = node.parent()
        raise BridgeError('host_document_unavailable', '原问题卡没有有效所属页面，未操作')

    def __init__(self, allow_navigation=False):
        # 延迟加载，离线测试和非 Windows 环境无需安装 UIA 依赖。
        from pywinauto import Desktop
        self.desktop = Desktop(backend='uia')
        self.allow_navigation = allow_navigation

    def sidebar_target(self, node, title):
        if node.element_info.control_type != 'Button' or node.window_text() != title or not node.is_visible() or 'sidebar-item' not in node.element_info.class_name:
            return False
        has_item = False
        parent = node
        for _ in range(8):
            parent = parent.parent()
            role = parent.element_info.control_type
            if role in ('Document', 'Window'):
                break
            has_item = has_item or role == 'ListItem'
            if has_item and role == 'Group' and 'Navigation' in parent.element_info.class_name:
                return True
        return False

    def navigate(self, window, nodes, title):
        thread_id = getattr(self, 'thread_id', None)
        if thread_id is not None:
            try:
                normalized = str(uuid.UUID(thread_id))
                if normalized != thread_id.lower():
                    raise ValueError('format')
            except (ValueError, AttributeError, TypeError):
                raise BridgeError('invalid_thread_identity', '原会话 UUID 格式无效，未导航')
            # 已核实官方注册 URI：只打开既有 UUID，无 new/prompt 或任意 shell 参数。
            import os
            try:
                os.startfile('codex://threads/' + normalized)
            except OSError:
                raise BridgeError('navigation_failed', '无法通过已注册协议打开原会话')
            deadline = time.monotonic() + 4
            navigation_started = time.perf_counter()
            self.diagnostics['navigationChecks'] = []
            while time.monotonic() < deadline:
                nodes = self.find_nodes(window, ('Document',))
                self.document_diagnostics(nodes)
                documents = self.target_documents(nodes, title)
                self.diagnostics['navigationChecks'].append({'elapsedMs': round((time.perf_counter() - navigation_started) * 1000), 'targetDocumentCount': len(documents), 'hostDocuments': list(self.diagnostics['hostDocuments'])})
                if len(documents) == 1:
                    self.uuid_navigation_confirmed = True
                    return nodes
                time.sleep(0.15)
            # MSIX URI 返回不代表窗口已接收导航；失败后只允许严格唯一侧栏入口。
            self.diagnostics['uriNavigationUnconfirmed'] = True
        targets = [node for node in self.find_nodes(window, ('Button',), title) if self.sidebar_target(node, title)]
        self.diagnostics['sidebarNavigationTargetCount'] = len(targets)
        if thread_id is not None and len(targets) != 1:
            raise BridgeError('navigation_failed', 'UUID 导航未确认且原会话侧栏入口缺失或不唯一，未选取其它会话')
        target = unique(targets, 'navigation_target_unavailable')
        if not target.is_enabled():
            raise BridgeError('navigation_failed', '原会话入口当前不可操作')
        try:
            target.iface_invoke.Invoke()
        except Exception:
            raise BridgeError('navigation_failed', '无法通过原生侧栏打开所属会话')
        deadline = time.monotonic() + 3
        navigation_started = time.perf_counter()
        self.diagnostics['uriNavigationChecks'] = self.diagnostics.get('navigationChecks', [])
        self.diagnostics['navigationChecks'] = []
        while time.monotonic() < deadline:
            nodes = self.find_nodes(window, ('Document',))
            self.document_diagnostics(nodes)
            count = len(self.target_documents(nodes, title))
            self.diagnostics['navigationChecks'].append({'elapsedMs': round((time.perf_counter() - navigation_started) * 1000), 'targetDocumentCount': count, 'hostDocuments': list(self.diagnostics['hostDocuments'])})
            if count == 1:
                return nodes
            time.sleep(0.15)
        raise BridgeError('navigation_failed', '打开所属会话后未确认原页面标题')

    def locate(self, text, thread_title=None, card_deadline=None):
        self.diagnostics = {'questionMatches': 0, 'scopes': []}
        self.historical_unavailable = False
        self.uuid_navigation_confirmed = False
        self.thread_title = thread_title
        windows = self.desktop.windows(title='ChatGPT')
        window = unique(windows, 'window_unavailable')
        if getattr(self, 'allow_navigation', False) and card_deadline is None:
            # 普通派发先使原生宿主进入前台，等待可访问性树跟随页面更新。
            window.set_focus()
        # Chromium 可访问性树可能延迟创建，最多再读取一次。
        nodes = self.find_nodes(window, ('Document',))
        if not nodes:
            nodes = self.find_nodes(window, ('Document',))
        self.document_diagnostics(nodes)
        if thread_title and not self.target_documents(nodes, thread_title):
            if getattr(self, 'allow_navigation', False):
                nodes = self.navigate(window, nodes, thread_title)
            else:
                raise BridgeError('wrong_thread', '请先前往该请求所属的 Codex 会话')
        self.diagnostics['hostDocumentReady'] = True
        if card_deadline is None and getattr(self, 'allow_navigation', False) and not getattr(self, 'verify_availability', False):
            card_deadline = time.monotonic() + 3
        matches = [node for node in self.find_nodes(window, ('Text', 'Group'), text) if node.is_visible()]
        if not matches and getattr(self, 'allow_navigation', False) and not getattr(self, 'verify_availability', False):
            deadline = card_deadline
            while not matches and time.monotonic() < deadline:
                time.sleep(0.15)
                nodes = self.find_nodes(window, ('Document',))
                documents = self.target_documents(nodes, thread_title)
                if len(documents) != 1:
                    self.document_diagnostics(nodes)
                    self.diagnostics['checkFailure'] = 'host_missing' if not documents else 'host_ambiguous'
                    raise BridgeError('host_missing' if not documents else 'host_ambiguous', '等待原题期间目标宿主缺失或不唯一，未操作')
                matches = [node for node in self.find_nodes(window, ('Text', 'Group'), text) if node.is_visible()]
        self.diagnostics['questionMatches'] = len(matches)
        if not matches:
            self.mark_historical_if_confirmed(window, nodes, text, thread_title, 'question_not_visible')
            raise BridgeError('question_not_visible', '原问题不在当前页面，请前往原会话回答')
        # 原生界面同时显示对话消息与问答卡正文；先定位问答卡再去重，不能要求全文 Text 唯一。
        scopes = []
        identities = set()
        for match in matches:
            try:
                self.scope_document(match, thread_title)
            except BridgeError:
                # 网页可能显示同样正文；不将它作为原生问答卡候选。
                continue
            scope = match
            for _ in range(8):
                scope = scope.parent()
                role = scope.element_info.control_type
                if role in ('Document', 'Window') or scope.window_text() == 'Conversation':
                    break
                if role not in ('Group', 'Pane', 'Dialog'):
                    continue
                # 候选祖先只查询动作按钮与精确正文，不枚举对话整段内容。
                controls = [{'node': node, 'name': node.window_text(), 'role': 'Button', 'visible': node.is_visible(), 'enabled': node.is_enabled()} for node in self.find_nodes(scope, ('Button',))]
                local_questions = [node for node in self.find_nodes(scope, ('Text', 'Group'), text) if node.is_visible()]
                sends = [node for node in controls if node['visible'] and node['role'] == 'Button' and node['name'] in ('提交', '发送', 'Submit', 'Send', '提交回答', '发送回答')]
                skips = [node for node in controls if node['visible'] and node['role'] == 'Button' and node['name'] in ('跳过', 'Skip')]
                identity = tuple(scope.element_info.element.GetRuntimeId())
                self.diagnostics['scopes'].append({'runtimeId': list(identity), 'role': role, 'questionNodes': len(local_questions), 'sendCount': len(sends), 'skipCount': len(skips)})
                # 同一卡的 Group 和 Text 可重复承载正文；唯一性由局部动作控件及卡身份决定。
                if local_questions and len(sends) <= 1 and len(skips) <= 1 and (sends or skips):
                    if identity not in identities:
                        identities.add(identity)
                        scopes.append(scope)
                    break
        # 含正文的 Group 也可能匹配到其外层；保留最窄卡，不把同卡父子当成两题。
        runtime_ids = {tuple(scope.element_info.element.GetRuntimeId()) for scope in scopes}
        outer_ids = set()
        for scope in scopes:
            parent = scope.parent()
            while parent is not None and parent.element_info.control_type not in ('Document', 'Window'):
                identity = tuple(parent.element_info.element.GetRuntimeId())
                if identity in runtime_ids:
                    outer_ids.add(identity)
                parent = parent.parent()
        scopes = [scope for scope in scopes if tuple(scope.element_info.element.GetRuntimeId()) not in outer_ids]
        if not scopes:
            if card_deadline is not None and time.monotonic() < card_deadline:
                time.sleep(0.15)
                return self.locate(text, thread_title, card_deadline)
            self.mark_historical_if_confirmed(window, nodes, text, thread_title, 'question_scope_unavailable')
        selected_scope = unique(scopes, 'question_scope_unavailable')
        self.host_document = self.scope_document(selected_scope, thread_title)
        self.host_runtime_id = tuple(self.host_document.element_info.element.GetRuntimeId())
        self.diagnostics['hostDocumentRuntimeId'] = list(self.host_runtime_id)
        self.diagnostics['targetDocumentCount'] = len(self.target_documents(nodes, thread_title))
        witnesses = [node for node in self.find_nodes(selected_scope, ('Text', 'Group'), text) if node.is_visible()]
        self.question_witness = next((node for node in witnesses if node.element_info.control_type == 'Text'), witnesses[0])
        self.witness_scope = selected_scope
        return selected_scope

    def mark_historical_if_confirmed(self, window, nodes, text, title, reason):
        """仅 UUID 导航确认原会话且无原题可操作卡时登记失效，不冒充原生已回答。"""
        if not getattr(self, 'verify_availability', False) or not getattr(self, 'allow_navigation', False) or not getattr(self, 'thread_id', None) or not title or not window.is_visible():
            return
        if not getattr(self, 'uuid_navigation_confirmed', False):
            # 当前已在同页也要通过精确 UUID 重新确认一次，旧页面隐藏/导航失败不得写历史。
            nodes = self.navigate(window, nodes, title)
        documents = self.target_documents(nodes, title)
        if len(documents) != 1:
            return
        originals = self.find_nodes(window, ('Text', 'Group'), text)
        # 含隐藏原问题或仍存在原生问答的活控件时，属于无法定位，不能宣告失效。
        if any(not node.is_visible() for node in originals):
            return
        for original in originals:
            parent = original
            for _ in range(8):
                parent = parent.parent()
                if parent is None or parent.element_info.control_type in ('Document', 'Window') or parent.window_text() == 'Conversation':
                    break
                if parent.element_info.control_type in ('Group', 'Pane', 'Dialog'):
                    if any(item['visible'] and item['role'] == 'Button' and item['name'] in ('发送', '提交', 'Send', 'Submit', '发送回答', '提交回答', '跳过', 'Skip') for item in self.controls(parent)):
                        return
        if any(node.is_visible() and node.window_text() in ('跳过', 'Skip', '提交回答', '发送回答') for node in self.find_nodes(window, ('Button',))):
            return
        call_id = getattr(self, 'native_call_id', None)
        if not isinstance(call_id, str) or not call_id:
            return
        if not append_unavailable_receipt(self.thread_id, call_id, reason):
            return
        self.historical_unavailable = True
        raise BridgeError('original_question_expired', '该原生问题已失效，已转入历史')

    def controls(self, scope):
        scope = self.resolve_scope(scope)
        rows = [{'node': node, 'name': node.window_text(), 'role': node.element_info.control_type,
                 'visible': node.is_visible(), 'enabled': node.is_enabled()} for node in self.find_nodes(scope, ('Button', 'RadioButton', 'Edit'))]
        self.state_controls = rows
        self.state_scope = scope
        return rows

    def check(self, scope, text):
        scope = self.resolve_scope(scope)
        if getattr(self, 'thread_title', None):
            document = getattr(self, 'host_document', None)
            try:
                if document is None:
                    raise RuntimeError('missing_document')
                name = document.window_text()
                if name and name != self.thread_title:
                    self.diagnostics['checkFailure'] = 'host_title_changed'
                    raise BridgeError('host_title_changed', '原生宿主已切换会话，未操作旧问题')
                valid = document.is_visible() and name == self.thread_title and tuple(document.element_info.element.GetRuntimeId()) == self.host_runtime_id
                owner = self.scope_document(scope, self.thread_title) if valid else None
                valid = valid and tuple(owner.element_info.element.GetRuntimeId()) == self.host_runtime_id
            except BridgeError as error:
                if error.code == 'host_title_changed' or error.code == 'host_document_mismatch':
                    self.diagnostics['checkFailure'] = error.code
                    raise
                valid = False
            except Exception:
                valid = False
            if not valid:
                scope = self.recover_stale_scope(scope, text, 'host_runtime_stale')
        witness = getattr(self, 'question_witness', None)
        if witness is not None and getattr(self, 'witness_scope', None) is scope:
            try:
                visible = witness.is_visible() and witness.window_text() == text
            except Exception:
                scope = self.recover_stale_scope(scope, text, 'question_witness_stale')
                witness = self.question_witness
                visible = witness.is_visible() and witness.window_text() == text
        else:
            visible = any(node['visible'] and node['name'] == text for node in self.controls(scope))
        if not scope.is_visible() or not visible:
            self.diagnostics['checkFailure'] = 'original_card_closed'
            raise BridgeError('question_changed', '原问题卡已关闭或正文不再显示，未提交')

    def require_invoke(self, control):
        try:
            control['node'].iface_invoke
        except Exception:
            raise BridgeError('invoke_unavailable', '原生控件未提供可访问性提交能力')

    def require_value(self, control):
        try:
            if control['node'].iface_value.CurrentIsReadOnly:
                raise ValueError('readonly')
        except Exception:
            raise BridgeError('value_unavailable', '原生输入框无法安全写入')

    def invoke(self, control):
        self.require_invoke(control)
        control['node'].iface_invoke.Invoke()

    def set_value(self, control, value):
        control['node'].iface_value.SetValue(value)

    def type_literal(self, control, value, scope, text):
        """原题唯一输入框中真实键入 UTF-16；用户字符不经过快捷键解析，不使用剪贴板。"""
        import ctypes
        from ctypes import wintypes
        node = self.focus_original(control, scope, text)
        # 聚焦会重新取唯一原框；后续回读不能继续使用聚焦前可能被 React 替换的 wrapper。
        control['node'] = node
        self.input_verification_scope = scope
        self.input_verification_text = text
        pointer = ctypes.c_size_t
        class Mouse(ctypes.Structure):
            _fields_ = [('dx', wintypes.LONG), ('dy', wintypes.LONG), ('mouseData', wintypes.DWORD), ('dwFlags', wintypes.DWORD), ('time', wintypes.DWORD), ('dwExtraInfo', pointer)]
        class Keyboard(ctypes.Structure):
            _fields_ = [('wVk', wintypes.WORD), ('wScan', wintypes.WORD), ('dwFlags', wintypes.DWORD), ('time', wintypes.DWORD), ('dwExtraInfo', pointer)]
        class Hardware(ctypes.Structure):
            _fields_ = [('uMsg', wintypes.DWORD), ('wParamL', wintypes.WORD), ('wParamH', wintypes.WORD)]
        class Union(ctypes.Union):
            _fields_ = [('mi', Mouse), ('ki', Keyboard), ('hi', Hardware)]
        class Input(ctypes.Structure):
            _anonymous_ = ('union',)
            _fields_ = [('type', wintypes.DWORD), ('union', Union)]
        sender = ctypes.windll.user32.SendInput
        sender.argtypes = [wintypes.UINT, ctypes.POINTER(Input), ctypes.c_int]
        sender.restype = wintypes.UINT
        def key(vk=0, scan=0, flags=0):
            item = Input(type=1)
            item.ki = Keyboard(vk, scan, flags, 0, 0)
            return item
        # 只有程序内固定 Ctrl+A/Backspace 属于快捷键，用户正文全部使用 Unicode 数据。
        fixed = [key(0x11), key(0x41), key(0x41, flags=2), key(0x11, flags=2), key(0x08), key(0x08, flags=2)]
        sequence = (Input * len(fixed))(*fixed)
        if sender(len(fixed), sequence, ctypes.sizeof(Input)) != len(fixed):
            raise BridgeError('unicode_input_failed', '原生键入被系统拒绝，未发送')
        encoded = value.encode('utf-16-le')
        for start in range(0, len(encoded), 64):
            if not node.has_keyboard_focus():
                raise BridgeError('input_focus_changed', '键入期间焦点变化，已停止')
            self.check(scope, text)
            events = []
            for offset in range(start, min(start + 64, len(encoded)), 2):
                unit = int.from_bytes(encoded[offset:offset + 2], 'little')
                events.extend([key(scan=unit, flags=4), key(scan=unit, flags=6)])
            batch = (Input * len(events))(*events)
            if sender(len(events), batch, ctypes.sizeof(Input)) != len(events):
                raise BridgeError('unicode_input_failed', '原生 Unicode 键入未完整执行，未发送')
        # Chromium/React/UIA 的异步刷新由有界回读负责等待，不再次键入正文。

    def verify_value(self, control, value):
        """回读同一原题的新鲜唯一 Edit；等待异步刷新，永不重复键入或放宽文本比较。"""
        scope = getattr(self, 'input_verification_scope', None)
        text = getattr(self, 'input_verification_text', None)
        observations = []
        started = time.perf_counter()
        for attempt in range(12):
            if scope is not None:
                self.check(scope, text)
                candidates = [item for item in self.controls(scope) if item['visible'] and item['enabled'] and item['role'] == 'Edit']
                current = unique(candidates, 'input_changed_during_verification')
                control['node'] = current['node']
                expected = tuple(current['node'].element_info.element.GetRuntimeId())
                if not expected or self.focused_runtime_id() != expected or not current['node'].has_keyboard_focus():
                    raise BridgeError('input_focus_changed', '回读期间焦点已离开原题输入框，未发送')
            actual = None
            try:
                actual = control['node'].iface_value.CurrentValue
            except Exception:
                pass
            observations.append({'elapsedMs': round((time.perf_counter() - started) * 1000), 'length': len(actual) if isinstance(actual, str) else None, 'matched': actual == value})
            if hasattr(self, 'diagnostics'):
                self.diagnostics['inputVerification'] = observations
            if actual == value:
                return
            if attempt < 11:
                time.sleep(0.06)
        raise BridgeError('value_not_applied', '原生输入回读不一致，未发送')

    def ensure_selected(self, control, scope, text):
        if control['role'] != 'RadioButton':
            return
        selected = False
        for attempt in range(4):
            try:
                selected = bool(control['node'].iface_selection_item.CurrentIsSelected)
            except Exception:
                raise BridgeError('selection_unverifiable', '原生选项无法确认选中状态，未发送')
            if selected:
                return
            if attempt < 3:
                time.sleep(0.1)
        # Invoke 有模式却未真正选中时，仅补一次同原控件的精确焦点键盘激活。
        self.send_once(control, scope, text)
        for attempt in range(4):
            if control['node'].iface_selection_item.CurrentIsSelected:
                return
            if attempt < 3:
                time.sleep(0.1)
        raise BridgeError('selection_not_applied', '原选项未真正选中，未发送')

    def physical_click(self, control, scope, text):
        self.check(scope, text)
        scope = self.resolve_scope(scope)
        node = control['node']
        window = scope.top_level_parent()
        if window.window_text() != 'ChatGPT':
            raise BridgeError('wrong_window', '原生窗口身份已变化，未点击')
        window.set_focus()
        self.check(scope, text)
        rectangle, bounds = node.rectangle(), window.rectangle()
        if not node.is_visible() or not node.is_enabled() or rectangle.width() <= 0 or rectangle.height() <= 0 or rectangle.left < bounds.left or rectangle.top < bounds.top or rectangle.right > bounds.right or rectangle.bottom > bounds.bottom:
            raise BridgeError('invalid_rectangle', '原生控件不可见或坐标已失效，未点击')
        # 检查真实前台与命中元素，避免 UIA 可见但点击落在遮罩/其他宿主上。
        import ctypes
        from ctypes import wintypes
        foreground_reader = ctypes.windll.user32.GetForegroundWindow
        foreground_reader.restype = wintypes.HWND
        foreground = foreground_reader()
        if foreground != window.handle:
            raise BridgeError('foreground_mismatch', '原生窗口未进入前台，未点击')
        x, y = (rectangle.left + rectangle.right) // 2, (rectangle.top + rectangle.bottom) // 2
        class Point(ctypes.Structure):
            _fields_ = [('x', wintypes.LONG), ('y', wintypes.LONG)]
        point_window = ctypes.windll.user32.WindowFromPoint
        point_window.argtypes = [Point]
        point_window.restype = wintypes.HWND
        root_window = ctypes.windll.user32.GetAncestor
        root_window.argtypes = [wintypes.HWND, wintypes.UINT]
        root_window.restype = wintypes.HWND
        owner = root_window(point_window(Point(x, y)), 2)
        if owner != window.handle:
            raise BridgeError('click_window_mismatch', '控件坐标被其他窗口覆盖，未点击')
        hit = self.desktop.from_point(x, y)
        expected = tuple(node.element_info.element.GetRuntimeId())
        scope_id = tuple(scope.element_info.element.GetRuntimeId())
        matched = False
        hit_chain = []
        for _ in range(12):
            if hit is None:
                break
            identity = tuple(hit.element_info.element.GetRuntimeId())
            hit_chain.append({'role': hit.element_info.control_type, 'runtimeId': list(identity)})
            if identity == expected and expected:
                matched = True
                break
            # Chromium 可能只命中原卡容器；仅非交互 Group/Pane 且属于精确原卡才接受。
            if identity == scope_id and hit_chain[0]['role'] in ('Group', 'Pane'):
                matched = True
                break
            if hit.element_info.control_type == 'Window':
                break
            hit = hit.parent()
        self.diagnostics['click'] = {'role': control['role'], 'foregroundMatched': True, 'pointWindowMatched': True, 'hitMatched': matched, 'hitChain': hit_chain, 'rect': [rectangle.left, rectangle.top, rectangle.right, rectangle.bottom]}
        if not matched:
            raise BridgeError('click_occluded', '原控件中心被其他元素遮挡，未点击')
        self.check(scope, text)
        node.click_input()

    def send_once(self, control, scope, text):
        """只激活原题唯一按钮一次；真实键盘 Space 产生 DOM click，随后必须确认原生结果。"""
        import ctypes
        from ctypes import wintypes
        node = self.focus_original(control, scope, text)
        pointer = ctypes.c_size_t
        class Mouse(ctypes.Structure):
            _fields_ = [('dx', wintypes.LONG), ('dy', wintypes.LONG), ('mouseData', wintypes.DWORD), ('dwFlags', wintypes.DWORD), ('time', wintypes.DWORD), ('dwExtraInfo', pointer)]
        class Keyboard(ctypes.Structure):
            _fields_ = [('wVk', wintypes.WORD), ('wScan', wintypes.WORD), ('dwFlags', wintypes.DWORD), ('time', wintypes.DWORD), ('dwExtraInfo', pointer)]
        class Hardware(ctypes.Structure):
            _fields_ = [('uMsg', wintypes.DWORD), ('wParamL', wintypes.WORD), ('wParamH', wintypes.WORD)]
        class Union(ctypes.Union):
            _fields_ = [('mi', Mouse), ('ki', Keyboard), ('hi', Hardware)]
        class Input(ctypes.Structure):
            _anonymous_ = ('union',)
            _fields_ = [('type', wintypes.DWORD), ('union', Union)]
        down, up = Input(type=1), Input(type=1)
        down.ki = Keyboard(0x20, 0, 0, 0, 0)
        up.ki = Keyboard(0x20, 0, 2, 0, 0)
        sender = ctypes.windll.user32.SendInput
        sender.argtypes = [wintypes.UINT, ctypes.POINTER(Input), ctypes.c_int]
        sender.restype = wintypes.UINT
        self.check(scope, text)
        if not node.has_keyboard_focus():
            raise BridgeError('button_focus_changed', '原题按钮焦点已改变，未发送')
        events = (Input * 2)(down, up)
        if sender(2, events, ctypes.sizeof(Input)) != 2:
            raise BridgeError('button_keyboard_failed', '原题按钮键盘激活未完整执行，未重试')

    def focus_original(self, control, scope, text):
        """重取局部唯一控件并核验系统当前焦点，不依赖 Chromium 保留的 webview 命中树。"""
        self.check(scope, text)
        scope = self.resolve_scope(scope)
        candidates = [item for item in self.controls(scope) if item['visible'] and item['enabled'] and item['role'] == control['role'] and item['name'] == control['name']]
        current = unique(candidates, 'focus_control_unavailable')
        node = current['node']
        window = scope.top_level_parent()
        if window.window_text() != 'ChatGPT':
            raise BridgeError('wrong_window', '原生窗口身份变化，未聚焦')
        window.set_focus()
        self.check(scope, text)
        node.set_focus()
        expected = tuple(node.element_info.element.GetRuntimeId())
        actual = ()
        matched = False
        for attempt in range(8):
            self.check(scope, text)
            actual = self.focused_runtime_id()
            matched = bool(expected) and actual == expected and node.has_keyboard_focus()
            if matched:
                break
            if attempt < 7:
                time.sleep(0.1)
        self.diagnostics['focus'] = {'role': control['role'], 'targetRuntimeId': list(expected), 'focusedRuntimeId': list(actual), 'focusMatched': matched}
        if not matched:
            raise BridgeError('focus_not_matched', '系统焦点不属于原题唯一控件，未操作')
        self.check(scope, text)
        return node

    def focused_runtime_id(self):
        from pywinauto.uia_defines import IUIA
        return tuple(IUIA().iuia.GetFocusedElement().GetRuntimeId())

    def read_state(self, scope, text):
        """只读核验实际原卡状态；不输出输入正文和选项名称。"""
        scope = self.resolve_scope(scope)
        if not scope.is_visible():
            return {'questionVisible': False, 'radios': [], 'inputs': [], 'sendEnabled': False}
        controls = getattr(self, 'state_controls', []) if getattr(self, 'state_scope', None) is scope else self.controls(scope)
        radios = []
        inputs = []
        for node in controls:
            if not node['node'].is_visible():
                continue
            if node['role'] == 'RadioButton':
                try:
                    selected = bool(node['node'].iface_selection_item.CurrentIsSelected)
                except Exception:
                    selected = None
                radios.append({'selected': selected})
            elif node['role'] == 'Edit':
                try:
                    length = len(node['node'].iface_value.CurrentValue or '')
                except Exception:
                    length = None
                inputs.append({'length': length})
        witness = getattr(self, 'question_witness', None)
        question_visible = witness.is_visible() and witness.window_text() == text if witness is not None else any(node['node'].is_visible() and node['node'].window_text() == text for node in controls)
        return {'questionVisible': question_visible,
                'radios': radios, 'inputs': inputs,
                'sendEnabled': any(node['node'].is_visible() and node['node'].is_enabled() and node['role'] == 'Button' and node['name'] in ('发送', '提交', 'Send', 'Submit', '发送回答', '提交回答') for node in controls)}

    def verify_ui_submitted(self, scope, text, expected_answer=None):
        """只读等待同宿主同原题从普通 Send 转为 Send update，不将卡消失当提交。"""
        started = time.perf_counter()
        observations = []
        card_unavailable = False
        # 已验证原生交付比旧2秒采样晚约0.6秒；按交付时限核验，不靠模型完成或二次发送。
        deadline = time.monotonic() + 4
        for attempt in range(40):
            try:
                if card_unavailable:
                    raise BridgeError('original_card_closed', '原卡已关闭，仅读原生交付回执')
                self.check(scope, text)
                controls = self.controls(scope)
                updates = [item for item in controls if item['visible'] and item['role'] == 'Button' and item['name'] in ('发送更新', 'Send update')]
                ordinary = [item for item in controls if item['visible'] and item['role'] == 'Button' and item['name'] in ('发送', '提交', 'Send', 'Submit', '发送回答', '提交回答')]
                value_matches = True
                if expected_answer is not None:
                    editors = [item for item in controls if item['visible'] and item['role'] == 'Edit']
                    value_matches = len(editors) == 1 and editors[0]['node'].iface_value.CurrentValue == expected_answer
                elif isinstance(getattr(self, 'delivery_expected_answer', None), str):
                    selected_label = self.delivery_expected_answer
                    radios = [item for item in controls if item['visible'] and item['role'] == 'RadioButton' and (item['name'] == selected_label or item['name'].startswith(selected_label + '\n'))]
                    value_matches = len(radios) == 1 and bool(radios[0]['node'].iface_selection_item.CurrentIsSelected)
                confirmed = len(updates) == 1 and not ordinary and value_matches
                observations.append({'elapsedMs': round((time.perf_counter() - started) * 1000), 'updateCount': len(updates), 'ordinarySendCount': len(ordinary), 'valueMatched': value_matches, 'confirmed': confirmed})
                self.diagnostics['uiSubmissionChecks'] = observations
                if confirmed:
                    self.diagnostics['submissionEvidence'] = 'same-question-send-update'
                    return True
            except BridgeError as error:
                if error.code == 'question_changed' and not getattr(self, 'scope_recovery_attempted', False):
                    try:
                        scope = self.recover_stale_scope(scope, text, 'post_dispatch_card_rebuilt')
                        continue
                    except BridgeError as recovered_error:
                        self.diagnostics['uiSubmissionFailure'] = recovered_error.code
                        card_unavailable = True
                else:
                    self.diagnostics['uiSubmissionFailure'] = error.code
                    if error.code in ('host_title_changed', 'host_document_mismatch'):
                        return False
                    card_unavailable = True
            except Exception:
                self.diagnostics['uiSubmissionFailure'] = 'uia_state_unavailable'
                card_unavailable = True
            delivery = getattr(self, 'delivery_witness', None)
            delivery_answer = getattr(self, 'delivery_expected_answer', None)
            delivered = delivery is not None and isinstance(delivery_answer, str) and delivery.delivered(delivery_answer)
            if delivery is not None:
                self.diagnostics['deliveryWitness'] = dict(getattr(delivery, 'stats', {}))
            if delivered:
                self.diagnostics['submissionEvidence'] = 'native-user-message-delivered'
                self.diagnostics['deliveryReceipt'] = {'sameCall': True, 'sameThread': True, 'exactAnswer': True, 'afterActionBaseline': True}
                return True
            if time.monotonic() >= deadline:
                break
            if attempt < 39:
                time.sleep(0.1)
        return False


if __name__ == '__main__':
    started = time.monotonic()
    try:
        raw = sys.stdin.buffer.read(65537)
        if len(raw) > 65536:
            raise ValueError('oversize')
        payload = json.loads(raw.decode('utf-8'))
        result = dispatch_native(payload)
    except Exception:
        result = {'submitted': False, 'code': 'invalid_request', 'error': '原生桥请求无效或 UIA 依赖不可用'}
    result['elapsedMs'] = round((time.monotonic() - started) * 1000)
    diagnostic = {name: result.get(name) for name in ('nativeCallId', 'submitted', 'dispatched', 'nativeDismissed', 'nativeUiSubmitted', 'dispatchMode', 'submissionEvidence', 'expectedAnswerLength', 'resolution', 'availability', 'code', 'stage', 'state', 'trace', 'elapsedMs') if name in result}
    diagnostic['timestamp'] = datetime.now(timezone.utc).isoformat()
    try:
        path = Path(__file__).resolve().parents[1] / 'work' / 'native-ui-bridge-last-diagnostic.json'
        path.parent.mkdir(exist_ok=True)
        path.write_text(json.dumps(diagnostic, ensure_ascii=True), encoding='utf-8')
        history = path.with_name('native-ui-bridge-diagnostics.jsonl')
        if history.exists() and history.stat().st_size >= 1024 * 1024:
            backup = history.with_suffix('.previous.jsonl')
            history.replace(backup)
        with history.open('a', encoding='utf-8') as stream:
            stream.write(json.dumps(diagnostic, ensure_ascii=True) + '\n')
    except OSError:
        pass
    print(json.dumps(diagnostic, ensure_ascii=True), file=sys.stderr)
    print(json.dumps(result, ensure_ascii=True))
