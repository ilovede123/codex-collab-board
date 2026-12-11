<script setup lang="ts">
import {ref,useId,computed} from 'vue';
import {useMissionUpdateGlow} from '../../hooks/useMissionUpdateGlow';
import {useMissionHeadingFrame} from '../../hooks/useMissionHeadingFrame';
import EdgeGlowBeacon from './EdgeGlowBeacon.vue';
/** @author dengwei @date 2026-10-12 11:21:12 @desc 实际边框路径共用静态光边和循环光头拖尾，光晕只沿线条移动。 */
const props=defineProps<{enabled:boolean;moduleKey:string;conversationId:string}>();
const {playing,revision,finish}=useMissionUpdateGlow(computed(()=>props.moduleKey),computed(()=>props.enabled),computed(()=>props.conversationId));
const surface=ref<HTMLElement>();const id=useId().replace(/:/g,'');
const {width,height,path,accent}=useMissionHeadingFrame(surface);
</script>
<template><span ref="surface" class="mission-frame" aria-hidden="true" :class="{'mission-frame-moving':playing}"><svg :viewBox="`0 0 ${width} ${height}`" fill="none"><defs><linearGradient :id="id+'edge'" x1="0" y1="0" x2="1" y2=".25"><stop stop-color="#f3d38a"/><stop offset=".4" stop-color="#eddbb1"/><stop offset="1" stop-color="#7fdbec"/></linearGradient><filter :id="id+'glow'" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="3"/></filter></defs><path :d="path" stroke="#7795aa" stroke-opacity=".48"/><path :d="accent" :stroke="`url(#${id}edge)`" stroke-width="1.5"/><g v-if="playing" :key="revision" class="mission-edge-flow" @animationend="finish"><path v-for="segment in 14" :key="segment" :d="path" pathLength="100" stroke="#f8d988" stroke-width="2" stroke-dasharray=".6 99.4" class="mission-edge-tail" :stroke-opacity="Math.pow(1-(segment-1)/14,2)" :style="{'--tail-from':String(segment*.55),'--tail-to':String(segment*.55-100)}"/><EdgeGlowBeacon :path="path" :offset="0" :period="3.6" :delay="0" :loops="1"/></g></svg></span></template>
<style scoped>
.mission-frame{position:absolute;inset:-1px;z-index:-1;pointer-events:none;}.mission-frame svg{display:block;width:100%;height:100%;overflow:visible;}.mission-edge-flow{opacity:0;}.mission-frame-moving .mission-edge-flow{opacity:1;}.mission-edge-tail{animation:mission-edge-route 9s linear 1 forwards!important;}.mission-edge-tail.glow{opacity:.28;}@keyframes mission-edge-route{from{stroke-dashoffset:var(--tail-from);}to{stroke-dashoffset:var(--tail-to);}}
</style>
