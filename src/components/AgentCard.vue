<script setup lang="ts">
import type { GraphNode } from '../hooks/useGraph';
import { useBoard } from '../store/board';
import { UserFilled, Plus, Cpu } from '../assets/images/icons';
import { displayName, shortText, clock } from '../hooks/useTask';
import StatusBadge from './StatusBadge.vue';
import { executionLabel } from '../hooks/useActivity';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 图节点呈现真实智能体状态，选择节点后展示详情。 */
defineProps<{ node: GraphNode }>();
const emit = defineEmits<{ (event: 'expand', parentId: string): void }>();
const board = useBoard();
</script>
<template>
  <button v-if="node.data.group" class="agent-card group-card" :style="{ width: node.width + 'px', height: node.height + 'px' }" @click="emit('expand', node.data.parentId!)" :aria-label="`展开 ${node.data.count} 个其他智能体`"><Plus class="icon group-icon" /><div><strong>更多智能体 {{ node.data.count }}</strong><p>展开下一组执行记录</p></div></button>
  <button v-else-if="node.data.task" class="agent-card" :class="[node.data.task.status, node.data.task.reported?.type, { 'root-card': node.data.root, 'motion-primary': board.selectedId === node.id && node.data.task.status === 'active', chosen: board.selectedId === node.id }]" :style="{ width: node.width + 'px', height: node.height + 'px' }" @click="board.selectAgent(node.data.task)" :aria-label="`查看智能体 ${node.data.root ? '主智能体' : displayName(node.data.task)}`">
    <div v-if="node.data.root" class="root-avatar"><UserFilled class="icon" /></div>
    <div class="agent-body">
      <div class="agent-heading"><span v-if="!node.data.root" class="status-dot" :class="node.data.task.status" /><strong :title="node.data.task.title">{{ node.data.root ? '主智能体' : displayName(node.data.task) }}</strong><span v-if="node.data.root" class="parent-label">父任务</span><StatusBadge v-else :status="node.data.task.status" compact /></div>
      <p class="agent-model"><Cpu v-if="!node.data.root" class="icon tiny" />{{ node.data.task.id.startsWith('protocol:') ? '主动上报节点' : node.data.task.model || '模型未记录' }}</p>
      <StatusBadge v-if="node.data.root" :status="node.data.task.status" compact />
      <Transition name="summary-refresh" mode="out-in"><p :key="node.data.task.progress" class="agent-progress">{{ shortText(node.data.task.progress || (node.data.task.tool ? `最近工具：${node.data.task.tool}` : '暂无进展记录'), 75) }}</p></Transition>
      <div class="execution-state"><span v-if="node.data.task.status === 'active'" class="running-wave"><i/><i/><i/></span><span>{{ executionLabel(node.data.task) }}</span><span v-if="node.data.task.reported?.percent !== undefined">{{ node.data.task.reported.percent }}%</span></div><time class="agent-time">{{ clock(node.data.task.updatedAt) }}</time>
    </div>
  </button>
</template>
