import {ref,watch,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 14:38:25 @desc 历史窗置于来源卡片右侧，普通卡顶部对齐，末卡底部对齐；可用空间不足时缩小窗口而不覆盖来源卡。 */
export function useSummaryHistoryPlacement(anchor:Ref<HTMLElement|undefined>,orbit?:Ref<boolean>){
 const position=ref({left:'0px',top:'0px',width:'420px',height:'600px'});let cleanup=()=>{};
 watch(anchor,node=>{
  cleanup();if(!node)return;
  const card=node.closest<HTMLElement>('.dual-brief-unit')||node;
  const container=card.parentElement;
  function place(){
   const rect=card.getBoundingClientRect();
   // 轨道节点可在视口左右两侧，优先选择不遮挡球体的一侧。
   if(orbit?.value){
    const width=Math.min(420,window.innerWidth-32),height=Math.min(600,window.innerHeight-72);
    const right=rect.right+12,left=rect.left-width-12;
    const x=right+width<=window.innerWidth-16?right:left>=16?left:Math.max(16,window.innerWidth-width-16);
    position.value={left:x+'px',top:Math.max(48,Math.min(rect.top,window.innerHeight-height-24))+'px',width:width+'px',height:height+'px'};return;
   }
   const cards=container?.querySelectorAll('.dual-brief-unit,.hologram-agent-card')||[];
   const last=cards.length>1&&cards[cards.length-1]===card;
   const left=rect.right+12,availableWidth=window.innerWidth-left-16;
   const topLimit=48,bottomLimit=window.innerHeight-24;
   const height=Math.max(0,Math.min(600,last?rect.bottom-topLimit:bottomLimit-rect.top));
   // 窄视口仍优先保留卡片右侧边界，不通过向左夹紧位置遮住智能体。
   position.value={left:left+'px',top:(last?rect.bottom-height:rect.top)+'px',width:Math.max(0,Math.min(420,availableWidth))+'px',height:height+'px'};
  }
  const observer=new ResizeObserver(place);observer.observe(card);
  if(container)observer.observe(container);
  const changes=new MutationObserver(place);if(container)changes.observe(container,{childList:true});
  window.addEventListener('resize',place);window.addEventListener('scroll',place,true);place();
  cleanup=()=>{observer.disconnect();changes.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};
 },{immediate:true,flush:'post'});
 onBeforeUnmount(()=>cleanup());return position;
}
