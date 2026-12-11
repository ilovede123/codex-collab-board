import {http} from '../request';
import type {DecisionAnswer,DecisionAnswerResult} from '../types/decision';
/** @author dengwei @date 2026-10-13 12:56:57 @desc 看板提交真实答案，保留匹配确认和已发送待确认两种响应，桌面 IPC 与本机接口使用一致类型。 */
export function answerDecision(id:string,answers:DecisionAnswer[]){
 return window.board?window.board.answerDecision(id,answers):http<DecisionAnswerResult>('/api/decisions/'+encodeURIComponent(id)+'/answer',{method:'POST',body:JSON.stringify({answers})});
}
