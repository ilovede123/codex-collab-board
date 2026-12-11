import type {IncomingMessage,ServerResponse} from 'node:http';
import type {DecisionService} from './decisions';
/** @author dengwei @date 2026-10-12 17:08:00 @desc 问答接口统一处理请求大小、脚本鉴权和匹配 ACK，浏览器答案由已有本机来源校验保护。 */
export async function decisionRoute(request:IncomingMessage,response:ServerResponse,path:string,service:DecisionService,token:string,threads:()=>string[],notify:()=>void,native?:{pending:()=>unknown[];answer:(id:string,value:unknown)=>Promise<unknown>}){
 if(!path.startsWith('/api/decisions'))return false;
 const send=(status:number,value:unknown)=>response.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(value));
 try{
  const match=path.match(/^\/api\/decisions\/([a-zA-Z0-9-]{1,80})(\/answer)?$/);
  if((path==='/api/decisions'&&request.method==='POST') || (match&&!match[2])){
   if(request.headers.authorization!==`Bearer ${token}`){send(401,{error:'Unauthorized'});return true;}
  }
  if(path==='/api/decisions'&&request.method==='GET'){send(200,{decisions:native?native.pending():service.pending()});return true;}
  if(match&&!match[2]&&request.method==='GET'){send(200,service.get(match[1]));return true;}
  if(request.method!=='POST'){send(405,{error:'Method not allowed'});return true;}
  let body='';for await(const chunk of request){body+=chunk;if(Buffer.byteLength(body)>32768){send(413,{error:'询问内容过大'});return true;}}
  const value=JSON.parse(body);
  if(path==='/api/decisions'){send(200,service.create(value,threads()));notify();return true;}
  if(match?.[2]){send(200,native?await native.answer(match[1],value.answers):service.answer(match[1],value.answers));notify();return true;}
  send(404,{error:'Not found'});
 }catch(error){send(400,{error:(error as Error).message});}
 return true;
}
