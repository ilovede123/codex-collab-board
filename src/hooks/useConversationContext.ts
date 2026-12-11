import {computed,inject,type ComputedRef,type InjectionKey} from 'vue';
import {useBoard} from '../store/board';
import {descendants} from './useTask';
/** @author dengwei @date 2026-10-14 13:55:20 @desc 工作区固定所属会话，退出期间仍读取旧会话数据，避免全局选择变更提前污染旧内容。 */
export const conversationContextKey:InjectionKey<ComputedRef<string>>=Symbol('工作区所属会话');
export function useConversationContext(){
 const board=useBoard(),id=inject(conversationContextKey,computed(()=>board.rootId));
 const root=computed(()=>board.tasks.find(task=>task.id===id.value));
 const agents=computed(()=>descendants(board.tasks,id.value));
 return {root,agents};
}
