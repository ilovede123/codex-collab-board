import {ref,onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 14:49:41 @desc 根据真实侧栏宽度裁出星空工作区，背景始终避开左侧面板。 */
export function useStarfield(surface:Ref<HTMLElement|undefined>){
  const left=ref('100%');
  let observer:ResizeObserver|undefined;
  function bounds(){
    const parent=surface.value?.parentElement;
    const sidebar=parent?.querySelector('.task-sidebar');
    if(parent && sidebar)left.value=Math.max(0,sidebar.getBoundingClientRect().right-parent.getBoundingClientRect().left)+'px';
  }
  onMounted(()=>{
    bounds();observer=new ResizeObserver(bounds);
    const parent=surface.value?.parentElement,sidebar=parent?.querySelector('.task-sidebar');
    if(parent)observer.observe(parent);if(sidebar)observer.observe(sidebar);
  });
  onBeforeUnmount(()=>observer?.disconnect());
  return left;
}
