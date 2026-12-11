import type {PlanNode,WorkflowPhase} from '../../api/types/plan';
/** @author dengwei @date 2026-10-09 16:54:17 @desc 只解析明确阶段，不能从完成说明、下一步计划及宽泛摘要推断正在实施。 */
export function explicitWorkflowPhase(stage:string):WorkflowPhase|undefined {
  const text=stage.trim();
  if(['comparison','implementation','verification'].includes(text))return text as WorkflowPhase;
  const key=text.match(/^(?:当前(?:节点|阶段)?[：:\s]*|正在(?:进行)?[：:\s]*)?(对比|盘点|审查|核对|实施|实现|修复|重构|验收|回归)(?:中|阶段|进行中|[：:\s].*)?$/)?.[1];
  if(!key)return undefined;
  return /对比|盘点|审查|核对/.test(key)?'comparison':/实施|实现|修复|重构/.test(key)?'implementation':'verification';
}
/** @author dengwei @date 2026-10-13 09:10:00 @desc 当前阶段与既有结果分开解析，前置阶段未完成时标出待核实，不把旧运行状态伪装为待确认或完成。 */
export function workflowStates(node:PlanNode|undefined,stage:string,active:boolean,phase?:WorkflowPhase) {
  const value=node?[node.comparison,node.implementation,node.verification]:['pending','pending','pending'];
  if(!active)return value.map(state=>state==='running'?'pending':state);
  const current=phase || explicitWorkflowPhase(stage);
  if(current) {
    const index=['comparison','implementation','verification'].indexOf(current);
    const states=value.map((state,i)=>state==='running' && i!==index?'pending':state);
    if(node)for(let i=0;i<index;i++)if(!['done','not_required','passed','blocked','failed'].includes(value[i]))states[i]='inconsistent';
    if(!['done','not_required','passed','blocked','failed'].includes(states[index]))states[index]='running';
    return states;
  }
  return value;
}
