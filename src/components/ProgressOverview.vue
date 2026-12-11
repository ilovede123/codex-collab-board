<script setup lang="ts">
import { computed } from 'vue';
import { useBoard } from '../store/board';
import { ArrowRight } from '../assets/images/icons';
import SkeletonCard from './SkeletonCard.vue';
/** @author dengwei @date 2026-10-09 15:37:45 @desc 核账信息折叠呈现；智能体摘要在主区单独展示，避免重复和其它任务噪声。 */
const board=useBoard();
const progress=computed(()=>board.root?.planProgress);
</script>
<template>
<aside class="progress-overview"><SkeletonCard v-if="board.loading" :lines="5"/><details v-else class="overview-section scope-context"><summary><h2>范围核账</h2><span>{{board.root?.plan?.baseline.frozen?'v'+progress?.baselineVersion+' 已冻结':'盘点中'}}</span><ArrowRight class="icon small"/></summary><dl><dt>已登记工作项</dt><dd>{{progress?.discovered ?? '待确定'}}</dd><dt>已对比 / 明确</dt><dd>{{progress?.compared ?? '待确定'}}</dd><dt>已实施 / 无需变更</dt><dd>{{progress?.implemented ?? '待确定'}}</dd><dt>已验收</dt><dd>{{progress?.verified ?? '待确定'}}</dd><dt>待解决</dt><dd>{{progress?.blocked ?? '待确定'}}</dd></dl></details></aside>
</template>
