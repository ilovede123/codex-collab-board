import {onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 11:42:01 @desc 按轨道工作区实际顶部与浏览器可视高度分配一屏空间，标题换行与窗口变化时重新测量。 */
export function useViewportOrbitHeight(workspace:Ref<HTMLElement|undefined>) {
  let observer:ResizeObserver|undefined,frame=0;
  function measure() {
    const element=workspace.value;if(!element)return;
    const top=element.getBoundingClientRect().top;
    const panel=element.closest<HTMLElement>('.work-panel');
    const bottom=panel?parseFloat(getComputedStyle(panel).paddingBottom)||0:0;
    const height=Math.max(0,(window.visualViewport?.height ?? window.innerHeight)-top-bottom);
    const value=`${height}px`;
    if(element.style.getPropertyValue('--available-orbit-height')!==value)element.style.setProperty('--available-orbit-height',value);
  }
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);}
  onMounted(()=>{
    measure();observer=new ResizeObserver(schedule);
    const panel=workspace.value?.closest('.work-panel');
    if(panel){observer.observe(panel);const header=panel.querySelector('.dashboard-command');if(header)observer.observe(header);}
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
  });
  onBeforeUnmount(()=>{observer?.disconnect();cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);});
}
