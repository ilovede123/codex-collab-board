<script setup lang="ts">
import {computed,ref} from 'vue';
import type {Task} from '../../api/types';
import {agentIdentity} from '../hooks/useAgentIdentity';
import {useAgentState} from '../hooks/useAgentState';
import {useAgentEditing} from '../hooks/useAgentEditing';
import {useAgentSummaryHistory} from '../hooks/useAgentSummaryHistory';
import {useStateMotion} from '../hooks/useStateMotion';
import {useFileEditSweep} from '../hooks/useFileEditSweep';
import {displayName} from '../hooks/useTask';
import PlanetAvatar from './PlanetAvatar.vue';
import HologramAgentState from './HologramAgentState.vue';
import AgentSummaryHistory from './AgentSummaryHistory.vue';
import FileTypeIcon from './FileTypeIcon.vue';
import '../styles/hologram-agent-card.css';
/** @author dengwei @date 2026-10-12 14:37:41 @desc 全息源卡以双层切角光边呈现真实身份、独立状态图标与文件；摘要交由投影屏展示。 */
const props=defineProps<{task:Task;primary?:boolean;rich:boolean;identitySlot?:number;collaborating?:boolean;selected?:boolean}>();
const emit=defineEmits<{select:[id:string]}>();
const surface=ref<HTMLElement>(),fileViewport=ref<HTMLElement>(),historyOpen=ref(false);
const identity=computed(()=>agentIdentity(props.task.id,props.primary,props.identitySlot));
const name=computed(()=>props.primary?'主智能体':displayName(props.task));
const ordinal=computed(()=>props.primary?'MAIN':'#'+String((props.identitySlot??0)+1).padStart(2,'0'));
const state=useAgentState(computed(()=>props.task),computed(()=>!!props.collaborating));
const {active,files}=useAgentEditing(computed(()=>props.task));
const currentFile=computed(()=>files.value[0]);
const {latest,history,fresh}=useAgentSummaryHistory(computed(()=>props.task));
const timeline=computed(()=>[...history.value.filter(entry=>entry.text!==latest.value.text).sort((a,b)=>a.time-b.time),latest.value].map(entry=>({...entry,text:entry.text||''})).filter(entry=>entry.text.trim()));
useStateMotion(surface,computed(()=>state.value.key),computed(()=>props.rich));
useFileEditSweep(fileViewport,active,computed(()=>props.rich),computed(()=>files.value.map(file=>file.path).join('|')));
</script>
<template>
  <article ref="surface" class="hologram-agent-card" :class="{primary,selected,editing:active,'hologram-motion':rich,inactive:task.status!=='active'}" :style="{'--agent-color':identity.color}" :data-agent-id="task.id" :data-state="state.key" :aria-label="name+'全息智能体卡片'">
    <svg class="hologram-card-frame" viewBox="0 0 260 176" preserveAspectRatio="none" aria-hidden="true"><path class="hologram-frame-outer" d="M2 21 21 2H239L258 21V155L239 174H21L2 155Z"/><path class="hologram-frame-inner" d="M9 24 24 9H236L251 24V152L236 167H24L9 152Z"/><path class="hologram-frame-corners" d="M9 24L24 9M236 9L251 24M251 152L236 167M24 167L9 152"/><g v-for="(corner,index) in ['M9 24L24 9','M236 9L251 24','M251 152L236 167','M24 167L9 152']" :key="index" :style="{'--corner-delay':index * -1.7 + 's'}"><path class="hologram-corner-halo" :d="corner" pathLength="100"/><path class="hologram-corner-highlight" :d="corner" pathLength="100"/></g><path class="hologram-frame-trace" d="M2 63V40M83 2H128M258 92V129M112 174H152"/></svg>
    <span class="hologram-card-etch" aria-hidden="true"/>
    <header class="hologram-agent-header">
      <button class="hologram-agent-select" :aria-label="'查看'+name+'摘要'" :aria-pressed="!!selected" @click="emit('select',task.id)">
        <span class="agent-summary-avatar hologram-planet"><PlanetAvatar :agent-id="task.id" :primary="primary" :slot="identity.slot"/></span>
        <span class="hologram-agent-number">{{ordinal}}</span>
      </button>
      <div class="hologram-agent-identity">
        <button class="hologram-agent-name" :title="name" @click="emit('select',task.id)">{{name}}</button>
        <HologramAgentState :state="state" :enabled="rich"/>
        <span class="hologram-status-dots" aria-hidden="true"><i/><i/><i/></span>
      </div>
    </header>
    <div ref="fileViewport" class="hologram-agent-file" :data-edit-agent-id="task.id" :data-edit-active="active">
      <div class="edit-file-list hologram-file-list">
        <FileTypeIcon v-if="currentFile" :path="currentFile.path" class="hologram-file-icon"/>
        <span v-else class="hologram-file-placeholder" aria-hidden="true">—</span>
        <div class="hologram-file-copy">
          <strong class="edit-file-name" :title="currentFile?.path">{{currentFile?.name || '暂无编辑文件'}}</strong>
          <small>{{active?'正在写入':currentFile?'最近编辑':'等待文件记录'}}<template v-if="files.length>1"> · {{files.length}} 个文件</template></small>
          <span class="hologram-file-level" :class="{'is-writing':active}" aria-hidden="true"><i v-for="bar in 18" :key="bar" :style="{'--bar-index':bar}"/></span>
        </div>
      </div>
      <button class="agent-history-toggle hologram-history" :aria-expanded="historyOpen" @click="historyOpen=!historyOpen">{{historyOpen?'收起历史':'查看历史'}}</button>
    </div>
    <span class="hologram-source-port" :class="{'is-projecting':selected}" aria-hidden="true"/>
    <AgentSummaryHistory v-if="historyOpen" :name="name" :entries="timeline" :anchor="surface" :fresh="fresh" :color="identity.color" @close="historyOpen=false"/>
  </article>
</template>
