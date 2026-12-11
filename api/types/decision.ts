/** @author dengwei @date 2026-10-12 11:02:03 @desc 保留询问原文的展示模型，回答通道由宿主明确提供。 */
export interface DecisionQuestion {
 id:string;
 title:string;
 question:string;
 required?:boolean;
 options?:{label:string;description:string}[];
}
export interface DecisionPrompt {
 id:string;
 context:string;
 questions:DecisionQuestion[];
}
export interface DecisionAnswer {id:string;answer:string;selected?:string;skipped?:boolean}
export interface DecisionAnswerResult {accepted:boolean;id:string;pending?:boolean;skipped?:boolean;resolution?:'native-ui-dismissed'|'native-ui-submitted';duplicate?:boolean}
export interface DecisionRecord extends DecisionPrompt {
 version:1;threadId:string;status:'pending'|'answered';createdAt:number;answeredAt?:number;answers?:DecisionAnswer[];
 source?:'codex-native';nativeCallId?:string;
 /** 原生未答记录与当前可操作请求分离；历史状态不代表原生已经回答。 */
 availability?:'current'|'historical';
}
