import {ref,onMounted,onBeforeUnmount} from 'vue';
/** @author dengwei @date 2026-10-10 16:27:44 @desc 前台可见性控制循环特效，后台暂停，避免长时间无意义渲染。 */
export function useProgressVisibility(){
  const visible=ref(!document.hidden);
  const refresh=()=>{visible.value=!document.hidden;};
  onMounted(()=>document.addEventListener('visibilitychange',refresh));
  onBeforeUnmount(()=>document.removeEventListener('visibilitychange',refresh));
  return visible;
}
