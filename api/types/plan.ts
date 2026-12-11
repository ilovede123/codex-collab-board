/** @author dengwei @date 2026-09-30 17:52:46 @desc 从项目、模块、页面下钻到按钮的持久化进度合同。 */
export type TaskKind = 'migration' | 'feature' | 'bugfix' | 'audit' | 'refactor' | 'research' | 'operations' | 'other';
export type WorkflowPhase = 'comparison' | 'implementation' | 'verification';
export interface PlanNode {
  id: string; parentId: string | null; pairId: string; level: 'module' | 'page' | 'action' | 'phase' | 'work_item'; title: string;
  route?: string; control?: string; owner?: string;
  comparison: 'pending' | 'running' | 'done'; implementation: 'pending' | 'running' | 'done' | 'not_required';
  verification: 'pending' | 'running' | 'passed' | 'failed' | 'blocked';
  evidence: string[]; notes?: string;
}
export interface ProjectPair { id: string; name: string; source?: string; target?: string; path?: string; inventoryComplete: boolean }
export interface TaskPlan {
  version: 1; threadId: string; title: string; expectedPairs: number;
  kind?: TaskKind;
  classificationReason?: string;
  baseline: { version: number; frozen: boolean };
  current: { summary: string; stage: string; phase?: WorkflowPhase; nodeId?: string; next: string; updatedAt: string; outcome?: 'completed' | 'blocked' | 'failed'; finishedAt?: string; nodeIds?: string[] };
  pairs: ProjectPair[]; nodes: PlanNode[];
}
export interface PlanProgress {
  pairs: number; expectedPairs: number; discovered: number; compared: number; implemented: number; verified: number;
  blocked: number; totalPercent: number | null; baselineVersion: number;
}
