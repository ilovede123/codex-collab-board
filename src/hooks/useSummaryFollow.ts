import {ref,watch,nextTick,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 13:46:21 @desc 跟随摘要文本与布局变化；用户上滚暂停，回到底部恢复，卸载释放观察器。 */
export function useSummaryFollow(element:Ref<HTMLElement|undefined>){
 const following=ref(true);let cleanup=()=>{};
 watch(element,async node=>{cleanup();if(!node)return;await nextTick();let frame=0,user=false;
 const bottom=()=>node.scrollHeight-node.clientHeight-node.scrollTop<=6;
 const sync=()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(following.value)node.scrollTop=node.scrollHeight;});};
 const scroll=()=>{if(bottom()){following.value=true;user=false;}else if(user)following.value=false;};
 const wheel=(event:WheelEvent)=>{user=true;if(event.deltaY<0)following.value=false;};
 const interact=()=>{user=true;};
 const key=(event:KeyboardEvent)=>{if(['ArrowUp','PageUp','Home'].includes(event.key)){user=true;following.value=false;}else if(['ArrowDown','PageDown','End'].includes(event.key))user=true;};
 const mutations=new MutationObserver(sync),resize=new ResizeObserver(sync);
 mutations.observe(node,{subtree:true,childList:true,characterData:true});resize.observe(node);
 node.addEventListener('scroll',scroll,{passive:true});node.addEventListener('wheel',wheel,{passive:true});node.addEventListener('pointerdown',interact);node.addEventListener('touchstart',interact,{passive:true});node.addEventListener('keydown',key);sync();
 cleanup=()=>{cancelAnimationFrame(frame);mutations.disconnect();resize.disconnect();node.removeEventListener('scroll',scroll);node.removeEventListener('wheel',wheel);node.removeEventListener('pointerdown',interact);node.removeEventListener('touchstart',interact);node.removeEventListener('keydown',key);};
 },{flush:'post'});onBeforeUnmount(()=>cleanup());return {following};
}
