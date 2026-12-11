<script setup lang="ts">
/** @author dengwei @date 2026-10-09 14:08:49 @desc 总览和范围下钻复用同分母的双进度，实施含有依据的无需变更项。 */
defineProps<{ progress: { total: number; implemented: number; verified: number; implementationPercent: number | null; verificationPercent: number | null }; compact?: boolean }>();
</script>
<template>
<div class="dual-progress" :class="{compact}">
  <div v-for="stage in [{label:compact?'实施':'实施 / 无需变更',count:progress.implemented,percent:progress.implementationPercent,key:'implementation'},{label:'验收',count:progress.verified,percent:progress.verificationPercent,key:'verification'}]" :key="stage.key" class="dual-progress-stage">
    <span class="dual-progress-label">{{stage.label}}</span>
    <strong :class="{undetermined:stage.percent===null}">{{stage.percent===null?'待确定':stage.percent+'%'}}</strong>
    <span class="dual-progress-count">{{stage.count}} / {{progress.total}}</span>
    <div v-if="!compact" class="total-progress-bar" role="progressbar" :aria-label="stage.label+'进度'" :aria-valuenow="stage.percent ?? undefined" aria-valuemin="0" aria-valuemax="100"><span :style="{width:(stage.percent ?? 0)+'%'}"/></div>
  </div>
</div>
</template>
<style scoped>
.dual-progress { display:grid; gap:18px; margin:18px 0; }
.dual-progress-stage { display:grid; grid-template-columns:1fr auto; gap:8px 12px; align-items:center; }
.dual-progress-label { font-size:13px; color:var(--muted); }
.dual-progress-stage strong { font-size:28px; font-variant-numeric:tabular-nums; }
.dual-progress-stage strong.undetermined { font-size:20px; color:var(--muted); }
.dual-progress-count { font-size:14px; color:var(--muted); font-variant-numeric:tabular-nums; }
.total-progress-bar { grid-column:1/-1; }
.compact { display:flex; gap:10px; margin:0; min-width:0; flex-shrink:0; }
.compact .dual-progress-stage { grid-template-columns:auto auto; gap:0 8px; }
.compact .dual-progress-label, .compact .dual-progress-count, .compact .dual-progress-stage strong { font-size:10px; }
.compact .dual-progress-count { display:none; }
</style>
