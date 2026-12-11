import {computed,onBeforeUnmount,ref,type ComputedRef} from 'vue';
import type {Task} from '../../api/types';
/** @author dengwei @date 2026-10-10 12:57:55 @desc 按真实活动类别显示智能体状态，过期记录回退运行，不将无证据的活动推断为思考或命令执行。 */
export function agentState(task:Task,collaborating:boolean,now:number) {
  if(task.status!=='active') return {key:'inactive',label:task.status==='attention'?'等待处理':task.status==='unknown'?'状态待确认':'本轮结束',hint:'没有正在进行的原生轮次'};
  if(collaborating) return {key:'collaborating',label:'协作中',hint:'主子智能体之间存在近期明确通信'};
  if(task.editing?.active) return {key:'editing',label:'写入文件',hint:'真实文件编辑活动正在进行'};
  const event=[...task.events].sort((a,b)=>b.time-a.time)[0];
  const phase=event && now-event.time<25?event.agentPhase:undefined;
  return phase==='thinking'?{key:'thinking',label:'思考中',hint:'收到原生思考活动记录'}:
    phase==='command'?{key:'command',label:'执行命令',hint:'最近记录为命令调用；返回后切换状态'}:
    phase==='summarizing'?{key:'summarizing',label:'编写摘要',hint:'最近记录为智能体文字输出'}:
    phase==='collaborating'?{key:'collaborating',label:'协作中',hint:'最近记录为协作工具调用'}:
    {key:'running',label:'正在运行',hint:'原生轮次活动中，具体状态尚无新证据'};
}
export function useAgentState(task:ComputedRef<Task>,collaborating:ComputedRef<boolean>) {
  const now=ref(Date.now()/1000),timer=setInterval(()=>{now.value=Date.now()/1000;},1000);
  onBeforeUnmount(()=>clearInterval(timer));
  return computed(()=>agentState(task.value,collaborating.value,now.value));
}
