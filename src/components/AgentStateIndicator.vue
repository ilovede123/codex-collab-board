<script setup lang="ts">
import StateActivityIcon from "../assets/images/StateActivityIcon.vue";
import {useAgentStates} from "../store/agentStates";
const palette=useAgentStates();
/** @author dengwei @date 2026-10-09 16:34:24 @desc 所有状态继承智能体主题色，共用字体，以局部动作区分真实状态。 */
defineProps<{state:{key:string;label:string;hint:string};enabled:boolean}>();
</script>
<template><span class="agent-state-indicator" :class="[state.key,{'state-motion':enabled}]" :title="state.hint" :style="{'--state-color':'var(--agent-color,'+palette.color+')'}"><StateActivityIcon :state="state.key"/><strong>{{state.label}}</strong></span></template>
