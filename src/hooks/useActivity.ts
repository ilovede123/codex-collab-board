import { ChatDotRound, Tools, Warning, DocumentChecked } from '../assets/images/icons';
import type { Activity, Task } from '../../api/types';
/** @author dengwei @date 2026-09-30 17:24:53 @desc 活动图标与执行阶段共用映射，区分最近工具和正在调用的工具。 */
export const activityIcons = { progress: ChatDotRound, tool: Tools, state: Warning, result: DocumentChecked };
export const activityLabels: Record<Activity['kind'], string> = { progress: '进展更新', tool: '工具调用', state: '状态变化', result: '本轮结果' };
export function executionLabel(task: Task) {
  // 原生会话已进入新轮次时，旧包完成上报不能冒充当前运行阶段。
  if (!task.id.startsWith('protocol:') && task.status !== 'active') return { completed:'本轮结束', closed:'已关闭', attention:'需关注', unknown:'状态待确认' }[task.status];
  if (task.status==='active' && ['completed','failed'].includes(task.reported?.type || '')) return '正在运行';
  if (task.reported && Date.now() / 1000 - task.reported.lastSeen < 300) return { started: '开始执行', progress: '推进中', tool_started: '工具执行中', tool_finished: '工具已返回', delegated: '正在协作', heartbeat: '运行心跳', blocked: '等待恢复', completed: '本轮完成', failed: '执行失败' }[task.reported.type];
  return task.status === 'active' ? '正在运行' : '';
}
