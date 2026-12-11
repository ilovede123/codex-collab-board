import { animate } from 'motion';
import { onMounted, onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { useBreathingPreference } from './useBreathingPreference';
/** @author dengwei @date 2026-10-10 16:10:00 @desc 看板明确动效开关统一控制组件过渡；卸载或关闭时停止，避免系统偏好与应用开关互相冲突。 */
export function useDashboardMotion() {
  const enabled = useBreathingPreference();
  const reduced = ref(true);
  let preference: MediaQueryList;
  const controls = new Set<{ stop: () => void }>();
  const stop = () => { controls.forEach(control => control.stop()); controls.clear(); };
  // 看板显式动效开关优先于系统；用户关闭时所有组件立即停止。
  const changed = () => { reduced.value = !enabled.value; if (reduced.value) stop(); };
  watch(enabled, changed);
  onMounted(() => { preference = matchMedia('(prefers-reduced-motion: reduce)'); changed(); preference.addEventListener('change', changed); });
  onBeforeUnmount(() => { stop(); preference?.removeEventListener('change', changed); });
  function reveal(element: HTMLElement | null | undefined, delay = 0) {
    if (!element || reduced.value) return;
    const control = animate(element, { opacity: [0.45, 1], y: [10, 0] }, { duration: 0.42, delay, ease: 'easeOut' });
    controls.add(control); control.then(() => controls.delete(control));
  }
  function tween(from: number, to: number, update: (value: number) => void) {
    if (reduced.value) { update(to); return; }
    const control = animate(from, to, { duration: 0.7, ease: 'easeOut', onUpdate: update });
    controls.add(control); control.then(() => controls.delete(control));
    return { stop: () => { control.stop(); controls.delete(control); } };
  }
  return { reduced, reveal, tween };
}
export function useAnimatedPercent(value: Ref<number | null>) {
  const displayed = ref(value.value ?? 0);
  const motion = useDashboardMotion();
  const enabled = useBreathingPreference();
  let frame = 0;
  /** @author dengwei @date 2026-10-10 15:51:18 @desc 从当前显示值连续插值，数字、圆环和进度条共用同一个值；未知、后台和关闭动效立即落到实际值。 */
  function refresh() {
    cancelAnimationFrame(frame);
    const target = value.value === null ? 0 : Math.max(0, Math.min(100, value.value));
    if (value.value === null || motion.reduced.value || !enabled.value || document.hidden) { displayed.value = target; return; }
    const from = displayed.value, started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 950);
      displayed.value = from + (target - from) * (1 - Math.pow(1 - progress, 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else displayed.value = target;
    };
    frame = requestAnimationFrame(tick);
  }
  watch([value, motion.reduced, enabled], refresh);
  onMounted(() => document.addEventListener('visibilitychange', refresh));
  onBeforeUnmount(() => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', refresh); });
  return displayed;
}
