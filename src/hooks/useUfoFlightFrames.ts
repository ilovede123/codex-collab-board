/** @author dengwei @date 2026-10-10 12:26:01 @desc 按曲线实际路程匀速采样，飞行距离中点尺寸最大，出舱逐渐淡入、入舱逐渐淡出。 */
export function ufoFlightFrames(x0:number,y0:number,cx:number,cy:number,x1:number,y1:number) {
  const curve=Array.from({length:241},(_,i)=>{
    const t=i/240,u=1-t;
    return {x:u*u*x0+2*u*t*cx+t*t*x1,y:u*u*y0+2*u*t*cy+t*t*y1,distance:0};
  });
  for(let i=1;i<curve.length;i++)curve[i].distance=curve[i-1].distance+Math.hypot(curve[i].x-curve[i-1].x,curve[i].y-curve[i-1].y);
  const total=curve[curve.length-1].distance;
  let segment=1;
  const smooth=(value:number)=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
  return Array.from({length:61},(_,i)=>{
    const progress=i/60,target=total*progress;
    while(segment<curve.length-1 && curve[segment].distance<target)segment++;
    const before=curve[segment-1],after=curve[segment],ratio=(target-before.distance)/(after.distance-before.distance || 1);
    const x=before.x+(after.x-before.x)*ratio,y=before.y+(after.y-before.y)*ratio;
    const scale=.1+1.25*Math.sin(progress*Math.PI)**2;
    const opacity=smooth(progress/.25)*smooth((1-progress)/.22);
    return {x,y,scale,opacity,transform:`translate(${x-32}px,${y-28}px) rotate(${Math.sin(progress*Math.PI)*-12}deg) scale(${scale})`};
  });
}
