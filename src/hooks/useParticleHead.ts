/** @author dengwei @date 2026-10-12 15:18:11 @desc 科技人形头部曲面粒子按纵向轮廓收放，以前后明暗呈现数字面罩的空间层次。 */
export function particleHead(){
  return Array.from({length:15},(_,row)=>{
    const y=7+row*2.05,width=row<3?9+row*1.5:row<10?13:13-(row-9)*1.8;
    return Array.from({length:11},(_,column)=>{
      const t=(column-5)/5,depth=Math.sqrt(Math.max(0,1-t*t));
      return {x:29+t*width,y:y+.7*Math.sin(column*.8),radius:.3+depth*.35,opacity:.22+depth*.55,bright:column<5,phase:(row+column)%7};
    });
  }).flat();
}

/** @author dengwei @date 2026-10-12 15:28:45 @desc 生成完整人头表面三维坐标，包含颅顶、收窄下颌和前方鼻梁，供 CSS preserve-3d 连续旋转。 */
export function spatialHead(){
  const shell=Array.from({length:19},(_,row)=>{
    const y=-17+row*1.8;
    const radius=row<4?Math.sqrt(Math.max(0,1-((row-4)/5)**2))*12:row<12?12:12-(row-11)*1.1;
    return Array.from({length:24},(_,column)=>{
      const angle=column*Math.PI*2/24;
      return {x:Math.sin(angle)*radius,y,z:Math.cos(angle)*radius*.77,size:1.25,opacity:.7+Math.max(0,Math.cos(angle))*.3};
    });
  }).flat();
  const features=Array.from({length:9},(_,index)=>({x:0,y:-5+index*.9,z:12+Math.sin(index/8*Math.PI)*3,size:1.4,opacity:1}));
  for(const side of [-1,1])for(let index=0;index<6;index++)features.push({x:side*(3+index*.7),y:-5,z:10,size:1.4,opacity:1});
  return [...shell,...features];
}
