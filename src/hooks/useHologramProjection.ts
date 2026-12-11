import {nextTick,onScopeDispose,ref,watch,type ComputedRef,type Ref} from 'vue';
import type {HologramSummary} from './useHologramSummaries';
/** @author dengwei @date 2026-10-12 14:02:49 @desc 依据真实卡片与屏幕位置计算独立引导线；延伸结束后再开启对应投影，并清理计时和尺寸监听。 */
export function useHologramProjection(surface:Ref<HTMLElement|undefined>,screens:ComputedRef<HologramSummary[]>,enabled:ComputedRef<boolean>){
  const ready=ref<string[]>([]),routes=ref<{id:string;path:string;sourceX:number;sourceY:number}[]>([]);
  const timers=new Map<string,ReturnType<typeof setTimeout>>();
  let observer:ResizeObserver|undefined,frame=0,disposed=false;
  function measure(){
    const host=surface.value;if(!host)return;
    const bounds=host.getBoundingClientRect();
    routes.value=screens.value.flatMap(screen=>{
      const source=Array.from(host.querySelectorAll<HTMLElement>('.hologram-agent-card')).find(node=>node.dataset.agentId===screen.taskId)?.querySelector('.hologram-source-port');
      const target=Array.from(host.querySelectorAll<HTMLElement>('[data-projection-slot]')).find(node=>node.dataset.projectionSlot===screen.taskId);
      if(!source||!target)return [];
      const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
      const x=a.left+a.width/2-bounds.left,y=a.top+a.height/2-bounds.top,tx=b.left+8-bounds.left,ty=b.top+28-bounds.top;
      return [{id:screen.taskId,sourceX:x,sourceY:y,path:`M ${x} ${y} L ${x+15} ${y} L ${tx-18} ${ty} L ${tx} ${ty}`}];
    });
  }
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);}
  watch([screens,enabled],async()=>{
    const ids=new Set(screens.value.map(screen=>screen.taskId));
    ready.value=ready.value.filter(id=>ids.has(id));
    for(const [id,timer] of timers)if(!ids.has(id)){clearTimeout(timer);timers.delete(id);}
    await nextTick();if(disposed)return;schedule();
    for(const id of ids){
      if(ready.value.includes(id))continue;
      if(!enabled.value){const timer=timers.get(id);if(timer)clearTimeout(timer);timers.delete(id);ready.value.push(id);}
      else if(!timers.has(id))timers.set(id,setTimeout(()=>{timers.delete(id);if(screens.value.some(screen=>screen.taskId===id))ready.value.push(id);},1000));
    }
  },{immediate:true});
  watch(surface,host=>{observer?.disconnect();if(host){observer=new ResizeObserver(schedule);observer.observe(host);schedule();}},{flush:'post'});
  window.addEventListener('resize',schedule);
  onScopeDispose(()=>{disposed=true;observer?.disconnect();cancelAnimationFrame(frame);timers.forEach(clearTimeout);window.removeEventListener('resize',schedule);});
  return {ready,routes};
}
