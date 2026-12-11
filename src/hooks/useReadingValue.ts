import { ref, watch, onBeforeUnmount } from 'vue';
/** @author dengwei @date 2026-09-30 18:55:10 @desc 保留用户正在阅读的进展，离开阅读区域后自动接收最新消息。 */
export function useReadingValue(getValue: () => string) {
  const displayed = ref(getValue()), held = ref(false), pending = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = () => { clearTimeout(timer); timer = setTimeout(() => { if (!held.value) { displayed.value=getValue(); pending.value=false; } },180); };
  watch(getValue,value=>{ pending.value=value!==displayed.value; if (!held.value) update(); });
  function hold(value:boolean) { held.value=value; if (!value) update(); }
  onBeforeUnmount(()=>clearTimeout(timer));
  function reset() { clearTimeout(timer); held.value=false; pending.value=false; displayed.value=getValue(); }
  return { displayed, pending, hold, reset };
}
