<script setup lang="ts">
import { computed, ref } from 'vue';
import {useDecisionPending} from '../hooks/useDecisionPending';
const decisions=useDecisionPending();
import { useBoard } from '../store/board';
import { Fold, Expand, Search, ArrowDown, ArrowRight, Clock, Connection } from '../assets/images/icons';
import { relative } from '../hooks/useTask';
import {orderSidebarConversations} from '../hooks/useSidebarConversationOrder';
import {useDashboardSettings} from '../store/dashboardPreferences';
import ActiveConversationList from './ActiveConversationList.vue';
import SkeletonCard from './SkeletonCard.vue';
/** @author dengwei @date 2026-10-12 16:35:21 @desc 侧栏使用真实更新时间排序全部未归档对话，活动优先；当前对话保留独立入口。 */
const settings=useDashboardSettings();
const board = useBoard(), historyOpen = ref(false);
const current = computed(() => board.view==='task' ? (board.root ? [board.root] : []) : orderSidebarConversations(board.allRoots.filter(task => `${task.title} ${task.project}`.toLowerCase().includes(board.query.toLowerCase()))));
const otherConversations=computed(()=>orderSidebarConversations(board.allRoots,board.rootId));
const otherActiveCount=computed(()=>otherConversations.value.filter(task=>task.status==='active').length);
const sidebar=ref<HTMLElement>();
const archived = computed(() => board.allRoots.filter(task => task.archived));
</script>
<template>
<aside ref="sidebar" class="task-sidebar plan-sidebar" :class="{collapsed:settings.collapsed}"><button class="sidebar-fold" :aria-label="settings.collapsed?'展开任务栏':'收起任务栏'" :aria-expanded="!settings.collapsed" @click="settings.collapsed=!settings.collapsed"><component :is="settings.collapsed?Expand:Fold" class="icon"/></button><div v-if="settings.collapsed" class="sidebar-rail"><button :title="board.root?.title || '全部对话'" aria-label="展开当前任务" @click="settings.collapsed=false"><Connection class="icon"/></button><button v-if="board.view==='task' && otherConversations.length" class="active-conversation-rail" aria-label="查看其它对话" @click="settings.collapsed=false">{{otherActiveCount}} / {{otherConversations.length}}</button></div><template v-else><button v-if="board.view==='task'" class="scope-back" @click="board.view='overview'"><ArrowRight class="icon small"/>返回全部对话</button><div class="section-heading"><Connection class="icon"/><h2>{{board.view==='task'?(settings.layout==='duplex'?'当前对话':'当前工作范围'):'任务'}} <span v-if="board.view!=='task'">({{ current.length }})</span></h2></div>
<label v-if="board.view!=='task'" class="search-field"><Search class="icon small"/><input v-model="board.query" aria-label="搜索任务" placeholder="搜索任务…"/></label>
<div class="task-list"><template v-if="board.loading"><SkeletonCard v-for="n in 3" :key="n"/></template>
<div v-else class="live-task-list"><div v-for="task in current" :key="task.id" class="task-navigation-item">
<button class="task-row compact-task" :class="{selected:board.rootId===task.id}" @click="board.selectRoot(task)"><div class="task-title-row"><span class="status-dot" :class="task.status"/><strong :title="task.title">{{task.title}}</strong><span v-if="decisions.counts.value[task.id]" style="color:#ffcf76;font-size:11px;white-space:nowrap">待处理 {{decisions.counts.value[task.id]}}</span><span v-if="task.kind" class="task-type">{{board.kindDictionary[task.kind]}}</span></div>
<time class="task-updated">{{relative(task.updatedAt)}}</time></button><button v-if="board.rootId===task.id && board.view==='overview'" class="enter-task-board" @click="board.view='task'">打开任务看板 <ArrowRight class="icon small"/></button>
</div></div>
<p v-if="!board.loading && !current.length" class="empty-panel">没有匹配的任务</p>
<button v-if="board.view!=='task'" class="history-toggle" :aria-expanded="historyOpen" @click="historyOpen=!historyOpen"><Clock class="icon"/><span>历史任务 ({{archived.length}})</span><component :is="historyOpen?ArrowDown:ArrowRight" class="icon small"/></button>
<div v-if="board.view!=='task' && historyOpen"><button v-for="task in archived" :key="task.id" class="task-row history" @click="board.selectRoot(task)"><strong>{{task.title}}</strong></button></div>
</div><ActiveConversationList v-if="board.view==='task'" :tasks="otherConversations" @select="board.selectRoot"/><div class="sidebar-footer"><span class="status-dot" :class="board.connected&&!board.error?'active':'attention'"/><span>原生记录与项目台账 · 自动同步</span></div></template></aside>
</template>
<style scoped>
/* 返回入口归入顶部文档流，覆盖双轨主题原先固定在底部的定位。 */
.plan-sidebar .scope-back {position:static;bottom:auto;left:auto;margin:18px 24px 8px;padding:0;flex-shrink:0;}
</style>

