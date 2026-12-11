import {computed,ref,watch,type ComputedRef} from 'vue';
import type {DecisionRecord,DecisionAnswer} from '../../api/types/decision';
import {answerDecision} from '../../api/modules/decisions';
/** @author dengwei @date 2026-10-13 16:23:19 @desc 按请求 ID 管理提醒与防重发，真实 UI 提交回执立即关闭提醒，保留原生记录状态。 */
export function useDecisionInbox(records:ComputedRef<DecisionRecord[]>,refresh?:()=>Promise<void>){
 const deferred=ref<string[]>([]),reminderDismissed=ref<string[]>([]),sending=ref(false),awaiting=ref<string[]>([]),error=ref('');
 const waitingMessage='已执行发送，正在等待 Codex 确认…';
 const pending=computed(()=>records.value.filter(record=>record.status==='pending'&&record.availability!=='historical'&&!reminderDismissed.value.includes(record.id)).sort((a,b)=>{
  const aNative=a.source==='codex-native',bNative=b.source==='codex-native';
  if(aNative!==bNative)return aNative?-1:1;
  return aNative?b.createdAt-a.createdAt:a.createdAt-b.createdAt;
 }));
 const current=computed(()=>pending.value.find(record=>!deferred.value.includes(record.id)));
 const submitting=computed(()=>sending.value||!!current.value&&awaiting.value.includes(current.value.id));
 watch(()=>pending.value.map(record=>record.id),ids=>{awaiting.value=awaiting.value.filter(id=>ids.includes(id));},{flush:'sync'});
 // 错误属于单个请求，切换题目或收到原生回答后不能带到下一张问答卡。
 watch(()=>current.value?.id,id=>{error.value=id&&awaiting.value.includes(id)?waitingMessage:'';},{flush:'sync'});
 function defer(){if(current.value&&!submitting.value)deferred.value=[...deferred.value,current.value.id];}
 function reopen(){deferred.value=[];error.value=current.value&&awaiting.value.includes(current.value.id)?waitingMessage:'';}
 async function submit(answers:DecisionAnswer[]){
  const prompt=current.value;if(!prompt||submitting.value)return;sending.value=true;error.value='';
  try{
   const ack=await answerDecision(prompt.id,answers);
   if(ack.id!==prompt.id)throw new Error('回答未确认');
   if(ack.accepted===false&&ack.pending===true){
    if(pending.value.some(record=>record.id===prompt.id))awaiting.value=[...new Set([...awaiting.value,prompt.id])];
    if(current.value?.id===prompt.id)error.value=waitingMessage;
    return;
   }
   if(!ack.accepted)throw new Error('回答未确认');reminderDismissed.value=[...reminderDismissed.value,prompt.id];
  }
  catch(failure){
   // 用户可能已在原生界面完成回答；先读取权威快照，避免保留已结束的问题卡。
   if(refresh){try{await refresh();}catch{/* 刷新失败仍保留当前请求和草稿。 */}}
   if(current.value?.id!==prompt.id)return;
   const reason=failure instanceof Error?failure.message:'';
   error.value=prompt.source==='codex-native'
    ?'原生回答尚未确认。'+(reason?reason+'。':'请在 Codex 打开对应原问题后重试。')+'当前答案已保留。'
    :'答案未提交成功，请重试；当前填写内容已保留。';
  }
  finally{sending.value=false;}
 }
 return {pending,current,submitting,error,defer,reopen,submit};
}
