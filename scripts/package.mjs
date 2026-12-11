import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import packager from '@electron/packager';
/** @author dengwei @date 2026-12-11 11:04:58 @desc 打包 Windows 桌面应用及品牌图标，按需编译安装程序。 */
const buildInstaller = process.argv.includes('--installer');
const iscc = buildInstaller && (process.env.ISCC_PATH || [
  process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs', 'Inno Setup 6', 'ISCC.exe'),
  process.env['ProgramFiles(x86)'] && join(process.env['ProgramFiles(x86)'], 'Inno Setup 6', 'ISCC.exe'),
].find(path => path && existsSync(path)) || 'ISCC.exe');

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
  icon: 'src/assets/images/board-app.ico',
  electronZipDir: process.env.ELECTRON_ZIP_DIR || zipFolder,
  overwrite: true, asar: true, prune: false,
  extraResource: ['backend', 'work/package/runtime', 'src/assets/images/board-app.png'],
  ignore: [/^\/src(?:\/|$)/, /^\/api(?:\/|$)/, /^\/electron(?:\/|$)/, /^\/scripts(?:\/|$)/, /^\/tests(?:\/|$)/, /^\/work(?:\/|$)/, /^\/runtime(?:\/|$)/, /^\/backend(?:\/|$)/, /^\/node_modules(?:\/|$)/, /^\/release(?:\/|$)/, /design-qa/, /\.log$/, /package-lock\.json/],
  win32metadata: { CompanyName: 'Local Tools', FileDescription: 'Codex 多智能体协作看板', ProductName: 'Codex 协作看板' }
});
const [appDirectory] = paths;
console.log('桌面程序：' + join(appDirectory, 'CodexCollabBoard.exe'));

if (buildInstaller) {
  const { version } = require('../package.json');
  // 安装包与桌面程序共用版本号和同一份已打包的运行时。
  const compiler = spawnSync(iscc, [
    `/DAppVersion=${version}`,
    `/DAppSource=${resolve(appDirectory)}`,
    `/O${resolve('release')}`,
    'scripts/windows-installer.iss',
  ], { stdio: 'inherit', windowsHide: true });
  if (compiler.error) throw new Error('无法启动 Inno Setup，请安装编译器或通过 ISCC_PATH 指定 ISCC.exe。', { cause: compiler.error });
  if (compiler.status !== 0) throw new Error('Windows 安装包编译失败');
}
