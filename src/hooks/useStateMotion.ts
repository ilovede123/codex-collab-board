import {animate} from 'motion/mini';
import {onMounted,onBeforeUnmount,watch,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 13:00:08 @desc 四态采用不同局部动作，统一中性色，正文与机器人保持稳定；卸载和隐藏释放动画。 */
export function useStateMotion(element:Ref<HTMLElement|undefined>,state:Ref<string>,enabled:Ref<boolean>) {
  let controls:ReturnType<typeof animate>[]=[];
  function refresh() {
    controls.forEach(c=>c.cancel());controls=[];
    if(!enabled.value || !element.value || document.hidden)return;
    const run=(selector:string,keyframes:Parameters<typeof animate>[1],duration:number,stagger=0)=>{
      element.value!.querySelectorAll<HTMLElement>(selector).forEach((mark,index)=>{
        controls.push(animate(mark,keyframes,{duration,delay:index*stagger,repeat:Infinity,ease:state.value==='running'?'linear':'easeInOut'}));
      });
    };
    if(state.value==='running') {
      run('.gear-large',{transform:['rotate(0deg)','rotate(360deg)']},2.4);
      run('.gear-small',{transform:['rotate(0deg)','rotate(-360deg)']},1.6);
    }
    // 思考粒子头部由 CSS 三维旋转驱动，不叠加闪烁。
    if(state.value==='thinking')run('.thinking-dot',{opacity:[.25,1,.25],transform:['translateY(0px)','translateY(-4px)','translateY(0px)']},1.5,.18);
    if(state.value==='collaborating')run('.collaboration-packet',{transform:['translateX(0px)','translateX(20px)','translateX(0px)'],opacity:[.35,1,.35]},2);
    if(state.value==='command') {
      run('.command-cursor',{opacity:[0,1,0]},.9);
      run('.command-bar',{opacity:[.15,1,.15]},1.8,.22);
    }
    if(['summarizing','editing'].includes(state.value)) {
      run('.writing-line',{strokeDashoffset:['24px','0px','0px'],opacity:[.25,1,.25]},2.4,.23);
      run('.writing-pen',{transform:['translate(0px,0px)','translate(7px,0px)','translate(0px,0px)']},2.4);
    }
  }
  onMounted(()=>{refresh();document.addEventListener('visibilitychange',refresh);});
  watch([state,enabled],refresh,{flush:'post'});
  onBeforeUnmount(()=>{controls.forEach(c=>c.cancel());document.removeEventListener('visibilitychange',refresh);});
}
