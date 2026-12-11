<script setup lang="ts">
import PlanetAvatar from './PlanetAvatar.vue';
import {computed,ref} from 'vue';
import type {Task} from '../../api/types';
import {agentIdentity} from '../hooks/useAgentIdentity';
import {useAgentEditing} from '../hooks/useAgentEditing';
import {useAgentBreathing} from '../hooks/useAgentBreathing';
import {displayName,clock} from '../hooks/useTask';
import EditingIcon from '../assets/images/EditingIcon.vue';
import FileTypeIcon from './FileTypeIcon.vue';
import {useFileEditSweep} from '../hooks/useFileEditSweep';
/** @author dengwei @date 2026-10-10 15:28:39 @desc 编辑区与摘要卡共用智能体身份；编辑与最近编辑分开呈现，文件列表内部滚动。 */
const props=defineProps<{task:Task;primary?:boolean;identitySlot?:number;rich:boolean}>();
const {active,files}=useAgentEditing(computed(()=>props.task));
const identity=computed(()=>agentIdentity(props.task.id,props.primary,props.identitySlot));
const border=ref<HTMLElement>();
const fileViewport=ref<HTMLElement>();
useFileEditSweep(fileViewport,active,computed(()=>props.rich),computed(()=>files.value.map(file=>file.path).join('|')));
useAgentBreathing(border,active,computed(()=>props.rich),computed(()=>1.6),false);
</script>
<template>
<article class="agent-edit-card" :class="{primary,editing:active,'edit-motion':rich,inactive:task.status!=='active'}" :data-edit-agent-id="task.id" :data-edit-active="active" :style="{'--agent-color':identity.color}" :aria-label="(primary?'主智能体':displayName(task))+'编辑文件'">
  <span ref="border" class="edit-card-border" aria-hidden="true"/>
  <header><span class="edit-agent-planet"><PlanetAvatar :agent-id="task.id" :primary="primary" :slot="identity.slot"/></span><strong>{{primary?'主智能体':displayName(task)}}</strong><small>{{primary?'MAIN':'#'+String((identitySlot??0)+1).padStart(2,'0')}}</small></header>
  <div class="edit-status"><EditingIcon/><span>{{active?'正在编辑':files.length?'最近编辑 · 当前未编辑':'当前未编辑文件'}}</span><span v-if="active" class="edit-live-dot"/></div>
  <div ref="fileViewport" class="edit-file-viewport"><div class="edit-file-list" tabindex="0" aria-label="编辑文件路径"><TransitionGroup name="edit-file" tag="div"><div v-for="file in files" :key="file.path" class="edit-file-item"><strong><FileTypeIcon :path="file.path" class="edit-file-icon"/><span class="edit-file-name" :title="file.path">{{file.name}}</span></strong><code :title="file.path">{{file.path}}</code></div></TransitionGroup><p v-if="!files.length" class="edit-empty">等待真实文件写入记录</p></div></div>
  <footer><span>{{files.length?files.length+' 个文件':'暂无编辑记录'}}</span><time v-if="task.editing?.startedAt">{{clock(task.editing.startedAt)}}</time></footer>
</article>
</template>



