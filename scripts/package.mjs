import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import packager from '@electron/packager';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 使用项目 Electron 运行时生成可直接运行的 Windows 桌面目录。 */
await import('./build.mjs');
const python = spawnSync('python', ['scripts/bundle-python.py', 'work/package/runtime/python'], { stdio: 'inherit', windowsHide: true });
if (python.status !== 0) throw new Error('Python 运行时准备失败');
const require = createRequire(import.meta.url);
const electronVersion = require('electron/package.json').version;
const cache = join(process.env.LOCALAPPDATA, 'electron', 'Cache');
const archive = `electron-v${electronVersion}-win32-x64.zip`;
const zipFolder = existsSync(cache) ? readdirSync(cache).map(name => join(cache, name)).find(folder => existsSync(join(folder, archive))) : undefined;
const paths = await packager({
  dir: '.', out: 'release', name: 'CodexCollabBoard', executableName: 'CodexCollabBoard',
  platform: 'win32', arch: 'x64', electronVersion,
  electronZipDir: process.env.ELECTRON_ZIP_DIR || zipFolder,
  overwrite: true, asar: true, prune: false,
  extraResource: ['backend', 'work/package/runtime'],
  ignore: [/^\/src(?:\/|$)/, /^\/api(?:\/|$)/, /^\/electron(?:\/|$)/, /^\/scripts(?:\/|$)/, /^\/tests(?:\/|$)/, /^\/work(?:\/|$)/, /^\/runtime(?:\/|$)/, /^\/backend(?:\/|$)/, /^\/node_modules(?:\/|$)/, /^\/release(?:\/|$)/, /design-qa/, /\.log$/, /package-lock\.json/],
  win32metadata: { CompanyName: 'Local Tools', FileDescription: 'Codex 多智能体协作看板', ProductName: 'Codex 协作看板' }
});
console.log('桌面程序：' + paths.map(path => join(path, 'CodexCollabBoard.exe')).join('\n'));
