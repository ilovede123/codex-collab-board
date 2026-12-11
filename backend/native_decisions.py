"""author:dengwei; date:2026-10-13 09:36:47; desc:只读识别明确原生问答调用及匹配结束事件，原文采集待决问题，不生成原生回答。"""
import copy
import json
import re
import time
import uuid
from pathlib import Path

TOOLS = {'request_user_input', 'request_user_input_async'}
END_TURNS = {'task_complete', 'turn_completed', 'turn_aborted', 'task_failed', 'turn_failed'}
RESOLVED = {'serverRequest/resolved', 'request_user_input_resolved', 'user_input_resolved'}


def decision_id(thread_id, call_id):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'codex-native:' + thread_id + ':' + call_id))


def mark_answered(state, call_id):
    answered = state.setdefault('native_answered_calls', [])
    if call_id not in answered:
        answered.append(call_id)
        del answered[:-64]


def remember_latest_call(state, call_id, moment):
    """保留最新原生问题身份；已答或已解决也不能使旧待答问题重新成为当前控件。"""
    candidate = {'nativeCallId': call_id, 'createdAt': moment}
    latest = state.get('native_latest_call')
    if latest is None or (moment, call_id) >= (latest['createdAt'], latest['nativeCallId']):
        state['native_latest_call'] = candidate


def user_question_replies(record, payload):
    """只解析原生用户问答标记，不把普通用户聊天或智能体文字当成问答回复。"""
    if record.get('type') == 'response_item' and payload.get('type') == 'message' and payload.get('role') == 'user':
        texts = [part.get('text', '') for part in payload.get('content', []) if isinstance(part, dict)]
    elif record.get('type') == 'event_msg' and payload.get('type') == 'user_message':
        texts = [payload.get('message', '')]
    else:
        return []
    replies = []
    for text in texts:
        if not isinstance(text, str):
            continue
        for matched in re.findall(r'<send_user_message_question_reply>\s*(.*?)\s*</send_user_message_question_reply>', text, re.S):
            try:
                values = json.loads(matched)
            except ValueError:
                continue
            if not isinstance(values, list):
                continue
            for value in values:
                if not isinstance(value, dict) or not isinstance(value.get('answer'), str):
                    continue
                try:
                    identity = json.loads(value.get('questionItemId', ''))
                except (ValueError, TypeError):
                    continue
                if isinstance(identity, list) and len(identity) == 3 and identity[0] in TOOLS and isinstance(identity[1], str) and isinstance(identity[2], int) and not isinstance(identity[2], bool):
                    replies.append((identity[0], identity[1], identity[2]))
    return replies


def questions_from(value):
    if not isinstance(value, dict) or not isinstance(value.get('questions'), list):
        return []
    result = []
    for index, original in enumerate(value['questions']):
        if not isinstance(original, dict):
            return []
        body = original.get('question') or original.get('prompt') or original.get('title')
        title = original.get('title') or original.get('header') or body
        question_id = original.get('id') or 'question-' + str(index + 1)
        if not all(isinstance(item, str) and item.strip() for item in [body, title, question_id]):
            return []
        item = {'id': question_id, 'title': title, 'question': body, 'required': original.get('required') is True}
        options = original.get('options')
        if options is not None:
            if not isinstance(options, list):
                return []
            normalized = []
            for option in options:
                if isinstance(option, str):
                    option = {'label': option, 'description': ''}
                if not isinstance(option, dict) or not isinstance(option.get('label'), str) or not option['label'].strip():
                    return []
                description = option.get('description', '')
                if not isinstance(description, str):
                    return []
                normalized.append({'label': option['label'], 'description': description})
            if normalized:
                item['options'] = normalized
        result.append(item)
    if len({item['id'] for item in result}) != len(result):
        return []
    return result


