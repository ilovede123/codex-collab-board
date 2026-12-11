import {ref} from 'vue';

/** @author dengwei @date 2026-10-14 11:55:40 @desc 按主对话与智能体保存实际展示完成的摘要回执，轮播和全息屏共用去重依据。 */
const receipts = new Map<string, Map<string, string>>();
export const summaryReadRevision = ref(0);
export function isSummaryRead(rootId: string, taskId: string, text: string): boolean {
  return receipts.get(rootId)?.get(taskId) === text;
}
export function recordSummaryRead(rootId: string, taskId: string, text: string) {
  if (isSummaryRead(rootId, taskId, text)) return;
  const entries = receipts.get(rootId) || new Map<string, string>();
  entries.set(taskId, text); receipts.set(rootId, entries); summaryReadRevision.value++;
}
