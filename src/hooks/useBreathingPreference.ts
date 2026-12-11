import { ref, watch, type Ref } from 'vue';
let preference:Ref<boolean>|undefined;
/** @author dengwei @date 2026-10-09 16:13:55 @desc 按用户明确要求默认启动看板动效，记住新版开关选择；存储不可用时仍可正常切换。 */
export function useBreathingPreference() {
  if(preference) return preference;
  // 本版本按用户明确要求默认开启动效，保留新版开关的后续选择。
  const key='codex-board-agent-motion-v2';
  let initial=true;
  try { const saved=localStorage.getItem(key); if(saved==='true'||saved==='false') initial=saved==='true'; } catch { /* 存储受限时沿用系统偏好。 */ }
  const enabled=ref(initial);
  preference=enabled;
  watch(enabled,value=>{try {localStorage.setItem(key,String(value));} catch { /* 动效开关不依赖存储成功。 */ }});
  return enabled;
}
