import {ref,watch,onMounted,onBeforeUnmount,type Ref} from 'vue';
import {useBreathingPreference} from './useBreathingPreference';
type Star={x:number;y:number;depth:number;phase:number;period:number};
/** @author dengwei @date 2026-10-10 14:49:41 @desc Canvas 按深度绘制星核和动态光晕，独立相位交替闪烁；限制30帧且在后台或关闭动效时停止。 */
export function useStarParticles(canvas:Ref<HTMLCanvasElement|undefined>){
  const enabled=useBreathingPreference(),count=ref(0),running=ref(false);
  let stars:Star[]=[],width=0,height=0,frame=0,lastFrame=0,observer:ResizeObserver|undefined;
  function draw(time:number){
    const ctx=canvas.value?.getContext('2d');if(!ctx)return;
    ctx.clearRect(0,0,width,height);
    for(const star of stars){
      // 深度越近，星核越大、光晕越宽；远星更密，近星更稀疏。
      const near=star.depth>.8,mid=star.depth>.55;
      const wave=(1+Math.sin(time/star.period*Math.PI*2+star.phase))/2;
      const pulse=wave*wave*(3-2*wave);
      const alpha=(near?.25:mid?.12:.06)+pulse*(near?.6:mid?.36:.2);
      const radius=(.35+star.depth*star.depth*1.45)*(1+(near?.22:.08)*pulse);
      const x=star.x*width,y=star.y*height;
      if(mid){
        const halo=radius*(near?9:5)*(1+.35*pulse);
        const glow=ctx.createRadialGradient(x,y,0,x,y,halo);
        glow.addColorStop(0,`rgba(193,222,255,${alpha*.48})`);
        glow.addColorStop(.25,`rgba(132,186,245,${alpha*.15})`);glow.addColorStop(1,'rgba(105,166,235,0)');
        ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,halo,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle=`rgba(220,237,255,${alpha})`;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    }
  }
  function tick(now:number){
    if(now-lastFrame>=1000/30){draw(now/1000);lastFrame=now;}
    frame=requestAnimationFrame(tick);
  }
  function motion(){
    cancelAnimationFrame(frame);running.value=enabled.value&&!document.hidden;
    if(running.value){lastFrame=0;frame=requestAnimationFrame(tick);}else draw(0);
  }
  function resize(){
    const element=canvas.value;if(!element)return;
    const rect=element.getBoundingClientRect();width=rect.width;height=rect.height;
    const ratio=Math.min(window.devicePixelRatio||1,1.5);
    element.width=Math.round(width*ratio);element.height=Math.round(height*ratio);
    element.getContext('2d')?.setTransform(ratio,0,0,ratio,0,0);
    const total=Math.min(380,Math.max(80,Math.round(width*height/3400)));
    // 仅按面积补足装饰粒子，缩放窗口保留原有星点位置和相位。
    while(stars.length<total)stars.push({x:Math.random(),y:Math.random(),depth:Math.pow(Math.random(),1.8),phase:Math.random()*Math.PI*2,period:4+Math.random()*7});
    stars=stars.slice(0,total);count.value=total;draw(performance.now()/1000);
  }
  watch(enabled,motion);
  onMounted(()=>{resize();observer=new ResizeObserver(resize);if(canvas.value)observer.observe(canvas.value);motion();document.addEventListener('visibilitychange',motion);});
  onBeforeUnmount(()=>{cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener('visibilitychange',motion);});
  return {count,running};
}
