import {defineStore} from 'pinia';
/** @author dengwei @date 2026-10-09 17:01:41 @desc 状态提示统一象牙灰，与主子智能体身份色完全独立。 */
export const useAgentStates=defineStore('agent-states',()=>({color:'var(--activity-ink)'}));
