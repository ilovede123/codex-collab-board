import {nextTick, onScopeDispose, ref, watch, type ComputedRef} from 'vue';
import type {Task} from '../../api/types';
import {latestTaskSummary} from './useTaskFocus';
import {isSummaryRead, summaryReadRevision} from './useSummaryReadReceipts';

interface SummaryVersion {taskId: string; text: string; time: number}
interface ConversationEntry {rootId: string; time: number; summaries: SummaryVersion[]}
interface CarouselOptions {
  tasks: ComputedRef<Task[]>;
  selectedRootId: ComputedRef<string>;
  enabled: ComputedRef<boolean>;
  busy: ComputedRef<boolean>;
  protectedRoots?: ComputedRef<string[]>;
  manualRevision?: ComputedRef<number>;
  select: (task: Task) => void;
}

/** @author dengwei @date 2026-10-14 11:55:40 @desc 真实新摘要按时间FIFO入队，同会话合并不重排；等待全息屏实际离场完成才消费下一会话。 */
export function useConversationCarousel(options: CarouselOptions) {
  const queue = ref<ConversationEntry[]>([]);
  const baseline = new Map<string, {text: string; time: number; content: string}>();
  let initialized = false, initialSummaryTime = 0, disposed = false, switching = false, manuallyHeld = false;
  let manualFramePending = false, manualFrameRevision = 0;
  let settling = false, settleRevision = 0;

  function content(task: Task) {
    // 时间变化可能改变摘要候选优先级，但不能将原有正文冒充新摘要。
    return JSON.stringify([...new Set([
      task.progress, task.summary, task.plan?.current.summary,
      ...task.events.filter(event => ['progress', 'result'].includes(event.kind)).map(event => event.text)
    ].filter(text => text?.trim()))].sort());
  }
  function roots() {
    return new Map(options.tasks.value.filter(task => !task.parentId).map(task => [task.id, task]));
  }
  function rootOf(task: Task, tasks: Map<string, Task>): Task | undefined {
    const visited = new Set<string>();
    let current: Task | undefined = task;
    while (current?.parentId) {
      if (visited.has(current.id)) return;
      visited.add(current.id); current = tasks.get(current.parentId);
    }
    return current;
  }
  function prune() {
    const available = roots();
    const tasks = new Map(options.tasks.value.map(task => [task.id, task]));
    queue.value = queue.value.filter(entry => {
      const root = available.get(entry.rootId);
      if (!root || root.archived || root.status !== 'active' || entry.rootId === options.selectedRootId.value) return false;
      entry.summaries = entry.summaries.filter(summary => {
        const task = tasks.get(summary.taskId);
        const latest = task && latestTaskSummary(task);
        return task && !task.archived && !['completed', 'closed'].includes(task.status)
          && latest?.source !== '等待更新' && latest?.text === summary.text
          && !isSummaryRead(entry.rootId, summary.taskId, summary.text);
      });
      return entry.summaries.length > 0;
    });
  }
  async function pump() {
    if (disposed || settling || switching || manuallyHeld || !options.enabled.value || options.busy.value) return;
    prune();
    const head = queue.value[0];
    if (!head) return;
    const protectedRoots = options.protectedRoots?.value || [];
    if (protectedRoots.includes(options.selectedRootId.value) || protectedRoots.includes(head.rootId)) return;
    const task = roots().get(head.rootId);
    if (!task) return;
    switching = true;
    queue.value = queue.value.slice(1);
    options.select(task);
    // 根会话切换会卸载旧工作区；等新组件完成注册，不能在同一渲染批次连续切三次。
    await nextTick(); await nextTick();
    switching = false;
    if (!disposed) void pump();
  }
  watch(options.tasks, tasks => {
    const byId = new Map(tasks.map(task => [task.id, task]));
    const changes: {root: Task; summary: SummaryVersion}[] = [];
    for (const task of tasks) {
      const summary = latestTaskSummary(task), text = summary.text || '', signature = content(task);
      const previous = baseline.get(task.id);
      // 过期快照不能把基线退回旧版本，随后恢复新快照时也不能重复入队。
      if (!previous || summary.time >= previous.time) baseline.set(task.id, {text, time: summary.time, content: signature});
      const root = rootOf(task, byId);
      if (!initialized || !options.enabled.value || !root || root.archived || root.status !== 'active'
        || task.archived || ['completed', 'closed'].includes(task.status) || summary.source === '等待更新'
        || !text.trim() || root.id === options.selectedRootId.value || isSummaryRead(root.id, task.id, text)) continue;
      if (previous && (text === previous.text || signature === previous.content || summary.time < previous.time)) continue;
      // 采集恢复时可能补出旧会话；首次见到的旧正文只建基线，不播放历史分页。
      if (!previous && summary.time <= initialSummaryTime) continue;
      changes.push({root, summary: {taskId: task.id, text, time: summary.time}});
    }
    if (!initialized && tasks.length) {
      initialized = true;
      initialSummaryTime = Math.max(0, ...tasks.map(task => latestTaskSummary(task).time));
    }
    // 同一快照多条更新按真实摘要时间排序，相同时间沿原始顺序稳定入队。
    changes.sort((a, b) => a.summary.time - b.summary.time);
    for (const {root, summary} of changes) {
      const existing = queue.value.find(entry => entry.rootId === root.id);
      if (existing) existing.summaries = [...existing.summaries.filter(item => item.taskId !== summary.taskId), summary];
      else queue.value.push({rootId: root.id, time: summary.time, summaries: [summary]});
    }
    if (changes.length) manuallyHeld = false;
    prune();
    // 同步快照侦听可能早于父组件渲染入队；跨过渲染批次，让当前会话的新屏先登记。
    settling = true;
    const expected = ++settleRevision;
    void nextTick().then(() => nextTick()).then(() => {
      if(disposed || expected!==settleRevision)return;
      settling=false; return pump();
    });
  }, {immediate: true, flush: 'sync'});
  watch(options.busy, (busy, previous) => {
    if (!busy && previous && !manualFramePending) manuallyHeld = false;
    void nextTick().then(() => pump());
  }, {flush: 'sync'});
  watch(options.selectedRootId, () => { prune(); void nextTick().then(() => pump()); }, {flush: 'post'});
  watch(options.enabled, enabled => {
    if (!enabled) queue.value = [];
    else void nextTick().then(() => pump());
  });
  watch([summaryReadRevision, () => options.protectedRoots?.value], () => {
    prune(); void nextTick().then(() => pump());
  });
  if (options.manualRevision) watch(options.manualRevision, () => {
    manuallyHeld = true; manualFramePending = true;
    const expected = ++manualFrameRevision;
    // 手动切换卸载旧组件产生的空闲不等于新会话已读完，先跨过新工作区注册阶段。
    void nextTick().then(() => nextTick()).then(() => {if (!disposed && expected === manualFrameRevision) manualFramePending = false;});
  }, {flush: 'sync'});
  onScopeDispose(() => {disposed = true; baseline.clear(); queue.value = [];});
  return {queue};
}
