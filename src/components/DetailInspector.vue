<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useBoard } from '../store/board';
import { useReadingValue } from '../hooks/useReadingValue';
import { User, ArrowRight, Close, Clock, ChatDotRound } from '../assets/images/icons';
import { displayName, clock, shortText } from '../hooks/useTask';
import StatusBadge from './StatusBadge.vue';
import SkeletonCard from './SkeletonCard.vue';
import RunningIndicator from './RunningIndicator.vue';
import { activityIcons, activityLabels, executionLabel } from '../hooks/useActivity';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 展示最新进展与事件记录，严格不展示工具参数和原始输出。 */
const board = useBoard(), tab = ref<'progress' | 'log'>('progress');
const reading = useReadingValue(()=>board.selected?.progress || '暂无进展消息。新的活动会自动更新。');
const parent = computed(() => board.tasks.find(task => task.id === board.selected?.parentId));
const events = computed(() => [...(board.selected?.events || [])].reverse());
watch(() => board.selectedId, () => { tab.value = 'progress'; reading.reset(); });
</script>
<template>
  <aside class="detail-inspector">
    <header class="section-heading"><h2>智能体详情</h2><button v-if="board.selected" class="icon-button" aria-label="关闭智能体详情" @click="board.selectedId = ''"><Close class="icon small" /></button></header>
    <SkeletonCard v-if="board.loading" :lines="4" />
    <template v-else-if="board.selected">
      <div class="inspector-identity"><div class="identity-avatar"><User class="icon" /></div><div class="identity-copy"><div class="identity-heading"><strong :title="board.selected.title">{{ board.selected.id === board.rootId ? '主智能体' : displayName(board.selected) }}</strong><StatusBadge :status="board.selected.status" compact /></div><p>{{ board.selected.model || '模型未记录' }}</p></div></div>
      <div class="breadcrumb"><span>隶属于</span><span :title="board.root?.title">{{ board.root?.title }}</span><ArrowRight class="icon tiny" /><span>{{ parent?.id === board.rootId ? '主智能体' : parent ? displayName(parent) : '父任务' }}</span></div>
      <div v-if="board.selected.status==='active'" class="inspector-live-state"><span class="inspector-state-dot"/><span>{{executionLabel(board.selected)}}</span></div><div class="inspector-tabs" role="tablist" aria-label="智能体详情视图"><button role="tab" :aria-selected="tab === 'progress'" :class="{ active: tab === 'progress' }" @click="tab = 'progress'">最新进展</button><button role="tab" :aria-selected="tab === 'log'" :class="{ active: tab === 'log' }" @click="tab = 'log'">执行记录</button></div>
      <div class="inspector-scroll">
        <Transition name="progress-notice" mode="out-in"><article v-if="tab === 'progress'" :key="board.selected.id+reading.displayed.value" class="latest-message progress-notification" tabindex="0" @mouseenter="reading.hold(true)" @mouseleave="reading.hold(false)" @focus="reading.hold(true)" @blur="reading.hold(false)" :class="board.selected.status"><div class="progress-notice-label"><ChatDotRound class="icon small"/><strong>最新进展</strong><small v-if="reading.pending.value" class="reading-pending">有新进展</small></div><div class="message-heading"><span>来自智能体的真实更新</span><time>{{ clock(board.selected.progressAt || board.selected.updatedAt) }}</time></div><p>{{reading.displayed.value}}</p><span v-if="board.selected.error" class="error-text">{{ board.selected.error }}</span></article></Transition>
        <h3 class="timeline-heading">{{ tab === 'progress' ? '近期执行活动' : `执行记录 (${events.length})` }}</h3>
        <TransitionGroup name="inspector-event" tag="ol" class="event-timeline"><li v-for="event in (tab === 'progress' ? events.slice(0, 8) : events)" :key="event.id" :class="event.kind"><component :is="activityIcons[event.kind]" class="icon timeline-symbol" :class="event.kind" /><div class="event-row"><time>{{ clock(event.time) }}</time><span>{{ activityLabels[event.kind] }}<small v-if="event.source === 'protocol'" class="protocol-mark">上报</small></span></div><p>{{ event.text }}</p></li></TransitionGroup>
        <p v-if="!events.length" class="empty-panel">暂无执行记录</p>
      </div>
    </template>
    <div v-else class="inspector-empty"><User class="icon" /><p>点击图中的智能体<br />查看最新进展与执行记录</p></div>
  </aside>
</template>
