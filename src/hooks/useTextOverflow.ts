import { nextTick, onMounted, onBeforeUnmount, ref, watch, type Ref } from 'vue';
/** @author dengwei @date 2026-10-09 15:33:00 @desc 根据实际布局判断摘要是否被截断，窗口尺寸或内容变化时重算，避免按字符数猜测展开入口。 */
export function useTextOverflow(element: Ref<HTMLElement | undefined>, text: Ref<string | undefined>) {
  const overflowing = ref(false);
  let observer: ResizeObserver;
  const measure = () => { const target=element.value; overflowing.value=!!target && target.scrollHeight>target.clientHeight+1; };
  onMounted(() => { observer=new ResizeObserver(measure); if (element.value) observer.observe(element.value); measure(); });
  watch(text, async () => { await nextTick(); measure(); });
  onBeforeUnmount(() => observer?.disconnect());
  return overflowing;
}
