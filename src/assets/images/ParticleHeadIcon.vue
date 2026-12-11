<script setup lang="ts">
import {spatialHead} from '../../hooks/useParticleHead';
/** @author dengwei @date 2026-10-12 15:28:45 @desc 粒子人头以真实 CSS 三维坐标旋转，不使用平面翻转或透明度闪烁模拟体积。 */
const points=spatialHead();
</script>
<template><span class="particle-head-scene" aria-hidden="true"><span class="particle-head-rotor"><i v-for="(point,index) in points" :key="index" :style="{transform:`translate3d(${point.x}px,${point.y}px,${point.z}px)`,width:point.size+'px',height:point.size+'px',opacity:point.opacity}"/></span></span></template>
<style>
.particle-head-scene {position:relative;display:inline-block;perspective:110px;overflow:visible;color:inherit;filter:none!important;}
.particle-head-rotor {position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d;transform:scale(var(--particle-head-scale,1)) rotateX(-8deg) rotateY(-25deg);}
.particle-head-rotor i {position:absolute;display:block;border-radius:50%;background:currentColor;box-shadow:0 0 1.5px currentColor;backface-visibility:visible;}
.state-motion .particle-head-rotor {animation:particle-head-turn 9s linear infinite;}
@keyframes particle-head-turn {from{transform:scale(var(--particle-head-scale,1)) rotateX(-8deg) rotateY(0deg);}to{transform:scale(var(--particle-head-scale,1)) rotateX(-8deg) rotateY(360deg);}}
</style>
