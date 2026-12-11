import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import type { Task } from '../../api/types';
/** @author dengwei @date 2026-09-30 18:21:43 @desc 只为原生失败会话打开交互式恢复终端，避免重复运行及绕过审批。 */
export function recoveryCommand(task: Task, executable: string): string {
  if (task.parentId || task.archived || task.status !== 'attention' || !/^[a-f0-9-]{36}$/i.test(task.id)) throw new Error('只有明确中断的主会话可以恢复；运行中或待确认的会话不能重复启动');
  return `& '${executable.replace(/'/g, "''")}' resume '${task.id}'`;
}
export async function openRecovery(task: Task) {
  const located = spawnSync('where.exe', ['codex.exe'], { encoding: 'utf8', windowsHide: true });
  const executable = located.stdout?.split(/\r?\n/).find(file => file && existsSync(file));
  if (!executable) throw new Error('未找到 Codex CLI，请在原桌面会话继续');
  if (!existsSync(task.project)) throw new Error('原会话工作目录不可用');
  const command = recoveryCommand(task, executable);
  await new Promise<void>((resolve, reject) => {
    // 用户点击“打开恢复终端”后需要可见交互窗口，保留 CLI 原有权限和审批配置。
    const child = spawn('powershell.exe', ['-NoProfile', '-NoExit', '-Command', command], { cwd: task.project, detached: true, stdio: 'ignore', windowsHide: false });
    child.once('spawn', () => { child.unref(); resolve(); }); child.once('error', reject);
  });
  return { opened: true };
}
