<script setup lang="ts">
import {computed,ref} from 'vue';
import type {Task} from '../../api/types';
import {agentIdentity} from '../hooks/useAgentIdentity';
import {displayName} from '../hooks/useTask';
import {useAgentState} from '../hooks/useAgentState';
import {useAgentBreathing} from '../hooks/useAgentBreathing';
import {useStateMotion} from '../hooks/useStateMotion';
import HologramAgentState from './HologramAgentState.vue';
import '../styles/hologram-agent-card.css';
import PlanetAvatar from './PlanetAvatar.vue';
import AgentSummaryHistory from './AgentSummaryHistory.vue';
import {useAgentSummaryHistory} from '../hooks/useAgentSummaryHistory';
/** @author dengwei @date 2026-10-10 15:28:39 @desc 球面普通呼吸采用慢速渐亮渐隐，信封接收脉冲由独立光晕控制，普通运行不呼吸。 */
const props=defineProps<{task:Task;primary?:boolean;slot:number;collaborating:boolean;rich:boolean}>();
const identity=computed(()=>agentIdentity(props.task.id,props.primary,props.slot));
const state=useAgentState(computed(()=>props.task),computed(()=>props.collaborating));
const halo=ref<HTMLElement>();
const surface=ref<HTMLElement>();
const historyOpen=ref(false);
const ended=computed(()=>['completed','closed'].includes(props.task.status));
const {history,fresh}=useAgentSummaryHistory(computed(()=>props.task));
const timeline=computed(()=>[...history.value].sort((a,b)=>a.time-b.time).map(item=>({...item,text:item.text||''})));
useStateMotion(surface,computed(()=>state.value.key),computed(()=>props.rich));
useAgentBreathing(halo,computed(()=>props.task.status==='active' && !['running','inactive'].includes(state.value.key)),computed(()=>props.rich),computed(()=>3.6),true);
</script>
<template><article ref="surface" class="orbit-map-node" :class="{primary,inactive:task.status!=='active','long-agent-name':displayName(task).length>16}" :data-agent-id="task.id" :style="{'--agent-color':identity.color}" :aria-label="(primary?'主智能体':displayName(task))+'轨道节点'"><component :is="ended?'button':'span'" class="agent-summary-avatar" :class="{'orbit-history-trigger':ended}" :data-history-trigger="ended?true:undefined" :aria-label="ended?'查看'+(primary?'主智能体':displayName(task))+'摘要历史':undefined" :aria-expanded="ended?historyOpen:undefined" @click="ended && (historyOpen=!historyOpen)"><span ref="halo" class="map-node-halo"><PlanetAvatar :agent-id="task.id" :primary="primary" :slot="slot"/></span><span class="planet-receive-glow"><PlanetAvatar :agent-id="task.id" :primary="primary" :slot="slot"/></span><PlanetAvatar :agent-id="task.id" :primary="primary" :slot="slot"/></component><div><h3 :title="displayName(task)">{{primary?'主智能体':'#'+String(slot+1).padStart(2,'0')+' '+displayName(task)}}</h3><p v-if="primary">统筹任务 · 协调资源 · 监控进度</p><HologramAgentState :state="state" :enabled="rich"/></div></article><AgentSummaryHistory v-if="historyOpen" orbit :name="primary?'主智能体':displayName(task)" :entries="timeline" :anchor="surface" :fresh="fresh" :color="identity.color" @close="historyOpen=false"/></template>







<style scoped>
.orbit-history-trigger{padding:0;border:0;background:none;color:inherit;cursor:pointer;font:inherit;}
.orbit-history-trigger:focus-visible{outline:2px solid #98cafa;outline-offset:6px;border-radius:50%;}
.orbit-history-trigger:hover{filter:brightness(1.18);}
</style>
