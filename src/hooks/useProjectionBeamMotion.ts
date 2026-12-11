import {onScopeDispose,watch,type ComputedRef} from 'vue';
/** @author dengwei @date 2026-10-12 14:39:25 @desc 光束亮点沿真实折线前进；屏幕收拢后反向回收光束，显式动画避免离场节点立即消失。 */
export function useProjectionBeamMotion(enabled:ComputedRef<boolean>){
  const animations=new Set<Animation>(),timers=new Set<ReturnType<typeof setTimeout>>();
  const completions=new Set<()=>void>();
  let disposed=false;
  function completion(done:()=>void){let finished=false;const complete=()=>{if(finished)return;finished=true;completions.delete(complete);done();};completions.add(complete);return complete;}
  function run(element:Element,reverse:boolean,done:()=>void){
    const path=element.querySelector<SVGPathElement>('path'),tip=element.querySelector<SVGCircleElement>('.projection-beam-tip');
    if(disposed||!enabled.value||!path||!tip){done();return;}
    const length=path.getTotalLength();
    const frames=Array.from({length:49},(_,index)=>{const t=index/48,p=path.getPointAtLength(length*(reverse?1-t:t));return {transform:`translate(${p.x}px,${p.y}px)`,opacity:index===48?(reverse?0:.85):1};});
    const drawing=path.animate([{strokeDashoffset:reverse?'0':'100'},{strokeDashoffset:reverse?'100':'0'}],{duration:950,fill:'forwards',easing:'ease-in-out'});
    const flying=tip.animate(frames,{duration:950,fill:'forwards',easing:'ease-in-out'});
    animations.add(drawing);animations.add(flying);
    void drawing.finished.then(()=>{animations.delete(drawing);animations.delete(flying);done();}).catch(()=>{});
  }
  function enter(element:Element,done:()=>void){run(element,false,completion(done));}
  function leave(element:Element,done:()=>void){
    done=completion(done);
    if(!enabled.value){done();return;}
    // 先留出屏幕向中心收拢的 700ms，再将端点从屏幕收回源卡。
    const timer=setTimeout(()=>{timers.delete(timer);run(element,true,done);},720);timers.add(timer);
  }
  watch(enabled,value=>{if(value)return;timers.forEach(clearTimeout);timers.clear();animations.forEach(animation=>animation.cancel());animations.clear();completions.forEach(complete=>complete());});
  onScopeDispose(()=>{disposed=true;timers.forEach(clearTimeout);animations.forEach(animation=>animation.cancel());});
  return {enter,leave};
}
