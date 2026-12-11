import type {Task} from '../../api/types';
/** @author dengwei @date 2026-10-12 11:00:58 @desc 总览导航将活动会话稳定置前，保留组内顺序，不改变共用身份顺序或输入列表。 */
export function orderOverviewTasks(tasks:readonly Task[]):Task[] {
  const active:Task[]=[],other:Task[]=[];
  for(const task of tasks)(task.status==='active'?active:other).push(task);
  return [...active,...other];
}
