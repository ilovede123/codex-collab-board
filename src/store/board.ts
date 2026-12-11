import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type { Snapshot, Task, TaskStatus, ThemeSource } from '../../api/types';
import { getSnapshot, setThemeSource, subscribeSnapshot, reconnectCollector, setTaskKind } from '../../api/modules/activities';
import { applyTheme } from '../hooks/useTheme';
import { descendants } from '../hooks/useTask';
/** @author dengwei @date 2026-10-14 11:55:40 @desc 管理真实快照与选择，按组件所有者登记摘要展示屏障，避免轮播提前切断离场。 */
export const useBoard = defineStore('board', () => {
  // 快照按整体替换，大型台账不逐层建立响应式代理。
  const snapshot = shallowRef<Snapshot | null>(null);
  const loading = ref(true), connected = ref(false), error = ref('');
  const rootId = ref(''), selectedId = ref(''), query = ref(''), showArchived = ref(false);
  const planNodeId = ref(''), planGroupId = ref('');
  const view = ref<'overview' | 'task'>('overview');
  const activityCollapsed = ref(false);
  const manualSelectionRevision = ref(0);
  const summaryPresentations = shallowRef(new Map<symbol, boolean>());
  const summaryPresentationBusy = computed(() => [...summaryPresentations.value.values()].some(Boolean));
  function setSummaryPresentation(owner: symbol, busy: boolean) {
    if (summaryPresentations.value.get(owner) === busy) return;
    const next = new Map(summaryPresentations.value); next.set(owner, busy); summaryPresentations.value = next;
  }
  function removeSummaryPresentation(owner: symbol) {
    const next = new Map(summaryPresentations.value); next.delete(owner); summaryPresentations.value = next;
  }
  const kindDictionary = { migration: '迁移', feature: '功能开发', bugfix: '缺陷修复', audit: '项目审查', refactor: '重构', research: '研究', operations: '运维', other: '通用任务' };
  const workflowDictionary: Record<import('../../api/types/plan').TaskKind, string[]> = { migration: ['对比', '实施', '验收'], feature: ['需求明确', '实现', '验收'], bugfix: ['定位复现', '修复', '回归'], audit: ['界定范围', '审查', '复核'], refactor: ['现状评估', '重构', '回归'], research: ['问题界定', '调研', '结论验证'], operations: ['预检', '执行', '验证'], other: ['范围明确', '执行', '验收'] };
  const statusDictionary: Record<TaskStatus, { text: string; color: string }> = {
    active: { text: '进行中', color: 'green' }, completed: { text: '本轮结束', color: 'muted' }, attention: { text: '需关注', color: 'amber' }, unknown: { text: '状态待确认', color: 'muted' }, closed: { text: '已关闭', color: 'muted' }
  };
  const tasks = computed(() => snapshot.value?.tasks || []);
  const allRoots = computed(() => { const ids = new Set(tasks.value.map(task => task.id)); return tasks.value.filter(task => !task.parentId || !ids.has(task.parentId)); });
  const roots = computed(() => allRoots.value.filter(task => (showArchived.value || !task.archived) && `${task.title} ${task.project}`.toLowerCase().includes(query.value.toLowerCase())));
  const root = computed(() => tasks.value.find(task => task.id === rootId.value));
  const agents = computed(() => descendants(tasks.value, rootId.value));
  const selected = computed(() => tasks.value.find(task => task.id === selectedId.value));
  const activity = computed(() => tasks.value.flatMap(task => task.events.map(event => ({ ...event, task }))).sort((a, b) => b.time - a.time).slice(0, 100));
  let unsubscribe: (() => void) | undefined;
  const selectRoot = (task: Task, automatic = false) => { if (!automatic) manualSelectionRevision.value++; rootId.value = task.id; selectedId.value = task.id; planNodeId.value = ''; planGroupId.value = task.plan?.pairs[0]?.id || ''; };
  const selectAgent = (task: Task) => { selectedId.value = task.id; };
  function accept(value: Snapshot) {
    snapshot.value = value;
    error.value = value.error;
    if (value.syncedAt) loading.value = false;
    applyTheme(value.theme);
    if (!rootId.value || !tasks.value.some(task => task.id === rootId.value)) {
      const available = allRoots.value.filter(task => !task.archived);
      const candidates = available.length ? available : allRoots.value;
      const choice = [...candidates].sort((a, b) => {
        const weight = (task: Task) => (task.status === 'active' ? 1000 : 0) + descendants(tasks.value, task.id).length;
        return weight(b) - weight(a) || b.updatedAt - a.updatedAt;
      })[0];
      if (choice) selectRoot(choice, true);
    }
    if (selectedId.value && !tasks.value.some(task => task.id === selectedId.value)) selectedId.value = rootId.value;
  }
  async function start() {
    unsubscribe?.();
    unsubscribe = subscribeSnapshot(accept, value => { connected.value = value; });
    try { accept(await getSnapshot()); } catch (failure) { error.value = String(failure); loading.value = false; }
  }
  async function changeTheme(source: ThemeSource) { try { accept(await setThemeSource(source)); } catch (failure) { error.value = String(failure); } }
  async function refresh() {
    const before = snapshot.value;
    const value = await getSnapshot();
    // 请求期间若已收到实时快照，保留实时结果，避免旧响应重新展示已处理的问题。
    if (snapshot.value === before) accept(value);
  }
  function stop() { unsubscribe?.(); }
  async function reconnect() { try { accept(await reconnectCollector()); await start(); } catch { error.value = '看板服务尚未恢复，正在等待自动重连'; } }
  async function changeKind(kind: import('../../api/types/plan').TaskKind) { try { accept(await setTaskKind(rootId.value, kind)); } catch { error.value = '任务类型保存失败，请恢复看板连接后重试'; } }
  return { summaryPresentationBusy, setSummaryPresentation, removeSummaryPresentation, manualSelectionRevision, activityCollapsed, view, snapshot, loading, connected, error, tasks, roots, allRoots, root, agents, selected, rootId, selectedId, query, showArchived, statusDictionary, activity, selectRoot, selectAgent, start, stop, refresh, changeTheme, reconnect, planNodeId, planGroupId, kindDictionary, workflowDictionary, changeKind };
});
