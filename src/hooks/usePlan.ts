import type { PlanNode, PlanProgress, TaskPlan } from '../../api/types/plan';
/** @author dengwei @date 2026-10-12 16:08:26 @desc 工作项关系及实施/验收双进度，未冻结范围不推算百分比。 */
export function isWorkItem(node: PlanNode) { return node.level === 'action' || node.level === 'work_item'; }
export function nodePath(plan: TaskPlan, id: string): PlanNode[] {
  const nodes = new Map(plan.nodes.map(node => [node.id, node]));
  const path: PlanNode[] = [], seen = new Set<string>(); let node = nodes.get(id);
  while (node && !seen.has(node.id)) { seen.add(node.id); path.unshift(node); node = nodes.get(node.parentId || ''); }
  return path;
}
export function nodeLeaves(plan: TaskPlan, id?: string, group?: string): PlanNode[] {
  if (!id) return plan.nodes.filter(node => isWorkItem(node) && (!group || node.pairId === group));
  const selected = new Set([id]); let changed = true;
  while (changed) { changed = false; for (const node of plan.nodes) if (node.parentId && selected.has(node.parentId) && !selected.has(node.id)) { selected.add(node.id); changed = true; } }
  return plan.nodes.filter(node => selected.has(node.id) && isWorkItem(node));
}
export function nodeCounts(nodes: PlanNode[]) { return { total: nodes.length, implemented: nodes.filter(node => ['done', 'not_required'].includes(node.implementation)).length, passed: nodes.filter(node => node.verification === 'passed').length }; }
export function progressPercent(completed: number, total: number, frozen: boolean): number | null {
  return frozen && total > 0 ? Math.floor(completed / total * 100) : null;
}
export function dualProgress(progress: Pick<PlanProgress, 'discovered' | 'implemented' | 'verified' | 'totalPercent'> | undefined, frozen: boolean) {
  const total = progress?.discovered ?? 0, implemented = progress?.implemented ?? 0, verified = progress?.verified ?? 0;
  // 未冻结时只显示已登记范围的覆盖率，并由界面明确标注盘点中；全局验收字段仍保持未知。
  return { total, implemented, verified, provisional:!frozen && total>0, implementationPercent: progressPercent(implemented, total, total>0), verificationPercent: frozen ? progress?.totalPercent ?? null : progressPercent(verified,total,total>0) };
}
export function scopeProgress(plan: TaskPlan, id?: string, group?: string) {
  const counts = nodeCounts(nodeLeaves(plan, id, group));
  return { total: counts.total, implemented: counts.implemented, verified: counts.passed, implementationPercent: progressPercent(counts.implemented, counts.total, plan.baseline.frozen), verificationPercent: progressPercent(counts.passed, counts.total, plan.baseline.frozen) };
}
