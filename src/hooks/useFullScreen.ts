import {inject,provide,onBeforeUnmount,onMounted,ref,type InjectionKey,type Ref} from 'vue';
type FullScreenState={fullScreen:Ref<boolean>;error:Ref<string>;setFullScreen:(enabled:boolean)=>Promise<void>};
const fullScreenKey:InjectionKey<FullScreenState>=Symbol('board-fullscreen');

/** @author dengwei @date 2026-10-10 14:57:54 @desc 同步原生及浏览器全屏状态，后代按钮复用根组件状态，避免重复监听与退出请求。 */
export function useFullScreen() {
  const shared=inject(fullScreenKey,undefined);if(shared)return shared;
  const fullScreen = ref(false);
  const error = ref('');
  let unsubscribe: (() => void) | undefined;
  const syncBrowser = () => { fullScreen.value = !!document.fullscreenElement; };
  async function setFullScreen(enabled: boolean) {
    error.value = '';
    try {
      if (window.board) await window.board.setFullScreen(enabled);
      else if (enabled) await document.documentElement.requestFullscreen();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch { error.value = '全屏切换失败，请重试。'; }
  }
  function escape(event: KeyboardEvent) {
    if (event.key === 'Escape' && fullScreen.value) void setFullScreen(false);
  }
  onMounted(async () => {
    document.addEventListener('keydown', escape, true);
    document.addEventListener('fullscreenchange', syncBrowser);
    if (window.board) {
      unsubscribe = window.board.onFullScreen(enabled => { fullScreen.value = enabled; });
      try { fullScreen.value = await window.board.getFullScreen(); } catch { error.value = '无法读取窗口全屏状态。'; }
    } else syncBrowser();
  });
  onBeforeUnmount(() => {
    unsubscribe?.();
    document.removeEventListener('keydown', escape, true);
    document.removeEventListener('fullscreenchange', syncBrowser);
  });
  const state={fullScreen,error,setFullScreen};provide(fullScreenKey,state);return state;
}
