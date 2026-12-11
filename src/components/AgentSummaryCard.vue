<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Task } from '../../api/types';
import { useAgentSummaryHistory } from '../hooks/useAgentSummaryHistory';
import { agentIdentity } from '../hooks/useAgentIdentity';
import { useAgentBreathing } from '../hooks/useAgentBreathing';
import { displayName, clock, briefDate } from '../hooks/useTask';
import { executionLabel } from '../hooks/useActivity';
import { ArrowRight } from '../assets/images/icons';
import { useAgentState } from '../hooks/useAgentState';
import AgentStateIndicator from './AgentStateIndicator.vue';
import SummaryMarkdown from './SummaryMarkdown.vue';
import {useStateMotion} from '../hooks/useStateMotion';
import PlanetAvatar from './PlanetAvatar.vue';
import AgentSummaryHistory from './AgentSummaryHistory.vue';
import {useSummaryFollow} from '../hooks/useSummaryFollow';
/** @author dengwei @date 2026-10-10 15:28:39 @desc 摘要边界与内部滚动分层以保持阅读留白；普通运行不呼吸，历史独立灰白色，滚动跟随保留用户控制。 */
const props=defineProps<{task:Task;primary?:boolean;rich:boolean;identitySlot?:number;collaborating?:boolean;variant?:'duplex'}>();
const historyOpen=ref(false), halo=ref<HTMLElement>(), border=ref<HTMLElement>(),copy=ref<HTMLElement>(),surface=ref<HTMLElement>();
const identity=computed(()=>agentIdentity(props.task.id,props.primary,props.identitySlot));
const state=useAgentState(computed(()=>props.task),computed(()=>!!props.collaborating));
useStateMotion(surface,computed(()=>state.value.key),computed(()=>props.rich));
const {latest,history,changed,fresh}=useAgentSummaryHistory(computed(()=>props.task));
const timeline=computed(()=>[...history.value.filter(item=>item.text!==latest.value.text).sort((a,b)=>a.time-b.time),latest.value].map(item=>({...item,text:item.text||''})).filter(item=>item.text.trim()));
useSummaryFollow(copy);
const breathing=computed(()=>props.task.status==='active' && !['running','inactive'].includes(state.value.key));
useAgentBreathing(halo,breathing,computed(()=>props.rich),computed(()=>1.8));
useAgentBreathing(border,breathing,computed(()=>props.rich),computed(()=>1.8),false);
</script>
<template>
<article ref="surface" class="agent-summary-card" :data-agent-id="task.id" :data-state="state.key" :class="[task.status,{primary,collaborating,updated:changed,breathing,inactive:task.status!=='active'}]" :style="{'--agent-color':identity.color}" :aria-label="(primary?'主智能体':displayName(task))+'最新摘要'">
  <span ref="border" class="agent-card-border" aria-hidden="true"/>
  <header><span class="agent-summary-avatar"><span ref="halo" class="agent-avatar-halo"/><PlanetAvatar :agent-id="task.id" :primary="primary" :slot="identity.slot"/></span><div class="agent-heading"><h3><template v-if="variant==='duplex'"><template v-if="primary">最新摘要 · <span class="lead-heading-name">主智能体</span></template><template v-else>{{'#'+String((identitySlot??0)+1).padStart(2,'0')+' '+displayName(task)}}</template></template><template v-else>{{primary?'主智能体':displayName(task)}}<small class="agent-number">{{primary?'MAIN':'#'+String((identitySlot??0)+1).padStart(2,'0')}}</small></template></h3><AgentStateIndicator v-if="variant==='duplex'" :state="state" :enabled="rich"/><span v-if="variant!=='duplex'">{{primary?'任务统筹 · 主控':task.nickname || '子智能体'}} · {{executionLabel(task) || '状态待确认'}}</span></div><time v-if="variant==='duplex' && latest.time" class="brief-timestamp">{{briefDate(latest.time)}}</time><span v-else class="agent-state" :class="task.status" :title="executionLabel(task)"/></header>
  <AgentStateIndicator v-if="variant!=='duplex'" :state="state" :enabled="rich"/>
  <div class="agent-summary-copy" :class="{'summary-stale':!fresh}"><div ref="copy" class="agent-summary-scroll" tabindex="0" :aria-label="(primary?'主智能体':displayName(task))+'摘要滚动区'"><section v-for="(entry,index) in timeline" :key="index===timeline.length-1?'latest':entry.text" class="summary-stream-entry" :class="{'summary-stream-history':index<timeline.length-1}"><SummaryMarkdown :text="entry.text" :typing="rich && index===timeline.length-1"/></section></div></div>
  <AgentSummaryHistory v-if="historyOpen" :name="primary?'主智能体':displayName(task)" :entries="timeline" :anchor="surface" :fresh="fresh" :color="identity.color" @close="historyOpen=false"/>
  <div v-if="variant==='duplex'" class="dual-brief-tools"><slot name="editing"/><button class="agent-history-toggle" :aria-expanded="historyOpen" @click="historyOpen=!historyOpen">{{historyOpen?'收起历史':'查看历史'}}<ArrowRight class="icon tiny"/></button></div>
  <button v-else class="agent-history-toggle" :aria-expanded="historyOpen" @click="historyOpen=!historyOpen">{{historyOpen?'收起历史':'查看摘要历史'}} <span>{{Math.max(0,history.length-1)}}</span><ArrowRight class="icon tiny"/></button>
  <footer><span>{{latest.source}}</span><time v-if="latest.time">{{clock(latest.time)}}</time></footer>
</article>
</template>




