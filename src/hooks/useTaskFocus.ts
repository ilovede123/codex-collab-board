import type { Task } from '../../api/types';
/** @author dengwei @date 2026-10-09 15:02:01 @desc 按真实记录时间选择最新任务摘要，保留来源，不以运行状态推算阶段。 */
export function latestTaskSummary(task: Task) {
  const candidates = [
    ...task.events.filter(event => ['progress', 'result'].includes(event.kind)).map(event => ({ text: event.text, time: event.time, source: event.source === 'protocol' ? '智能体上报' : '任务动态' })),
    { text: task.progress, time: task.progressAt, source: '最新执行记录' },
    { text: task.summary, time: task.summaryAt || 0, source: task.summarySource === 'codex-memory' ? 'Codex 原生摘要' : 'Codex 对话预览' },
    { text: task.plan?.current.summary, time: Date.parse(task.plan?.current.updatedAt || '') / 1000 || 0, source: '项目台账摘要' }
  ].filter(candidate => candidate.text?.trim());
  candidates.sort((a, b) => b.time - a.time);
  return candidates[0] || { text: '尚无可读取的任务摘要，等待下一条真实记录。', time: 0, source: '等待更新' };
}
