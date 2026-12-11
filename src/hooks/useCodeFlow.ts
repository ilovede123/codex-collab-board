import {animate} from 'motion/mini';
import {watch,nextTick,onMounted,onBeforeUnmount,ref,type Ref,type ComputedRef} from 'vue';
import type {Task} from '../../api/types';
/** @author dengwei @date 2026-10-10 11:49:27 @desc 真实编辑期间从头像下缘沿曲线持续输送多个二进制标记到对应文件，结束后清理动画。 */
export function useCodeFlow(surface:Ref<HTMLElement|undefined>,tasks:ComputedRef<Task[]>,enabled:ComputedRef<boolean>) {
  const routes=ref<{id:string;path:string;color?:string}[]>([]);
  let controls:ReturnType<typeof animate>[]=[],observer:ResizeObserver|undefined,timer:ReturnType<typeof setTimeout>|undefined,generation=0;
  function clear(){generation++;controls.forEach(control=>control.cancel());controls=[];routes.value=[];}
  async function refresh(){
    clear();const token=generation,host=surface.value;
    if(!host || !enabled.value || document.hidden)return;
    const origin=host.getBoundingClientRect();
    const points: {id:string;path:string;color?:string;frames:string[]}[]=[];
    for(const task of tasks.value.filter(task=>task.status==='active' && task.editing?.active)){
      const source=Array.from(host.querySelectorAll<HTMLElement>('[data-agent-id]')).find(card=>card.dataset.agentId===task.id);
      const target=Array.from(host.querySelectorAll<HTMLElement>('[data-edit-agent-id]')).find(card=>card.dataset.editAgentId===task.id);
      if(!source || !target)continue;
      const avatar=source.querySelector<HTMLElement>('.agent-summary-avatar');
      const a=avatar?.getBoundingClientRect().width?avatar.getBoundingClientRect():(source.querySelector('header') || source).getBoundingClientRect();
      const fileLevel=target.querySelector('.hologram-file-level');
      const b=(fileLevel || target.querySelector('.edit-file-list') || target).getBoundingClientRect();
      const x0=a.left+Math.min(a.width/2,30)-origin.left,y0=a.bottom-3-origin.top,x1=b.left+(fileLevel?b.width*.8:14)-origin.left,y1=b.top+b.height/2-origin.top;
      const cx=x0,cy=y1;
      points.push({id:task.id,color:source.style.getPropertyValue('--agent-color')||undefined,path:`M ${x0} ${y0} Q ${cx} ${cy} ${x1} ${y1}`,frames:Array.from({length:31},(_,i)=>{const t=i/30,u=1-t;return `translate(${u*u*x0+2*u*t*cx+t*t*x1-23}px,${u*u*y0+2*u*t*cy+t*t*y1-6}px)`;})});
    }
    routes.value=points.map(({id,path,color})=>({id,path,color}));await nextTick();
    if(token!==generation)return;
    points.forEach(point=>{
      const packets=Array.from(host.querySelectorAll<HTMLElement>('[data-code-packet]')).filter(el=>el.dataset.codePacket===point.id);
      const target=Array.from(host.querySelectorAll<HTMLElement>('[data-edit-agent-id]')).find(el=>el.dataset.editAgentId===point.id);
      packets.forEach((packet,index)=>controls.push(animate(packet,{transform:point.frames,opacity:[0,1,1,1,0]},{duration:1.65,delay:-index*.55,repeat:Infinity,ease:'linear'})));
      const pencil=target?.querySelector<SVGElement>('.edit-pencil');
      if(pencil)controls.push(animate(pencil,{transform:['translate(0px,0px)','translate(-4px,2px)','translate(0px,0px)']},{duration:.85,repeat:Infinity,ease:'easeInOut'}));
    });
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(refresh,1050);}
  watch([()=>tasks.value.map(task=>task.id+':'+task.status+':'+task.editing?.active+':'+task.editing?.files.join('|')).join(';'),enabled,surface],()=>{refresh();schedule();if(surface.value)observer?.observe(surface.value);},{flush:'post'});
  onMounted(()=>{refresh();observer=new ResizeObserver(schedule);if(surface.value)observer.observe(surface.value);document.addEventListener('visibilitychange',refresh);window.addEventListener('resize',schedule);});
  onBeforeUnmount(()=>{clear();clearTimeout(timer);observer?.disconnect();document.removeEventListener('visibilitychange',refresh);window.removeEventListener('resize',schedule);});
  return {routes};
}
