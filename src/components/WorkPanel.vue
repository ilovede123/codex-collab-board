<script setup lang="ts">
import {useBoard} from '../store/board';
import {computed,provide} from 'vue';
import {conversationContextKey} from '../hooks/useConversationContext';
import SkeletonCard from './SkeletonCard.vue';
import TaskFocus from './TaskFocus.vue';
import AgentBriefs from './AgentBriefs.vue';
/** @author dengwei @date 2026-10-14 13:55:20 @desc 会话内容整体过渡，并显示当前对话名称，帮助区分内容相近的任务。 */
const board=useBoard();
const props=defineProps<{conversationId:string}>();
provide(conversationContextKey,computed(()=>props.conversationId));
const root=computed(()=>board.tasks.find(task=>task.id===props.conversationId));
</script>
<template><main class="work-panel" :data-conversation-id="conversationId"><SkeletonCard v-if="board.loading" :lines="5"/><template v-else-if="root"><div class="conversation-context" aria-label="当前对话"><span>当前对话</span><strong :title="root.title">{{root.title}}</strong></div><TaskFocus/><AgentBriefs/></template><p v-else class="empty-panel">等待本机任务记录</p></main></template>
<style scoped>
.conversation-context {display:flex;align-items:center;gap:10px;min-width:0;margin-bottom:12px;padding-left:10px;border-left:2px solid var(--accent);font-size:13px;}
.conversation-context span {flex-shrink:0;color:var(--muted);font-size:11px;}
.conversation-context strong {overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--foreground);}
</style>
