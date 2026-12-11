/** @author dengwei @date 2026-12-11 11:04:58 @desc 前后端共用的活动、主题及只读快照类型。 */
export type TaskStatus = 'active' | 'completed' | 'attention' | 'unknown' | 'closed';
export type ThemeSource = 'dark' | 'codex' | 'system';
export interface Activity {
  id: string;
  time: number;
  kind: 'progress' | 'tool' | 'state' | 'result';
  source?: 'protocol';
  collaborationTarget?: string;
  agentPhase?: 'thinking' | 'collaborating' | 'command' | 'summarizing' | 'running';
  text: string;
}
export interface Task {
  editing?: { files: string[]; active: boolean; startedAt: number } | null;
  id: string;
  parentId: string | null;
  title: string;
  nickname: string | null;
  agentPath: string | null;
  project: string;
  archived: boolean;
  model: string | null;
  status: TaskStatus;
  updatedAt: number;
  progress: string;
  progressAt: number;
  tool: string;
  summary?: string;
  summarySource?: 'codex-memory' | 'codex-preview' | 'unavailable';
  summaryAt?: number;
  plan?: import('./plan').TaskPlan;
  planProgress?: import('./plan').PlanProgress;
  planError?: string;
  kind?: import('./plan').TaskKind;
  events: Activity[];
  error: string;
  reported?: { type: import('./progress').ProgressEventType; lastSeen: number; percent?: number; agentName?: string };
}
export interface ChromeTheme {
  accent?: string;
  background?: string;
  foreground?: string;
  [key: string]: unknown;
}
export interface ThemeState {
  source: ThemeSource;
  mode: 'dark' | 'light';
  codexMode: 'dark' | 'light' | 'system';
  colors: ChromeTheme;
  available: boolean;
  notice: string;
}
export interface Snapshot {
  decisions?: import('./decision').DecisionRecord[];
  app: 'codex-collab-board';
  revision: string;
  syncedAt: number;
  tasks: Task[];
  theme: ThemeState;
  source: string;
  error: string;
}
export interface BoardBridge {
  answerDecision(id:string,answers:import('./decision').DecisionAnswer[]):Promise<import('./decision').DecisionAnswerResult>;
  getFullScreen(): Promise<boolean>;
  setFullScreen(enabled: boolean): Promise<void>;
  onFullScreen(callback: (enabled: boolean) => void): () => void;
  openRecovery(threadId: string): Promise<{ opened: boolean }>;
  setTaskKind(threadId: string, kind: import('./plan').TaskKind): Promise<Snapshot>;
  reconnect(): Promise<Snapshot>;
  snapshot(): Promise<Snapshot>;
  setThemeSource(source: ThemeSource): Promise<Snapshot>;
  onSnapshot(callback: (snapshot: Snapshot) => void): () => void;
}

export interface AgentExchange { id:string; time:number; childId:string; direction:"to-main"|"to-child"; }
