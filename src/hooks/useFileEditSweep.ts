import {animate} from 'motion/mini';
import {watch,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-10 13:58:57 @desc 仅在真实编辑期间对文件名字形播放深色扫动，新文件切换后重绑并释放旧动画。 */
export function useFileEditSweep(surface:Ref<HTMLElement|undefined>,active:Ref<boolean>,enabled:Ref<boolean>,fileKey:Ref<string>) {
 let controls:ReturnType<typeof animate>[]=[];
 function refresh(){
  controls.forEach(control=>control.cancel());controls=[];
  if(!surface.value || !active.value || !enabled.value)return;
  surface.value.querySelectorAll<HTMLElement>('.edit-file-name').forEach(name=>controls.push(animate(name,{backgroundPosition:['160% 0%','-160% 0%']},{duration:2.8,repeat:Infinity,ease:'linear'})));
 }
 watch([surface,active,enabled,fileKey],refresh,{immediate:true,flush:'post'});
 onBeforeUnmount(()=>controls.forEach(control=>control.cancel()));
}
