"""author:dengwei; date:2026-09-30 17:18:26; desc:打包只读 SQLite 适配器需要的 Python 标准运行时，不复制第三方库或用户数据。"""
import shutil
import sys
import zipfile
from pathlib import Path


source, target = Path(sys.base_prefix), Path(sys.argv[1] if len(sys.argv) > 1 else 'runtime/python')
target.mkdir(parents=True, exist_ok=True)
version = f'{sys.version_info.major}{sys.version_info.minor}'
for name in ['python.exe', 'python3.dll', f'python{version}.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'LICENSE.txt']:
    if (source / name).exists():
        shutil.copy2(source / name, target / name)
shutil.copytree(source / 'DLLs', target / 'DLLs', dirs_exist_ok=True)
with zipfile.ZipFile(target / f'python{version}.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for path in (source / 'Lib').rglob('*.py'):
        relative = path.relative_to(source / 'Lib')
        if any(part in {'site-packages', '__pycache__', 'test', 'tests', 'idlelib', 'tkinter', 'turtledemo', 'ensurepip'} for part in relative.parts):
            continue
        archive.write(path, relative)
(target / f'python{version}._pth').write_text(f'python{version}.zip\nDLLs\n.\n../../backend\n', encoding='utf8')
print(f'已准备 Python {sys.version_info.major}.{sys.version_info.minor} 隔离运行时')
