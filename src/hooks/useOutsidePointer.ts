import {onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 14:44:29 @desc 捕获外部按下事件关闭浮层，内部操作不受影响，卸载时移除监听。 */
export function useOutsidePointer(surface:Ref<HTMLElement|undefined>,close:()=>void,trigger?:()=>Element|null|undefined){
  function pointer(event:PointerEvent){
    const path=event.composedPath(),button=trigger?.();
    // 开关按钮由自身的点击逻辑收起，避免捕获阶段关闭后又被点击重新打开。
    if(button && path.includes(button))return;
    if(surface.value && !path.includes(surface.value))close();
  }
  onMounted(()=>document.addEventListener('pointerdown',pointer,true));
  onBeforeUnmount(()=>document.removeEventListener('pointerdown',pointer,true));
}
