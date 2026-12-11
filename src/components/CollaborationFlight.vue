<script setup lang="ts">
import {computed,ref} from 'vue';
import type {AgentExchange} from '../../api/types';
import {useEnvelopeFlight} from '../hooks/useEnvelopeFlight';
import UfoCourier from '../assets/images/UfoCourier.vue';
/** @author dengwei @date 2026-10-10 12:19:23 @desc UFO通信层隐藏路径线，使用实际通信事件驱动，不阻挡操作。 */
const props=defineProps<{surface:HTMLElement|undefined;exchange:AgentExchange|undefined;mainId:string|undefined;enabled:boolean}>();
const envelope=ref<HTMLElement>(),point=ref<HTMLElement>();
const {path,visible,cycle,caption,hotspot}=useEnvelopeFlight(computed(()=>props.surface),envelope,computed(()=>props.exchange),computed(()=>props.mainId),computed(()=>props.enabled),point);
</script>
<template><div v-if="visible || hotspot" class="collaboration-flight" :data-flight-direction="exchange?.direction" :data-flight-path="path" aria-hidden="true"><span v-if="hotspot" ref="point" class="flight-coordinate-hotspot" :data-endpoint="hotspot.kind" :style="{left:hotspot.x+'px',top:hotspot.y+'px'}"><i/></span><span v-if="visible" ref="envelope" class="flight-ufo" :data-flight-cycle="cycle"><UfoCourier/></span><span v-if="visible" class="flight-caption" :style="{left:caption.x+'px',top:caption.y+'px'}">{{exchange?.direction==='to-main'?'任务反馈':'任务协作'}}</span></div></template>
