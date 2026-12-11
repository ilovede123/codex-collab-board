<script setup lang="ts">
import {computed} from 'vue';
import {useOrbitRelations} from '../hooks/useOrbitRelations';
/** @author dengwei @date 2026-10-10 09:44:13 @desc 主子智能体关系可视化仅连接当前真实节点，通信轨迹由独立信封组件负责。 */
const props=defineProps<{surface?:HTMLElement;ids:string[];mainId?:string;partner?:string}>();
const paths=useOrbitRelations(computed(()=>props.surface),computed(()=>props.ids),computed(()=>props.mainId));
</script>
<template><svg class="planet-relations" aria-hidden="true"><path v-for="path in paths" :key="path.id" :d="path.d" :class="{communicating:path.id===partner}"/></svg></template>
