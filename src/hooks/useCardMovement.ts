import {restingAgentPosition} from './useRestingDock';
import {animate} from 'motion/mini';
import {onBeforeUpdate,onUpdated,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 09:20:11 @desc 手动 FLIP 保持卡片换位连续，使用原生 Motion 动画避开全局 CSS transition:none，固定卡片身份。 */
export function useCardMovement(grid:Ref<HTMLElement|undefined>,enabled:Ref<boolean>,attribute='data-agent-id',orbit?:Ref<boolean>) {
  let previous=new Map<string,{left:number;top:number;scale:number}>();
  const dock=new Map<string,{left:number;top:number}>();
  const destinations=new WeakMap<HTMLElement,string>();
  const sizes=new Map<HTMLElement,ReturnType<typeof animate>>(),sizeTargets=new WeakMap<HTMLElement,number>();
  const controls=new Map<HTMLElement,ReturnType<typeof animate>>();
  onBeforeUpdate(()=>{
    previous=new Map();
    document.querySelectorAll<HTMLElement>('[data-resting-agent-id]').forEach(element=>{const rect=element.getBoundingClientRect();dock.set(element.dataset.restingAgentId!,{left:rect.left,top:rect.top});});
    grid.value?.querySelectorAll<HTMLElement>(`[${attribute}]`).forEach(element=>{const rect=element.getBoundingClientRect();const card=element.querySelector<HTMLElement>('.agent-summary-card, .orbit-map-node');previous.set(element.getAttribute(attribute)!,{left:rect.left,top:rect.top,scale:card?parseFloat(getComputedStyle(card).scale)||1:1});});
  });
  onUpdated(()=>{
    grid.value?.querySelectorAll<HTMLElement>(`[${attribute}]`).forEach(element=>{
      const id=element.getAttribute(attribute)!;
      const before=previous.get(id) || (orbit?.value?dock.get(id) || restingAgentPosition(id):undefined);
      if(!before) return;
      const card=element.querySelector<HTMLElement>('.agent-summary-card, .orbit-map-node');
      if(card && orbit?.value){const target=parseFloat(getComputedStyle(card).getPropertyValue('--planet-scale')) || 1;const old=previous.get(id)?.scale || 1;
        if(sizeTargets.get(card)!==target){sizes.get(card)?.cancel();sizeTargets.set(card,target);if(enabled.value && Math.abs(old-target)>.001){const size=animate(card,{scale:[old,target]},{duration:.9,ease:[.22,1,.36,1]});sizes.set(card,size);size.finished.then(()=>{if(sizes.get(card)===size){size.cancel();sizes.delete(card);}});}}
      }
      const existing=controls.get(element),destination=`${element.offsetLeft}:${element.offsetTop}`;
      if(enabled.value && existing && destinations.get(element)===destination)return;
      existing?.cancel();controls.delete(element);destinations.set(element,destination);
      const after=element.getBoundingClientRect(),x=before.left-after.left,y=before.top-after.top;
      if(!enabled.value || (Math.abs(x)<1 && Math.abs(y)<1)) return;
      const transforms=orbit?.value?Array.from({length:25},(_,i)=>{const t=i/24,u=1-t,arc=Math.sin(t*Math.PI)*Math.min(140,Math.hypot(x,y)*.25);return `translate(${x*u+arc}px,${y*u-arc}px)`;}):[`translate(${x}px,${y}px)`,'translate(0px,0px)'];
      element.dataset.motionKind=previous.has(id)?'orbit':'reactivation';
      const control=animate(element,{transform:transforms},{duration:orbit?.value?1.4:.95,ease:[.22,1,.36,1]});
      controls.set(element,control);control.finished.then(()=>{if(controls.get(element)===control){control.cancel();controls.delete(element);}});
    });
  });
  onBeforeUnmount(()=>{controls.forEach(control=>control.cancel());controls.clear();sizes.forEach(control=>control.cancel());sizes.clear();});
}

