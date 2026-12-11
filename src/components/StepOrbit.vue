<script setup lang="ts">
import {computed,ref} from 'vue';
import {useNodeOrbit} from '../hooks/useNodeOrbit';
/** @author dengwei @date 2026-10-09 16:13:55 @desc 当前执行节点的循环圆周轨迹，亮弧沿路径运动，中心图标保持可读。 */
const props=defineProps<{active:boolean;enabled:boolean}>(),arc=ref<SVGElement>();
useNodeOrbit(arc,computed(()=>props.active),computed(()=>props.enabled));
</script>
<template><svg v-if="active" class="step-orbit" viewBox="0 0 48 48" aria-hidden="true"><circle class="orbit-track" cx="24" cy="24" r="21"/><circle ref="arc" class="orbit-trail" cx="24" cy="24" r="21" pathLength="100"/></svg></template>