def track_native_decisions(state, record, moment):
    if 'native_bootstrap' in state and not state['native_bootstrap']['complete']:
        compact = compact_native_record(record)
        if compact is not None:
            replay = state.setdefault('native_bootstrap_replay', [])
            if len(replay) < 2048:
                replay.append((compact, moment))
            else:
                state['native_bootstrap']['replayOverflow'] = True
    payload = record.get('payload', {})
    if not isinstance(payload, dict):
        return
    kind, category = payload.get('type'), record.get('type')
    pending = state.setdefault('native_pending', {})
    for tool_name, call_id, index in user_question_replies(record, payload):
        item = pending.get(call_id)
        if item and item.get('nativeTool') == tool_name and 0 <= index < len(item['questions']):
            answered = item.setdefault('answeredQuestionIndices', [])
            if index not in answered:
                answered.append(index)
            if len(answered) == len(item['questions']):
                mark_answered(state, call_id)
                pending.pop(call_id, None)
    if category == 'event_msg' and kind in END_TURNS:
        # 异步询问可跨轮次等待，结束或用户开始其它工作不能当作答案。
        for call_id, item in list(pending.items()):
            if item.get('nativeTool') != 'request_user_input_async':
                pending.pop(call_id, None)
        return
    if category == 'response_item' and kind in {'function_call_output', 'custom_tool_call_output'}:
        output = payload.get('output')
        try:
            output = json.loads(output) if isinstance(output, str) else output
        except ValueError:
            return
        # accepted:true 只确认异步问题已显示，不是用户已回答的 ACK。
        call_id = payload.get('call_id')
        if call_id in pending and isinstance(output, dict) and isinstance(output.get('answers'), (dict, list)) and output['answers']:
            mark_answered(state, call_id)
            pending.pop(call_id, None)
        return
    if category == 'event_msg' and kind in RESOLVED:
        params = payload.get('params', payload)
        if isinstance(params, dict):
            pending.pop(params.get('call_id') or params.get('requestId') or params.get('request_id'), None)
        return
    if category == 'response_item' and kind in {'function_call', 'custom_tool_call'}:
        tool = str(payload.get('name', '')).split('.')[-1]
        if tool not in TOOLS:
            return
        call_id = payload.get('call_id')
        arguments = payload.get('arguments', payload.get('input'))
        try:
            value = json.loads(arguments) if isinstance(arguments, str) else arguments
        except (ValueError, TypeError):
            return
    elif category == 'event_msg' and kind in TOOLS:
        tool = kind
        call_id = payload.get('call_id') or payload.get('request_id') or payload.get('requestId')
        value = payload.get('arguments', payload)
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except ValueError:
                return
    else:
        return
    questions = questions_from(value)
    if not isinstance(call_id, str) or not call_id.strip() or not questions:
        return
    remember_latest_call(state, call_id, moment)
    pending[call_id] = {'nativeCallId': call_id, 'nativeTool': tool, 'questions': questions, 'createdAt': moment}


def read_native_unavailable(home):
    """只读看板侧车的已核实控件失效记录，不改写原生待答与确认事实。"""
    path = Path(home) / 'codex-board' / 'native-unavailable.jsonl'
    identities = {}
    try:
        with path.open('rb') as stream:
            size = path.stat().st_size
            start = max(0, size - 1024 * 1024)
            stream.seek(start)
            if start:
                stream.readline(65536)
            lines = stream.read(1024 * 1024).splitlines()
        for line in lines:
            try:
                item = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(item, dict) or item.get('version') != 1:
                continue
            if item.get('verifiedThread') is not True or item.get('verifiedHostDocument') is not True:
                continue
            reason = item.get('reason')
            if reason not in {'question_not_visible', 'question_scope_unavailable', 'native_ui_skipped', 'native_ui_submitted'}:
                continue
            # 原生跳过仅表示用户关闭询问，必须确认原卡确已消失；不是回答或批准。
            if reason == 'native_ui_skipped' and item.get('verifiedNativeDismissed') is not True:
                continue
            # 官方同原题 lastSubmission 控件状态已核实才收起提醒；普通派发成功不代表已提交。
            if reason == 'native_ui_submitted' and item.get('verifiedNativeSubmitted') is not True:
                continue
            thread_id, call_id = item.get('threadId'), item.get('nativeCallId')
            try:
                uuid.UUID(thread_id)
            except (ValueError, TypeError, AttributeError):
                continue
            if isinstance(call_id, str) and call_id.startswith('call_') and isinstance(item.get('observedAt'), str) and item['observedAt']:
                identities[(thread_id, call_id)] = item['reason']
    except OSError:
        pass
    return identities


def native_decision_snapshot(state, thread_id, context, unavailable=None):
    result = []
    for item in state.get('native_pending', {}).values():
        decision = copy.deepcopy(item)
        decision.pop('answeredQuestionIndices', None)
        decision.update({'version': 1, 'id': decision_id(thread_id, item['nativeCallId']),
                         'threadId': thread_id, 'context': context, 'source': 'codex-native', 'status': 'pending'})
        current = item['nativeCallId'] == state.get('native_latest_call', {}).get('nativeCallId')
        inactive = (thread_id, item['nativeCallId']) in (unavailable or set())
        decision['availability'] = 'current' if current and not inactive else 'historical'
        if inactive:
            decision['availabilityReason'] = unavailable[(thread_id, item['nativeCallId'])]
        result.append(decision)
    return result


def native_answered_snapshot(state, thread_id):
    return [decision_id(thread_id, call_id) for call_id in state.get('native_answered_calls', [])]


