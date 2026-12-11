import { onBeforeUnmount, watch, type Ref } from 'vue';
/** @author dengwei @date 2026-10-14 13:55:20 @desc 标题与会话内容复用可取消过渡，可配置时长和位移；即时替换延后一微任务。 */
export function useTextTransition(enabled: Ref<boolean>, options: {enterMs?:number;leaveMs?:number;enterOffset?:number;leaveOffset?:number} = {}) {
  const controls = new Map<Element, {animation: Animation; finish: () => void}>();
  function run(element: Element, enter: boolean, done: () => void) {
    controls.get(element)?.animation.cancel();
    if (!enabled.value || document.hidden) { queueMicrotask(done); return; }
    const animation = element.animate({opacity:enter?[0,1]:[1,0],transform:enter?[`translateY(${options.enterOffset??5}px)`,'translateY(0)']:['translateY(0)',`translateY(${options.leaveOffset??-3}px)`]},{duration:enter?(options.enterMs??280):(options.leaveMs??140),easing:'ease-out'});
    const finish = () => { if(controls.get(element)?.animation!==animation)return; controls.delete(element); animation.cancel(); done(); };
    controls.set(element,{animation,finish});
    animation.finished.then(finish,finish);
  }
  const cancel = (element:Element) => { const control=controls.get(element); controls.delete(element); control?.animation.cancel(); };
  watch(enabled,value=>{if(!value)for(const {finish} of [...controls.values()])finish();});
  onBeforeUnmount(()=>{for(const element of [...controls.keys()])cancel(element);});
  return {enter:(element:Element,done:()=>void)=>run(element,true,done),leave:(element:Element,done:()=>void)=>run(element,false,done),cancel};
}
