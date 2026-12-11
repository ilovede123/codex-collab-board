<script setup lang="ts">
import {ref,toRef} from 'vue';
import tailFrames from '../assets/images/progress-comet-tail-frames.png';
import {useCometTailMotion} from '../hooks/useCometTailMotion';
/** @author dengwei @date 2026-10-12 10:22:26 @desc 彗星尾焰按浏览器刷新周期连续绘制，核心由父组件独立固定在真实进度终点。 */
const props=defineProps<{looping:boolean}>();
const canvas=ref<HTMLCanvasElement>();
useCometTailMotion(canvas,tailFrames,toRef(props,'looping'));
</script>
<template><canvas ref="canvas" class="comet-tail-canvas" aria-hidden="true"/></template>
<style scoped>.comet-tail-canvas {position:absolute;inset:0;display:block;width:100%;height:100%;}</style>
