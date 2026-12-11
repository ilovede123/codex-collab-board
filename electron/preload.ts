import { contextBridge, ipcRenderer } from 'electron';
import type { BoardBridge, Snapshot } from '../api/types';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 只暴露看板专用方法，不暴露任意文件或 IPC 能力。 */
const bridge: BoardBridge = {
  answerDecision:(id,answers)=>ipcRenderer.invoke('board:decision-answer',id,answers),
  getFullScreen: () => ipcRenderer.invoke('board:fullscreen:get'),
  setFullScreen: enabled => ipcRenderer.invoke('board:fullscreen:set', enabled),
  onFullScreen: callback => {
    const handler = (_event: Electron.IpcRendererEvent, enabled: boolean) => callback(enabled);
    ipcRenderer.on('board:fullscreen:changed', handler);
    return () => ipcRenderer.removeListener('board:fullscreen:changed', handler);
  },
  openRecovery: threadId => ipcRenderer.invoke('board:recovery', threadId),
  setTaskKind: (threadId, kind) => ipcRenderer.invoke('board:task-kind', threadId, kind),
  reconnect: () => ipcRenderer.invoke('board:reconnect'),
  snapshot: () => ipcRenderer.invoke('board:snapshot'),
  setThemeSource: source => ipcRenderer.invoke('board:theme', source),
  onSnapshot: callback => {
    const handler = (_event: Electron.IpcRendererEvent, snapshot: Snapshot) => callback(snapshot);
    ipcRenderer.on('board:updated', handler);
    return () => ipcRenderer.removeListener('board:updated', handler);
  }
};
contextBridge.exposeInMainWorld('board', bridge);
