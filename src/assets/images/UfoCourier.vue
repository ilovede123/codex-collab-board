<script setup lang="ts">
import {ref} from 'vue';
import ufo from './ufo-courier.svg';
import {useUfoMotion} from '../../hooks/useUfoMotion';
/** @author dengwei @date 2026-10-10 12:17:01 @desc 金属飞碟通信载体，玻璃舱、推进光晕及环绕粒子独立于飞行路径。 */
const surface=ref<HTMLElement>();
useUfoMotion(surface);
</script>
<template><span ref="surface" class="ufo-courier"><span class="ufo-engine-glow"/><img class="ufo-metal-body" :src="ufo" alt="" draggable="false"/><i v-for="particle in 6" :key="particle" class="ufo-orbit-particle"/></span></template>
