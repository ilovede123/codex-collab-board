/** @author dengwei @date 2026-09-30 17:18:26 @desc 浏览器预览请求统一入口，桌面运行优先采用隔离 IPC。 */
export async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  if (!response.ok) {
    let detail='';
    try { const body:unknown=await response.json(); if(body&&typeof body==='object'&&'error' in body&&typeof body.error==='string')detail=body.error; } catch { /* 非 JSON 错误沿用连接状态提示。 */ }
    throw new Error(detail||`本机连接失败（${response.status}）`);
  }
  return response.json();
}
