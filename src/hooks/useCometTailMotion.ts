import {onMounted,onBeforeUnmount,watch,type Ref} from 'vue';

/** @author dengwei @date 2026-10-12 10:34:55 @desc 每个刷新帧连续插值彗星纹理，再绘制流动形变；保持混合亮度，暂停隐藏页面的动画时钟并清理绘制资源。 */
export function useCometTailMotion(canvas:Ref<HTMLCanvasElement|undefined>,source:string,looping:Ref<boolean>) {
  const texture=new Image();
  let frame=0,observer:ResizeObserver|undefined,disposed=false,painted=0;
  let elapsed=0,lastTime:number|undefined;
  let blendSurface:HTMLCanvasElement|undefined;
  let blendContext:CanvasRenderingContext2D|null=null;
  const columns=4,rows=2,frameCount=columns*rows,cycleDuration=3200;

  function paint(time:number) {
    frame=0;
    if(disposed||document.hidden)return;
    const surface=canvas.value,context=surface?.getContext('2d');
    if(!surface||!context||!texture.naturalWidth||!blendSurface||!blendContext)return;
    const size=surface.clientWidth;
    if(size<=0)return;
    if(looping.value&&lastTime!==undefined)elapsed+=Math.max(0,time-lastTime);
    lastTime=looping.value?time:undefined;
    const ratio=Math.min(window.devicePixelRatio||1,2),pixels=Math.max(1,Math.round(size*ratio));
    if(surface.width!==pixels||surface.height!==pixels){surface.width=pixels;surface.height=pixels;}
    if(blendSurface.width!==pixels||blendSurface.height!==pixels){blendSurface.width=pixels;blendSurface.height=pixels;}
    const phase=looping.value?(elapsed%cycleDuration)/cycleDuration*frameCount:0;
    const index=Math.floor(phase),fraction=phase-index;
    // 平滑权重使关键帧的切换速度渐入渐出，末帧与首帧也使用同一条连续插值链路。
    const blend=fraction*fraction*(3-2*fraction);
    const cellWidth=texture.naturalWidth/columns,cellHeight=texture.naturalHeight/rows;
    blendContext.clearRect(0,0,pixels,pixels);
    blendContext.imageSmoothingEnabled=true;
    // 普通 source-over 在半混合时损失透明度；加权预乘色相加保持尾焰亮度稳定。
    blendContext.globalCompositeOperation='lighter';
    for(let layer=0;layer<(looping.value?2:1);layer++) {
      const sprite=(index+layer)%frameCount;
      blendContext.globalAlpha=layer?blend:1-blend;
      blendContext.drawImage(texture,sprite%columns*cellWidth,Math.floor(sprite/columns)*cellHeight,cellWidth,cellHeight,0,0,pixels,pixels);
    }
    blendContext.globalAlpha=1;
    blendContext.globalCompositeOperation='source-over';
    context.setTransform(ratio,0,0,ratio,0,0);
    context.clearRect(0,0,size,size);
    context.imageSmoothingEnabled=true;
    // 先混合整张纹理再采样细条，较旧实现减半采样次数，避免重叠条带接缝闪烁。
    const strips=64;
    for(let column=0;column<strips;column++) {
      const u=(column+.5)/strips;
      const offset=looping.value?Math.sin(elapsed*.0032-u*7)*Math.pow(1-u,1.4)*size*.018:0;
      const from=Math.floor(column*pixels/strips),to=Math.floor((column+1)*pixels/strips);
      if(to>from)context.drawImage(blendSurface,from,0,to-from,pixels,from/ratio,offset,(to-from)/ratio,size);
    }
    surface.dataset.renderedFrames=String(++painted);
    if(looping.value)frame=requestAnimationFrame(paint);
  }

  function refresh() {
    cancelAnimationFrame(frame);frame=0;lastTime=undefined;
    if(!looping.value)elapsed=0;
    if(!disposed&&!document.hidden&&texture.naturalWidth)paint(performance.now());
  }
  onMounted(()=>{
    blendSurface=document.createElement('canvas');blendContext=blendSurface.getContext('2d');
    texture.onload=refresh;texture.src=source;
    observer=new ResizeObserver(refresh);
    if(canvas.value)observer.observe(canvas.value);
    document.addEventListener('visibilitychange',refresh);
  });
  watch(looping,refresh);
  onBeforeUnmount(()=>{
    disposed=true;cancelAnimationFrame(frame);observer?.disconnect();texture.onload=null;
    document.removeEventListener('visibilitychange',refresh);
    blendSurface=undefined;blendContext=null;
  });
}
