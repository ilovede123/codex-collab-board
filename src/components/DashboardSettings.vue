<script setup lang="ts">
import {ref} from 'vue';
import AgentIconSettings from './AgentIconSettings.vue';
import ProgressStyleControl from './ProgressStyleControl.vue';
import {Setting,Close} from '../assets/images/icons';
import {useDashboardSettings} from '../store/dashboardPreferences';
import type {DashboardLayout} from '../hooks/useDashboardPreferences';
/** @author dengwei @date 2026-10-14 12:12:05 @desc 三种布局与活动摘要轮播共用持久化设置，关闭设置后恢复队列交互。 */
const settings=useDashboardSettings(),dialog=ref<HTMLDialogElement>();
const layouts:{id:DashboardLayout;title:string;detail:string}[]=[{id:'orbit',title:'同心轨道',detail:'主控统筹 · 子星协同'},{id:'track',title:'连续轨道',detail:'沿轨阅读 · 摘要与文件对应'},{id:'duplex',title:'双域轨道',detail:'左侧摘要 · 右侧行星协作'}];
</script>
<template><button class="dashboard-settings-button" @click="dialog?.showModal()"><Setting class="icon small"/>看板设置</button><dialog ref="dialog" class="dashboard-settings-dialog" aria-labelledby="dashboard-settings-title" @click="($event.target===dialog)&&dialog?.close()"><header><h2 id="dashboard-settings-title">看板设置</h2><button aria-label="关闭设置" @click="dialog?.close()"><Close class="icon"/></button></header><p>选择任务看板布局</p><div class="layout-options"><label v-for="layout in layouts" :key="layout.id" :class="{selected:settings.layout===layout.id}"><input type="radio" name="layout" :value="layout.id" v-model="settings.layout"/><Setting class="layout-choice-icon icon" aria-hidden="true"/><strong>{{layout.title}}</strong><small>{{layout.detail}}</small></label></div><label class="sidebar-setting"><input type="checkbox" v-model="settings.collapsed"/>收起左侧任务栏</label><label class="sidebar-setting"><input type="checkbox" v-model="settings.conversationCarousel"/>活动会话摘要轮播（双域轨道）</label><section class="dashboard-progress-settings" aria-label="进度外观"><h3>进度外观</h3><ProgressStyleControl/><p>仅改变进度呈现方式，百分比始终来自真实台账。</p></section><AgentIconSettings/><footer>布局、进度样式和图标选择会自动保存</footer></dialog></template>





