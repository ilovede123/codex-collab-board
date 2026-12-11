<script setup lang="ts">
import {computed,nextTick,onBeforeUnmount,onMounted,ref,watch} from 'vue';
import type {Task} from '../../api/types';
import {agentIdentity} from '../hooks/useAgentIdentity';
import {latestTaskSummary} from '../hooks/useTaskFocus';
import {displayName} from '../hooks/useTask';
import {useSummaryFollow} from '../hooks/useSummaryFollow';
import SummaryMarkdown from './SummaryMarkdown.vue';
import '../styles/hologram-summary-screen.css';
/** @author dengwei @date 2026-10-13 14:20:46 @desc 摘要屏保留滚动与全息效果，正文完成回执携带实际呈现版本，避免旧打字回调误标新摘要已读。 */
const props=defineProps<{task:Task;primary?:boolean;identitySlot:number;rich:boolean;summaryRevision:number}>();
const emit=defineEmits<{close:[];pin:[pinned:boolean];typed:[revision:number]}>();
const latest=computed(()=>latestTaskSummary(props.task));
const identity=computed(()=>agentIdentity(props.task.id,props.primary,props.identitySlot));
const title=computed(()=>props.primary?'主智能体':`#${String(props.identitySlot+1).padStart(2,'0')} ${displayName(props.task)}`);
const surface=ref<HTMLElement>(),reading=ref<HTMLElement>(),pinned=ref(false);
useSummaryFollow(reading);
let observer:MutationObserver|undefined,revision=0,reported=-1,mounted=false,armed=false,presentedRevision=props.summaryRevision;
function reportCompleted(){
  const markdown=surface.value?.querySelector<HTMLElement>('.summary-markdown');
  if(!mounted||!armed||!markdown||markdown.dataset.typing==='true'||reported===revision)return;
  reported=revision;emit('typed',presentedRevision);
}
async function resetCompletion(){
  const current=++revision,expectedRevision=props.summaryRevision;armed=false;
  // 等安全 Markdown 更新及新打字机初始化完成，避免旧正文取消时移除属性产生误报。
  await nextTick();await nextTick();
  if(!mounted||current!==revision||expectedRevision!==props.summaryRevision)return;
  presentedRevision=expectedRevision;armed=true;reportCompleted();
}
function togglePin(){pinned.value=!pinned.value;emit('pin',pinned.value);}
// 新正文到达时立即撤销旧回执，显示完成事件携带实际呈现的摘要版本。
watch([()=>props.task.id,()=>latest.value.text,()=>props.rich,()=>props.summaryRevision],resetCompletion,{flush:'sync'});
onMounted(()=>{
  mounted=true;observer=new MutationObserver(reportCompleted);
  if(surface.value)observer.observe(surface.value,{subtree:true,attributes:true,attributeFilter:['data-typing']});
  void resetCompletion();
});
onBeforeUnmount(()=>{mounted=false;observer?.disconnect();});
</script>
<template>
  <section ref="surface" class="hologram-summary-screen" :class="{'has-motion':rich,'is-pinned':pinned}" :style="{'--hologram-color':identity.color}" :data-agent-id="task.id" :aria-label="title+'最新摘要'">
    <span class="hologram-screen-scan" aria-hidden="true"/>
    <span class="hologram-screen-port" aria-hidden="true"/>
    <span class="hologram-screen-top-trace" aria-hidden="true"/>
    <span class="hologram-screen-bottom-trace" aria-hidden="true"/>
    <span class="hologram-screen-opening-line" aria-hidden="true"/>
    <header class="hologram-screen-heading">
      <h3>最新摘要 <span>· {{title}}</span></h3>
      <div class="hologram-screen-actions">
        <button type="button" :aria-pressed="pinned" :aria-label="pinned?'取消固定摘要':'固定摘要'" @click="togglePin">{{pinned?'已固定':'固定'}}</button>
        <span aria-hidden="true">·</span>
        <button type="button" aria-label="关闭最新摘要" @click="emit('close')">关闭</button>
      </div>
    </header>
    <div ref="reading" class="hologram-screen-reading" tabindex="0" aria-label="最新摘要滚动阅读区">
      <SummaryMarkdown :text="latest.text || '等待最新摘要…'" :typing="rich && !!latest.text" progressive/>
    </div>
    <span class="hologram-screen-edge-light" aria-hidden="true"/>
  </section>
</template>
