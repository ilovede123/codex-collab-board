import { animate } from 'motion/mini';
import { onMounted,onBeforeUnmount,watch,type Ref } from 'vue';
/** @author dengwei @date 2026-10-09 16:13:55 @desc 使用原生动画持续推进 SVG 圆周轨迹；只动画当前节点，后台和卸载取消。 */
export function useNodeOrbit(arc:Ref<SVGElement|undefined>,active:Ref<boolean>,enabled:Ref<boolean>) {
  let control:ReturnType<typeof animate>|undefined;
  function refresh() {
    control?.cancel();control=undefined;
    if(active.value && enabled.value && arc.value && !document.hidden) control=animate(arc.value,{strokeDashoffset:['0px','-100px']},{duration:1.9,repeat:Infinity,ease:'linear'});
  }
  onMounted(()=>{refresh();document.addEventListener('visibilitychange',refresh);});
  watch([active,enabled],refresh,{flush:'post'});
  onBeforeUnmount(()=>{control?.cancel();document.removeEventListener('visibilitychange',refresh);});
}
