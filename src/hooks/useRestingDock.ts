/** @author dengwei @date 2026-10-10 09:12:17 @desc 在左栏节点移除前缓存星港真实坐标，供重新激活后的轨道飞入使用，避免依赖兄弟组件更新顺序。 */
const positions=new Map<string,{left:number;top:number}>();
export function rememberRestingPosition(id:string,element:HTMLElement){const rect=element.getBoundingClientRect();positions.set(id,{left:rect.left,top:rect.top});while(positions.size>100)positions.delete(positions.keys().next().value!);}
export function rememberRestingAgents(dock:HTMLElement){
  dock.querySelectorAll<HTMLElement>('[data-resting-agent-id]').forEach(element=>{rememberRestingPosition(element.dataset.restingAgentId!,element);});
  while(positions.size>100)positions.delete(positions.keys().next().value!);
}
export function restingAgentPosition(id:string){return positions.get(id);}
