import { createServer, type ServerResponse } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname, join } from 'node:path';
import type { ActivityService } from './activity';
import { BoardSyncSession } from './sync';
import {decisionRoute} from './decisionRoutes';
/** @author dengwei @date 2026-10-10 16:10:00 @desc 本机预览服务共用桌面数据，监听后发布同步开启租约并提供状态接口，拒绝外部来源。 */
export function startPreview(service: ActivityService, root: string, port = 8766) {
  const clients = new Set<ServerResponse>();
  const sync = port===8766 ? new BoardSyncSession(service.progress.directory) : undefined;
  const server = createServer(async (request, response) => {
    const host = request.headers.host || '';
    const origin = request.headers.origin;
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host) || (origin && origin !== `http://${host}`)) {
      response.writeHead(403).end('Forbidden'); return;
    }
    const path = new URL(request.url || '/', `http://${host}`).pathname;
    if(await decisionRoute(request,response,path,service.decisions,service.progress.token,()=>service.snapshot().tasks.map(task=>task.id),service.notify,{pending:()=>service.snapshot().decisions||[],answer:(id,value)=>service.answerDecision(id,value)}))return;
    if (path === '/api/sync-status' && request.method === 'GET') {
      response.writeHead(sync?200:503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(sync?.status() || {enabled:false})); return;
    }
    if (path === '/api/recovery' && request.method === 'POST') {
      let body = ''; for await (const chunk of request) { body += chunk; if (body.length > 1024) { response.writeHead(413).end(); return; } }
      try { const result = await service.openRecovery(JSON.parse(body).threadId); response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result)); }
      catch (error) { response.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: (error as Error).message })); } return;
    }
    if (path === '/api/task-kind' && request.method === 'POST') {
      let body = ''; for await (const chunk of request) { body += chunk; if (body.length > 1024) { response.writeHead(413).end(); return; } }
      try { const value = JSON.parse(body); const result = service.setTaskKind(value.threadId, value.kind); response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result)); }
      catch { response.writeHead(400).end('Invalid task kind'); } return;
    }
    if (path === '/api/plans' && request.method === 'POST') {
      if (request.headers.authorization !== `Bearer ${service.progress.token}`) { response.writeHead(401).end('Unauthorized'); return; }
      let body = '';
      for await (const chunk of request) { body += chunk; if (Buffer.byteLength(body) > 4096) { response.writeHead(413).end(); return; } }
      try { const value = JSON.parse(body); const result = service.plans.register(value.threadId, value.file, service.snapshot().tasks); service.notify(); response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result)); }
      catch (error) { response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: (error as Error).message, code:'invalid_plan',retryable:false })); }
      return;
    }
    if (path === '/api/progress' && request.method === 'POST') {
      if (request.headers.authorization !== `Bearer ${service.progress.token}`) { response.writeHead(401).end('Unauthorized'); return; }
      let body = '';
      for await (const chunk of request) { body += chunk; if (Buffer.byteLength(body) > 16384) { response.writeHead(413).end(); return; } }
      try { const result = JSON.stringify(service.report(JSON.parse(body))); response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(result); }
      catch (error) { response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: (error as Error).message,code:(error as any).code || 'invalid_report',retryable:(error as any).retryable===true })); }
      return;
    }
    if (path === '/api/reconnect' && request.method === 'POST') {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(service.reconnect())); return;
    }
    if (path === '/api/events' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      response.write(`data: ${JSON.stringify(service.snapshot())}\n\n`);
      clients.add(response);
      request.on('close', () => clients.delete(response));
      return;
    }
    if (path === '/api/snapshot' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(service.snapshot())); return;
    }
    if (path === '/api/theme' && request.method === 'POST') {
      let text = '';
      for await (const chunk of request) { text += chunk; if (text.length > 1024) { response.writeHead(413).end(); return; } }
      try {
        const result = service.setThemeSource(JSON.parse(text).source);
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result));
      } catch { response.writeHead(400).end('Invalid theme source'); }
      return;
    }
    if (request.method !== 'GET') { response.writeHead(405).end(); return; }
    const file = resolve(root, path === '/' ? 'index.html' : '.' + path);
    if (!file.startsWith(resolve(root) + '\\') && !file.startsWith(resolve(root) + '/')) { response.writeHead(403).end(); return; }
    if (!existsSync(file)) { response.writeHead(404).end('Not Found'); return; }
    const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
    response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'" });
    response.end(readFileSync(file));
  });
  server.once('listening',()=>sync?.start());
  server.once('close',()=>sync?.stop());
  const push = (snapshot: unknown) => { for (const client of clients) client.write(`data: ${JSON.stringify(snapshot)}\n\n`); };
  service.on('snapshot', push);
  server.on('close', () => { service.off('snapshot', push); clients.forEach(client => client.end()); });
  server.on('error', error => console.error('本机预览服务启动失败：', error.message));
  server.listen(port, '127.0.0.1');
  return Object.assign(server,{stopSync:()=>{sync?.stop();clients.forEach(client=>client.end());}});
}
