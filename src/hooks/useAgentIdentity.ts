/** @author dengwei @date 2026-10-10 15:03:08 @desc 智能体固定身份色与行星槽位独立于状态，换位不改变序号对应颜色与形象。 */
export function agentIdentity(id:string,primary=false,slot?:number) {
  const colors=['var(--agent-blue)','var(--agent-mint)','var(--agent-rose)'];
  const hash=[...id].reduce((value,char)=>(value*31+char.charCodeAt(0))>>>0,0);
  const planetSlot=(slot??hash)%colors.length;
  return {slot:planetSlot,rhythm:5.2,color:primary?'var(--agent-lead)':colors[planetSlot]};
}