def compact_native_record(record):
    """仅保留问答原文及生命周期身份；回复与工具结果正文不缓存。"""
    payload = record.get('payload', {})
    if not isinstance(payload, dict):
        return None
    category, kind = record.get('type'), payload.get('type')
    if category == 'response_item' and kind in {'function_call', 'custom_tool_call'} and str(payload.get('name', '')).split('.')[-1] in TOOLS:
        return {'type': category, 'payload': {key: payload[key] for key in ['type', 'name', 'call_id', 'arguments', 'input'] if key in payload}}
    if category == 'response_item' and kind in {'function_call_output', 'custom_tool_call_output'}:
        try:
            output = json.loads(payload['output']) if isinstance(payload.get('output'), str) else payload.get('output')
        except (ValueError, KeyError):
            return None
        if isinstance(output, dict) and isinstance(output.get('answers'), (dict, list)) and output['answers']:
            return {'type': category, 'payload': {'type': kind, 'call_id': payload.get('call_id'), 'output': {'answers': {'confirmed': True}}}}
    if category == 'event_msg' and kind in END_TURNS:
        return {'type': category, 'payload': {'type': kind}}
    if category == 'event_msg' and kind in RESOLVED:
        params = payload.get('params', payload)
        return {'type': category, 'payload': {'type': kind, 'params': {key: params[key] for key in ['call_id', 'requestId', 'request_id'] if key in params}}} if isinstance(params, dict) else None
    if category == 'event_msg' and kind in TOOLS:
        return {'type': category, 'payload': copy.deepcopy(payload)}
    replies = user_question_replies(record, payload)
    if replies:
        text = '<send_user_message_question_reply>' + json.dumps([{'questionItemId': json.dumps([tool, call_id, index]), 'answer': ''} for tool, call_id, index in replies]) + '</send_user_message_question_reply>'
        return {'type': 'event_msg', 'payload': {'type': 'user_message', 'message': text}}
    return None


def start_native_bootstrap(state, end):
    state['native_bootstrap'] = {'offset': 0, 'end': end, 'cursor': end, 'buffer': b'', 'history': [], 'complete': False, 'skippedRecords': 0, 'replayOverflow': False}
    state['native_bootstrap_replay'] = []


def seed_native_decisions(state, path, byte_budget=65536, deadline=None):
    """从尾窗边界向前有界扫描，每块按正序重放后续生命周期，近期请求立即可见。"""
    from datetime import datetime
    bootstrap = state.get('native_bootstrap')
    if not bootstrap or bootstrap['complete'] or bootstrap['replayOverflow'] or (deadline is not None and time.monotonic() >= deadline):
        return 0
    markers = tuple(marker.encode() for marker in (*TOOLS, *END_TURNS, *RESOLVED, 'function_call_output', 'custom_tool_call_output', 'send_user_message_question_reply'))
    cursor = bootstrap['cursor']
    begin = max(0, cursor - byte_budget)
    with path.open('rb') as stream:
        stream.seek(begin)
        chunk = stream.read(cursor - begin)
    bootstrap['cursor'] = begin
    bootstrap['offset'] += len(chunk)
    lines = (chunk + bootstrap['buffer']).split(b'\n')
    if begin:
        bootstrap['buffer'] = lines.pop(0)
    else:
        bootstrap['buffer'] = b''
    if len(bootstrap['buffer']) > 2 * 1024 * 1024:
        bootstrap['buffer'] = b''
        bootstrap['skippedRecords'] += 1
    records = []
    for line in lines:
        if any(marker in line for marker in markers):
            try:
                record = json.loads(line)
                moment = datetime.fromisoformat(record.get('timestamp', '').replace('Z', '+00:00')).timestamp()
                compact = compact_native_record(record)
                if compact is not None:
                    records.append((compact, moment))
            except (ValueError, TypeError, AttributeError):
                continue
    history = records + bootstrap['history']
    if len(history) + len(state.get('native_bootstrap_replay', [])) > 2048:
        # 内存预算用尽时保留已经确认的近期状态，明确旧历史尚未盘点。
        bootstrap['replayOverflow'] = True
        return len(chunk)
    bootstrap['history'] = history
    scope = {}
    for record, moment in history + state.get('native_bootstrap_replay', []):
        track_native_decisions(scope, record, moment)
    latest = scope.get('native_latest_call')
    if latest:
        remember_latest_call(state, latest['nativeCallId'], latest['createdAt'])
    state['native_pending'] = scope.get('native_pending', {})
    current = state.get('native_answered_calls', [])
    state['native_answered_calls'] = list(dict.fromkeys(scope.get('native_answered_calls', []) + current))[-64:]
    if begin == 0:
        bootstrap['complete'] = True
        bootstrap.pop('history', None)
        bootstrap.pop('buffer', None)
        state.pop('native_bootstrap_replay', None)
    return len(chunk)
