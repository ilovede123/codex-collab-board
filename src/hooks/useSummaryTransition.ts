import {animate} from 'motion/mini';
import {onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-09 16:13:55 @desc 摘要正文淡入滑动与容器柔光联动，使用动画完成回调控制替换，避免系统全局 CSS 把过渡清除。 */
export function useSummaryTransition(enabled:Ref<boolean>,container:Ref<HTMLElement|undefined>) {
  const controls=new Set<ReturnType<typeof animate>>();
  function run(element:Element,enter:boolean,done:()=>void) {
    if(!enabled.value || document.hidden) {done();return;}
    const control=animate(element as HTMLElement,{opacity:enter?[0,1]:[1,0],transform:enter?['translateY(12px)','translateY(0px)']:['translateY(0px)','translateY(-8px)'],filter:enter?['blur(2px)','blur(0px)']:['blur(0px)','blur(2px)']},{duration:enter?.7:.35,ease:'easeInOut'});
    controls.add(control);
    control.finished.then(()=>{controls.delete(control);control.cancel();done();});
    if(enter && container.value) {
      const pulse=animate(container.value,{backgroundColor:['rgba(255,255,255,0.12)','rgba(255,255,255,0.02)'],boxShadow:['inset 0 0 0 1px currentColor','inset 0 0 0 0px transparent']},{duration:1.4,ease:'easeOut'});
      controls.add(pulse);pulse.finished.then(()=>{controls.delete(pulse);pulse.cancel();});
    }
  }
  onBeforeUnmount(()=>{controls.forEach(c=>c.cancel());controls.clear();});
  return {enter:(element:Element,done:()=>void)=>run(element,true,done),leave:(element:Element,done:()=>void)=>run(element,false,done)};
}
