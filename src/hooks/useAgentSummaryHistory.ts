import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue';
import type { Task } from '../../api/types';
import { latestTaskSummary } from './useTaskFocus';
/** @author dengwei @date 2026-10-10 14:35:27 @desc 摘要内容变化后保留主题色30秒，历史去重并限制缓存数量，卸载时释放定时器。 */
export function useAgentSummaryHistory(task:ComputedRef<Task>) {
  const latest=computed(()=>latestTaskSummary(task.value));
  const memory=ref<ReturnType<typeof latestTaskSummary>[]>([]), changed=ref(false), fresh=ref(false);
  let timer:ReturnType<typeof setTimeout>|undefined, freshnessTimer:ReturnType<typeof setTimeout>|undefined;
  watch(()=>latest.value.text,(text,previous)=>{
    if(!text) return;
    clearTimeout(freshnessTimer);
    const elapsed=previous && text!==previous ? 0 : Math.max(0,Date.now()-latest.value.time*1000);
    fresh.value=elapsed<30000;
    if(fresh.value) freshnessTimer=setTimeout(()=>{fresh.value=false;},30000-elapsed);
    memory.value=[latest.value,...memory.value.filter(item=>item.text!==text && !(previous && text.startsWith(previous) && item.text===previous))].slice(0,30);
    if(previous && text!==previous) { changed.value=true;clearTimeout(timer);timer=setTimeout(()=>{changed.value=false;},16000); }
  },{immediate:true});
  const history=computed(()=>{
    const entries=[latest.value,...memory.value,...task.value.events.filter(e=>['progress','result'].includes(e.kind)).map(e=>({text:e.text,time:e.time,source:'任务动态'}))].sort((a,b)=>b.time-a.time);
    const seen=new Set<string>();return entries.filter(e=>e.text?.trim()&&!seen.has(e.text)&&!!seen.add(e.text));
  });
  onBeforeUnmount(()=>{clearTimeout(timer);clearTimeout(freshnessTimer);});
  return {latest,history,changed,fresh};
}
