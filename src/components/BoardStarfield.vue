<script setup lang="ts">
import {ref} from 'vue';
import {useStarfield} from '../hooks/useStarfield';
import {useStarParticles} from '../hooks/useStarParticles';
/** @author dengwei @date 2026-10-10 14:54:11 @desc 无星点深空星云底图叠加独立动态星光粒子，保持空间层次与微弱闪烁。 */
const surface=ref<HTMLElement>();
const canvas=ref<HTMLCanvasElement>();
const left=useStarfield(surface);
const {count,running}=useStarParticles(canvas);
</script>
<template><div ref="surface" class="board-starfield" :style="{left}" aria-hidden="true"><canvas ref="canvas" class="star-particle-canvas" :data-particle-count="count" :data-particles-running="running"/></div></template>
<style>
.workspace {position:relative;isolation:isolate;}
.board-starfield {position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden;background:linear-gradient(90deg,rgba(7,11,18,.3),rgba(7,11,18,.42)),url('../assets/images/starless-nebula-20261010.png') center/cover no-repeat;}
.board-starfield::after {content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(17,22,28,.18),transparent 45%,rgba(9,13,19,.25));}
.star-particle-canvas {position:absolute;inset:0;display:block;width:100%;height:100%;}
:root[data-theme='light'] .board-starfield {opacity:.16;}
:root:not([data-theme='light']) .layout-duplex::before {display:none;}
</style>
