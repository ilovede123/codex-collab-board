/** @author dengwei @date 2026-10-12 15:05:00 @desc 双半球曲面采样形成有前后明暗的粒子脑，沟回扰动避免呈现规则圆球。 */
export function particleBrain(){
  return [-1,1].flatMap(side=>Array.from({length:10},(_,row)=>{
    const latitude=Math.PI*(row+.5)/10;
    return Array.from({length:14},(_,column)=>{
      const longitude=Math.PI*2*column/14;
      const fold=1+.09*Math.sin(longitude*5+latitude*7);
      const depth=Math.cos(longitude)*Math.sin(latitude);
      return {x:29+side*9+Math.sin(longitude)*Math.sin(latitude)*10*fold,y:23+Math.cos(latitude)*17*fold,
        radius:.25+(depth+1)*.25,opacity:.18+(depth+1)*.34,bright:depth>.35,phase:(row+column)%7};
    });
  }).flat()).sort((a,b)=>a.opacity-b.opacity);
}
