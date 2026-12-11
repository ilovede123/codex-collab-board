import {get} from 'node:http';
/** @author dengwei @date 2026-10-10 14:03:31 @desc API 代理前等待真实本地后端就绪，启动空窗返回可恢复503而不是连接拒绝。 */
export function probeBackend(url){return new Promise(resolve=>{const request=get(url,response=>{let body='';response.on('data',chunk=>{body+=chunk;if(body.length>8*1024*1024)request.destroy();});response.on('end',()=>{try{resolve(response.statusCode===200 && JSON.parse(body).app==='codex-collab-board');}catch{resolve(false);}});response.on('error',()=>resolve(false));});request.setTimeout(750,()=>request.destroy());request.on('error',()=>resolve(false));});}
export async function waitForBackend(url,timeout=10000){const deadline=Date.now()+timeout;do{if(await probeBackend(url))return true;if(Date.now()>=deadline)return false;await new Promise(resolve=>setTimeout(resolve,200));}while(Date.now()<deadline);return false;}
export function backendReadyPlugin(url='http://127.0.0.1:8766/api/snapshot',timeout=10000){
 let pending;
 return {name:'board-backend-ready',configureServer(server){server.middlewares.use(async(request,response,next)=>{
  if(!/^\/api\//.test(request.url||'')){next();return;}
  pending??=waitForBackend(url,timeout).finally(()=>{pending=undefined;});
  if(await pending){next();return;}
  response.writeHead(503,{'Content-Type':'application/json; charset=utf-8','Retry-After':'3'}).end(JSON.stringify({error:'本地采集服务尚未就绪，请稍后重试'}));
 });}};
}
