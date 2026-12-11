<script setup lang="ts">
import { computed } from 'vue';
import { useBoard } from '../store/board';
import {useConversationContext} from '../hooks/useConversationContext';
import { dualProgress, nodePath } from '../hooks/usePlan';
import { executionLabel } from '../hooks/useActivity';
import { ArrowRight, Tools } from '../assets/images/icons';
import type { TaskKind } from '../../api/types/plan';
import DashboardMetric from './DashboardMetric.vue';
import { useBreathingPreference } from '../hooks/useBreathingPreference';
import StagePlanet from './StagePlanet.vue';
import { useDashboardMotion } from '../hooks/useDashboardMotion';
import { useTextTransition } from '../hooks/useTextTransition';
import {workflowStates} from '../hooks/useWorkflowStates';
import {useDashboardSettings} from '../store/dashboardPreferences';
import {workTitleParts} from '../hooks/useWorkTitle';
import {workRegistration} from '../hooks/useWorkRegistration';
import WorkRegistration from './WorkRegistration.vue';
import MissionHeadingFrame from '../assets/images/MissionHeadingFrame.vue';
import {useProgressVisibility} from '../hooks/useProgressVisibility';
/** @author dengwei @date 2026-10-14 14:09:37 @desc 阶段与进度绑定工作区所属会话，退出过程中不被全局选中新会话污染。 */
const board=useBoard(); const {root}=useConversationContext();
const settings=useDashboardSettings();
const rich=useBreathingPreference();
const motion=useDashboardMotion();
const textMotion=computed(()=>rich.value && !motion.reduced.value);
const textTransition=useTextTransition(textMotion);
const visible=useProgressVisibility();
const plan=computed(()=>root.value?.plan);
const current=computed(()=>plan.value?.nodes.find(item=>item.id===plan.value?.current.nodeId));
const registration=computed(()=>workRegistration(plan.value,current.value,root.value?.status));
const path=computed(()=>plan.value && current.value?nodePath(plan.value,current.value.id):[]);
const ancestors=computed(()=>path.value.slice(0,-1));
const group=computed(()=>plan.value?.pairs.find(item=>item.id===current.value?.pairId));
const kind=computed(()=>root.value?.kind || 'other');
const steps=computed(()=>board.workflowDictionary[kind.value]);
const states=computed(()=>workflowStates(current.value,plan.value?.current.stage || '',root.value?.status==='active' && !!current.value,plan.value?.current.phase));
const totals=computed(()=>dualProgress(root.value?.planProgress,!!plan.value?.baseline.frozen));
const running=computed(()=>states.value.includes('running'));
const heading=computed(()=>workTitleParts(current.value?.title || '尚未登记具体实施模块'));
const pathKey=computed(()=>JSON.stringify([group.value?.name,ancestors.value.map(item=>item.title)]));
function done(index:number) { return ['done','not_required','passed'].includes(states.value[index]); }
function classify(event:Event) { board.changeKind((event.target as HTMLSelectElement).value as TaskKind); }
</script>
<template>
<section v-if="root" class="task-focus dashboard-command" :class="{'motion-enabled':rich}" aria-label="当前任务概况">
  <header class="dashboard-context">
    <div><span class="dashboard-kicker">任务看板</span><h2>{{root.title}}</h2></div>
    <div class="dashboard-context-actions"><label><select aria-label="任务类型" :value="kind" @change="classify"><option v-for="(label,key) in board.kindDictionary" :key="key" :value="key">{{label}}</option></select></label><span class="dashboard-scope">{{plan?.baseline.frozen ? '范围 v'+plan.baseline.version : '范围盘点中'}}</span><span class="task-execution"><span class="status-dot" :class="root.status"/>{{executionLabel(root)}}</span></div>
  </header>
  <section class="dashboard-current" :class="{'is-running':running}" aria-label="当前实施模块">
    <div class="dashboard-hero-heading"><span class="dashboard-kicker"><Tools class="icon small"/>当前实施模块</span><button v-if="board.planNodeId" class="return-current" @click="board.planNodeId='';board.planGroupId=current?.pairId || plan?.pairs[0]?.id || ''">回到当前工作<ArrowRight class="icon tiny"/></button><span v-else class="dashboard-live-label">{{running?'节点正在执行':current?'已定位当前工作':'等待登记工作项'}}</span></div>
    <div class="task-heading-surface">
    <MissionHeadingFrame :enabled="rich && visible" :conversation-id="root.id" :module-key="current ? JSON.stringify([root.id,current.id,current.title,pathKey]) : ''"/>
    <span class="mission-heading-label">当前工作模块</span><span class="mission-heading-signal" aria-hidden="true"><i/><i/><i/><i/><i/></span>
    <Transition name="work-title" mode="out-in" :css="false" @enter="textTransition.enter" @leave="textTransition.leave" @enter-cancelled="textTransition.cancel" @leave-cancelled="textTransition.cancel"><div :key="pathKey" class="dashboard-work-path" aria-label="当前实施路径"><span v-if="group" class="dashboard-project">{{group.name}}</span><template v-for="item in ancestors" :key="item.id"><ArrowRight class="icon small"/><span class="dashboard-module">{{item.title}}</span></template><ArrowRight v-if="group || ancestors.length" class="icon small"/></div></Transition>
    <Transition name="work-title" mode="out-in" :css="false" @enter="textTransition.enter" @leave="textTransition.leave" @enter-cancelled="textTransition.cancel" @leave-cancelled="textTransition.cancel"><div v-if="settings.layout==='duplex' && group" :key="group.name" class="dual-task-breadcrumb"><span>{{group.name}}</span><ArrowRight class="icon small"/></div></Transition>
    <Transition name="work-title" mode="out-in" :css="false" @enter="textTransition.enter" @leave="textTransition.leave" @enter-cancelled="textTransition.cancel" @leave-cancelled="textTransition.cancel"><WorkRegistration v-if="!current" :key="registration.title" v-bind="registration" :enabled="rich"/><h1 v-else :key="current?.title || ''" :class="{'long-work-title':(current?.title.length || 0)>26}">{{settings.layout==='duplex'?heading.title:current?.title || '尚未登记具体实施模块'}}</h1></Transition>
    <Transition name="work-title" mode="out-in" :css="false" @enter="textTransition.enter" @leave="textTransition.leave" @enter-cancelled="textTransition.cancel" @leave-cancelled="textTransition.cancel"><p v-if="settings.layout==='duplex' && heading.note" :key="heading.note" class="dual-task-qualification">{{heading.note}}</p></Transition>
    <Transition name="work-title" mode="out-in" :css="false" @enter="textTransition.enter" @leave="textTransition.leave" @enter-cancelled="textTransition.cancel" @leave-cancelled="textTransition.cancel"><p :key="plan?.current.stage" class="dashboard-stage-note">{{plan?.current.stage || '等待任务记录更新'}}</p></Transition>
    </div>
    <div class="dashboard-pipeline" aria-label="当前节点阶段"><div v-for="(step,index) in steps" :key="step" class="dashboard-step" :class="{done:done(index),busy:states[index]==='running',caution:['failed','blocked','inconsistent'].includes(states[index])}"><span class="dashboard-step-symbol"><StagePlanet :state="states[index]" :phase="index" :enabled="rich"/></span><div><strong>{{step}}</strong><small>{{done(index)?'已完成':states[index]==='running'?'正在进行':states[index]==='inconsistent'?'待核实':['failed','blocked'].includes(states[index])?'待解决':'待确认'}}</small></div><span v-if="index<steps.length-1" class="dashboard-step-link" aria-hidden="true"/></div></div>
  </section>
  <div class="dashboard-progress-pair">
    <DashboardMetric type="implementation" :provisional="totals.provisional" :percent="totals.implementationPercent" :completed="totals.implemented" :total="totals.total"/>
    <DashboardMetric type="verification" :provisional="totals.provisional" :percent="totals.verificationPercent" :completed="totals.verified" :total="totals.total"/>
  </div>
</section>
</template>
<style scoped>
.dashboard-progress-pair {position:relative;}

</style>

