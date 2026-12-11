<script setup lang="ts">
import {useId} from 'vue';
import ParticleHeadIcon from './ParticleHeadIcon.vue';
/** @author dengwei @date 2026-10-12 14:37:41 @desc 全息状态资源继承智能体主题色，三维粒子头部、双齿轮、立体笔与气泡呈现不同局部动作。 */
defineProps<{state:string}>();
const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'');

const gear='M-4-16H4L5-12 9-10 13-11 17-5 14-2V2L17 5 13 11 9 10 5 12 4 16H-4L-5 12-9 10-13 11-17 5-14 2V-2L-17-5-13-11-9-10-5-12Z';
</script>
<template>
<ParticleHeadIcon v-if="state==='thinking'" class="hologram-state-icon"/>
<svg v-else class="hologram-state-icon" viewBox="0 0 60 48" fill="none" aria-hidden="true">
  <defs>
    <linearGradient :id="uid+'-body'" x1=".1" y1="0" x2=".85" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#e8ffff"/><stop offset=".3" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".22"/></linearGradient>
    <linearGradient :id="uid+'-metal'" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e5ffff"/><stop offset=".22" stop-color="currentColor"/><stop offset=".7" stop-color="currentColor" stop-opacity=".5"/><stop offset="1" stop-color="currentColor" stop-opacity=".2"/></linearGradient>
    <radialGradient :id="uid+'-brain'" cx=".35" cy=".3" r=".7"><stop stop-color="#d6fbff" stop-opacity=".3"/><stop offset=".5" stop-color="currentColor" stop-opacity=".13"/><stop offset="1" stop-color="#031b34" stop-opacity=".5"/></radialGradient>
  </defs>
  <g v-if="state==='running'">
    <g class="gear-large"><g transform="translate(20 21)"><path :d="gear" :fill="'url(#'+uid+'-metal)'" stroke="currentColor" stroke-width="1"/><circle r="6" fill="#071019" stroke="currentColor" stroke-width="2"/></g></g>
    <g class="gear-small"><g transform="translate(44 35) scale(.65)"><path :d="gear" :fill="'url(#'+uid+'-metal)'" stroke="currentColor" stroke-width="1"/><circle r="6" fill="#071019" stroke="currentColor" stroke-width="2"/></g></g>
  </g>
  <g v-else-if="['editing','summarizing'].includes(state)" class="writing-pen">
    <path d="M16 31 37 9 47 19 25 40 12 44Z" :fill="'url(#'+uid+'-body)'" stroke="currentColor" stroke-width="1.4"/>
    <path d="M37 9 42 4 52 14 47 19Z" :fill="'url(#'+uid+'-metal)'" stroke="currentColor" stroke-width="1.1"/>
    <path d="M16 31 25 40 12 44Z" fill="currentColor"/><path d="m12 44 2-6 4 4Z" fill="#071019"/>
    <path d="m23 31 19-19" stroke="#edfffc" stroke-width="2" opacity=".8"/>
    <path class="writing-line" d="M28 44H48" stroke="currentColor" stroke-width="1.5" stroke-dasharray="24"/>
  </g>
  <g v-else-if="state==='collaborating'" stroke="currentColor" stroke-width="1.5">
    <path d="M29 5C15 5 6 12 6 22 6 29 10 34 17 37L13 44 27 39C43 40 53 32 53 22 53 12 43 5 29 5Z" :fill="'url(#'+uid+'-body)'" fill-opacity=".2"/>
    <circle class="hologram-chat-dot" cx="20" cy="22" r="2.3" fill="currentColor"/><circle class="hologram-chat-dot" cx="30" cy="22" r="2.3" fill="currentColor"/><circle class="hologram-chat-dot" cx="40" cy="22" r="2.3" fill="currentColor"/>
  </g>
  <g v-else-if="state==='command'" stroke="currentColor" stroke-width="1.6">
    <rect x="5" y="9" width="50" height="32" rx="4" :fill="'url(#'+uid+'-metal)'" fill-opacity=".25"/><path d="m14 18 8 7-8 7"/><path class="command-cursor" d="M27 33H37"/><path v-for="x in [42,47,52]" :key="x" class="command-bar" :d="'M'+x+' 26v6'"/>
  </g>
  <g v-else stroke="currentColor"><circle cx="29" cy="24" r="11" opacity=".3"/><circle cx="29" cy="24" r="4" fill="currentColor"/></g>
</svg>
</template>
