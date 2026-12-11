<script setup lang="ts">
import { computed } from 'vue';
import planet from '../assets/images/stage-planet.svg';
import { CircleCheck, Warning } from '../assets/images/icons';
import { useDashboardMotion } from '../hooks/useDashboardMotion';
/** @author dengwei @date 2026-10-10 15:51:18 @desc 三阶段使用统一行星与卫星轨道，仅真实运行节点循环，完成与待确认节点保持静态并保留文字语义。 */
const props = defineProps<{ state: string; enabled: boolean; phase: number }>();
const motion = useDashboardMotion();
const completed = computed(() => ['done','not_required','passed'].includes(props.state));
const orbiting = computed(() => props.state === 'running' && props.enabled && !motion.reduced.value);
</script>
<template><span class="stage-planet" :class="['stage-planet-'+phase,{orbiting,completed,pending:state==='pending'}]" aria-hidden="true"><img :src="planet" alt=""/><span class="stage-satellite"/><CircleCheck v-if="completed" class="stage-result icon"/><Warning v-else-if="['failed','blocked','inconsistent'].includes(state)" class="stage-result icon"/></span></template>
<style scoped>
.stage-planet {position:relative;display:block;width:42px;height:42px;color:var(--agent-blue,var(--accent));}
.stage-planet>img {width:100%;height:100%;display:block;filter:drop-shadow(0 0 3px color-mix(in srgb,currentColor 25%,transparent));}
.stage-planet-1 {filter:hue-rotate(24deg);}
.stage-planet-2 {filter:hue-rotate(300deg);}
.stage-planet.pending {opacity:.55;filter:grayscale(.7);}
.stage-satellite {position:absolute;inset:-2px;border:1px solid color-mix(in srgb,currentColor 35%,transparent);border-radius:50%;transform:rotate(-35deg);}
.stage-satellite::after {content:'';position:absolute;top:2px;left:6px;width:5px;height:5px;background:currentColor;border-radius:50%;box-shadow:0 0 5px currentColor;}
.stage-planet.orbiting .stage-satellite {animation:stage-planet-orbit 2.8s linear infinite;}
.stage-planet .stage-result {position:absolute;right:-4px;bottom:-1px;width:15px;height:15px;border-radius:50%;background:var(--background);color:var(--green);}
.stage-planet.completed .stage-satellite {opacity:.35;}
@keyframes stage-planet-orbit {to {transform:rotate(325deg);}}
.stage-planet.orbiting .stage-satellite {animation:stage-planet-orbit 2.8s linear infinite!important;}
</style>
