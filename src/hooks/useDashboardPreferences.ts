import { ref, watch } from 'vue';
export type DashboardLayout = 'orbit' | 'track' | 'duplex';
export type ProgressStyle = 'comet' | 'constellation';
/** @author dengwei @date 2026-10-14 11:55:40 @desc 校验并保存布局与活动会话轮播偏好，旧配置默认开启摘要轮播。 */
export function useDashboardPreferences() {
  let saved: {layout?:unknown;collapsed?:unknown;progressStyle?:unknown;conversationCarousel?:unknown}={};
  try { saved=JSON.parse(localStorage.getItem('codex-board-layout-v1')||'{}')||{}; } catch { /* 忽略失效配置。 */ }
  const layout=ref<DashboardLayout>(saved.layout==='track'?'track':saved.layout==='duplex'?'duplex':'orbit');
  const collapsed=ref(saved.collapsed===true);
  const conversationCarousel=ref(saved.conversationCarousel!==false);
  /** @author dengwei @date 2026-10-10 16:27:44 @desc 进度外观独立于业务数据，旧配置及非法值默认使用彗星样式。 */
  const progressStyle=ref<ProgressStyle>(saved.progressStyle==='constellation'?'constellation':'comet');
  watch([layout,collapsed,progressStyle,conversationCarousel],()=>{try {localStorage.setItem('codex-board-layout-v1',JSON.stringify({layout:layout.value,collapsed:collapsed.value,progressStyle:progressStyle.value,conversationCarousel:conversationCarousel.value}));} catch { /* 保存失败不阻塞界面。 */ }});
  return {layout,collapsed,progressStyle,conversationCarousel};
}
