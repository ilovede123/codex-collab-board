import {ref,watch,type ComputedRef} from 'vue';
/** @author dengwei @date 2026-10-12 16:21:05 @desc 工作模块变更启动一圈光轨；普通摘要刷新和可见性变化不重复启动，关闭动效立即停止。 */
export function useMissionUpdateGlow(moduleKey:ComputedRef<string>,enabled:ComputedRef<boolean>,conversation:ComputedRef<string>){
  const playing=ref(false),revision=ref(0);
  let currentConversation='';
  watch([moduleKey,conversation],([key,id])=>{
    revision.value++;
    // 首次进入与切换对话只建立模块基线，不重播此前的工作光轨。
    if(currentConversation!==id){currentConversation=id;playing.value=false;return;}
    playing.value=!!key && enabled.value;
  },{immediate:true});
  watch(enabled,value=>{if(!value)playing.value=false;});
  function finish(event:AnimationEvent){
    if(event.animationName.startsWith('beacon-route') && (event.target as Element).classList.contains('beacon-core'))playing.value=false;
  }
  return {playing,revision,finish};
}
