import { onScopeDispose, ref, watch, type ComputedRef } from 'vue';
import type { Task } from '../../api/types';
import { latestTaskSummary } from './useTaskFocus';
import {isSummaryRead, recordSummaryRead} from './useSummaryReadReceipts';

export interface HologramSummary {
  task: Task;
  taskId: string;
  text: string;
  time: number;
  source: string;
  revision: number;
  typing: boolean;
  reading: boolean;
  pinned: boolean;
  remainingMs: number;
}

/** @author dengwei @date 2026-10-12 13:54:10 @desc 仅按真实摘要正文变化打开全息屏；阅读、固定和后台期间暂停关闭计时。 */
export function hologramReadingDuration(text: string): number {
  return 10000 + Math.min(30000, Math.max(10000, 5000 + Array.from(text).length * 50));
}

/** @author dengwei @date 2026-10-14 12:12:05 @desc 实际正文打字完成才登记与轮播共用的已读回执，保留阅读保护及手动重播。 */
export function useHologramSummaries(tasks: ComputedRef<Task[]>) {
  const screens = ref<HologramSummary[]>([]);
  const baseline = new Map<string, string>();
  let rootId: string | undefined;
  let revision = 0;
  let lastTick = Date.now();
  let hidden = typeof document !== 'undefined' && document.hidden;

  function close(taskId: string) {
    screens.value = screens.value.filter(screen => screen.taskId !== taskId);
  }

  function open(task: Task) {
    const summary = latestTaskSummary(task);
    const text = summary.text || '';
    if (!text.trim() || summary.source === '等待更新') return;
    const previous = screens.value.find(screen => screen.taskId === task.id);
    if (!previous && screens.value.length >= 4) {
      // 固定屏和正在阅读的屏不被新摘要挤掉；有空闲屏时才替换。
      const available = screens.value.filter(screen => !screen.pinned && !screen.reading);
      const oldest = available.reduce<HologramSummary | undefined>((found, screen) => !found || screen.revision < found.revision ? screen : found, undefined);
      if (!oldest) return;
      close(oldest.taskId);
    }
    const next: HologramSummary = {
      task, taskId: task.id, ...summary, text, revision: ++revision, typing: true,
      reading: previous?.reading || false, pinned: previous?.pinned || false,
      remainingMs: hologramReadingDuration(text)
    };
    if (previous) screens.value = screens.value.map(screen => screen.taskId === task.id ? next : screen);
    else screens.value = [...screens.value, next];
  }

  watch(tasks, current => {
    const nextRoot = current.find(task => !task.parentId)?.id || current[0]?.parentId || current[0]?.id;
    if (nextRoot !== rootId) {
      rootId = nextRoot;
      baseline.clear();
      screens.value = [];
    }
    const present = new Set(current.map(task => task.id));
    screens.value = screens.value.filter(screen => present.has(screen.taskId));
    for (const id of baseline.keys()) if (!present.has(id)) baseline.delete(id);
    for (const task of current) {
      const text = latestTaskSummary(task).text || '';
      const previous = baseline.get(task.id);
      baseline.set(task.id, text);
      // 初次快照不等于已读；未展示完成的摘要切回后仍可打开。
      const unread = !rootId || !isSummaryRead(rootId, task.id, text);
      if ((previous === undefined || text !== previous) && unread) open(task);
      else {
        const screen = screens.value.find(item => item.taskId === task.id);
        if (screen) screen.task = task;
      }
    }
  }, { immediate: true, deep: true });

  function requestTyped(taskId: string, expectedRevision?: number) {
    const screen = screens.value.find(item => item.taskId === taskId);
    // 无版本或旧版本的回调不能证明当前正文已显示，避免旧打字任务标记新摘要。
    if (!screen || !screen.typing || expectedRevision !== screen.revision || !rootId) return;
    const current = tasks.value.find(task => task.id === taskId);
    if (!current || latestTaskSummary(current).text !== screen.text) return;
    screen.typing = false;
    recordSummaryRead(rootId, taskId, screen.text);
    screen.remainingMs = hologramReadingDuration(screen.text);
    lastTick = Date.now();
  }

  function setReading(taskId: string, reading: boolean) {
    const screen = screens.value.find(item => item.taskId === taskId);
    if (screen) screen.reading = reading;
    lastTick = Date.now();
  }

  function pin(taskId: string, pinned?: boolean) {
    const screen = screens.value.find(item => item.taskId === taskId);
    if (screen) screen.pinned = pinned ?? !screen.pinned;
    lastTick = Date.now();
  }

  function replay(taskId?: string) {
    const selected = taskId ? tasks.value.filter(task => task.id === taskId) : tasks.value.slice(0, 4);
    for (const task of selected) open(task);
  }

  function visibilityChanged() {
    hidden = document.hidden;
    // 丢弃后台经过的时间，回到前台继续剩余阅读时长。
    lastTick = Date.now();
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', visibilityChanged);
  const timer = setInterval(() => {
    const now = Date.now();
    const elapsed = Math.max(0, now - lastTick);
    lastTick = now;
    if (hidden) return;
    for (const screen of screens.value) {
      if (!screen.typing && !screen.reading && !screen.pinned) screen.remainingMs -= elapsed;
    }
    if (screens.value.some(screen => !screen.typing && !screen.reading && !screen.pinned && screen.remainingMs <= 0)) {
      screens.value = screens.value.filter(screen => screen.typing || screen.reading || screen.pinned || screen.remainingMs > 0);
    }
  }, 250);
  onScopeDispose(() => {
    clearInterval(timer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visibilityChanged);
    baseline.clear();
    screens.value = [];
  });
  return { screens, requestTyped, setReading, pin, close, replay };
}
