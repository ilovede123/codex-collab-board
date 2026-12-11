import {onScopeDispose, ref} from 'vue';

/** @author dengwei @date 2026-10-14 11:55:40 @desc 后台标签和本看板模态交互期间暂停轮播，保留队列等待阅读环境恢复。 */
export function useCarouselInteractionGuard() {
  const blocked = ref(false);
  if (typeof document === 'undefined') return blocked;
  const update = () => {blocked.value = document.hidden || !!document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], .summary-history-panel');};
  const observer = new MutationObserver(update);
  observer.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'aria-modal']});
  document.addEventListener('visibilitychange', update); update();
  onScopeDispose(() => {observer.disconnect(); document.removeEventListener('visibilitychange', update);});
  return blocked;
}
