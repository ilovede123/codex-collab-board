"""author:dengwei; date:2026-10-03 16:25:17; desc:只读访问 SQLite 和增量日志，真实关联子智能体。"""
import hashlib
import json
import sqlite3
import time
import tomllib
import re
from collections import deque
from contextlib import closing
from datetime import datetime
from pathlib import Path
from editing import track_editing, editing_snapshot
from native_decisions import track_native_decisions, native_decision_snapshot, native_answered_snapshot, start_native_bootstrap, seed_native_decisions, read_native_unavailable


def stamp(value):
    try:
        return datetime.fromisoformat(value.replace('Z', '+00:00')).timestamp()
    except (ValueError, AttributeError):
        return 0


class Reader:
    def __init__(self, home):
        self.home = Path(home)
        self.logs = {}
        self.native_scan_cursor = 0
        self.native_recent_paths = []
        self.native_unavailable_stamp = None
        self.native_unavailable_cache = {}

    def unavailable_native_calls(self):
        """侧车未变化时复用缓存；读取预算独立于历史补扫且仅影响可操作性。"""
        path = self.home / 'codex-board' / 'native-unavailable.jsonl'
        try:
            metadata = path.stat()
            stamp = (metadata.st_mtime_ns, metadata.st_size)
        except OSError:
            stamp = None
        if stamp != self.native_unavailable_stamp:
            self.native_unavailable_cache = read_native_unavailable(self.home)
            self.native_unavailable_stamp = stamp
        return self.native_unavailable_cache

    def database(self):
        files = list(self.home.glob('state_*.sqlite'))
        if not files:
            raise RuntimeError('未找到 Codex 本地任务数据库')
        return max(files, key=lambda p: int(p.stem.split('_')[-1]))

    def read_log(self, path, tail_bytes=512 * 1024):
        state = self.logs.setdefault(path, {'offset': 0, 'pending': b'', 'events': deque(maxlen=40),
            'status': 'unknown', 'latest': 0, 'progress': '', 'progressAt': 0, 'messageCheckedAt': 0, 'tool': '', 'error': ''})
        try:
            file = Path(path)
            size = file.stat().st_size
            if size == state['offset']:
                state['error'] = ''
                return state
            if size < state['offset']:
                del self.logs[path]
                return self.read_log(path, tail_bytes)
            with file.open('rb') as stream:
                offset = state['offset'] or max(0, size - tail_bytes)
                stream.seek(offset)
                if not state['offset'] and offset:
                    discarded = stream.readline(512 * 1024)
                    start_native_bootstrap(state, stream.tell())
                    if len(discarded) == 512 * 1024 and not discarded.endswith(b'\n'):
                        state['native_bootstrap']['skippedRecords'] += 1
                # 限制单次增量读取，防止异常增长的日志阻塞渲染。
                chunk = stream.read(2 * 1024 * 1024)
                state['offset'] = stream.tell()
            lines = (state['pending'] + chunk).split(b'\n')
            state['pending'] = lines.pop()
            for line in lines:
                try:
                    self.consume(state, json.loads(line))
                except (ValueError, TypeError, AttributeError):
                    continue
            if len(state['pending']) > 4 * 1024 * 1024:
                state['pending'] = b''
            state['error'] = ''
        except OSError:
            state['error'] = '任务日志暂不可读'
        return state

    @staticmethod
    def consume(state, record):
        track_editing(state, record, stamp(record.get('timestamp')))
        track_native_decisions(state, record, stamp(record.get('timestamp')))
        payload = record.get('payload', {})
        kind, category, text = payload.get('type'), 'progress', ''
        collaboration_target = None
        agent_phase = None
        if record.get('type') == 'event_msg':
            if kind == 'task_started':
                state['status'], state['tool'] = 'active', ''
                text, category = '开始新一轮工作', 'state'
            elif kind == 'task_complete':
                state['status'], state['tool'] = 'completed', ''
                text, category = payload.get('last_agent_message') or '本轮工作已结束', 'result'
            elif kind in ('turn_aborted', 'task_failed', 'turn_failed'):
                state['status'] = 'attention'
                text, category = '本轮中断或失败，请查看原任务', 'state'
            elif kind in ('request_user_input', 'user_input_requested', 'approval_requested'):
                state['status'] = 'attention'
                text, category = '等待用户输入或审批', 'state'
            elif kind == 'agent_message':
                text = payload.get('message', '')
                agent_phase = 'summarizing'
            elif kind == 'agent_reasoning':
                # 只同步活动状态，不读取或传输推理正文。
                text, category, agent_phase = '思考中', 'state', 'thinking'
        elif record.get('type') == 'response_item':
            if kind == 'reasoning':
                text, category, agent_phase = '思考中', 'state', 'thinking'
            elif kind == 'message' and payload.get('role') == 'assistant':
                text = '\n'.join(p.get('text', '') for p in payload.get('content', []) if isinstance(p, dict))
                category = 'result' if payload.get('phase') == 'final' else 'progress'
                agent_phase = 'summarizing'
            elif kind in ('function_call', 'custom_tool_call'):
                name = payload.get('name', '工具')
                namespace = payload.get('namespace', '')
                state['tool'] = (namespace + '.' if namespace else '') + name
                # 不向界面传输工具参数或原始输出，避免暴露密钥等敏感内容。
                text, category = '调用工具：' + state['tool'], 'tool'
                short_name = state['tool'].split('.')[-1]
                if state['tool'].startswith('collaboration.'):
                    agent_phase = 'collaborating'
                elif short_name in ('exec_command', 'write_stdin'):
                    agent_phase = 'command'
                elif short_name == 'exec' and 'exec_command(' in str(payload.get('input', '') or payload.get('arguments', '')):
                    agent_phase = 'command'
                else:
                    agent_phase = 'running'
                # 仅提取通信对象标识，不传递消息、指令或其它工具参数。
                if state['tool'].startswith('collaboration.') and state['tool'].split('.')[-1] in ('send_message', 'followup_task'):
                    try:
                        arguments = json.loads(payload.get('arguments', '{}'))
                        target = arguments.get('target')
                        if isinstance(target, str) and re.fullmatch(r'[/\w.\-]{1,200}', target):
                            collaboration_target = target
                    except (ValueError, TypeError, AttributeError):
                        pass
                if name in ('request_user_input', 'request_user_input_async'):
                    state['status'] = 'attention'
            elif kind in ('function_call_output', 'custom_tool_call_output'):
                text, category, agent_phase = '工具已返回', 'state', 'running'
        moment = stamp(record.get('timestamp'))
        if text:
            text = str(text)[:2500]
            if category in ('progress', 'result'):
                state['progress'] = text[:1800]
                state['progressAt'] = moment
            event = {'id': hashlib.sha1(f'{moment}:{category}:{text}:{collaboration_target or ""}'.encode()).hexdigest()[:16],
                     'time': moment, 'kind': category, 'text': text}
            if collaboration_target:
                event['collaborationTarget'] = collaboration_target
            if agent_phase:
                event['agentPhase'] = agent_phase
            if not state['events'] or state['events'][-1]['text'] != text or collaboration_target or agent_phase == 'thinking':
                state['events'].append(event)
        state['latest'] = max(state['latest'], moment)

    def advance_native_bootstrap(self):
        pending = [(path, state) for path, state in self.logs.items() if state.get('native_bootstrap', {}).get('complete') is False]
        if not pending:
            return
        # 最新会话优先补近端：单张图片可占十余MB，不能等全体日志轮转才发现当前提问。
        deadline, budget = time.monotonic() + .15, 16 * 1024 * 1024
        recent = [(path, state) for path, state in pending if path in self.native_recent_paths]
        for path, state in recent:
            recent_budget = (8 * 1024 * 1024) // max(1, len(recent))
            while recent_budget > 0 and budget > 0 and time.monotonic() < deadline:
                try:
                    used = seed_native_decisions(state, Path(path), min(1024 * 1024, recent_budget), deadline)
                except OSError:
                    break
                if not used:
                    break
                recent_budget -= used
                budget -= used
        start = self.native_scan_cursor % len(pending)
        for index in range(len(pending)):
            if budget <= 0 or time.monotonic() >= deadline:
                break
            path, state = pending[(start + index) % len(pending)]
            try:
                budget -= seed_native_decisions(state, Path(path), min(65536, budget), deadline)
            except OSError:
                continue
            self.native_scan_cursor = start + index + 1

    def native_discovery(self):
        scopes = [state['native_bootstrap'] for state in self.logs.values() if 'native_bootstrap' in state]
        return {'complete': all(scope['complete'] and not scope['skippedRecords'] and not scope['replayOverflow'] for scope in scopes),
                'pendingFiles': sum(not scope['complete'] for scope in scopes), 'scannedBytes': sum(scope['offset'] for scope in scopes),
                'remainingBytes': sum(scope['end'] - scope['offset'] for scope in scopes),
                'skippedRecords': sum(scope['skippedRecords'] for scope in scopes), 'replayOverflow': any(scope['replayOverflow'] for scope in scopes)}

    def theme(self):
        try:
            with (self.home / 'config.toml').open('rb') as stream:
                desktop = tomllib.load(stream).get('desktop', {})
            return {'mode': desktop.get('appearanceTheme', 'system'),
                    'dark': desktop.get('appearanceDarkChromeTheme', {}),
                    'light': desktop.get('appearanceLightChromeTheme', {}), 'available': True, 'notice': ''}
        except (OSError, tomllib.TOMLDecodeError):
            return {'mode': 'system', 'dark': {}, 'light': {}, 'available': False,
                    'notice': 'Codex 主题暂不可读，临时跟随系统'}

    def read_turns(self):
        files = list(self.home.glob('thread_history_*.sqlite'))
        if not files:
            return {}
        database = max(files, key=lambda path: int(path.stem.split('_')[-1]))
        try:
            with closing(sqlite3.connect(database.as_uri() + '?mode=ro', uri=True, timeout=1)) as db:
                db.row_factory = sqlite3.Row
                db.execute('PRAGMA query_only=ON')
                # 只查询体积很小的轮次表，不读取历史工具结果或消息正文。
                rows = db.execute('SELECT t.thread_id,t.status,t.started_at,t.completed_at FROM thread_turns t JOIN (SELECT thread_id,MAX(rollout_ordinal) AS ordinal FROM thread_turns GROUP BY thread_id) latest ON t.thread_id=latest.thread_id AND t.rollout_ordinal=latest.ordinal')
                return {row['thread_id']: dict(row) for row in rows}
        except sqlite3.Error:
            return {}

    def latest_message(self, thread_id):
        files = list(self.home.glob('thread_history_*.sqlite'))
        if not files:
            return None
        database = max(files, key=lambda path: int(path.stem.split('_')[-1]))
        try:
            with closing(sqlite3.connect(database.as_uri() + '?mode=ro', uri=True, timeout=1)) as db:
                db.execute('PRAGMA query_only=ON')
                # 利用现有分页索引逆序查找一条智能体消息，补足巨型日志尾部没有文字进展的情况。
                row = db.execute("SELECT item_json,created_at_ms FROM thread_items WHERE thread_id=? AND item_type='agentMessage' ORDER BY rollout_ordinal DESC LIMIT 1", (thread_id,)).fetchone()
                return (str(json.loads(row[0]).get('text', ''))[:1800], row[1] / 1000) if row else None
        except (sqlite3.Error, ValueError, TypeError):
            return None

    def snapshot(self):
        summaries = {}
        memory = self.home / 'memories_1.sqlite'
        if memory.exists():
            try:
                with closing(sqlite3.connect(memory.as_uri() + '?mode=ro', uri=True, timeout=1)) as db:
                    db.execute('PRAGMA query_only=ON')
                    summaries = {row[0]: (str(row[1] or '')[:1800], row[2]) for row in db.execute('SELECT thread_id,rollout_summary,generated_at FROM stage1_outputs')}
            except sqlite3.Error:
                pass
        database = self.database()
        with closing(sqlite3.connect(database.as_uri() + '?mode=ro', uri=True, timeout=1)) as db:
            db.row_factory = sqlite3.Row
            db.execute('PRAGMA query_only=ON')
            rows = [dict(row) for row in db.execute('SELECT * FROM threads ORDER BY updated_at DESC')]
            tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            edges = [dict(row) for row in db.execute('SELECT * FROM thread_spawn_edges')] if 'thread_spawn_edges' in tables else []
        parents = {edge['child_thread_id']: edge['parent_thread_id'] for edge in edges}
        closed = {edge['child_thread_id'] for edge in edges if edge.get('status') == 'closed'}
        turns = self.read_turns()
        now, tasks, native_decisions, native_answered_ids = time.time(), [], [], []
        for index, row in enumerate(rows):
            parent = parents.get(row['id'])
            try:
                source = json.loads(row.get('source', ''))
                parent = parent or source.get('subagent', {}).get('thread_spawn', {}).get('parent_thread_id')
            except (ValueError, AttributeError):
                pass
            # 最近会话多读一段有界尾窗，原生异步问题不会被几条较大工具输出挤出首帧。
            state = self.read_log(row.get('rollout_path', ''), 1024 * 1024 if index < 32 else 512 * 1024)
            if now - state['messageCheckedAt'] > 30:
                state['messageCheckedAt'] = now
                message = self.latest_message(row['id'])
                if message and message[1] > state['progressAt']:
                    state['progress'], state['progressAt'] = message
            latest, status = state['latest'] or row['updated_at'], state['status']
            turn = turns.get(row['id'])
            if turn:
                status = {'inProgress': 'active', 'completed': 'completed', 'failed': 'attention', 'interrupted': 'attention'}.get(turn['status'], status)
                latest = max(latest, turn['completed_at'] or turn['started_at'] or 0)
            if state['error'] or (status == 'active' and now - latest > 900):
                status = 'unknown'
            if row['id'] in closed and status == 'unknown':
                status = 'closed'
            title = row.get('name') or row.get('agent_path') or row.get('agent_nickname') or row.get('title') or '未命名任务'
            tasks.append({'id': row['id'], 'parentId': parent, 'title': title, 'nickname': row.get('agent_nickname'),
                'agentPath': row.get('agent_path'), 'project': row.get('cwd', ''), 'archived': bool(row['archived']),
                'summary': row.get('preview') or '',
                'summarySource': 'codex-memory' if row['id'] in summaries else 'codex-preview' if row.get('preview') else 'unavailable',
                'summaryAt': summaries.get(row['id'], ('', 0))[1],
                'model': row.get('model'), 'status': status, 'updatedAt': latest, 'progress': state['progress'],
                'progressAt': state['progressAt'], 'tool': state['tool'], 'events': list(state['events']), 'error': state['error'],
                'editing': editing_snapshot(state, status)})
            if row['id'] in summaries:
                tasks[-1]['summary'] = summaries[row['id']][0]
        # 清除已移走记录的缓存，避免长期运行累积内存。
        paths = {row.get('rollout_path', '') for row in rows}
        self.logs = {path: value for path, value in self.logs.items() if path in paths}
        # 以主对话为优先对象，子智能体日志刷新不能持续抢占主对话的近端补扫预算。
        self.native_recent_paths = [row.get('rollout_path', '') for row, task in zip(rows, tasks) if not task['parentId'] and not task['archived']][:4]
        self.advance_native_bootstrap()
        unavailable = self.unavailable_native_calls()
        for row, task in zip(rows, tasks):
            state = self.logs.get(row.get('rollout_path', ''), {})
            native_decisions.extend(native_decision_snapshot(state, row['id'], task['title'], unavailable))
            native_answered_ids.extend(native_answered_snapshot(state, row['id']))
        return {'tasks': tasks, 'nativeDecisions': native_decisions, 'nativeAnsweredIds': native_answered_ids, 'nativeDiscovery': self.native_discovery(), 'codexTheme': self.theme(), 'error': ''}
