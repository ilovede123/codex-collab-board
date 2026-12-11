<script setup lang="ts">
import {useDashboardSettings} from '../store/dashboardPreferences';
/** @author dengwei @date 2026-10-10 16:27:44 @desc 进度区与设置复用偏好入口，即时切换且自动保存。 */
const settings=useDashboardSettings();
</script>
<template><label class="progress-style-control"><span>进度样式</span><select aria-label="进度样式" v-model="settings.progressStyle"><option value="comet">彗星尾迹</option><option value="constellation">星座刻度</option></select></label></template>
<style scoped>
.progress-style-control {display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);}
select {font:inherit;color:var(--foreground);background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:5px 24px 5px 8px;cursor:pointer;}
select:focus-visible {outline:2px solid var(--accent);outline-offset:3px;}
</style>
