<script setup lang="ts">
import {computed} from 'vue';
import {useAgentIcons} from '../store/agentIcons';
/** @author dengwei @date 2026-10-10 15:18:41 @desc 所有身份位置使用用户选择或上传的图标，固定智能体覆盖优先于角色默认设置。 */
const props=defineProps<{primary?:boolean;slot?:number;agentId?:string}>();
const icons=useAgentIcons();
const source=computed(()=>icons.source(props.primary,props.slot,props.agentId));
</script>
<template><img class="planet-avatar-image" :src="source" alt="" draggable="false"/></template>

