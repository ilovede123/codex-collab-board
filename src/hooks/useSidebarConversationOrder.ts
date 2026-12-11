import type {Task} from '../../api/types';
/** @author dengwei @date 2026-10-12 16:35:21 @desc 未归档对话按活动优先及真实更新时间倒序排列，同时间以 ID 保持确定顺序，不改写输入。 */
export function orderSidebarConversations(tasks:readonly Task[],currentId?:string):Task[] {
  return tasks.filter(task=>!task.archived && task.id!==currentId).sort((left,right)=>{
    const activity=Number(right.status==='active')-Number(left.status==='active');
    if(activity)return activity;
    const updated=right.updatedAt-left.updatedAt;
    if(updated)return updated;
    return left.id<right.id?-1:left.id>right.id?1:0;
  });
}
