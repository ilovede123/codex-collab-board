import { animate } from 'motion/mini';
import { onMounted, onBeforeUnmount, watch, type Ref } from 'vue';
/** @author dengwei @date 2026-10-09 15:37:45 @desc 为真实运行智能体提供持续柔和呼吸；静止文字，后台页面暂停，结束及卸载释放动画。 */
export function useAgentBreathing(element:Ref<HTMLElement|undefined>, active:Ref<boolean>, rich:Ref<boolean>, rhythm:Ref<number>, scale=true) {
  let control:{cancel:()=>void}|undefined;
  function stop() { control?.cancel(); control=undefined; if(element.value) { element.value.style.opacity=''; element.value.style.transform=''; } }
  function refresh() {
    stop();
    if (!active.value || !rich.value || document.hidden || !element.value) return;
    control=animate(element.value,scale?{opacity:[0.38,0.8,0.38],transform:['scale(0.96)','scale(1.08)','scale(0.96)']}:{opacity:[0.25,0.9,0.25]},{duration:rhythm.value,repeat:Infinity,ease:'easeInOut'});
  }
  onMounted(() => { refresh(); document.addEventListener('visibilitychange',refresh); });
  watch([active,rich,rhythm],refresh,{flush:'post'});
  onBeforeUnmount(() => { stop(); document.removeEventListener('visibilitychange',refresh); });
}
