import {ref,watch,onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 14:57:54 @desc 全屏边缘唤出工具栏，离开后延迟收起；键盘操作与工具栏弹窗期间保留可操作性。 */
export function useFullscreenChrome(fullScreen:Ref<boolean>,shell:Ref<HTMLElement|undefined>){
  const topVisible=ref(false),leftVisible=ref(false);
  let topTimer:ReturnType<typeof setTimeout>|undefined,leftTimer:ReturnType<typeof setTimeout>|undefined;
  function revealTop(){clearTimeout(topTimer);topTimer=undefined;topVisible.value=true;}
  function revealLeft(){clearTimeout(leftTimer);leftTimer=undefined;leftVisible.value=true;}
  function inside(element:Element|null,x:number,y:number){
    if(!element)return false;const rect=element.getBoundingClientRect();
    return x>=rect.left && x<=rect.right && y>=rect.top && y<=rect.bottom;
  }
  function keyboardInside(element:Element|null){
    return !!element?.contains(document.activeElement) && !!document.activeElement?.matches(':focus-visible');
  }
  function pointer(event:PointerEvent){
    if(!fullScreen.value || event.pointerType==='touch')return;
    const header=shell.value?.querySelector('.app-header')??null,sidebar=shell.value?.querySelector('.task-sidebar')??null;
    const modal=!!document.querySelector('dialog[open]');
    if(event.clientY<=8 || topVisible.value&&(inside(header,event.clientX,event.clientY)||keyboardInside(header)||modal))revealTop();
    else if(topVisible.value&&!topTimer)topTimer=setTimeout(()=>{topVisible.value=false;topTimer=undefined;},240);
    if(event.clientX<=8 || leftVisible.value&&(inside(sidebar,event.clientX,event.clientY)||keyboardInside(sidebar)))revealLeft();
    else if(leftVisible.value&&!leftTimer)leftTimer=setTimeout(()=>{leftVisible.value=false;leftTimer=undefined;},240);
  }
  watch(fullScreen,()=>{clearTimeout(topTimer);clearTimeout(leftTimer);topTimer=leftTimer=undefined;topVisible.value=leftVisible.value=false;});
  onMounted(()=>document.addEventListener('pointermove',pointer,{passive:true}));
  onBeforeUnmount(()=>{clearTimeout(topTimer);clearTimeout(leftTimer);document.removeEventListener('pointermove',pointer);});
  return {topVisible,leftVisible,revealTop,revealLeft};
}
