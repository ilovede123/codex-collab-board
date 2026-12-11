import {animate} from 'motion/mini';
import {ref,watch,nextTick,onBeforeUnmount,onMounted,type Ref} from 'vue';
import type {AgentExchange} from '../../api/types';
import {ufoFlightFrames} from './useUfoFlightFrames';
/** @author dengwei @date 2026-10-10 12:54:36 @desc 发射光点单次由小变大淡隐，接收光点由大变小消失；独立于球面呼吸和接收双拍。 */
export function useEnvelopeFlight(surface:Ref<HTMLElement|undefined>,envelope:Ref<HTMLElement|undefined>,exchange:Ref<AgentExchange|undefined>,mainId:Ref<string|undefined>,enabled:Ref<boolean>,point:Ref<HTMLElement|undefined>) {
  const path=ref(''),visible=ref(false),cycle=ref(0),caption=ref({x:0,y:0});
  const hotspot=ref<{x:number;y:number;kind:'launch'|'arrival'}>();
  let timer:ReturnType<typeof setTimeout>|undefined,control:ReturnType<typeof animate>|undefined,departure:ReturnType<typeof animate>|undefined,landing:ReturnType<typeof animate>|undefined,reception:ReturnType<typeof animate>|undefined,generation=0;
  function stop(){generation++;clearTimeout(timer);control?.cancel();departure?.cancel();landing?.cancel();reception?.cancel();visible.value=false;hotspot.value=undefined;path.value='';cycle.value=0;}
  function refresh(){
    stop();const event=exchange.value;
    if(!event || !enabled.value)return;
    if(document.hidden)return;
    const token=generation;
    const fly=async()=>{
      if(token!==generation)return;
      const host=surface.value;if(!host)return;
      const cards=Array.from(host.querySelectorAll<HTMLElement>('[data-agent-id]'));
      const main=cards.find(c=>c.dataset.agentId===mainId.value)?.querySelector<HTMLElement>('.agent-summary-avatar');
      const child=cards.find(c=>c.dataset.agentId===event.childId)?.querySelector<HTMLElement>('.agent-summary-avatar');
      if(!main || !child)return;
      if(child.closest<HTMLElement>('[data-orbit-child-id]')?.dataset.orbitMoving==='true') {timer=setTimeout(fly,80);return;}
      const sender=event.direction==='to-child'?main:child,receiver=event.direction==='to-child'?child:main;
      cycle.value++;
      const origin=host.getBoundingClientRect(),from=sender.getBoundingClientRect(),to=receiver.getBoundingClientRect();
      const x0=from.left+from.width/2-origin.left,y0=from.top+from.height/2-origin.top,x1=to.left+to.width/2-origin.left,y1=to.top+to.height/2-origin.top;
      hotspot.value={x:x0,y:y0,kind:'launch'};await nextTick();
      if(token!==generation || !point.value)return;
      departure=animate(point.value,{opacity:[0,.65,1,0],transform:['translate(-50%,-50%) scale(.15)','translate(-50%,-50%) scale(.55)','translate(-50%,-50%) scale(1.3)','translate(-50%,-50%) scale(1.3)']},{duration:.85,ease:'easeInOut'});
      await departure.finished;if(token!==generation)return;departure.cancel();hotspot.value=undefined;
      const cx=(x0+x1)/2,cy=Math.min(y0,y1)-Math.min(70,Math.abs(x1-x0)*.22+24);
      caption.value={x:(x0+x1)/2-40,y:(y0+y1)/2+18};
      path.value=`M ${x0} ${y0} Q ${cx} ${cy} ${x1} ${y1}`;visible.value=true;await nextTick();
      if(token!==generation || !envelope.value)return;
      const frames=ufoFlightFrames(x0,y0,cx,cy,x1,y1);
      control=animate(envelope.value,{transform:frames.map(f=>f.transform),opacity:frames.map(f=>f.opacity)},{duration:2.6,ease:'linear'});
      await control.finished;if(token!==generation)return;
      control.cancel();visible.value=false;path.value='';
      hotspot.value={x:x1,y:y1,kind:'arrival'};await nextTick();
      if(token!==generation || !point.value)return;
      landing=animate(point.value,{opacity:[1,.85,.55,0],transform:['translate(-50%,-50%) scale(1.3)','translate(-50%,-50%) scale(1)','translate(-50%,-50%) scale(.5)','translate(-50%,-50%) scale(.08)']},{duration:.75,ease:'easeOut'});
      const receiveGlow=receiver.querySelector<HTMLElement>('.planet-receive-glow');
      if(receiveGlow) {
        receiveGlow.dataset.receivePulse=String(cycle.value);
        reception=animate(receiveGlow,{opacity:[0,1,.35,.9,0],transform:['scale(.95)','scale(1.2)','scale(1.08)','scale(1.38)','scale(1.5)']},{duration:1.15,ease:'easeOut'});
      }
      await landing.finished;if(token!==generation)return;landing.cancel();hotspot.value=undefined;
      if(reception){await reception.finished;if(token!==generation)return;reception.cancel();}
      timer=setTimeout(fly,500);
    }
    timer=setTimeout(fly,1000);
  }
  watch([()=>exchange.value?.id,enabled],refresh,{immediate:true,flush:'post'});
  onMounted(()=>document.addEventListener('visibilitychange',refresh));
  onBeforeUnmount(()=>{stop();document.removeEventListener('visibilitychange',refresh);});
  return {path,visible,cycle,caption,hotspot};
}
