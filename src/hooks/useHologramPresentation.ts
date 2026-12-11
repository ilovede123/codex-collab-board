import {onScopeDispose,ref,watch,nextTick,type ComputedRef} from 'vue';

type LeaveKind='screen'|'beam';
/** @author dengwei @date 2026-10-14 11:57:25 @desc 以真实离场完成回调维护摘要屏和光束关闭屏障，同步预留防止渲染前短暂空闲。 */
export function useHologramPresentation(active:ComputedRef<boolean>,visible:ComputedRef<{screens:string[];beams:string[]}>,publish:(busy:boolean)=>void){
  const busy=ref(false),reserved=new Set<string>(),leaving=new Map<Element,{identity:string;token:symbol}>();
  let previous=new Set<string>();
  let disposed=false;
  const key=(kind:LeaveKind,id:string)=>kind+':'+id;
  function update(){busy.value=active.value||previous.size>0||reserved.size>0||leaving.size>0;publish(busy.value);}
  watch(()=>({active:active.value,visible:visible.value}),value=>{
    const present=new Set([...value.visible.screens.map(id=>key('screen',id)),...value.visible.beams.map(id=>key('beam',id))]);
    for(const id of previous)if(!present.has(id))reserved.add(id);
    // 同ID重新出现时预留作废；实际旧节点仍由取消回调释放。
    for(const id of present)reserved.delete(id);
    previous=present;update();
    // 渲染完成仍未启动离场的预留表示节点从未实际挂载，不能永久阻塞轮播。
    void nextTick(()=>{if(disposed)return;reserved.clear();update();});
  },{immediate:true,flush:'sync'});
  function begin(kind:LeaveKind,id:string,element:Element){const identity=key(kind,id),token=Symbol(identity);reserved.delete(identity);leaving.set(element,{identity,token});update();return token;}
  function finish(kind:LeaveKind,id:string,element:Element,token?:symbol){
    const identity=key(kind,id);
    const current=leaving.get(element);
    if(current?.identity===identity&&(token===undefined||token===current.token))leaving.delete(element);
    update();
  }
  onScopeDispose(()=>{disposed=true;reserved.clear();leaving.clear();publish(false);});
  return {busy,begin,finish};
}
