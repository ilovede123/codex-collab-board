import { computed, onBeforeUnmount, ref, type ComputedRef } from 'vue';
import type { Task,AgentExchange } from '../../api/types';
import { useStableTasks } from './useStableTasks';
/** @author dengwei @date 2026-10-09 16:06:00 @desc 匹配明确且唯一的通信对象，拒绝无对象、歧义及过期事件。 */
export function collaborationPartner(primary:Task|undefined,agents:Task[],now:number) {
  return latestExchange(primary,agents,now)?.childId || '';
}
/** @author dengwei @date 2026-10-09 16:39:00 @desc 保留明确通信方向和事件身份，重复快照不产生虚假信封。 */
export function latestExchange(primary:Task|undefined,agents:Task[],now:number):AgentExchange|undefined {
  if(!primary || (primary.status && primary.status!=='active')) return undefined;
  function matches(target:string|undefined,task:Task) { return !!target && [task.id,task.agentPath,task.agentPath?.split('/').pop(),task.nickname,...(task.id===primary?.id?['/root']:[])].filter(Boolean).includes(target); }
  return agents.filter(task=>!task.status || task.status==='active').flatMap(task=>[
    ...primary.events.filter(e=>matches(e.collaborationTarget,task) && agents.filter(item=>matches(e.collaborationTarget,item)).length===1).map(e=>({id:primary.id+':'+e.id+':'+e.time,time:e.time,childId:task.id,direction:'to-child' as const})),
    ...task.events.filter(e=>matches(e.collaborationTarget,primary)).map(e=>({id:task.id+':'+e.id+':'+e.time,time:e.time,childId:task.id,direction:'to-main' as const}))
  ]).filter(item=>item.time>now-45 && item.time<=now+2).sort((a,b)=>b.time-a.time)[0];
}
/** @author dengwei @date 2026-10-09 15:59:46 @desc 只用可核实通信目标匹配主子协作，保留固定序号；近期协作对象靠近主卡，过期后回到固定顺序。 */
export function useAgentCollaboration(root:ComputedRef<Task|undefined>, agents:ComputedRef<Task[]>) {
  const now=ref(Date.now()/1000);
  const timer=setInterval(()=>{now.value=Date.now()/1000;},1000);
  onBeforeUnmount(()=>clearInterval(timer));
  const ordered=useStableTasks(computed(()=>[...agents.value].sort((a,b)=>a.id.localeCompare(b.id))));
  const partner=computed(()=>collaborationPartner(root.value,ordered.value,now.value));
  const exchange=computed(()=>latestExchange(root.value,ordered.value,now.value));
  const arranged=computed(()=>[...ordered.value].sort((a,b)=>Number(b.id===partner.value)-Number(a.id===partner.value)));
  return {ordered,arranged,partner,exchange};
}
