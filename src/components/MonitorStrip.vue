<script setup lang="ts">
import { computed } from 'vue';
import { useBoard } from '../store/board';
import { Warning, RefreshRight, CircleCheck, Connection } from '../assets/images/icons';
/** @author dengwei @date 2026-09-30 17:24:53 @desc 用运行计数、心跳和持续异常提示呈现无人值守状态。 */
const props = defineProps<{ now: number }>();
const board = useBoard();
const active = computed(() => board.tasks.filter(task => !task.archived && task.status === 'active').length);
const reports = computed(() => board.tasks.filter(task => task.reported && props.now - task.reported.lastSeen < 300));
const problems = computed(() => board.agents.filter(task => (task.status === 'attention' && props.now - task.updatedAt < 900) || (task.reported && task.status === 'unknown')));
const disconnected = computed(() => !board.loading && (!board.connected || !!board.error || (!!board.snapshot?.syncedAt && props.now - board.snapshot.syncedAt > 25)));
</script>
<template>
  <section class="monitor-strip" :class="{ alarming: disconnected }" :role="disconnected ? 'alert' : 'status'">
    <div class="monitor-health"><component :is="disconnected ? Warning : CircleCheck" class="icon" /><div><strong>{{ disconnected ? '看板数据连接中断' : '持续监测中' }}</strong><small>{{ disconnected ? (board.error || '未收到活动源心跳，正在自动重连') : '自动采集 · 主动事件最长保留 7 天' }}</small></div></div>
    <div class="monitor-stat"><strong>{{ active }}</strong><span>运行节点</span></div><div class="monitor-stat"><strong>{{ reports.length }}</strong><span>最近上报</span></div>
    <button class="monitor-stat problem-stat" :disabled="!problems.length" @click="board.selectAgent(problems[0])"><strong>{{ problems.length }}</strong><span>近期异常节点</span></button>
    <div class="heartbeat-meter"><Connection class="icon" /><span>{{ board.snapshot?.syncedAt ? `采集心跳 ${Math.max(0, Math.floor(now - board.snapshot.syncedAt))} 秒前` : '等待首个心跳' }}</span></div>
    <button class="reconnect-button" @click="board.reconnect()"><RefreshRight class="icon" />恢复看板连接</button>
  </section>
</template>
