<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { PlanNode, TaskPlan } from '../../api/types/plan';
import { useBoard } from '../store/board';
import { ArrowRight, ArrowDown, CircleCheck, DocumentChecked } from '../assets/images/icons';
import { scopeProgress, isWorkItem, nodePath } from '../hooks/usePlan';
import DualProgress from './DualProgress.vue';
/** @author dengwei @date 2026-10-09 14:08:49 @desc 递归导航保留展开上下文，并分别展示范围实施与验收。 */
const props = defineProps<{ node: PlanNode; plan: TaskPlan; depth: number }>();
const board = useBoard(), open = ref(nodePath(props.plan,props.plan.current.nodeId || '').some(node=>node.id===props.node.id));
const children = computed(() => props.plan.nodes.filter(node => node.parentId === props.node.id));
const count = computed(() => scopeProgress(props.plan, props.node.id));
watch(()=>props.plan.current.nodeId,id=>{ if (!board.planNodeId && nodePath(props.plan,id || '').some(node=>node.id===props.node.id)) open.value=true; });
function select() { board.planNodeId = props.node.id; board.planGroupId = props.node.pairId; if (!isWorkItem(props.node)) open.value = !open.value; }
</script>
<template>
<div class="plan-tree-branch"><button class="plan-tree-row" :class="{ selected: (board.planNodeId || plan.current.nodeId) === node.id, 'current-live-node': plan.current.nodeId===node.id && board.root?.status==='active' && [node.comparison,node.implementation,node.verification].includes('running') }" :style="{ paddingLeft: 20 + depth * 18 + 'px' }" @click="select"><component :is="children.length ? open ? ArrowDown : ArrowRight : node.verification === 'passed' ? CircleCheck : DocumentChecked" class="icon small" :class="{ done: node.verification === 'passed' }"/><span v-if="plan.current.nodeId===node.id && board.root?.status==='active' && [node.comparison,node.implementation,node.verification].includes('running')" class="focus-beacon" aria-label="当前正在跟踪的工作项"/><span :title="node.title">{{ node.title }}</span><DualProgress :progress="count" compact/></button><div v-if="open"><PlanTreeNode v-for="child in children" :key="child.id" :node="child" :plan="plan" :depth="depth + 1" /></div></div>
</template>
