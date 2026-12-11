import type {Task} from '../../api/types';
import {orbitPoint} from './useOrbitGeometry';
/** @author dengwei @date 2026-10-10 11:28:23 @desc 已结束智能体按最近活动排列在内层虚线轨道，尺寸递减，身份序号保持原顺序。 */
export function restingOrbitNodes(tasks:Task[]) {
  const ended=tasks.filter(task=>['completed','closed'].includes(task.status)).sort((a,b)=>b.updatedAt-a.updatedAt);
  return ended.map((task,index)=>{
    const angle=2.55-index*Math.PI*2/Math.max(3,ended.length),point=orbitPoint(angle,.64);
    return {task,angle,x:point.x/750*100,y:point.y/700*100,size:Math.max(32,72-index*14)};
  });
}
