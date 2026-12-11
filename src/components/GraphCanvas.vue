<script setup lang="ts">
import { computed, ref, watch, onMounted, nextTick } from 'vue';
import { useBoard } from '../store/board';
import { layoutGraph, useGraphViewport } from '../hooks/useGraph';
import { Minus, Plus, FullScreen, User } from '../assets/images/icons';
import StatusBadge from './StatusBadge.vue';
import AgentCard from './AgentCard.vue';
import SkeletonCard from './SkeletonCard.vue';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 可缩放协作图，数据变化更新节点内容并保留用户视口。 */
const board = useBoard(), expanded = ref<Record<string, number>>({}), container = ref<HTMLElement | null>(null);
const graph = computed(() => board.root ? layoutGraph(board.tasks, board.root, expanded.value, board.selectedId) : { nodes: [], paths: [], livePaths: [] });
const nodes = computed(() => graph.value.nodes);
const { transform, scale, attach, fit, changeZoom } = useGraphViewport(container, nodes);
const stats = computed(() => ({ active: board.agents.filter(agent => agent.status === 'active').length, completed: board.agents.filter(agent => agent.status === 'completed' || agent.status === 'closed').length, attention: board.agents.filter(agent => agent.status === 'attention').length, unknown: board.agents.filter(agent => agent.status === 'unknown').length }));
const structure = computed(() => graph.value.nodes.map(node => node.id).join('|'));
function expand(parentId: string) { expanded.value = { ...expanded.value, [parentId]: (expanded.value[parentId] || 0) + 4 }; }
watch(() => board.rootId, async () => { expanded.value = {}; await nextTick(); fit(); });
watch(structure, async (_value, previous) => { if (!previous) { await nextTick(); fit(); } });
onMounted(attach);
</script>
<template>
  <main class="graph-section">
    <header class="graph-heading">
      <div class="graph-title"><h1 :title="board.root?.title">{{ board.root?.title || '协作关系' }}</h1><StatusBadge v-if="board.root" :status="board.root.status" /></div>
      <button class="enter-task-board graph-drilldown" @click="board.view='task'">打开任务看板 · 工作项进度 <Plus class="icon small"/></button><p class="graph-subtitle">{{ board.agents.length }} 个智能体<span class="divider">|</span>{{ board.agents.filter(agent => agent.parentId !== board.rootId).length }} 个子智能体<span class="divider">|</span>按真实协作关系连接</p>
      <div class="graph-legend"><span><i class="status-dot active" />工作中 <b>{{ stats.active }}</b></span><span><i class="status-dot completed" />本轮结束 <b>{{ stats.completed }}</b></span><span><i class="status-dot attention" />需关注 <b>{{ stats.attention }}</b></span><span><i class="status-dot unknown" />待确认 <b>{{ stats.unknown }}</b></span></div>
    </header>
    <div ref="container" class="graph-viewport" aria-label="任务与子智能体协作关系图">
      <div v-if="board.loading" class="graph-skeleton"><SkeletonCard :lines="3" /></div>
      <div v-else-if="!board.root" class="graph-empty"><User class="icon" /><h3>选择一个任务</h3><p>查看主智能体与协作分工</p></div>
      <div v-else class="graph-scene" :style="{ transform }">
        <svg class="graph-links" aria-hidden="true"><path v-for="(path, index) in graph.paths" :key="index" :d="path" :class="{ 'live-link': graph.livePaths[index], 'group-link': index >= graph.nodes.filter(node => !node.data.group).length - 1 }" /></svg>
        <div v-for="node in nodes" :key="node.id" class="graph-node" :style="{ left: node.x - node.width / 2 + 'px', top: node.y + 'px' }"><AgentCard :node="node" @expand="expand" /></div>
      </div>
      <p v-if="!board.loading && board.root && !board.agents.length" class="graph-hint">此任务暂未创建协作智能体；新活动会自动出现在这里</p>
    </div>
    <div class="graph-controls"><div class="zoom-controls"><button aria-label="缩小关系图" @click="changeZoom(0.8)"><Minus class="icon small" /></button><span>{{ Math.round(scale * 100) }}%</span><button aria-label="放大关系图" @click="changeZoom(1.25)"><Plus class="icon small" /></button></div><button class="fit-button" @click="fit"><FullScreen class="icon small" />适应视图</button></div>
  </main>
</template>
