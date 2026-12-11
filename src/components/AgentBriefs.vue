<script setup lang="ts">
import { computed, ref } from 'vue';
import {useDashboardSettings} from '../store/dashboardPreferences';
import { useBoard } from '../store/board';
import {useConversationContext} from '../hooks/useConversationContext';
import { useAgentCollaboration } from '../hooks/useAgentCollaboration';
import { useBreathingPreference } from '../hooks/useBreathingPreference';
import SkeletonCard from './SkeletonCard.vue';
import AgentSummaryCard from './AgentSummaryCard.vue';
import { useCardMovement } from '../hooks/useCardMovement';
import CollaborationFlight from './CollaborationFlight.vue';
import AgentEditingCard from './AgentEditingCard.vue';
import OrbitRelations from './OrbitRelations.vue';
import CodeDataFlow from './CodeDataFlow.vue';
import DualOrbitWorkspace from './DualOrbitWorkspace.vue';
/** @author dengwei @date 2026-10-14 14:09:37 @desc 智能体与摘要读取固定会话上下文，整体退出期间保留旧会话身份与内容。 */
const board=useBoard(); const {root,agents}=useConversationContext();
const settings=useDashboardSettings();
const rich=useBreathingPreference();
const grid=ref<HTMLElement>(),surface=ref<HTMLElement>();
useCardMovement(grid,rich,'data-layout-agent-id',computed(()=>settings.layout==='orbit'));
const {ordered,arranged,partner,exchange}=useAgentCollaboration(computed(()=>root.value),computed(()=>agents.value));
const visible=computed(()=> (settings.layout!=='track'?ordered.value:arranged.value).filter(task=>!['completed','closed'].includes(task.status)));
const orbitalOrder=computed(()=>{const children=visible.value;const focus=children.findIndex(task=>task.id===partner.value);return focus<0?children:[...children.slice(focus+1),...children.slice(0,focus),children[focus]];});
function planetSlot(id:string){if(id===root.value?.id)return 'sun';if(partner.value && visible.value.some(task=>task.id===partner.value)){if(id===partner.value)return 'front';const index=orbitalOrder.value.filter(task=>task.id!==partner.value).findIndex(task=>task.id===id);return ['left','right'][index] || 'extra';}const index=orbitalOrder.value.findIndex(task=>task.id===id);return ['left','front','right'][index] || 'extra';}
const visibleIds=computed(()=>orbitalOrder.value.map(task=>task.id));
const editingTasks=computed(()=>root.value?[root.value,...visible.value]:visible.value);
</script>
<template>
<section class="agent-briefs" :class="{'motion-enabled':rich}" aria-label="当前任务智能体摘要">
  <header><div><h2>智能体最新摘要</h2><span>主智能体与 {{visible.length}} 个子智能体 · 持续同步</span></div><div class="agent-brief-actions"><button class="breathing-toggle" :aria-pressed="rich" @click="rich=!rich"><span :class="{enabled:rich}"/>{{rich?'柔和呼吸':'开启动效'}}</button></div></header>
  <div v-if="board.loading"><div class="agent-brief-grid"><SkeletonCard v-for="n in 4" :key="n" :lines="4"/></div><section class="agent-edit-workspace"><header><h2>文件编辑工作区</h2></header><div class="agent-edit-grid"><SkeletonCard v-for="n in 4" :key="n" :lines="2"/></div></section></div>
  <DualOrbitWorkspace v-else-if="settings.layout==='duplex'" :main="root" :children="visible" :ordered="ordered" :partner="partner" :exchange="exchange" :rich="rich"/><div v-else ref="surface" class="agent-flight-surface" :class="['agent-layout-'+settings.layout,{'planet-communicating':!!partner}]"><div ref="grid" class="agent-layout-grid" :class="{'single-agent':!visible.length}"><section v-for="(task,index) in editingTasks" :key="task.id" class="agent-layout-unit" :class="{lead:task.id===root?.id,'planet-focus':partner===task.id}" :data-layout-agent-id="task.id" :data-planet-slot="planetSlot(task.id)" :style="{'--unit-index':index}" ><AgentSummaryCard :task="task" :primary="task.id===root?.id" :identity-slot="ordered.findIndex(item=>item.id===task.id)" :rich="rich" :collaborating="task.id===root?.id?!!partner:partner===task.id"/><AgentEditingCard :task="task" :primary="task.id===root?.id" :identity-slot="ordered.findIndex(item=>item.id===task.id)" :rich="rich"/></section></div>
  <OrbitRelations v-if="settings.layout==='orbit'" :surface="surface" :ids="visibleIds" :main-id="root?.id" :partner="partner"/>
  <CodeDataFlow :surface="surface" :tasks="editingTasks" :enabled="rich"/>
  <CollaborationFlight :surface="surface" :exchange="exchange" :main-id="root?.id" :enabled="rich"/></div>
  <p v-if="!board.loading && !visible.length" class="no-agent-note">当前对话暂无活动子智能体，主智能体摘要持续同步。</p>
</section>
</template>


