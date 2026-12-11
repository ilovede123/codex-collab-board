"""author:dengwei; date:2026-09-30 17:18:26; desc:隔离的只读采集进程，自动推送有变化的快照。"""
import hashlib
import json
import os
import sys
import time
from pathlib import Path
from reader import Reader


def run():
    sys.stdout.reconfigure(encoding='utf-8')
    home = Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex')
    reader, previous, last_send = Reader(home), '', 0
    while True:
        try:
            result = reader.snapshot()
        except Exception as error:
            result = {'tasks': [], 'codexTheme': reader.theme(), 'error': str(error)}
        fingerprint = hashlib.sha256(json.dumps(result, ensure_ascii=False).encode()).hexdigest()[:20]
        now = time.time()
        if fingerprint != previous or now - last_send >= 10:
            result.update({'revision': fingerprint, 'syncedAt': now})
            try:
                print(json.dumps(result, ensure_ascii=False), flush=True)
            except (BrokenPipeError, OSError):
                return
            previous, last_send = fingerprint, now
        time.sleep(0.75)


if __name__ == '__main__':
    run()
