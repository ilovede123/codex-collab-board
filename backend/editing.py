"""author:dengwei; date:2026-10-09 17:18:13; desc:只提取明确写入工具的文件路径，按调用标识追踪编辑生命周期，不传输代码正文。"""
import ast
import json
import re


def safe_path(value):
    if not isinstance(value, str):
        return None
    value = value.strip()
    if not value or len(value) > 600 or any(c in value for c in '\r\n\0') or re.search(r'[<>|`${}]', value):
        return None
    return value


def patch_files(patch):
    if not isinstance(patch, str):
        return []
    return [path for raw in re.findall(r'^\*\*\* (?:Update File|Add File|Delete File|Move to): (.+)$', patch, re.M)
            if (path := safe_path(raw))]


def literal(value):
    try:
        if value.startswith('"'):
            return json.loads(value)
        if value.startswith('`'):
            return value[1:-1] if '${' not in value else ''
        return ast.literal_eval(value)
    except (ValueError, SyntaxError):
        return ''


def outside_literal(text, position):
    """排除命令或代码字符串中的写入示例，避免把读取、打印的文案当成真实调用。"""
    quote = None
    index = 0
    while index < position:
        char = text[index]
        if quote:
            if char in ('\\', '`') and quote != "'":
                index += 2
                continue
            if char == quote:
                if quote == "'" and index + 1 < position and text[index + 1] == "'":
                    index += 2
                    continue
                quote = None
        elif char in ('"', "'", '`'):
            quote = char
        index += 1
    return quote is None


def shell_files(command):
    """只识别显式写入目标；读取命令、变量路径和重定向推测均不作为编辑证据。"""
    result = []
    for match in re.finditer(r'\b(?:Set-Content|Add-Content|Out-File)\b\s+(?:(?:-LiteralPath|-Path|-FilePath)\s+)?([\'\"])(.*?)\1', command, re.I):
        if outside_literal(command, match.start()) and (path := safe_path(match[2])):
            result.append(path)
    # Python -c 脚本只解析 AST 中明确的 Path("文件").write_*，不执行脚本。
    for match in re.finditer(r'\bpython(?:\.exe)?\s+(?:-X\s+\w+\s+)?-c\s+([\'\"])(.*?)\1', command, re.S):
        if not outside_literal(command, match.start()):
            continue
        try:
            tree = ast.parse(match[2])
            paths = {}
            for node in ast.walk(tree):
                if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name) and node.value.func.id == 'Path' and node.value.args and isinstance(node.value.args[0], ast.Constant):
                    for target in node.targets:
                        if isinstance(target, ast.Name):
                            paths[target.id] = safe_path(node.value.args[0].value)
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in ('write_text', 'write_bytes'):
                    obj = node.func.value
                    path = paths.get(obj.id) if isinstance(obj, ast.Name) else None
                    if isinstance(obj, ast.Call) and isinstance(obj.func, ast.Name) and obj.func.id == 'Path' and obj.args and isinstance(obj.args[0], ast.Constant):
                        path = safe_path(obj.args[0].value)
                    if path:
                        result.append(path)
        except (SyntaxError, ValueError):
            pass
    return result


def editing_files(payload):
    name = str(payload.get('name', '')).split('.')[-1]
    raw = payload.get('input') or payload.get('arguments') or ''
    if not isinstance(raw, str) or len(raw) > 2 * 1024 * 1024:
        return []
    files = []
    if name == 'apply_patch':
        files = patch_files(raw)
    elif name in ('write_file', 'edit_file', 'exec_command'):
        try:
            args = json.loads(raw)
            files = shell_files(str(args.get('cmd', ''))) if name == 'exec_command' else [safe_path(args.get('path') or args.get('file_path'))]
        except (ValueError, AttributeError):
            pass
    elif name == 'exec':
        # 解析编排器内的字符串参数；不读取普通路径提及，也不执行 JS。
        quoted = r'("(?:\\.|[^"\\])*"|\x27(?:\\.|[^\x27\\])*\x27|`[^`]*`)'
        for match in re.finditer(r'\btools\.apply_patch\s*\(\s*' + quoted, raw, re.S):
            if outside_literal(raw, match.start()):
                files.extend(patch_files(literal(match[1])))
        for match in re.finditer(r'\btools\.exec_command\s*\(\s*\{\s*[\'\"]?cmd[\'\"]?\s*:\s*' + quoted, raw, re.S):
            if outside_literal(raw, match.start()):
                files.extend(shell_files(literal(match[1])))
    return list(dict.fromkeys(path for path in files if path))[:24]


def track_editing(state, record, moment):
    pending = state.setdefault('editingCalls', {})
    payload = record.get('payload', {})
    kind = payload.get('type')
    if record.get('type') == 'event_msg' and kind in ('task_started', 'task_complete', 'turn_aborted', 'task_failed', 'turn_failed'):
        pending.clear()
    if record.get('type') != 'response_item':
        return
    call_id = payload.get('call_id')
    if kind in ('function_call', 'custom_tool_call'):
        files = editing_files(payload)
        if files:
            state['lastEdit'] = {'files': files, 'startedAt': moment, 'tool': str(payload.get('name', ''))[:100]}
            # 无调用标识不能可靠关联返回，因此只显示最近编辑，不宣称正在编辑。
            if isinstance(call_id, str):
                if len(pending) >= 32:
                    pending.pop(next(iter(pending)))
                pending[call_id] = state['lastEdit']
    elif kind in ('function_call_output', 'custom_tool_call_output'):
        pending.pop(call_id, None)


def editing_snapshot(state, status):
    pending = list(state.get('editingCalls', {}).values()) if status == 'active' else []
    last = state.get('lastEdit')
    if not pending and not last:
        return None
    return {'files': list(dict.fromkeys(path for call in pending for path in call['files']))[:24] if pending else last['files'],
            'active': bool(pending), 'startedAt': min(call['startedAt'] for call in pending) if pending else last['startedAt']}
