<script setup lang="ts">
import {computed,ref,watch,onScopeDispose} from 'vue';
import {useBoard} from '../store/board';
import type {Task,AgentExchange} from '../../api/types';
import HologramAgentCard from './HologramAgentCard.vue';
import HologramProjectionLayer from './HologramProjectionLayer.vue';
import {useHologramSummaries} from '../hooks/useHologramSummaries';
import {useHologramProjection} from '../hooks/useHologramProjection';
import {useCardListMotion} from '../hooks/useCardListMotion';
import '../styles/hologram-workspace.css';
import OrbitAgentNode from './OrbitAgentNode.vue';
import CollaborationFlight from './CollaborationFlight.vue';
import CodeDataFlow from './CodeDataFlow.vue';
import {useOrbitRotation} from '../hooks/useOrbitRotation';
import {agentIdentity} from '../hooks/useAgentIdentity';
import {ORBIT,orbitArc,orbitPath} from '../hooks/useOrbitGeometry';
import {restingOrbitNodes} from '../hooks/useRestingOrbit';
import {useRestingOrbitMotion} from '../hooks/useRestingOrbitMotion';
import {useViewportOrbitHeight} from '../hooks/useViewportOrbitHeight';
/** @author dengwei @date 2026-10-14 12:12:05 @desc 摘要与拓扑分区，并按组件所有者登记实际全息屏和光束离场屏障。 */
const props=defineProps<{main?:Task;children:Task[];ordered:Task[];partner?:string;exchange?:AgentExchange;rich:boolean}>();
const reading=ref<HTMLElement>(),map=ref<HTMLElement>(),workspace=ref<HTMLElement>();
useViewportOrbitHeight(workspace);
const tasks=computed(()=>props.main?[props.main,...props.children]:props.children);
const holograms=useHologramSummaries(tasks);
// 当前屏幕及真实收拢过程统一登记；每个工作区独立所有者避免卸载误清其它屏障。
const board=useBoard(),presentationOwner=Symbol('摘要关闭屏障'),projectionBusy=ref(false);
let presentationDisposed=false;
watch(()=>holograms.screens.value.length>0||projectionBusy.value,busy=>{if(!presentationDisposed)board.setSummaryPresentation(presentationOwner,busy);},{immediate:true,flush:'sync'});
onScopeDispose(()=>{presentationDisposed=true;board.removeSummaryPresentation(presentationOwner);});
const cardMotion=useCardListMotion();
const {ready,routes}=useHologramProjection(workspace,computed(()=>holograms.screens.value),computed(()=>props.rich));
const resting=computed(()=>restingOrbitNodes(props.ordered));
useRestingOrbitMotion(map,resting,computed(()=>props.rich));
const identitySlot=(id:string)=>props.ordered.findIndex(task=>task.id===id);
useOrbitRotation(map,computed(()=>props.children.map(task=>task.id)),computed(()=>props.partner),computed(()=>props.rich));
</script>
<template>
<div ref="workspace" class="dual-orbit-workspace hologram-workspace" :class="{projecting:holograms.screens.value.length>0,'motion-opt-in':rich}">
  <section ref="reading" class="dual-orbit-reading" aria-label="智能体摘要阅读区">
    <TransitionGroup name="hologram-card" tag="div" class="hologram-card-stack" :css="rich" @before-leave="cardMotion.beforeLeave">
    <HologramAgentCard v-for="task in tasks" :key="task.id" :task="task" :primary="task.id===main?.id" :identity-slot="identitySlot(task.id)" :rich="rich" :collaborating="task.id===main?.id?!!partner:partner===task.id" :selected="holograms.screens.value.some(screen=>screen.taskId===task.id)" @select="holograms.replay"/>
    </TransitionGroup>
    <CodeDataFlow :surface="reading" :tasks="tasks" :enabled="rich"/>
  </section>
  <section class="dual-orbit-map" :class="{'orbit-motion':rich}" aria-label="当前智能体行星轨道">
    <div ref="map" class="dual-orbit-scene">
    <svg class="dual-orbit-rings" viewBox="0 0 750 700" aria-hidden="true">
      <path class="orbit-track-glow" :d="orbitPath()"/>
      <path class="orbit-single-track" :d="orbitPath()"/>
      <path class="orbit-inner-track solid" :d="orbitPath(0,Math.PI*2,.82)"/>
      <path class="orbit-inner-track dashed" :d="orbitPath(0,Math.PI*2,.64)"/>
      <path class="orbit-inner-track fine" :d="orbitPath(0,Math.PI*2,.46)"/>
      <path v-for="(task,index) in children" :key="task.id" class="orbit-color-trail" :data-orbit-trail-id="task.id" :class="{'orbit-trail-active':task.status==='active'}" :d="orbitArc(index)" :style="{'--trail-color':agentIdentity(task.id,false,identitySlot(task.id)).color}" pathLength="100"/>
    </svg>
    <section v-for="node in resting" :key="'resting-'+node.task.id" class="resting-orbit-unit" :data-resting-orbit-id="node.task.id" :data-resting-orbit-angle="node.angle" :style="{left:node.x+'%',top:node.y+'%','--resting-size':node.size+'px'}" aria-label="已结束智能体虚线轨道节点">
      <OrbitAgentNode :task="node.task" :slot="identitySlot(node.task.id)" :rich="false" :collaborating="false"/>
    </section>
    <section v-for="task in tasks" :key="task.id" class="dual-map-unit" :class="{lead:task.id===main?.id,'planet-focus':partner===task.id}" :data-layout-agent-id="task.id" :style="task.id===main?.id?{left:ORBIT.cx/750*100+'%',top:ORBIT.cy/700*100+'%'}:undefined" :data-position="task.id===main?.id?'sun':'satellite'" :data-orbit-child-id="task.id===main?.id?undefined:task.id">
      <OrbitAgentNode :task="task" :primary="task.id===main?.id" :slot="identitySlot(task.id)" :rich="rich" :collaborating="task.id===main?.id?!!partner:partner===task.id"/>
    </section>
    <CollaborationFlight :surface="map" :exchange="exchange" :main-id="main?.id" :enabled="rich"/>
    </div>
    <footer>{{children.length}} 个子智能体 · 协同推进当前任务<small>Codex Intelligent Agents</small></footer>
  </section>
  <HologramProjectionLayer :tasks="tasks" :screens="holograms.screens.value" :ready="ready" :routes="routes" :main-id="main?.id" :ordered="ordered" :rich="rich" @presentation="projectionBusy=$event" @close="holograms.close" @pin="holograms.pin" @typed="holograms.requestTyped" @reading="holograms.setReading"/>
</div>
</template>


