import {spawn} from 'node:child_process';
import type {DecisionRecord,DecisionAnswer} from '../../api/types/decision';
/** @author dengwei @date 2026-10-13 16:23:19 @desc 区分同 call 原生 UI 提交回执、跳过关闭与尚待确认的发送，不伪造后台回答。 */
export interface NativeDispatch {submitted:true;nativeCallId:string;nativeDismissed?:boolean;nativeUiSubmitted?:boolean}
export interface NativeAnswerFailure extends Error {nativeStage?:string;nativeCallId?:string;nativeDispatched?:boolean}
export function submitNativeAnswer(script:string,prompt:DecisionRecord,answers:DecisionAnswer[],threadTitle:string){
 return new Promise<NativeDispatch>((resolve,reject)=>{
  const child=spawn('python',['-X','utf8',script],{windowsHide:true,stdio:'pipe'});let output='';
  const timer=setTimeout(()=>{child.kill();reject(new Error('原生控件响应超时，请在 Codex 原问题中回答'));},15000);
  child.stdout.on('data',chunk=>{output+=String(chunk);if(output.length>32768)child.kill();});
  child.stderr.on('data',()=>{});
  child.once('error',()=>{clearTimeout(timer);reject(new Error('Python 原生控件桥不可用，请在 Codex 原问题中回答'));});
  child.once('close',()=>{clearTimeout(timer);try{
   const result=JSON.parse(output.trim());
   if(result.submitted===true&&result.nativeCallId===prompt.nativeCallId)resolve(result);
   else{
    const error=new Error(result.error||'请先在 Codex 打开该原生问题，再重试') as NativeAnswerFailure;
    if(result.nativeCallId===prompt.nativeCallId){
     error.nativeStage=result.stage;error.nativeCallId=result.nativeCallId;
     // 只认同请求执行过真实发送且尚待确认；普通焦点错误不能冒充发送成功。
     if(result.dispatched===true&&result.code==='dispatch_unconfirmed'&&result.stage==='post_dispatch')error.nativeDispatched=true;
    }
    reject(error);
   }
  }catch{reject(new Error('原生回答未确认，请在 Codex 原问题中回答'));}});
  child.stdin.end(JSON.stringify({nativeCallId:prompt.nativeCallId,kind:'question',threadTitle,prompt,answers}));
 });
}
