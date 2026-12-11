import { existsSync, readFileSync, writeFileSync, renameSync, statSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { Task } from '../../api/types';
import type { TaskPlan, PlanProgress } from '../../api/types/plan';
/** @author dengwei @date 2026-09-30 17:52:46 @desc 只读取登记的自有台账，范围未冻结时拒绝推断总百分比。 */
export function validatePlan(value: unknown): TaskPlan {
  const plan = value as TaskPlan;
  if (!plan || plan.version !== 1 || typeof plan.threadId !== 'string' || !plan.current || !plan.baseline || !Array.isArray(plan.pairs) || !Array.isArray(plan.nodes)) throw new Error('任务台账结构无效');
  if (plan.kind && !['migration', 'feature', 'bugfix', 'audit', 'refactor', 'research', 'operations', 'other'].includes(plan.kind)) throw new Error('任务类型无效');
  if (!Number.isInteger(plan.expectedPairs) || plan.expectedPairs < 1 || plan.expectedPairs > 1000 || plan.nodes.length > 20000 || plan.pairs.length > 1000) throw new Error('台账范围无效');
  if (typeof plan.baseline.frozen !== 'boolean' || !Number.isInteger(plan.baseline.version) || plan.baseline.version < 1) throw new Error('范围版本无效');
  for (const key of ['summary', 'stage', 'next', 'updatedAt'] as const) if (typeof plan.current[key] !== 'string' || plan.current[key].length > 1800) throw new Error('当前进度字段无效');
  if(plan.current.phase!==undefined && !['comparison','implementation','verification'].includes(plan.current.phase)) throw new Error('当前阶段无效');
  const pairIds = new Set<string>();
  for (const pair of plan.pairs) { if (!pair.id || pairIds.has(pair.id) || typeof pair.name !== 'string' || typeof pair.inventoryComplete !== 'boolean') throw new Error('项目分组无效'); if ((!plan.kind || plan.kind === 'migration') && (typeof pair.source !== 'string' || typeof pair.target !== 'string')) throw new Error('迁移需要真实源/目标配对'); pairIds.add(pair.id); }
  const ids = new Set<string>();
  const byId = new Map(plan.nodes.map(node => [node.id, node]));
  for (const node of plan.nodes) {
    if (!node.id || ids.has(node.id) || !pairIds.has(node.pairId) || !['module', 'page', 'action', 'phase', 'work_item'].includes(node.level) || typeof node.title !== 'string') throw new Error('工作项或项目归属无效');
    if (!['pending', 'running', 'done'].includes(node.comparison) || !['pending', 'running', 'done', 'not_required'].includes(node.implementation) || !['pending', 'running', 'passed', 'failed', 'blocked'].includes(node.verification) || !Array.isArray(node.evidence)) throw new Error('工作项状态无效');
    if (node.verification === 'passed' && (!node.evidence.length || node.comparison !== 'done' || !['done', 'not_required'].includes(node.implementation))) throw new Error('验收通过需要已对比、已实施或无需变更及证据');
    ids.add(node.id);
  }
  for (const node of plan.nodes) {
    const seen = new Set([node.id]); let current = node;
    while (current.parentId) {
      const parent = byId.get(current.parentId);
      if (!parent || parent.pairId !== node.pairId || seen.has(parent.id) || ['action', 'work_item'].includes(parent.level) || (current.level === 'module') || (current.level === 'page' && parent.level !== 'module') || (current.level === 'action' && parent.level !== 'page') || (['phase', 'work_item'].includes(current.level) && parent.level !== 'phase')) throw new Error('工作项层级无效或循环');
      seen.add(parent.id); current = parent;
    }
    if (['page', 'action'].includes(node.level) && !node.parentId) throw new Error('页面和按钮必须提供父节点');
  }
  if (plan.baseline.frozen && (plan.pairs.length !== plan.expectedPairs || plan.pairs.some(pair => !pair.inventoryComplete || !plan.nodes.some(node => node.pairId === pair.id && ['action', 'work_item'].includes(node.level))))) throw new Error('工作范围尚未完成盘点，不能冻结总进度分母');
  return plan;
}
export function calculateProgress(plan: TaskPlan): PlanProgress {
  const actions = plan.nodes.filter(node => ['action', 'work_item'].includes(node.level));
  const verified = actions.filter(node => node.verification === 'passed').length;
  return { pairs: plan.pairs.length, expectedPairs: plan.expectedPairs, discovered: actions.length, compared: actions.filter(node => node.comparison === 'done').length, implemented: actions.filter(node => ['done', 'not_required'].includes(node.implementation)).length, verified, blocked: actions.filter(node => ['blocked', 'failed'].includes(node.verification)).length, totalPercent: plan.baseline.frozen && actions.length ? Math.floor(verified / actions.length * 100) : null, baselineVersion: plan.baseline.version };
}
export class PlanService {
  private kinds: Record<string, import('../../api/types/plan').TaskKind> = {};
  private registrations: Record<string, string> = {};
  private cache = new Map<string, { mtime: number; plan: TaskPlan }>();
  private file: string;
  constructor(directory: string) { this.file = join(directory, 'plan-connections.json'); try { this.registrations = JSON.parse(readFileSync(this.file, 'utf8')); } catch { /* 未登记时使用项目默认台账路径。 */ } try { this.kinds = JSON.parse(readFileSync(this.file + '.kinds', 'utf8')); } catch { /* 默认使用智能体识别结果。 */ } }
  setKind(threadId: string, kind: import('../../api/types/plan').TaskKind, tasks: Task[]) {
    if (!tasks.some(task => task.id === threadId && !task.parentId) || !['migration', 'feature', 'bugfix', 'audit', 'refactor', 'research', 'operations', 'other'].includes(kind)) throw new Error('任务或类型无效');
    this.kinds[threadId] = kind; writeFileSync(this.file + '.kinds', JSON.stringify(this.kinds), 'utf8');
  }
  register(threadId: string, file: string, tasks: Task[]) {
    if (!tasks.some(task => task.id === threadId)) throw new Error('会话不存在');
    const resolved = realpathSync(file);
    if (basename(resolved) !== 'state.json' || basename(dirname(resolved)) !== threadId || basename(dirname(dirname(resolved))) !== '.codex-board') throw new Error('只接受 .codex-board/<threadId>/state.json');
    if (statSync(resolved).size > 10 * 1024 * 1024) throw new Error('台账超过 10 MiB');
    const plan = validatePlan(JSON.parse(readFileSync(resolved, 'utf8')));
    if (plan.threadId !== threadId) throw new Error('台账会话不匹配');
    this.registrations[threadId] = resolved;
    writeFileSync(this.file + '.tmp', JSON.stringify(this.registrations), 'utf8'); renameSync(this.file + '.tmp', this.file);
    return { accepted: true, progress: calculateProgress(plan) };
  }
  merge(tasks: Task[]): Task[] {
    return tasks.map(task => {
      if (task.parentId) return task;
      const file = this.registrations[task.id] || resolve(task.project, '.codex-board', task.id, 'state.json');
      if (!existsSync(file)) return { ...task, kind: this.kinds[task.id] };
      try {
        const info = statSync(file); if (info.size > 10 * 1024 * 1024) throw new Error('台账超过 10 MiB');
        let cached = this.cache.get(file);
        if (!cached || cached.mtime !== info.mtimeMs) { const plan = validatePlan(JSON.parse(readFileSync(file, 'utf8'))); if (plan.threadId !== task.id) throw new Error('台账会话不匹配'); cached = { mtime: info.mtimeMs, plan }; this.cache.set(file, cached); }
        return { ...task, kind: this.kinds[task.id] || cached.plan.kind || 'migration', plan: cached.plan, planProgress: calculateProgress(cached.plan), planError: '' };
      } catch (error) { return { ...task, planError: (error as Error).message }; }
    });
  }
}
