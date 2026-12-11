import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import type { Task } from '../../api/types';
import type { ProgressReport, StoredReport } from '../../api/types/progress';
/** @author dengwei @date 2026-10-10 16:10:00 @desc 验证并归并主动事件，规范化默认父节点并返回可重试错误语义，不修改Codex原生记录。 */
const types = new Set(['started', 'progress', 'tool_started', 'tool_finished', 'delegated', 'heartbeat', 'blocked', 'completed', 'failed']);
const retention = 7 * 86400;
export class ReportError extends Error {
  constructor(message: string, readonly code: string, readonly retryable = false) { super(message); }
}
export function validateReport(value: unknown): ProgressReport {
  if (!value || typeof value !== 'object') throw new Error('事件必须为 JSON 对象');
  const report = value as ProgressReport;
  if (report.version !== 1 || !types.has(report.type)) throw new Error('协议版本或事件类型无效');
  for (const key of ['eventId', 'threadId', 'agentId'] as const) {
    if (typeof report[key] !== 'string' || !/^[a-zA-Z0-9_:/.-]{1,160}$/.test(report[key])) throw new Error(`${key} 无效`);
  }
  if (typeof report.message !== 'string' || report.message.length > 1800) throw new Error('message 不能超过 1800 字符');
  for (const key of ['parentAgentId', 'agentName', 'tool'] as const) {
    if (report[key] !== undefined && (typeof report[key] !== 'string' || report[key]!.length > 160)) throw new Error(`${key} 无效`);
  }
  if (report.percent !== undefined && (!Number.isFinite(report.percent) || report.percent < 0 || report.percent > 100)) throw new Error('percent 必须为 0–100');
  return Object.fromEntries(['version', 'eventId', 'threadId', 'agentId', 'parentAgentId', 'agentName', 'type', 'message', 'tool', 'percent'].filter(key => (report as any)[key] !== undefined).map(key => [key, (report as any)[key]])) as unknown as ProgressReport;
}
/** @author dengwei @date 2026-09-30 19:15:00 @desc 同一主任务内以稳定 UUID 或唯一真实路径归并节点，不按显示名称猜测。 */
export function resolveNativeAgent(tasks: Task[], threadId: string, agentId: string): Task | undefined {
  const belongs = (task: Task) => {
    const visited = new Set<string>(); let current: Task | undefined = task;
    while (current && !visited.has(current.id)) {
      if (current.id===threadId) return true;
      visited.add(current.id); current=tasks.find(item=>item.id===current!.parentId);
    }
    return false;
  };
  const direct = tasks.find(task=>task.id===agentId);
  if (direct) return belongs(direct) ? direct : undefined;
  const matches = tasks.filter(task=>task.agentPath===agentId && belongs(task));
  return matches.length===1 ? matches[0] : undefined;
}
export class ProgressService {
  readonly token: string;
  private reports: StoredReport[] = [];
  private file: string;
  constructor(readonly directory: string) {
    mkdirSync(directory, { recursive: true });
    this.file = join(directory, 'progress-events.json');
    const config = join(directory, 'progress-connection.json');
    let token = '';
    try { token = JSON.parse(readFileSync(config, 'utf8')).token; } catch { /* 首次接入生成仅限本机的上报凭据。 */ }
    this.token = typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? token : randomBytes(32).toString('hex');
    writeFileSync(config, JSON.stringify({ version: 1, endpoint: 'http://127.0.0.1:8766/api/progress', token: this.token }), 'utf8');
    if (existsSync(this.file)) {
      try { this.reports = JSON.parse(readFileSync(this.file, 'utf8')).filter((item: StoredReport) => { validateReport(item); return Number.isFinite(item.receivedAt); }); } catch { this.reports = []; }
    }
    this.prune();
  }
  private prune() { this.reports = this.reports.filter(item => item.receivedAt > Date.now() / 1000 - retention).slice(-5000); }
  accept(value: unknown, tasks: Task[]) {
    const report = validateReport(value);
    const root = tasks.find(task => task.id === report.threadId);
    if (!root || root.archived) throw new ReportError('threadId 必须是本机已存在且未归档的会话','thread_unavailable',!root);
    const existing = tasks.find(task => task.id === report.agentId);
    if (existing && existing.id !== root.id) {
      const visited = new Set<string>(); let node: Task | undefined = existing;
      while (node && node.id !== root.id && !visited.has(node.id)) { visited.add(node.id); node = tasks.find(task => task.id === node!.parentId); }
      if (node?.id !== root.id) throw new Error('不能上报其他会话的智能体');
    }
    if (report.agentId === report.threadId && report.parentAgentId) throw new Error('主任务不能有上报父节点');
    if (report.agentId !== report.threadId && !report.parentAgentId) report.parentAgentId=report.threadId;
    const previous = this.reports.find(item => item.threadId === report.threadId && item.agentId === report.agentId);
    if (previous && (previous.parentAgentId || (previous.agentId===previous.threadId?undefined:previous.threadId)) !== report.parentAgentId) throw new Error('父子关系不能在后续事件中改变');
    if (report.agentId !== report.threadId) {
      const parent = report.parentAgentId || report.threadId;
      if (parent === report.agentId) throw new ReportError('父智能体不能自引用','self_parent');
      if (parent !== report.threadId && !resolveNativeAgent(tasks,report.threadId,parent) && !this.reports.some(item => item.threadId === report.threadId && item.agentId === parent)) throw new ReportError('必须先上报父智能体','parent_unavailable',true);
    }
    if (this.reports.some(item => item.threadId === report.threadId && item.eventId === report.eventId)) return { accepted: true, duplicate: true, eventId: report.eventId };
    this.reports.push({ ...report, receivedAt: Date.now() / 1000 });
    this.prune();
    // 原子替换自有文件，重启后保留最近七天的协作记录。
    writeFileSync(this.file + '.tmp', JSON.stringify(this.reports), 'utf8');
    renameSync(this.file + '.tmp', this.file);
    return { accepted: true, duplicate: false, eventId: report.eventId };
  }
  merge(original: Task[]): Task[] {
    this.prune();
    const tasks = original.map(task => ({ ...task, events: [...task.events] }));
    const identities = new Map<string,string>();
    const resolveId = (threadId: string, agentId: string) => {
      const key=threadId+':'+agentId;
      if (!identities.has(key)) identities.set(key,resolveNativeAgent(original,threadId,agentId)?.id || `protocol:${threadId}:${agentId}`);
      return identities.get(key)!;
    };
    for (const report of this.reports) {
      const root = tasks.find(task => task.id === report.threadId);
      if (!root) continue;
      const id = resolveId(report.threadId, report.agentId);
      let task = tasks.find(item => item.id === id);
      if (!task) {
        task = { ...root, id, parentId: resolveId(report.threadId, report.parentAgentId || report.threadId), title: report.agentName || report.agentId, nickname: report.agentName || report.agentId, agentPath: report.agentId, model: null, summary: '', summarySource: 'unavailable', summaryAt: 0, progress: '', progressAt: 0, events: [], error: '', status: 'unknown' };
        tasks.push(task);
      }
      if (report.type !== 'heartbeat') task.events.push({ id: `report:${report.eventId}`, source: 'protocol', time: report.receivedAt, kind: report.type.startsWith('tool_') ? 'tool' : report.type === 'completed' ? 'result' : ['started', 'blocked', 'failed', 'delegated'].includes(report.type) ? 'state' : 'progress', text: report.message || report.tool || report.type });
      if (report.receivedAt >= task.progressAt && report.type !== 'heartbeat') { task.progress = report.message || task.progress; task.progressAt = report.receivedAt; }
      task.reported = { type: report.type === 'heartbeat' ? task.reported?.type || 'started' : report.type, lastSeen: report.receivedAt, percent: report.percent ?? task.reported?.percent, agentName: report.agentName || task.reported?.agentName };
      // 主动事件独立呈现，不覆盖原生会话状态；只有协议节点由协议驱动状态。
      if (id.startsWith('protocol:')) {
        if (report.type === 'completed') task.status = 'completed';
        else if (report.type === 'failed' || report.type === 'blocked') task.status = 'attention';
        else if (report.type !== 'heartbeat') task.status = 'active';
        task.updatedAt = report.receivedAt;
        if (report.type === 'failed' || report.type === 'blocked') task.error = report.message;
        else task.error = '';
      }
    }
    for (const task of tasks) {
      task.events = task.events.sort((a, b) => a.time - b.time).slice(-40);
      if (task.id.startsWith('protocol:') && task.status === 'active' && Date.now() / 1000 - (task.reported?.lastSeen || 0) > 300) task.status = 'unknown';
    }
    return tasks;
  }
}
