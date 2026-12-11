import type { Task } from '../../api/types';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 统一任务显示、时间和真实父子关系工具。 */
export const displayName = (task: Task): string => task.reported?.agentName || (task.agentPath ? task.agentPath.split('/').filter(Boolean).pop() || task.title : task.title);
export const shortText = (text: string, limit = 90): string => text.replace(/[#*`]/g, '').replace(/\s+/g, ' ').trim().slice(0, limit);
export const clock = (time: number): string => time ? new Date(time * 1000).toLocaleTimeString('zh-CN', { hour12: false }) : '等待活动';
/** @author dengwei @date 2026-10-10 10:13:11 @desc 紧凑阅读区显示真实摘要的本地日期和分钟，避免旧摘要看起来像当天更新。 */
export const briefDate = (time:number):string => time ? new Date(time*1000).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}) : '等待活动';
export function relative(time: number): string {
  if (!time) return '暂无记录';
  const seconds = Math.max(0, Date.now() / 1000 - time);
  if (seconds < 60) return '刚刚';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟前`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} 小时前`;
  return `${Math.floor(seconds / 86400)} 天前`;
}
export function descendants(tasks: Task[], rootId: string): Task[] {
  const result: Task[] = [], seen = new Set([rootId]);
  const queue = [rootId];
  while (queue.length) {
    const parent = queue.shift();
    for (const task of tasks) if (task.parentId === parent && !seen.has(task.id)) { seen.add(task.id); result.push(task); queue.push(task.id); }
  }
  return result;
}
