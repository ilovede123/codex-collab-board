import { computed, type ComputedRef } from 'vue';
import type { Task } from '../../api/types';
/** @author dengwei @date 2026-10-09 17:18:13 @desc 只使用采集器确认的编辑调用，返回文件名和路径，不把读取或最近编辑误标为正在编辑。 */
export function useAgentEditing(task: ComputedRef<Task>) {
  const active=computed(()=>task.value.status==='active' && task.value.editing?.active===true);
  const files=computed(()=>(task.value.editing?.files || []).map(path=>({path,name:path.replace(/\\/g,'/').split('/').pop() || path})));
  return {active,files};
}
