import type {TaskPlan,PlanNode} from '../../api/types/plan';
/** @author dengwei @date 2026-10-10 17:43:00 @desc 依据未冻结范围或明确登记阶段识别登记状态，任务 active 本身不代表正在登记。 */
export function workRegistration(plan:TaskPlan|undefined,node:PlanNode|undefined,status:string|undefined) {
  const registering=!node && status==='active' && !!plan && (!plan.baseline.frozen || /登记|盘点|梳理工作范围/.test(plan.current.stage));
  const count=plan?.nodes.filter(item=>!plan.nodes.some(child=>child.parentId===item.id)).length || 0;
  return {
    registering,
    title:registering?'正在登记实施模块':plan?.nodes.length?'等待定位当前工作项':'等待登记工作项',
    detail:registering?(count?`已收录 ${count} 个工作项，正在整理实施范围`:'正在整理实施范围，登记后显示当前模块'):plan?.nodes.length?'收到当前工作节点后自动显示':'收到工作范围后自动显示当前模块',
  };
}
