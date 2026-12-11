/** @author dengwei @date 2026-10-10 14:54:11 @desc 整组轨道向右下调整，主星、活动子星与休眠路径共同使用中心坐标。 */
export const ORBIT={cx:365,cy:340,rx:350,ry:235,tilt:-Math.PI/6};
export const NEST_ANCHOR={x:ORBIT.cx,y:ORBIT.cy};
export const HOT_ANGLES=[2.55,.9,-.55];
export function orbitPoint(angle:number,scale=1) {
  const x=ORBIT.rx*Math.cos(angle),y=ORBIT.ry*Math.sin(angle);
  const outer={x:ORBIT.cx+x*Math.cos(ORBIT.tilt)-y*Math.sin(ORBIT.tilt),y:ORBIT.cy+x*Math.sin(ORBIT.tilt)+y*Math.cos(ORBIT.tilt)};
  return {x:NEST_ANCHOR.x+(outer.x-NEST_ANCHOR.x)*scale,y:NEST_ANCHOR.y+(outer.y-NEST_ANCHOR.y)*scale};
}
export function forwardAngle(current:number,target:number) {
  const turn=2*Math.PI,delta=((target-current)%turn+turn)%turn;
  return current+(delta<.001 || turn-delta<.001?0:delta);
}
export function orbitPath(start=0,length=Math.PI*2,scale=1) {
  return Array.from({length:121},(_,i)=>{const p=orbitPoint(start+i/120*length,scale);return `${i?'L':'M'}${p.x.toFixed(3)},${p.y.toFixed(3)}`;}).join(' ');
}
export function orbitArc(index:number) {return orbitPath(HOT_ANGLES[index%3]-.45,.9);}
