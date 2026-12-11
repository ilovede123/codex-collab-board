import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { ActivityService } from './services/activity';
import { startPreview } from './services/preview';
/** @author dengwei @date 2026-12-11 11:04:58 @desc 管理桌面窗口、应用图标、隔离 IPC 及退出时的服务清理。 */
let window: BrowserWindow | null = null;
let service: ActivityService;
let preview: ReturnType<typeof startPreview>;
app.setName('Codex 协作看板');
// 本地看板无需 Chromium 后台网络服务，避免额外 HTTPS 请求。
app.commandLine.appendSwitch('disable-background-networking');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (!window || window.isDestroyed()) return; window.show(); if (window.isMinimized()) window.restore(); window.focus(); });
  app.whenReady().then(() => {
    service = new ActivityService();
    service.start();
    const renderer = join(app.getAppPath(), 'dist', 'renderer');
    const icon = app.isPackaged ? join(process.resourcesPath, 'board-app.png') : join(app.getAppPath(), 'src', 'assets', 'images', 'board-app.png');
    preview = startPreview(service, renderer);
    const trusted = (event: Electron.IpcMainInvokeEvent) => { if (event.sender !== window?.webContents) throw new Error('来源无效'); };
    ipcMain.handle('board:fullscreen:get', event => { trusted(event); return window?.isFullScreen() ?? false; });
    ipcMain.handle('board:fullscreen:set', (event, enabled) => {
      trusted(event);
      if (typeof enabled !== 'boolean') throw new Error('全屏参数无效');
      window?.setFullScreen(enabled);
    });
    ipcMain.handle('board:snapshot', event => { trusted(event); return service.snapshot(); });
    ipcMain.handle('board:decision-answer',(event,id,answers)=>{trusted(event);return service.answerDecision(id,answers);});
    ipcMain.handle('board:reconnect', event => { trusted(event); return service.reconnect(); });
    ipcMain.handle('board:task-kind', (event, threadId, kind) => { trusted(event); return service.setTaskKind(threadId, kind); });
    ipcMain.handle('board:recovery', (event, threadId) => { trusted(event); return service.openRecovery(threadId); });
    ipcMain.handle('board:theme', (event, source) => { trusted(event); return service.setThemeSource(source); });
    const createWindow = () => {
      window = new BrowserWindow({ width: 1488, height: 1058, minWidth: 1040, minHeight: 740, backgroundColor: '#0b0c10', title: 'Codex 协作看板', icon, autoHideMenuBar: true,
        webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
      // 摘要链接只允许用户点击打开 HTTP(S)，始终留在隔离的系统浏览器中。
      window.webContents.setWindowOpenHandler(({url}) => {
        if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
        return {action:'deny'};
      });
      window.webContents.on('will-navigate', event => event.preventDefault());
      // 在主进程处理 Esc，输入框或子组件拦截键盘事件时仍可退出全屏。
      window.webContents.on('before-input-event', (event, input) => {
        if (input.type === 'keyDown' && input.key === 'Escape' && window?.isFullScreen()) {
          event.preventDefault();
          window.setFullScreen(false);
        }
      });
      // Windows 切换事件触发时原生属性可能尚未刷新，使用事件本身的确定状态。
      window.on('enter-full-screen', () => window?.webContents.send('board:fullscreen:changed', true));
      window.on('leave-full-screen', () => window?.webContents.send('board:fullscreen:changed', false));
      // dev 使用本机 Vite 热更新；正式运行继续加载本地文件。
      const devUrl = process.env.BOARD_DEV_URL;
      if(!app.isPackaged && devUrl==='http://127.0.0.1:5173') window.loadURL(devUrl);
      else window.loadFile(join(renderer, 'index.html'));
      window.on('closed', () => { window = null; });
    };
    service.on('snapshot', snapshot => { if (window && !window.isDestroyed()) window.webContents.send('board:updated', snapshot); });
    createWindow();
    app.on('activate', () => { if (!window) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', () => { service?.stop(); preview?.stopSync(); preview?.close(); });
}
