import {animate} from 'motion/mini';
import {onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 12:17:01 @desc 飞碟推进光效与透视粒子环绕，生命周期结束时取消所有局部动画。 */
export function useUfoMotion(surface:Ref<HTMLElement|undefined>) {
  const controls:ReturnType<typeof animate>[]=[];
  onMounted(()=>{
    const host=surface.value;if(!host)return;
    const body=host.querySelector<HTMLElement>('.ufo-metal-body'),glow=host.querySelector<HTMLElement>('.ufo-engine-glow');
    if(body)controls.push(animate(body,{transform:['rotate(-5deg)','rotate(5deg)','rotate(-5deg)']},{duration:1.7,repeat:Infinity,ease:'easeInOut'}));
    if(glow)controls.push(animate(glow,{opacity:[.45,.95,.45],transform:['scale(.85)','scale(1.2)','scale(.85)']},{duration:1.15,repeat:Infinity,ease:'easeInOut'}));
    host.querySelectorAll<HTMLElement>('.ufo-orbit-particle').forEach((particle,index)=>{
      const frames=Array.from({length:41},(_,i)=>{
        const angle=i/40*Math.PI*2+index/6*Math.PI*2,depth=(Math.sin(angle)+1)/2;
        return {transform:`translate(${32+Math.cos(angle)*35}px,${29+Math.sin(angle)*11}px) scale(${.5+depth*.8})`,opacity:.25+depth*.75};
      });
      controls.push(animate(particle,{transform:frames.map(f=>f.transform),opacity:frames.map(f=>f.opacity)},{duration:1.5,repeat:Infinity,ease:'linear'}));
    });
  });
  onBeforeUnmount(()=>controls.forEach(control=>control.cancel()));
}
