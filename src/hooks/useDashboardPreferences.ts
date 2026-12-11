import { ref, watch } from 'vue';
export type DashboardLayout = 'orbit' | 'track' | 'duplex';
export type ProgressStyle = 'comet' | 'constellation';
/** @author dengwei @date 2026-12-11 11:04:58 @desc 保存看板偏好，首次使用双域轨道，已保存的布局继续生效。 */
export function useDashboardPreferences() {
  let saved: {layout?:unknown;collapsed?:unknown;progressStyle?:unknown;conversationCarousel?:unknown}={};
  try { saved=JSON.parse(localStorage.getItem('codex-board-layout-v1')||'{}')||{}; } catch { /* 忽略失效配置。 */ }
  const layout=ref<DashboardLayout>(saved.layout==='orbit'||saved.layout==='track'?saved.layout:'duplex');
  const collapsed=ref(saved.collapsed===true);
  const conversationCarousel=ref(saved.conversationCarousel!==false);
  // 进度外观独立于业务数据，旧配置及非法值默认使用彗星样式。
  const progressStyle=ref<ProgressStyle>(saved.progressStyle==='constellation'?'constellation':'comet');
  watch([layout,collapsed,progressStyle,conversationCarousel],()=>{try {localStorage.setItem('codex-board-layout-v1',JSON.stringify({layout:layout.value,collapsed:collapsed.value,progressStyle:progressStyle.value,conversationCarousel:conversationCarousel.value}));} catch { /* 保存失败不阻塞界面。 */ }});
  return {layout,collapsed,progressStyle,conversationCarousel};
}
