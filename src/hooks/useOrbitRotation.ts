import {onMounted,onBeforeUpdate,onBeforeUnmount,watch,type Ref} from 'vue';
import {HOT_ANGLES,orbitPoint,forwardAngle,orbitPath} from './useOrbitGeometry';
/** @author dengwei @date 2026-10-10 11:32:30 @desc 固定身份沿连续轨道前进，重新激活从虚线轨道当前位置径向汇入，中断后保留角度与轨道比例。 */
export function useOrbitRotation(surface:Ref<HTMLElement|undefined>,ids:Ref<string[]>,partner:Ref<string|undefined>,enabled:Ref<boolean>) {
  const angles=new Map<string,number>(),diameters=new Map<string,number>();
  const scales=new Map<string,number>(),resting=new Map<string,{angle:number;size:number;scale:number}>();
  let frame=0,front='',mounted=false,rendered=new Set<string>();
  function rememberResting() {
    surface.value?.querySelectorAll<HTMLElement>('[data-resting-orbit-id]').forEach(element=>{
      const angle=Number(element.dataset.restingOrbitAngle);
      if(Number.isFinite(angle))resting.set(element.dataset.restingOrbitId!,{angle,size:element.getBoundingClientRect().width,scale:Number(element.dataset.restingOrbitScale)||.64});
    });
  }
  function reconcile() {
    if(!surface.value)return;
    cancelAnimationFrame(frame);
    const active=ids.value.slice(0,3);
    if(partner.value && active.includes(partner.value))front=partner.value;
    if(!active.includes(front))front=active[0] || '';
    const focus=active.indexOf(front),scene=surface.value;
    const moves=active.map((id,index)=>{
      const element=scene.querySelector<HTMLElement>(`[data-orbit-child-id="${CSS.escape(id)}"]`);
      if(!element)return undefined;
      const rank=(index-focus+active.length)%active.length,target=HOT_ANGLES[rank],previous=angles.get(id);
      const entering=mounted && !rendered.has(id),rest=entering?resting.get(id):undefined;
      const start=rest?.angle ?? previous ?? target-.45,end=previous===undefined && !rest?target:forwardAngle(start,target);
      const diameter=rank===0?(partner.value===id?138:124):rank===1?92:74;
      const initial=rest?.size ?? (entering?20:diameters.get(id) ?? diameter),initialScale=rest?.scale ?? scales.get(id) ?? 1;
      element.dataset.orbitRank=String(rank);element.dataset.motionKind=rest?'resting-orbit-entry':'orbit-path';
      const trail=scene.querySelector<SVGPathElement>(`[data-orbit-trail-id="${CSS.escape(id)}"]`);
      resting.delete(id);
      return {id,element,trail,start,end,initial,diameter,initialScale};
    }).filter((value):value is NonNullable<typeof value>=>!!value);
    rendered=new Set(active);
    const animate=mounted && enabled.value && !document.hidden;
    const started=performance.now();
    function tick(now:number) {
      const fraction=animate?Math.min(1,(now-started)/1800):1,ease=fraction*fraction*(3-2*fraction);
      for(const move of moves) {
        const angle=move.start+(move.end-move.start)*ease,scale=move.initialScale+(1-move.initialScale)*ease,point=orbitPoint(angle,scale),diameter=move.initial+(move.diameter-move.initial)*ease;
        angles.set(move.id,angle);diameters.set(move.id,diameter);scales.set(move.id,scale);
        move.element.style.left=`${point.x/750*100}%`;move.element.style.top=`${point.y/700*100}%`;
        move.element.style.setProperty('--planet-size',`${diameter}px`);
        move.element.style.setProperty('--orbit-x',`${point.x/750*100}cqw`);
        move.trail?.setAttribute('d',orbitPath(angle-.5,1));
        move.element.dataset.labelSide=point.x>590?'below':'right';
        move.element.dataset.orbitAngle=String(angle);move.element.dataset.orbitMoving=String(fraction<1);
        move.element.dataset.orbitScale=String(scale);
      }
      if(fraction<1)frame=requestAnimationFrame(tick);
    }
    tick(started);mounted=true;
  }
  onMounted(()=>{rememberResting();reconcile();});
  onBeforeUpdate(rememberResting);
  watch([()=>ids.value.join('\0'),partner,enabled],reconcile,{flush:'post'});
  onBeforeUnmount(()=>cancelAnimationFrame(frame));
}
