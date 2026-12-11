import {computed,ref,onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-12 10:22:26 @desc 按轨道实际宽度保持灯点间距，灯数只影响刻度采样密度，不改变真实完成百分比及终点。 */
export function useConstellationTicks(surface:Ref<HTMLElement|undefined>,target:Ref<number|null>) {
  const width=ref(0);let observer:ResizeObserver|undefined;
  const intervals=computed(()=>Math.max(4,Math.min(32,Math.floor(width.value/18))));
  const ticks=computed(()=>Array.from({length:intervals.value+1},(_,index)=>index/intervals.value*100));
  const lastLit=computed(()=>Math.floor(Math.max(0,Math.min(100,target.value ?? 0))/100*intervals.value));
  const frontierStep=computed(()=>Math.max(0,Math.min(100,target.value ?? 0))/100*intervals.value);
  const flowDuration=computed(()=>Math.max(2.8,(lastLit.value+1)*.16+1.1));
  function measure(){width.value=surface.value?.clientWidth||0;}
  onMounted(()=>{observer=new ResizeObserver(measure);if(surface.value)observer.observe(surface.value);measure();});
  onBeforeUnmount(()=>observer?.disconnect());
  return {ticks,frontierStep,flowDuration};
}
