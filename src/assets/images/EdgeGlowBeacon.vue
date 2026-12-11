<script setup lang="ts">
import {useId} from 'vue';
/** @author dengwei @date 2026-10-12 11:47:37 @desc 沿路亮点独立封装核心、内辉和外晕；移动与呼吸分别计时，不影响边框或拖尾亮度。 */
defineProps<{path:string;offset:number;period:number;delay:number;loops?:number}>();
const id=useId().replace(/:/g,'');
</script>
<template><g class="edge-glow-beacon" :style="{'--beacon-from':String(-offset),'--beacon-to':String(-offset-100),'--beacon-period':period+'s','--beacon-delay':delay+'s','--beacon-loops':loops??'infinite'}"><defs><filter :id="id+'outer'" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="5"/></filter><filter :id="id+'inner'" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="1.8"/></filter></defs><g class="beacon-halo"><path class="beacon-orbit beacon-outer" :d="path" pathLength="100" stroke="#f4cc70" stroke-width="14" stroke-linecap="round" stroke-dasharray=".04 99.96" :filter="`url(#${id}outer)`"/><path class="beacon-orbit beacon-inner" :d="path" pathLength="100" stroke="#ffe9a6" stroke-width="7" stroke-linecap="round" stroke-dasharray=".04 99.96" :filter="`url(#${id}inner)`"/></g><path class="beacon-orbit beacon-core" :d="path" pathLength="100" stroke="#fff9df" stroke-width="4" stroke-linecap="round" stroke-dasharray=".04 99.96"/></g></template>
<style scoped>
.beacon-orbit{animation:beacon-route 9s linear var(--beacon-loops,infinite) forwards!important;}.beacon-halo{animation:beacon-breathe var(--beacon-period) ease-in-out var(--beacon-delay) infinite!important;}.beacon-outer{opacity:.8;}.beacon-inner{opacity:.95;}.beacon-core{filter:drop-shadow(0 0 2px #ffe8a5);}@keyframes beacon-route{from{stroke-dashoffset:var(--beacon-from);}to{stroke-dashoffset:var(--beacon-to);}}@keyframes beacon-breathe{0%,100%{opacity:.3;}50%{opacity:1;}}
</style>
