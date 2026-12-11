import { http } from '../request';
import type { Snapshot, ThemeSource } from '../types';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 同一接口适配桌面 IPC 和本机 SSE 预览。 */
export const getSnapshot = () => window.board ? window.board.snapshot() : http<Snapshot>('/api/snapshot');
export const reconnectCollector = () => window.board ? window.board.reconnect() : http<Snapshot>('/api/reconnect', { method: 'POST' });
export const setTaskKind = (threadId: string, kind: import('../types/plan').TaskKind) => window.board ? window.board.setTaskKind(threadId, kind) : http<Snapshot>('/api/task-kind', { method: 'POST', body: JSON.stringify({ threadId, kind }) });
export const openTaskRecovery = (threadId: string) => window.board ? window.board.openRecovery(threadId) : http<{ opened: boolean }>('/api/recovery', { method: 'POST', body: JSON.stringify({ threadId }) });
export const setThemeSource = (source: ThemeSource) => window.board ? window.board.setThemeSource(source) : http<Snapshot>('/api/theme', { method: 'POST', body: JSON.stringify({ source }) });
export function subscribeSnapshot(onSnapshot: (snapshot: Snapshot) => void, onConnection: (connected: boolean) => void): () => void {
  if (window.board) {
    onConnection(true);
    return window.board.onSnapshot(onSnapshot);
  }
  const events = new EventSource('/api/events');
  events.onopen = () => onConnection(true);
  events.onmessage = event => { try { onSnapshot(JSON.parse(event.data)); onConnection(true); } catch { onConnection(false); } };
  events.onerror = () => onConnection(false);
  return () => events.close();
}
