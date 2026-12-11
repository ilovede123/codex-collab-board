<script setup lang="ts">
import HologramStateIcon from '../assets/images/HologramStateIcon.vue';
/** @author dengwei @date 2026-10-12 14:37:41 @desc 所有状态图标及文字继承智能体身份色，只用局部动作区分状态。 */
defineProps<{state:{key:string;label:string;hint:string};enabled:boolean}>();
</script>
<template><span class="hologram-state-indicator" :class="[state.key,{'state-motion':enabled}]" style="--hologram-state-color:var(--agent-color)" :title="state.hint"><HologramStateIcon :state="state.key"/><strong>{{state.label}}</strong></span></template>
