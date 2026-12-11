import {ref,watch,nextTick,onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 09:44:13 @desc 从真实主子节点的图标坐标生成协作关系曲线，布局变化后重新测量，清理观察器和动画帧。 */
export function useOrbitRelations(surface:Ref<HTMLElement|undefined>,ids:Ref<string[]>,mainId:Ref<string|undefined>){
  const paths=ref<{id:string;d:string}[]>([]);let observer:ResizeObserver|undefined,frame=0,timer:ReturnType<typeof setTimeout>|undefined;
  function measure(){const host=surface.value;if(!host)return;const origin=host.getBoundingClientRect(),nodes=Array.from(host.querySelectorAll<HTMLElement>('[data-agent-id]'));
    const main=nodes.find(el=>el.dataset.agentId===mainId.value)?.querySelector<HTMLElement>('.agent-summary-avatar');if(!main){paths.value=[];return;}
    const root=main.getBoundingClientRect(),x=root.left+root.width/2-origin.left,y=root.top+root.height/2-origin.top;
    paths.value=ids.value.flatMap(id=>{const avatar=nodes.find(el=>el.dataset.agentId===id)?.querySelector<HTMLElement>('.agent-summary-avatar');if(!avatar)return [];const box=avatar.getBoundingClientRect(),cx=box.left+box.width/2-origin.left,cy=box.top+box.height/2-origin.top;return [{id,d:`M ${x} ${y} Q ${cx} ${y+18} ${cx} ${cy}`}];});
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);clearTimeout(timer);timer=setTimeout(measure,1550);};
  watch([surface,ids,mainId],async()=>{await nextTick();observer?.disconnect();observer=new ResizeObserver(schedule);if(surface.value)observer.observe(surface.value);schedule();},{immediate:true,flush:'post'});
  onMounted(()=>window.addEventListener('resize',schedule));onBeforeUnmount(()=>{observer?.disconnect();cancelAnimationFrame(frame);clearTimeout(timer);window.removeEventListener('resize',schedule);});return paths;
}
