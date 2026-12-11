<script setup lang="ts">
/** @author dengwei @date 2026-09-30 18:34:00 @desc 统一的轻量运行节奏，工具执行与协作等待使用不同速度。 */
withDefaults(defineProps<{phase?:string; label?:string}>(),{phase:'progress',label:'正在运行'});
</script>
<template><span class="running-indicator" :class="phase" role="img" :aria-label="label"><i/><i/><i/></span></template>
