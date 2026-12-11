import {animate} from 'motion/mini';
import {onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 14:06:57 @desc 活动行和折叠消息复用纵向滚入滚出，明确动效开关生效，卸载释放动画。 */
export function useActivityRoll(enabled:Ref<boolean>){
 const controls=new Map<Element,ReturnType<typeof animate>>();
 function run(element:Element,done:()=>void,entering:boolean){
  controls.get(element)?.cancel();if(!enabled.value){done();return;}
  // 展开列表从顶部插入；折叠单行从底部滚入，旧消息向上退出。
  const entryOffset=element.classList.contains('activity-ticker')?34:-34;
  const control=animate(element as HTMLElement,{
   transform:entering?[`translateY(${entryOffset}px)`,'translateY(0px)']:['translateY(0px)','translateY(-34px)'],
   opacity:entering?[0,1]:[1,0]
  },{duration:entering?0.65:0.45,ease:[.22,1,.36,1]});
  controls.set(element,control);control.finished.then(()=>{if(controls.get(element)===control){control.cancel();controls.delete(element);done();}});
 }
 const enter=(element:Element,done:()=>void)=>run(element,done,true),leave=(element:Element,done:()=>void)=>run(element,done,false);
 const cancel=(element:Element)=>{controls.get(element)?.cancel();controls.delete(element);};
 onBeforeUnmount(()=>{controls.forEach(control=>control.cancel());controls.clear();});return {enter,leave,cancel};
}
