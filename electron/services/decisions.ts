import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import type {DecisionRecord,DecisionAnswer} from '../../api/types/decision';
export function validateDecisionAnswers(record:DecisionRecord,value:unknown):DecisionAnswer[]{
 const answers=value as DecisionAnswer[];
 if(!Array.isArray(answers)||answers.length!==record.questions.length||new Set(answers.map(answer=>answer.id)).size!==answers.length)throw new Error('请回答全部问题');
 for(const question of record.questions){const answer=answers.find(item=>item.id===question.id);
  if(!answer||typeof answer.answer!=='string'||answer.answer.length>6000||(answer.skipped!==undefined&&typeof answer.skipped!=='boolean')||(answer.selected!==undefined&&!question.options?.some(option=>option.label===answer.selected)))throw new Error('答案或选项无效');
  if(answer.skipped===true){if(question.required===true||answer.answer.trim()||answer.selected!==undefined)throw new Error('必填问题不能跳过，跳过不能包含答案');}
  else if(!answer.answer.trim()&&answer.selected===undefined)throw new Error('空回答需要明确跳过');
 }
 return answers;
}
/** @author dengwei @date 2026-10-12 17:40:59 @desc 持久化真实询问及可选跳过结果，明确必填才阻止跳过；匹配 ID 回读，不写原生数据库。 */
export class DecisionService {
 private records:DecisionRecord[]=[];
 private file:string;
 constructor(directory:string){
  mkdirSync(directory,{recursive:true});this.file=join(directory,'board-decisions.json');
  try {const saved=JSON.parse(readFileSync(this.file,'utf8'));if(Array.isArray(saved))this.records=saved;}catch{/* 首次使用没有待处理询问。 */}
 }
 private save(){const temporary=this.file+'.tmp';writeFileSync(temporary,JSON.stringify(this.records),'utf8');renameSync(temporary,this.file);}
 pending(){return this.records.filter(record=>record.status==='pending').map(record=>structuredClone(record));}
 get(id:string){const record=this.records.find(item=>item.id===id);if(!record)throw new Error('询问不存在');return structuredClone(record);}
 create(value:unknown,threads:string[]){
  const input=value as DecisionRecord;
  if(input?.version!==1 || !/^[a-zA-Z0-9-]{1,80}$/.test(input.id||'') || !threads.includes(input.threadId))throw new Error('询问身份或会话无效');
  if(typeof input.context!=='string'||input.context.length>300||!Array.isArray(input.questions)||!input.questions.length||input.questions.length>3)throw new Error('询问内容无效');
  const ids=new Set<string>();
  for(const question of input.questions){
   if(!question.id||ids.has(question.id)||typeof question.title!=='string'||question.title.length>300||typeof question.question!=='string'||!question.question.trim()||question.question.length>6000)throw new Error('问题内容无效');
   ids.add(question.id);
   if(question.required!==undefined&&typeof question.required!=='boolean')throw new Error('必填标记无效');
   if(question.options!==undefined && (!Array.isArray(question.options)||question.options.length>12||new Set(question.options.map(option=>option.label)).size!==question.options.length||question.options.some(option=>typeof option.label!=='string'||!option.label.trim()||option.label.length>300||typeof option.description!=='string'||option.description.length>1000)))throw new Error('选项无效');
  }
  const previous=this.records.find(item=>item.id===input.id);
  if(previous){if(JSON.stringify([previous.threadId,previous.context,previous.questions])!==JSON.stringify([input.threadId,input.context,input.questions]))throw new Error('请求 ID 已用于不同询问');return {accepted:true,id:input.id,duplicate:true};}
  // 清理已回答的过期记录，未回答请求始终保留，不在新问题到来时丢弃。
  this.records=this.records.filter(record=>record.status==='pending'||Date.now()/1000-(record.answeredAt||record.createdAt)<86400);
  if(this.records.length>=1000)throw new Error('询问队列已满，请先处理已有询问');
  this.records.push({version:1,id:input.id,threadId:input.threadId,context:input.context,questions:structuredClone(input.questions),status:'pending',createdAt:Date.now()/1000});this.save();
  return {accepted:true,id:input.id,duplicate:false};
 }
 answer(id:string,value:unknown){
  const record=this.records.find(item=>item.id===id);if(!record)throw new Error('询问不存在');
  const answers=value as DecisionAnswer[];
  if(!Array.isArray(answers)||answers.length!==record.questions.length||new Set(answers.map(answer=>answer.id)).size!==answers.length)throw new Error('请回答全部问题');
  for(const question of record.questions){
   const answer=answers.find(item=>item.id===question.id);
   if(!answer||typeof answer.answer!=='string'||answer.answer.length>6000||(answer.skipped!==undefined&&typeof answer.skipped!=='boolean')||(answer.selected!==undefined&&!question.options?.some(option=>option.label===answer.selected)))throw new Error('答案或选项无效');
   if(answer.skipped===true){
    if(question.required===true||answer.answer.trim()||answer.selected!==undefined)throw new Error('必填问题不能跳过，跳过不能包含答案');
   }else if(!answer.answer.trim()&&answer.selected===undefined)throw new Error('空回答需要明确跳过');
  }
  if(record.status==='answered'){if(JSON.stringify(record.answers)!==JSON.stringify(answers))throw new Error('该询问已经回答');return {accepted:true,id,duplicate:true};}
  record.answers=structuredClone(answers);record.status='answered';record.answeredAt=Date.now()/1000;this.save();return {accepted:true,id,duplicate:false};
 }
}
