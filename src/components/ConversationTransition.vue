<script setup lang="ts">
import {computed,watch,onScopeDispose} from 'vue';
import {useBoard} from '../store/board';
import {useTextTransition} from '../hooks/useTextTransition';
/** @author dengwei @date 2026-10-14 13:55:20 @desc 旧会话退出后再呈现新会话，整个交接过程登记屏障，避免FIFO在空场阶段连续推进。 */
const props=defineProps<{conversationId:string;enabled:boolean}>();
const board=useBoard(),owner=Symbol('会话切换过渡');
const motion=useTextTransition(computed(()=>props.enabled),{leaveMs:220,enterMs:420,leaveOffset:-8,enterOffset:12});
watch(()=>props.conversationId,()=>board.setSummaryPresentation(owner,true),{flush:'sync'});
function leaving(element:Element){(element as HTMLElement).inert=true;board.setSummaryPresentation(owner,true);}
function entering(element:Element){(element as HTMLElement).inert=false;}
function cancel(element:Element){motion.cancel(element);if(element.getAttribute('data-conversation-id')===props.conversationId)(element as HTMLElement).inert=false;}
function entered(element:Element){
  // 快速连续切换时，旧会话迟到的进入回调不能释放新会话屏障。
  if(element.getAttribute('data-conversation-id')===props.conversationId)board.setSummaryPresentation(owner,false);
}
onScopeDispose(()=>board.removeSummaryPresentation(owner));
</script>
<template>
  <Transition mode="out-in" :css="false" @before-leave="leaving" @before-enter="entering" @enter="motion.enter" @leave="motion.leave" @after-enter="entered" @enter-cancelled="cancel" @leave-cancelled="cancel"><slot/></Transition>
</template>
