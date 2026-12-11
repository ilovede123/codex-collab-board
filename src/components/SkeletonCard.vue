<script setup lang="ts">
/** @author dengwei @date 2026-09-30 17:18:26 @desc 所有任务与智能体卡片共用的加载骨架。 */
defineProps<{ lines?: number }>();
</script>
<template><div class="skeleton-card" role="status" aria-label="正在加载活动"><span class="skeleton-line wide" /><span v-for="line in (lines || 2)" :key="line" class="skeleton-line" /></div></template>
