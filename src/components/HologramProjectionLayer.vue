<script setup lang="ts">
import {computed,watch,ref} from 'vue';
import type {Task} from '../../api/types';
import type {HologramSummary} from '../hooks/useHologramSummaries';
import {agentIdentity} from '../hooks/useAgentIdentity';
import HologramSummaryScreen from './HologramSummaryScreen.vue';
import {useProjectionBeamMotion} from '../hooks/useProjectionBeamMotion';
import {useHologramPresentation} from '../hooks/useHologramPresentation';
/** @author dengwei @date 2026-10-14 12:12:05 @desc 转发呈现版本回执，屏幕与光束真实离场完成后才释放轮播屏障。 */
const props=defineProps<{tasks:Task[];screens:HologramSummary[];ready:string[];routes:{id:string;path:string;sourceX:number;sourceY:number}[];mainId?:string;ordered:Task[];rich:boolean}>();
const emit=defineEmits<{close:[id:string];pin:[id:string,value:boolean];typed:[id:string,revision:number];reading:[id:string,value:boolean];presentation:[busy:boolean]}>();
const beam=useProjectionBeamMotion(computed(()=>props.rich));
const presentation=useHologramPresentation(computed(()=>props.screens.length>0),computed(()=>({screens:props.screens.filter(screen=>props.ready.includes(screen.taskId)).map(screen=>screen.taskId),beams:props.routes.map(route=>route.id)})),busy=>emit('presentation',busy));
const beamId=(element:Element)=>element.getAttribute('data-beam-agent-id')||'';
function beamLeave(element:Element,done:()=>void){const id=beamId(element),token=presentation.begin('beam',id,element);beam.leave(element,()=>{done();presentation.finish('beam',id,element,token);});}
function beamCancelled(element:Element){presentation.finish('beam',beamId(element),element);}
const mountedScreens=new Set<string>();
function screenEnter(id:string){mountedScreens.add(id);}
function screenLeave(id:string,element:Element){presentation.begin('screen',id,element);}
function screenFinished(id:string,element:Element){presentation.finish('screen',id,element);if(!props.screens.some(screen=>screen.taskId===id)&&!props.ready.includes(id))mountedScreens.delete(id);if(!props.tasks.some(task=>task.id===id))retainedTasks.value=retainedTasks.value.filter(task=>task.id!==id);}
const slot=(id:string)=>props.ordered.findIndex(task=>task.id===id);
const color=(id:string)=>agentIdentity(id,id===props.mainId,slot(id)).color;
const readingStates=new Map<string,{pointer:boolean;focus:boolean}>();
function reading(id:string,kind:'pointer'|'focus',value:boolean){const state=readingStates.get(id)||{pointer:false,focus:false};state[kind]=value;readingStates.set(id,state);emit('reading',id,state.pointer||state.focus);}
function focusOut(id:string,event:FocusEvent){if(!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node|null))reading(id,'focus',false);}
watch(()=>props.screens.map(screen=>screen.taskId),ids=>{for(const id of readingStates.keys())if(!ids.includes(id))readingStates.delete(id);});
// 源智能体移除时暂留已呈现槽位，使其内部Transition仍收到真实离场完成事件。
const retainedTasks=ref<Task[]>([]);
watch(()=>props.tasks,current=>{const missing=retainedTasks.value.filter(task=>!current.some(item=>item.id===task.id)&&mountedScreens.has(task.id));retainedTasks.value=[...current,...missing];},{immediate:true,flush:'sync'});
const windows=computed(()=>retainedTasks.value.map(task=>({task,screen:props.screens.find(screen=>screen.taskId===task.id)})));
</script>
<template>
  <svg class="hologram-projection-leaders" :class="{'has-motion':rich}" aria-hidden="true">
    <TransitionGroup :css="false" @enter="beam.enter" @leave="beamLeave" @leave-cancelled="beamCancelled">
      <g v-for="route in routes" :key="route.id" :data-beam-agent-id="route.id" :style="{'--projection-color':color(route.id)}">
        <path :d="route.path" pathLength="100"/>
        <circle class="projection-beam-origin-halo" :cx="route.sourceX" :cy="route.sourceY" r="8"/><circle class="projection-beam-origin" :cx="route.sourceX" :cy="route.sourceY" r="2.8"/><circle class="projection-beam-tip" r="3.5" cx="0" cy="0"/>
      </g>
    </TransitionGroup>
  </svg>
  <div class="hologram-projection-layer">
    <div v-for="({task,screen},index) in windows" :key="task.id" class="hologram-projection-slot" :data-projection-slot="task.id" :style="{'--projection-row':index}">
      <Transition name="hologram-screen-transition" :duration="rich?{enter:700,leave:700}:0" @before-enter="screenEnter(task.id)" @before-leave="screenLeave(task.id,$event)" @after-leave="screenFinished(task.id,$event)" @leave-cancelled="screenFinished(task.id,$event)">
        <HologramSummaryScreen v-if="screen && ready.includes(task.id)" :task="screen.task" :summary-revision="screen.revision" :primary="task.id===mainId" :identity-slot="slot(task.id)" :rich="rich" @vue:mounted="screenEnter(task.id)" @close="emit('close',task.id)" @pin="emit('pin',task.id,$event)" @typed="emit('typed',task.id,$event)" @pointerenter="reading(task.id,'pointer',true)" @pointerleave="reading(task.id,'pointer',false)" @focusin="reading(task.id,'focus',true)" @focusout="focusOut(task.id,$event)"/>
      </Transition>
    </div>
  </div>
</template>
