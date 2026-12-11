<script setup lang="ts">
import {PhGear} from "@phosphor-icons/vue";
/** @author dengwei @date 2026-10-10 13:00:08 @desc 四态共用线条语言，思考波点、协作往返、终端节拍、摘要书写。 */
import HologramStateIcon from './HologramStateIcon.vue';
defineProps<{state:string}>();
</script>
<template><span v-if="state==='thinking'" class="state-activity-icon thinking-brain"><HologramStateIcon state="thinking" class="shared-particle-head"/><i class="thinking-dot"/><i class="thinking-dot"/></span><span v-else-if="state==='running'" class="state-activity-icon running-gears"><PhGear class="running-gear gear-large" :size="23"/><PhGear class="running-gear gear-small" :size="15"/></span><svg v-else class="state-activity-icon" viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g v-if="state==='thinking'"><circle v-for="(x,index) in [8,18,28]" :key="index" class="thinking-dot" :cx="x" cy="13" r="2.5" fill="currentColor" stroke="none"/></g><g v-else-if="state==='collaborating'"><circle cx="6" cy="12" r="4"/><circle cx="30" cy="12" r="4"/><path d="M10 12h16" opacity=".3"/><circle class="collaboration-packet" cx="8" cy="12" r="2" fill="currentColor" stroke="none"/></g><g v-else-if="state==='command'"><rect x="2" y="3" width="32" height="18" rx="4"/><path d="m7 8 4 4-4 4"/><path class="command-cursor" d="M14 16h5"/><path v-for="(x,index) in [23,27,31]" :key="index" class="command-bar" :d="`M${x} 13v3`"/></g><g v-else-if="['summarizing','editing'].includes(state)"><path v-for="(y,index) in [6,12,18]" :key="index" class="writing-line" :d="`M3 ${y}h20`"/><path class="writing-pen" d="m23 15 4-4 3 3-4 4-4 1z"/></g><circle v-else cx="18" cy="12" r="3" fill="currentColor" stroke="none"/></svg></template>

<style scoped>
.shared-particle-head {--particle-head-scale:.65;width:27px;height:25px;flex:0 0 27px;color:inherit;filter:drop-shadow(0 0 1px currentColor);transform:perspective(70px) rotateY(-18deg) rotateX(7deg);}
</style>
