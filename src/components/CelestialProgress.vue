<script setup lang="ts">
import {computed,ref,toRef} from 'vue';
import {useConstellationTicks} from '../hooks/useConstellationTicks';
import {useDashboardSettings} from '../store/dashboardPreferences';
import {useBreathingPreference} from '../hooks/useBreathingPreference';
import {useProgressVisibility} from '../hooks/useProgressVisibility';
import frontierPlanet from '../assets/images/stage-planet.svg';
import CometTail from './CometTail.vue';
import cometSprite from '../assets/images/progress-comet-v2.png';
import lampStates from '../assets/images/progress-glass-lamp-states-20261012.png';
/** @author dengwei @date 2026-10-12 10:54:06 @desc 真实进度完成后灯点同步呼吸，彗星继续逐帧形变；动效开关及页面可见性统一控制动画生命周期。 */
const props=defineProps<{displayed:number;target:number|null}>();
const settings=useDashboardSettings(),enabled=useBreathingPreference(),visible=useProgressVisibility();
const looping=computed(()=>enabled.value && visible.value && props.target!==null && props.target>0 && props.target<=100);
const percent=computed(()=>Math.max(0,Math.min(100,props.displayed)));
const surface=ref<HTMLElement>();
const {ticks,frontierStep,flowDuration}=useConstellationTicks(surface,toRef(props,'target'));
</script>
<template>
<div ref="surface" class="celestial-progress" :class="[settings.progressStyle,{'is-looping':looping,'is-unknown':target===null,'is-complete':target===100}]" :style="{'--displayed-progress':percent+'%','--flow-duration':flowDuration+'s'}" aria-hidden="true">
  <div class="metric-rail"><span :style="{width:target===null?'0%':percent+'%' }"/></div>
  <template v-if="settings.progressStyle==='constellation'"><div class="constellation-ticks"><i v-for="(tick,index) in ticks" :key="tick" :class="{lit:target!==null && percent>0 && percent>=tick}" :style="{'--tick-delay':index*.16-flowDuration+'s',left:tick+'%'}"><span class="constellation-lamp constellation-lamp-off" :style="{backgroundImage:`url(${lampStates})`}"/><span class="constellation-lamp constellation-lamp-on" :style="{backgroundImage:`url(${lampStates})`}"/></i></div><img v-if="target!==null && percent>0" :src="frontierPlanet" alt="" class="constellation-frontier" :style="{left:percent+'%','--frontier-delay':frontierStep*.16-flowDuration+'s'}"/><div class="constellation-scale"><span v-for="tick in [0,25,50,75,100]" :key="tick">{{tick}}<small>%</small></span></div></template>
  <div v-else-if="target!==null && percent>0" class="comet-flight"><div class="comet-tail-window"><span class="comet-flame"><CometTail :looping="looping"/></span></div><img class="comet-core" :src="cometSprite" alt=""/></div>
