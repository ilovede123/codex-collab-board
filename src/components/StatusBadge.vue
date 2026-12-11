<script setup lang="ts">
import { useBoard } from '../store/board';
import type { TaskStatus } from '../../api/types';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 复用统一状态字典与语义色，文本区分轮次结束和任务关闭。 */
defineProps<{ status: TaskStatus; compact?: boolean }>();
const board = useBoard();
</script>
<template><span class="status-badge" :class="[status, { compact }]" :title="board.statusDictionary[status].text"><span class="status-dot" :class="status" />{{ board.statusDictionary[status].text }}</span></template>
