<script setup lang="ts">
import {computed,toRef} from 'vue';
import type {Task} from '../../api/types';
import {useCodeFlow} from '../hooks/useCodeFlow';
/** @author dengwei @date 2026-10-09 17:18:13 @desc 二进制流是编辑活动的视觉提示，不展示或伪造源文件内容。 */
const props=defineProps<{surface?:HTMLElement;tasks:Task[];enabled:boolean}>();
const {routes}=useCodeFlow(toRef(props,'surface'),computed(()=>props.tasks),computed(()=>props.enabled));
</script>
<template><div class="code-data-flow" aria-hidden="true"><svg><path v-for="route in routes" :key="route.id" :d="route.path" :style="{'--code-color':route.color}"/></svg><template v-for="route in routes" :key="route.id"><span v-for="packet in 3" :key="packet" class="code-flow-packet" :data-code-packet="route.id" :style="{'--code-color':route.color}" :data-code-index="packet">010101</span></template></div></template>
