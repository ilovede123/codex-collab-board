<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, computed } from 'vue';
import { useBoard } from './store/board';
import { Setting, Warning, RefreshRight } from './assets/images/icons';
import boardIcon from './assets/images/board-app.png';
import type { ThemeSource } from '../api/types';
import { openTaskRecovery } from '../api/modules/activities';
import DashboardSettings from './components/DashboardSettings.vue';
import {useDashboardSettings} from './store/dashboardPreferences';
import TaskSidebar from './components/TaskSidebar.vue';
import BoardStarfield from './components/BoardStarfield.vue';
import WorkPanel from './components/WorkPanel.vue';
import ConversationTransition from './components/ConversationTransition.vue';
import {useBreathingPreference} from './hooks/useBreathingPreference';
import GraphCanvas from './components/GraphCanvas.vue';
import DetailInspector from './components/DetailInspector.vue';
import ActivityFeed from './components/ActivityFeed.vue';
import MonitorStrip from './components/MonitorStrip.vue';
import FullScreenControl from './components/FullScreenControl.vue';
import DecisionInbox from './components/DecisionInbox.vue';
import {useFullScreen} from './hooks/useFullScreen';
import {useFullscreenChrome} from './hooks/useFullscreenChrome';
import {useConversationCarousel} from './hooks/useConversationCarousel';
import {useCarouselInteractionGuard} from './hooks/useCarouselInteractionGuard';
import {useDecisionPending} from './hooks/useDecisionPending';
import './styles/fullscreen-chrome.css';
/** @author dengwei @date 2026-12-11 11:04:58 @desc 管理看板入口、黑色主题选择及任务摘要轮播。 */
const settings=useDashboardSettings();
const conversationMotion=useBreathingPreference();
const shell=ref<HTMLElement>();
const {fullScreen}=useFullScreen();
const {topVisible,leftVisible,revealTop,revealLeft}=useFullscreenChrome(fullScreen,shell);
const board=useBoard(),now=ref(new Date());
const carouselGuard=useCarouselInteractionGuard();
const pendingDecisions=useDecisionPending();
useConversationCarousel({
  tasks:computed(()=>board.tasks), selectedRootId:computed(()=>board.rootId),
  enabled:computed(()=>settings.conversationCarousel && settings.layout==='duplex' && board.view==='task'),
  busy:computed(()=>board.summaryPresentationBusy || carouselGuard.value || board.loading),
  protectedRoots:computed(()=>Object.keys(pendingDecisions.counts.value)),
  manualRevision:computed(()=>board.manualSelectionRevision), select:task=>board.selectRoot(task,true)
});
const recoveryMessage=ref('');
async function recoverTask(){try{await openTaskRecovery(board.rootId);recoveryMessage.value='已打开原会话的交互式恢复终端；请按原审批配置继续。'}catch{recoveryMessage.value='恢复终端未能打开，请确认 Codex CLI 和原目录可用。'}}
const timer=setInterval(()=>{now.value=new Date()},1000);
const disconnected=computed(()=>!board.loading&&((!board.connected&&now.value.getTime()/1000-(board.snapshot?.syncedAt || 0)>3)||!!board.error||(!!board.snapshot?.syncedAt&&now.value.getTime()/1000-board.snapshot.syncedAt>25)));
function themeChanged(event:Event){board.changeTheme((event.target as HTMLSelectElement).value as ThemeSource)}
onMounted(()=>board.start());onBeforeUnmount(()=>{clearInterval(timer);board.stop()});
</script>
<template><DecisionInbox/><div ref="shell" class="board-shell general-board" :class="['layout-'+settings.layout,{'sidebar-collapsed':settings.collapsed,'fullscreen-active':fullScreen,'fullscreen-top-visible':topVisible,'fullscreen-left-visible':leftVisible}]"><button v-if="fullScreen" class="fullscreen-edge fullscreen-top-edge" aria-label="显示顶部工具栏" @pointerenter="revealTop" @click="revealTop"/><button v-if="fullScreen" class="fullscreen-edge fullscreen-left-edge" aria-label="显示左侧任务栏" @pointerenter="revealLeft" @click="revealLeft"/><header class="app-header" :inert="fullScreen&&!topVisible" :aria-hidden="fullScreen&&!topVisible"><div class="brand"><img :src="boardIcon" class="brand-icon" alt=""/><strong>智能体协同看板</strong></div><span class="app-caption">{{settings.layout==='duplex'?'双域轨道工作台':'跨项目协作 · 工作项验收 · 进度追踪'}}</span><div class="header-right"><DashboardSettings/><FullScreenControl/><time>{{now.toLocaleString('zh-CN',{hour12:false})}}</time><span class="connection-state"><span class="status-dot" :class="disconnected?'attention':'active'"/>{{disconnected?'连接中断':'已连接'}}</span><label class="theme-select"><Setting class="icon"/><span class="sr-only">主题来源</span><select :value="board.snapshot?.theme.source||'dark'" @change="themeChanged"><option value="dark">黑色主题</option><option value="codex">跟随 Codex 主题</option><option value="system">跟随系统主题</option></select></label></div></header>
<Transition name="alert-arrival"><div v-if="disconnected" class="connection-alert" role="alert"><Warning class="icon"/><div><strong>看板连接中断</strong><span>{{board.error||'采集心跳或界面连接不可用，正在自动重连'}}</span></div><button @click="board.reconnect()"><RefreshRight class="icon"/>恢复看板连接</button></div></Transition>
<div v-if="board.root?.status==='attention'" class="connection-alert task-interrupted" role="alert"><Warning class="icon"/><div><strong>当前任务已中断或失败</strong><span>{{board.root.error || '原生会话记录显示本轮执行中断，可以打开原会话恢复。'}}</span></div><button @click="recoverTask"><RefreshRight class="icon"/>打开恢复终端</button></div><p v-if="recoveryMessage" class="notice-banner" role="status">{{recoveryMessage}}</p><div v-if="board.snapshot?.theme.notice" class="notice-banner" role="status">{{board.snapshot.theme.notice}}</div><nav v-if="settings.layout!=='duplex' || board.view!=='task'" class="view-navigation" aria-label="看板层级"><button :class="{active:board.view==='overview'}" @click="board.view='overview'">协作总览</button><span>›</span><button :class="{active:board.view==='task'}" @click="board.view='task'">任务看板<span v-if="board.view==='task'"> · {{board.root?.title}}</span></button></nav><MonitorStrip v-if="board.view==='overview'" :now="now.getTime()/1000"/><section v-if="board.view==='overview'" key="overview" class="overview-page"><div class="workspace"><TaskSidebar :inert="fullScreen&&!leftVisible" :aria-hidden="fullScreen&&!leftVisible"/><BoardStarfield/><GraphCanvas/><DetailInspector/></div><ActivityFeed/></section><div v-else key="task" class="workspace general-workspace"><TaskSidebar :inert="fullScreen&&!leftVisible" :aria-hidden="fullScreen&&!leftVisible"/><BoardStarfield/><ConversationTransition :conversation-id="board.rootId" :enabled="conversationMotion"><WorkPanel :key="board.rootId" :conversation-id="board.rootId"/></ConversationTransition></div></div></template>