</div>
</template>
<style scoped>
.celestial-progress {position:relative;min-width:0;margin:13px 0 10px;height:31px;--progress-ink:#86baff;}
.verification .celestial-progress {--progress-ink:#82d7b7;}
.celestial-progress .metric-rail {position:absolute;inset:4px 0 auto;display:block;height:5px;margin:0;border-radius:8px;background:var(--border);overflow:hidden;}
.celestial-progress .metric-rail>span {position:relative;display:block;height:100%;background:var(--progress-ink);border-radius:inherit;overflow:hidden;}
.comet-flight {position:absolute;left:0;right:0;top:-20px;height:54px;overflow:visible;pointer-events:none;}
/* 尾焰按轨道起点柔和收边，独立头部不受已完成宽度的遮罩影响。 */
.comet-tail-window {position:absolute;inset:0;mask-image:linear-gradient(to right,transparent,#000 12px);}
.comet-core {position:absolute;left:var(--displayed-progress);top:50%;width:180px;max-width:none;height:auto;transform:translate(-88.5%,-50%);mask-image:linear-gradient(to right,transparent 72%,#000 86%);}
.comet-flame {position:absolute;left:var(--displayed-progress);top:50%;width:min(180px,calc(var(--displayed-progress) + 22px));aspect-ratio:1;transform:translate(-86.8%,-58%);transform-origin:86.8% 58%;mask-image:linear-gradient(to right,transparent,#000 12%,#000 65%,transparent 88%);opacity:.9;}

.verification .comet-core,.verification .comet-flame {filter:hue-rotate(-30deg) saturate(.65);}
.is-looping .comet-flame {animation:comet-tail-sway 2.8s ease-in-out infinite!important;}

.constellation .metric-rail {height:1px;top:6px;}
.constellation-ticks {position:absolute;top:-1px;left:0;right:0;height:14px;--lamp-hue:25deg;}
.verification .constellation-ticks {--lamp-hue:-30deg;}
.constellation-ticks i {position:absolute;top:50%;width:18px;aspect-ratio:1;transform:translate(-50%,-50%);}
.constellation-lamp {position:absolute;inset:0;background-size:200% 100%;background-repeat:no-repeat;}
.constellation-lamp-off {background-position:0% 0%;filter:hue-rotate(var(--lamp-hue));}
.constellation-lamp-on {background-position:100% 0%;opacity:0;filter:hue-rotate(var(--lamp-hue)) drop-shadow(0 0 2px var(--progress-ink));}
.constellation-ticks i.lit .constellation-lamp-on {opacity:.45;}
.is-complete .constellation-ticks i.lit .constellation-lamp-on {opacity:1;}
.is-looping:not(.is-complete) .constellation-ticks i.lit .constellation-lamp-on {animation:constellation-flow var(--flow-duration) linear var(--tick-delay) infinite!important;}
/* 完成态统一相位，所有灯点缓慢亮起、熄灭；不沿用未完成态逐点延迟。 */
.is-looping.is-complete .constellation-ticks i .constellation-lamp-on {animation:constellation-complete-breath 4.6s ease-in-out infinite!important;}
.constellation-frontier {position:absolute;top:-5px;width:23px;height:23px;transform:translateX(-50%);color:var(--progress-ink);filter:drop-shadow(0 0 4px var(--progress-ink));}
.is-looping:not(.is-complete) .constellation-frontier {animation:frontier-breath var(--flow-duration) ease-in-out var(--frontier-delay) infinite!important;}
.is-looping.is-complete .constellation-frontier {animation:frontier-complete-breath 4.6s ease-in-out infinite!important;}
.is-complete .constellation-frontier {filter:brightness(1.3) drop-shadow(0 0 5px var(--progress-ink));}
.constellation .metric-rail>span {box-shadow:0 0 6px var(--progress-ink);}
.constellation-scale {position:absolute;left:0;right:0;top:18px;display:flex;justify-content:space-between;font-size:9px;line-height:1;color:var(--muted);font-variant-numeric:tabular-nums;}
.constellation-scale small {font-size:8px;}
.celestial-progress:not(.is-looping) * {animation:none!important;}
:root[data-theme='light'] .celestial-progress {--progress-ink:#3776bc;}
:root[data-theme='light'] .verification .celestial-progress {--progress-ink:#288564;}

@keyframes comet-tail-sway {0%,100% {transform:translate(-86.8%,-58%) rotate(-1.2deg);}50% {transform:translate(-86.8%,-58%) rotate(1.2deg);}}
/* 相邻灯点错开点亮并渐退，光峰始终从左向右行进，未完成区不参与流光。 */
@keyframes constellation-flow {
  0%,20%,100% {opacity:.2;filter:hue-rotate(var(--lamp-hue)) drop-shadow(0 0 2px var(--progress-ink));}
  6% {opacity:1;filter:hue-rotate(var(--lamp-hue)) brightness(1.3) drop-shadow(0 0 3px #dfffff) drop-shadow(0 0 7px var(--progress-ink)) drop-shadow(0 0 13px var(--progress-ink));}
}
@keyframes frontier-breath {
  0%,68%,100% {filter:brightness(1) drop-shadow(0 0 3px var(--progress-ink));}
  14%,25% {filter:brightness(1.6) drop-shadow(0 0 5px #eaffff) drop-shadow(0 0 12px var(--progress-ink));}
}
@keyframes constellation-complete-breath {
  0%,100% {opacity:0;filter:hue-rotate(var(--lamp-hue)) brightness(.8) drop-shadow(0 0 0 transparent);}
  45%,55% {opacity:1;filter:hue-rotate(var(--lamp-hue)) brightness(1.35) drop-shadow(0 0 3px #eaffff) drop-shadow(0 0 9px var(--progress-ink));}
}
@keyframes frontier-complete-breath {
  0%,100% {filter:brightness(1) drop-shadow(0 0 3px var(--progress-ink));}
  45%,55% {filter:brightness(1.55) drop-shadow(0 0 6px #eaffff) drop-shadow(0 0 12px var(--progress-ink));}
}
</style>

