<script setup lang="ts">
import {computed} from 'vue';
import type {Task} from '../../api/types';
import {relative} from '../hooks/useTask';
import {useDecisionPending} from '../hooks/useDecisionPending';
const decisions=useDecisionPending();
/** @author dengwei @date 2026-10-12 16:35:21 @desc 左侧导航展示真实未归档会话及活动数量，结束对话灰显但继续支持打开。 */
const props=defineProps<{tasks:Task[]}>();
const activeCount=computed(()=>props.tasks.filter(task=>task.status==='active').length);
defineEmits<{select:[task:Task]}>();
</script>
<template><section class="active-conversation-list" aria-label="其它对话"><header><strong>其它活动对话</strong><span>{{activeCount}} 活动 / {{tasks.length}} 总数</span></header><div class="active-conversation-items"><button v-for="task in tasks" :key="task.id" class="task-row compact-task" :class="{'conversation-ended':task.status==='completed'||task.status==='closed'}" @click="$emit('select',task)"><div class="task-title-row"><span class="status-dot" :class="task.status"/><strong :title="task.title">{{task.title}}</strong><span v-if="decisions.counts.value[task.id]" class="decision-badge">待处理 {{decisions.counts.value[task.id]}}</span></div><time class="task-updated">{{relative(task.updatedAt)}}<span v-if="task.status==='completed'||task.status==='closed'"> · 已结束</span></time></button><p v-if="!tasks.length" class="active-conversation-empty">暂无其它对话</p></div></section></template>
<style scoped>
.decision-badge {flex:none;color:#ffcf76;font-size:11px;white-space:nowrap;}
.active-conversation-list {display:flex;flex-direction:column;flex:1;min-height:0;margin:26px 24px 80px;}
.active-conversation-list header {display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid var(--border);font-size:13px;color:var(--foreground);}
.active-conversation-list header span {font-size:11px;color:var(--muted);}
.active-conversation-items {display:flex;flex-direction:column;gap:10px;padding:14px 10px 2px 0;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--muted) 45%,transparent) transparent;}
.active-conversation-items::-webkit-scrollbar {width:3px;height:3px;}
.active-conversation-items::-webkit-scrollbar-track {background:transparent;}
.active-conversation-items::-webkit-scrollbar-thumb {background:color-mix(in srgb,var(--muted) 45%,transparent);border-radius:3px;}
.active-conversation-items::-webkit-scrollbar-thumb:hover {background:color-mix(in srgb,var(--muted) 70%,transparent);}
.active-conversation-items::-webkit-scrollbar-button {display:none;width:0;height:0;}
@supports selector(::-webkit-scrollbar) {.active-conversation-items {scrollbar-width:auto;scrollbar-color:auto;}}
.active-conversation-items .task-row {width:100%;margin:0;flex:none;text-align:left;}
.active-conversation-items .conversation-ended {border-color:color-mix(in srgb,var(--muted) 25%,transparent);background:color-mix(in srgb,var(--muted) 3%,transparent);cursor:pointer;}
.active-conversation-items .conversation-ended strong,.active-conversation-items .conversation-ended .task-updated {color:var(--muted);}
.active-conversation-items .conversation-ended:hover {border-color:color-mix(in srgb,var(--muted) 65%,transparent);background:color-mix(in srgb,var(--muted) 9%,transparent);}
.active-conversation-empty {font-size:12px;line-height:1.6;color:var(--muted);}
</style>
