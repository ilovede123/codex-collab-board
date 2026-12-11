<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount} from 'vue';
import SummaryMarkdown from './SummaryMarkdown.vue';
import {useSummaryFollow} from '../hooks/useSummaryFollow';
import {briefDate} from '../hooks/useTask';
import {useSummaryHistoryPlacement} from '../hooks/useSummaryHistoryPlacement';
import {useOutsidePointer} from '../hooks/useOutsidePointer';
import '../styles/summary-history-hologram.css';
/** @author dengwei @date 2026-10-12 16:21:52 @desc 主题色全息历史时间流；复用右侧对齐、外部关闭与最新置底逻辑，手动上滚暂停跟随。 */
const props=defineProps<{name:string;entries:{text:string;time:number;source:string}[];anchor?:HTMLElement;fresh?:boolean;color?:string;orbit?:boolean}>();
const emit=defineEmits<{close:[]}>();const scroller=ref<HTMLElement>(),surface=ref<HTMLElement>();
useOutsidePointer(surface,()=>emit('close'),()=>props.anchor?.querySelector('.agent-history-toggle,[data-history-trigger]'));
const position=useSummaryHistoryPlacement(computed(()=>props.anchor),computed(()=>!!props.orbit));
const {following}=useSummaryFollow(scroller);
function key(event:KeyboardEvent){if(event.key==='Escape')emit('close');}
onMounted(()=>window.addEventListener('keydown',key));onBeforeUnmount(()=>window.removeEventListener('keydown',key));
</script>
<template>
  <Teleport to="body">
    <aside ref="surface" class="summary-history-panel hologram-history-panel" :style="{...position,'--history-accent':color||'#94cfff','--summary-latest-color':fresh?color:'var(--history-summary,#bcc1c9)'}" :aria-label="name+'摘要历史'">
      <header class="hologram-history-header">
        <div class="hologram-history-heading"><span class="hologram-history-eyebrow">摘要历史 · {{entries.length}} 条记录</span><strong>{{name}}</strong></div>
        <button class="hologram-history-close" aria-label="关闭摘要历史" @click="emit('close')">关闭</button>
      </header>
      <div ref="scroller" class="summary-history-scroll" tabindex="0" aria-label="历史摘要滚动区">
        <section v-for="(entry,index) in entries" :key="entry.time+'-'+index" :class="{'history-latest':index===entries.length-1}">
          <div class="hologram-history-entry-meta"><time>{{briefDate(entry.time)}}</time><span>{{index===entries.length-1?'最新摘要':entry.source}}</span></div>
          <SummaryMarkdown :text="entry.text"/>
        </section>
        <p v-if="!entries.length" class="hologram-history-empty">暂无摘要记录</p>
      </div>
      <footer class="hologram-history-footer"><span class="hologram-history-follow-light" :class="{'is-following':following}"/><span>{{following?'正在跟随最新摘要':'正在查看历史 · 滚动到底部恢复跟随'}}</span></footer>
    </aside>
  </Teleport>
</template>

