<script setup lang="ts">
import { ref, computed } from 'vue';
import { useBoard } from '../store/board';
import { Connection, ArrowDown } from '../assets/images/icons';
import { displayName, shortText, clock } from '../hooks/useTask';
import SkeletonCard from './SkeletonCard.vue';
import {useActivityListMovement} from '../hooks/useActivityListMovement';
import {useBreathingPreference} from '../hooks/useBreathingPreference';
import {useActivityRoll} from '../hooks/useActivityRoll';
import { activityIcons, activityLabels } from '../hooks/useActivity';
/** @author dengwei @date 2026-10-10 14:10:29 @desc 全局实时活动流，新记录纵向滚入并平滑移动已有记录，点击定位到对应任务与智能体。 */
const board = useBoard(), scope = ref<'all' | 'current'>('all');
const visible = computed(() => board.activity.filter(event => scope.value === 'all' || event.task.id === board.rootId || board.agents.some(agent => agent.id === event.task.id)).slice(0, 30));
const rows=ref<HTMLElement>(),rich=useBreathingPreference();
useActivityListMovement(rows,computed(()=>visible.value.map(event=>event.task.id+event.id)),rich);
const {enter,leave,cancel}=useActivityRoll(rich);
const latest = computed(() => visible.value[0]);
function locate(taskId: string) {
  let task = board.tasks.find(item => item.id === taskId);
  const target = task;
  const visited = new Set<string>();
  while (task?.parentId && !visited.has(task.id)) { visited.add(task.id); const parent = board.tasks.find(item => item.id === task!.parentId); if (!parent) break; task = parent; }
  if (task && target) { board.selectRoot(task); board.selectAgent(target); }
}
</script>
<template>
  <section class="activity-feed" :class="{collapsed:board.activityCollapsed}">
    <header class="feed-heading"><Connection class="icon" /><h2>实时活动</h2><div v-if="board.activityCollapsed" class="activity-ticker-viewport"><Transition :css="false" @enter="enter" @leave="leave" @enter-cancelled="cancel" @leave-cancelled="cancel"><button v-if="board.activityCollapsed && latest" :key="latest.task.id+latest.id" class="activity-ticker" @click="locate(latest.task.id)" :title="latest.text"><component :is="activityIcons[latest.kind]" class="icon small" :class="latest.kind"/><time>{{clock(latest.time)}}</time><strong>{{displayName(latest.task)}}</strong><span :class="latest.kind">{{activityLabels[latest.kind]}}</span><p>{{shortText(latest.text,200)}}</p></button><span v-else-if="board.activityCollapsed" class="ticker-empty">等待新的活动</span></Transition></div><label><span class="sr-only">活动范围</span><select v-model="scope"><option value="all">所有任务的最近活动</option><option value="current">当前任务的最近活动</option></select></label><button class="feed-collapse-button" :aria-expanded="!board.activityCollapsed" aria-controls="live-activity-list" @click="board.activityCollapsed=!board.activityCollapsed"><ArrowDown class="icon small" :class="{folded:!board.activityCollapsed}"/>{{board.activityCollapsed?'展开活动':'收起活动'}}</button></header>
    <SkeletonCard v-if="board.loading && !board.activityCollapsed" :lines="4" />
    <div v-else-if="!board.activityCollapsed" ref="rows" class="feed-scroll"><TransitionGroup :css="false" @enter="enter" @leave="leave" @enter-cancelled="cancel" @leave-cancelled="cancel" id="live-activity-list" tag="div" class="activity-rolling-list"><button v-for="event in visible" :key="event.task.id + event.id" :data-activity-id="event.task.id+event.id" class="activity-row" @click="locate(event.task.id)"><time>{{ clock(event.time) }}</time><component :is="activityIcons[event.kind]" class="icon activity-symbol" :class="event.kind" /><strong :title="event.task.title">{{ event.task.id === board.rootId ? '主智能体' : displayName(event.task) }}</strong><span class="activity-kind" :class="event.kind">{{ activityLabels[event.kind] }}<small v-if="event.source === 'protocol'" class="protocol-mark">上报</small></span><p :title="event.text">{{ shortText(event.text, 260) }}</p></button><p v-if="!visible.length" class="empty-panel">暂无活动，新的记录会自动出现在这里</p></TransitionGroup></div>
  </section>
</template>
