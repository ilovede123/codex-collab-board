import {onMounted,onBeforeUpdate,onBeforeUnmount,watch,type Ref} from 'vue';
import {orbitPoint,forwardAngle} from './useOrbitGeometry';
import type {restingOrbitNodes} from './useRestingOrbit';
/** @author dengwei @date 2026-10-10 12:12:10 @desc 结束节点从活动轨道连续滑入虚线圈，休眠节点沿轨道旋转腾位；中断保留实际位置。 */
export function useRestingOrbitMotion(surface:Ref<HTMLElement|undefined>,nodes:Ref<ReturnType<typeof restingOrbitNodes>>,enabled:Ref<boolean>) {
  type Position={angle:number;scale:number;size:number};
  const positions=new Map<string,Position>(),active=new Map<string,Position>();
  let frame=0,mounted=false;
  function captureActive() {
    surface.value?.querySelectorAll<HTMLElement>('[data-orbit-child-id]').forEach(element=>{
      const angle=Number(element.dataset.orbitAngle),scale=Number(element.dataset.orbitScale);
      if(Number.isFinite(angle))active.set(element.dataset.orbitChildId!,{angle,scale:Number.isFinite(scale)?scale:1,size:element.getBoundingClientRect().width});
    });
  }
  function reconcile() {
    const host=surface.value;if(!host)return;
    cancelAnimationFrame(frame);
    const moves=nodes.value.flatMap(node=>{
      const element=host.querySelector<HTMLElement>(`[data-resting-orbit-id="${CSS.escape(node.task.id)}"]`);
      if(!element)return [];
      const previous=positions.get(node.task.id),departing=previous?undefined:active.get(node.task.id);
      const start=previous || departing || {angle:node.angle,scale:.64,size:node.size};
      active.delete(node.task.id);
      return [{node,element,start,end:previous || departing?forwardAngle(start.angle,node.angle):node.angle,departing:!!departing}];
    });
    const animate=mounted && enabled.value && !document.hidden,started=performance.now();
    function tick(now:number) {
      const t=animate?Math.min(1,(now-started)/2400):1,ease=t*t*(3-2*t);
      for(const {node,element,start,end,departing} of moves) {
        const position={angle:start.angle+(end-start.angle)*ease,scale:start.scale+(.64-start.scale)*ease,size:start.size+(node.size-start.size)*ease};
        const point=orbitPoint(position.angle,position.scale);positions.set(node.task.id,position);
        element.style.left=`${point.x/750*100}%`;element.style.top=`${point.y/700*100}%`;
        element.style.setProperty('--resting-size',`${position.size}px`);
        element.dataset.restingOrbitAngle=String(position.angle);element.dataset.restingOrbitScale=String(position.scale);
        element.dataset.restingMoving=String(t<1);element.dataset.motionKind=departing?'orbit-docking':'resting-yield';
      }
      if(t<1)frame=requestAnimationFrame(tick);
    }
    for(const id of positions.keys())if(!nodes.value.some(node=>node.task.id===id))positions.delete(id);
    tick(started);mounted=true;
  }
  onBeforeUpdate(captureActive);
  onMounted(reconcile);
  watch([()=>nodes.value.map(node=>`${node.task.id}:${node.angle}:${node.size}`).join('|'),enabled],reconcile,{flush:'post'});
  onBeforeUnmount(()=>cancelAnimationFrame(frame));
}
