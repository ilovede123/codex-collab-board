import {ref,computed,onMounted,onBeforeUnmount,type Ref} from 'vue';
/** @author dengwei @date 2026-10-12 11:21:12 @desc 按标题面板实际尺寸生成等宽切角路径，避免拉伸边角与沿路光轨；卸载时释放尺寸监听。 */
export function useMissionHeadingFrame(surface:Ref<HTMLElement|undefined>){
 const width=ref(1),height=ref(1);let observer:ResizeObserver|undefined;
 const measure=()=>{if(!surface.value)return;width.value=surface.value.clientWidth;height.value=surface.value.clientHeight;};
 const path=computed(()=>{const w=Math.max(40,width.value),h=Math.max(40,height.value),c=15;return `M8 1 H${w-c} L${w-1} ${c} V${h-c} L${w-c} ${h-1} H${c} L1 ${h-c} V8 Q1 1 8 1 Z`;});
 const accent=computed(()=>{const w=Math.max(40,width.value),h=Math.max(40,height.value),c=15;return `M1 ${h-28} V${h-c} L${c} ${h-1} H${w-c} L${w-1} ${h-c} V${h-28} M${w-40} 1 H${w-c} L${w-1} ${c} V28`;});
 onMounted(()=>{observer=new ResizeObserver(measure);if(surface.value)observer.observe(surface.value);measure();});
 onBeforeUnmount(()=>observer?.disconnect());
 return {width,height,path,accent};
}
