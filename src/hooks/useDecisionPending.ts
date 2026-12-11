import {computed} from 'vue';
import {useBoard} from '../store/board';
/** @author dengwei @date 2026-10-12 17:42:00 @desc 将持久化待处理事务按所属主对话汇总，未打开的会话也保留提醒。 */
export function useDecisionPending(){
 const board=useBoard();
 const pending=computed(()=>board.snapshot?.decisions?.filter(item=>item.status==='pending'&&item.availability!=='historical')||[]);
 function rootId(id:string){const seen=new Set<string>();let task=board.tasks.find(item=>item.id===id);while(task?.parentId&&!seen.has(task.id)){seen.add(task.id);const parentId=task.parentId;task=board.tasks.find(item=>item.id===parentId);}return task?.id||id;}
 const counts=computed(()=>{const result:Record<string,number>={};for(const item of pending.value){const id=rootId(item.threadId);result[id]=(result[id]||0)+1;}return result;});
 const current=computed(()=>board.view==='task'?pending.value.filter(item=>rootId(item.threadId)===board.rootId):[]);
 return {pending,counts,current};
}
