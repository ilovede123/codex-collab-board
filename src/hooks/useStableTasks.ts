import { computed, watch, ref, type ComputedRef } from 'vue';
import type { Task } from '../../api/types';
/** @author dengwei @date 2026-10-09 15:02:01 @desc 保持已显示任务的导航顺序，实时刷新只更新内容，新任务追加到末尾。 */
export function useStableTasks(tasks: ComputedRef<Task[]>) {
  const order = ref<string[]>([]);
  watch(tasks, items => {
    const ids = new Set(items.map(item => item.id));
    const retained = order.value.filter(id => ids.has(id));
    const known = new Set(retained);
    order.value = [...retained, ...items.filter(item => !known.has(item.id)).map(item => item.id)];
  }, { immediate: true });
  return computed(() => {
    const positions = new Map(order.value.map((id, index) => [id, index]));
    return [...tasks.value].sort((a, b) => (positions.get(a.id) ?? 0) - (positions.get(b.id) ?? 0));
  });
}
