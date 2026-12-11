<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUpdate} from 'vue';
import {rememberRestingAgents} from '../hooks/useRestingDock';
import type {Task} from '../../api/types';
import {displayName,relative} from '../hooks/useTask';
import PlanetAvatar from './PlanetAvatar.vue';
import {useStableTasks} from '../hooks/useStableTasks';
import SummaryMarkdown from './SummaryMarkdown.vue';
import {ArrowDown} from '../assets/images/icons';
/** @author dengwei @date 2026-10-10 15:28:39 @desc 已结束智能体留在当前对话的左侧归档区，展开查看摘要；真实状态重新激活后自动退出归档。 */
const props=defineProps<{tasks:Task[];agents:Task[]}>();
const ordered=useStableTasks(computed(()=>[...props.agents].sort((a,b)=>a.id.localeCompare(b.id))));
const slot=(id:string)=>ordered.value.findIndex(task=>task.id===id);const expanded=ref(''),dock=ref<HTMLElement>();
const remember=()=>{if(dock.value)rememberRestingAgents(dock.value);};onMounted(remember);onBeforeUpdate(remember);
</script>
<template><section ref="dock" v-if="tasks.length" class="ended-agent-dock" data-resting-dock aria-label="已结束智能体"><header><span>休眠星港</span><small>已结束 · {{tasks.length}}</small></header><article v-for="task in tasks" :key="task.id" :data-resting-agent-id="task.id"><button :aria-expanded="expanded===task.id" @click="expanded=expanded===task.id?'':task.id"><span class="ended-planet-avatar"><PlanetAvatar :agent-id="task.id" :slot="slot(task.id)"/></span><span><strong>{{displayName(task)}} <small class="ended-number">#{{String(slot(task.id)+1).padStart(2,'0')}}</small></strong><small>{{relative(task.updatedAt)}} · 已结束</small></span><ArrowDown class="icon tiny"/></button><div v-if="expanded===task.id" class="ended-agent-summary"><SummaryMarkdown :text="task.progress || task.events.at(-1)?.text || '暂无摘要'"/></div></article></section></template>



