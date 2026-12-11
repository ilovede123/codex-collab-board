<script setup lang="ts">
import {computed} from 'vue';
import StagePlanet from './StagePlanet.vue';
import {useProgressVisibility} from '../hooks/useProgressVisibility';
/** @author dengwei @date 2026-10-10 17:43:00 @desc 登记状态复用行星与卫星动画，等待保持静态，关闭动效或后台隐藏立即暂停。 */
const props=defineProps<{registering:boolean;title:string;detail:string;enabled:boolean}>();
const visible=useProgressVisibility();
const moving=computed(()=>props.registering && props.enabled && visible.value);
</script>
<template><div class="work-registration" :class="{registering,'registration-moving':moving}" role="status" aria-live="polite" :aria-busy="registering"><StagePlanet class="registration-planet" :state="registering?'running':'pending'" :phase="0" :enabled="moving"/><div><h1><span class="registration-title" :data-text="title">{{title}}</span></h1><p>{{detail}}</p></div></div></template>
<style scoped>
.work-registration {display:flex;align-items:center;gap:16px;min-height:70px;max-width:100%;}
.work-registration>div {min-width:0;}
.work-registration .registration-planet {width:48px;height:48px;flex:0 0 48px;}
.work-registration p {margin:6px 0 0;color:var(--muted);font-size:12px;line-height:1.5;}
.work-registration.registering h1 {color:var(--agent-blue,var(--accent));}
.registration-title {position:relative;display:inline-block;}
/* 透明深色扫光复制文字轮廓，背景和行星不受影响。 */
.registration-moving .registration-title::after {content:attr(data-text);position:absolute;inset:0;pointer-events:none;color:transparent;background:linear-gradient(105deg,transparent 38%,rgba(0,0,0,.12) 45%,rgba(0,0,0,.32) 50%,rgba(0,0,0,.12) 55%,transparent 62%);background-size:260% 100%;background-clip:text;-webkit-background-clip:text;animation:registration-text-sweep 3.2s linear infinite!important;}
@keyframes registration-text-sweep {from{background-position:160% 0;}to{background-position:-60% 0;}}
@media(max-width:760px) {.work-registration {gap:12px;}.work-registration .registration-planet {width:40px;height:40px;flex-basis:40px;}}
</style>
