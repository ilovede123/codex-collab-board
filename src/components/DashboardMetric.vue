<script setup lang="ts">
import { computed } from 'vue';
import { useAnimatedPercent } from '../hooks/useDashboardMotion';
import { Tools } from '../assets/images/icons';
import planet from '../assets/images/stage-planet.svg';
import CelestialProgress from './CelestialProgress.vue';
/** @author dengwei @date 2026-10-12 16:08:26 @desc 实施与验收共用真实分母及连续显示值，验收采用行星图标，数字与进度图形同步过渡。 */
const props = defineProps<{ type: 'implementation' | 'verification'; percent: number | null; completed: number; total: number; provisional?:boolean }>();
const displayed = useAnimatedPercent(computed(() => props.percent));
const label = computed(() => props.type === 'implementation' ? '实施总进度' : '验收总进度');
</script>
<template>
<section class="dashboard-metric dashboard-reveal" :class="type" :aria-label="label">
  <header><img v-if="type==='verification'" :src="planet" class="icon" alt=""/><Tools v-else class="icon"/><h2>{{label}}</h2><small v-if="provisional" class="metric-scope-note" title="按当前已登记工作项统计，范围仍在盘点，最终总进度尚未冻结">已登记范围 · 盘点中</small></header>
  <div class="metric-orbit" :class="{undetermined:percent===null}" :style="{'--progress-angle':`${displayed*3.6}deg`}" role="progressbar" :aria-label="label" :aria-valuenow="percent ?? undefined" aria-valuemin="0" aria-valuemax="100">
    <div><strong v-if="percent!==null">{{Math.round(displayed)}}<span>%</span></strong><strong v-else class="metric-unknown">待确定</strong><span>{{type==='implementation'?'已实施 / 无需变更':'已验收通过'}}</span></div>
  </div>
  <CelestialProgress :displayed="displayed" :target="percent"/>
  <div class="metric-count"><strong>{{completed}}</strong><span>/ {{total}} 项</span></div>
  <p>{{provisional?'当前已登记范围覆盖率，最终范围盘点中':percent===null?'等待确认统计范围':type==='implementation'?'实施覆盖率':'真实验收覆盖率'}}</p>
</section>
</template>
<style scoped>
.dashboard-metric {position:relative;}
.metric-scope-note {font-size:10px;color:var(--muted);line-height:1.4;}
.layout-duplex .metric-count {position:absolute;right:0;top:38px;gap:3px;}
.layout-duplex .metric-count strong,.layout-duplex .metric-count>span {font-size:11px;}
</style>

