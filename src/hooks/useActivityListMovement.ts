import {animate} from 'motion/mini';
import {nextTick,onBeforeUnmount,watch,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 14:11:24 @desc 等待活动过渡组完成 DOM 排序后按旧位置平滑移位，连续更新从当前动画位置接续。 */
export function useActivityListMovement(container:Ref<HTMLElement|undefined>,keys:Ref<string[]>,enabled:Ref<boolean>){
 const controls=new Map<HTMLElement,ReturnType<typeof animate>>();let revision=0;
 watch(keys,async()=>{
  const current=++revision;
  const previous=new Map<string,number>();
  container.value?.querySelectorAll<HTMLElement>('[data-activity-id]').forEach(element=>previous.set(element.dataset.activityId!,element.getBoundingClientRect().top));
  await nextTick();if(current!==revision)return;
  container.value?.querySelectorAll<HTMLElement>('[data-activity-id]').forEach(element=>{
   const before=previous.get(element.dataset.activityId!);if(before===undefined)return;
   controls.get(element)?.cancel();controls.delete(element);
   const offset=before-element.getBoundingClientRect().top;
   if(!enabled.value||Math.abs(offset)<1)return;
   const control=animate(element,{transform:[`translateY(${offset}px)`,'translateY(0px)']},{duration:.75,ease:[.22,1,.36,1]});
   controls.set(element,control);control.finished.then(()=>{if(controls.get(element)===control){control.cancel();controls.delete(element);}});
  });
 },{flush:'pre'});
 onBeforeUnmount(()=>{revision++;controls.forEach(control=>control.cancel());controls.clear();});
}
