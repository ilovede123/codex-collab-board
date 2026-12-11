import { hierarchy, tree, linkVertical, select, zoom, zoomIdentity, type ZoomBehavior } from 'd3';
import { ref, type Ref, onBeforeUnmount, nextTick } from 'vue';
import type { Task } from '../../api/types';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 基于 D3 的真实树布局、曲线连线、缩放及历史节点渐进展开。 */
export interface GraphDatum { id: string; task?: Task; root?: boolean; group?: boolean; count?: number; parentId?: string; children?: GraphDatum[] }
export interface GraphNode { id: string; x: number; y: number; width: number; height: number; data: GraphDatum }
export function layoutGraph(tasks: Task[], root: Task, expanded: Record<string, number>, selectedId = ''): { nodes: GraphNode[]; paths: string[]; livePaths: boolean[] } {
  const byTask = new Map(tasks.map(task => [task.id, task]));
  const selectionPath = new Set<string>();
  let current = byTask.get(selectedId);
  while (current && !selectionPath.has(current.id)) { selectionPath.add(current.id); current = current.parentId ? byTask.get(current.parentId) : undefined; }
  const children = new Map<string, Task[]>();
  for (const task of tasks) if (task.parentId) { const list = children.get(task.parentId) || []; list.push(task); children.set(task.parentId, list); }
  const seen = new Set<string>();
  const groups: GraphDatum[] = [];
  const rank = (task: Task) => task.status === 'active' ? 1 : 0;
  function branch(task: Task, isRoot = false): GraphDatum {
    seen.add(task.id);
    const list = (children.get(task.id) || []).filter(item => !seen.has(item.id)).sort((a, b) => rank(b) - rank(a) || b.updatedAt - a.updatedAt);
    const limit = (isRoot ? 4 : 2) + (expanded[task.id] || 0);
    const candidates = list.slice(0, limit);
    const selectedBranch = list.find(item => selectionPath.has(item.id));
    if (selectedBranch && !candidates.includes(selectedBranch)) candidates.splice(candidates.length - 1, 1, selectedBranch);
    const visible = candidates.map(item => branch(item));
    if (list.length > limit) groups.push({ id: `group:${task.id}`, group: true, parentId: task.id, count: list.length - limit });
    return { id: task.id, task, root: isRoot, children: visible };
  }
  const graph = tree<GraphDatum>().nodeSize([224, 230])(hierarchy(branch(root, true)));
  const nodes: GraphNode[] = graph.descendants().map(node => ({ id: node.data.id, data: node.data, x: node.x, y: node.y, width: node.data.root ? 350 : 200, height: 146 }));
  const byId = new Map(nodes.map(node => [node.id, node]));
  for (const group of groups) {
    const parent = byId.get(group.parentId!)!;
    const grouped: GraphNode = { id: group.id, data: group, x: parent.x, y: parent.y + 460, width: 200, height: 110 };
    while (nodes.some(node => Math.abs(node.x - grouped.x) < (node.width + grouped.width) / 2 + 20 && Math.abs(node.y - grouped.y) < 146)) grouped.y += 180;
    nodes.push(grouped); byId.set(grouped.id, grouped);
  }
  const curve = linkVertical<{ source: number[]; target: number[] }, number[]>().x(point => point[0]).y(point => point[1]);
  const paths = graph.links().map(edge => {
    const parent = byId.get(edge.source.data.id)!, child = byId.get(edge.target.data.id)!;
    return curve({ source: [parent.x, parent.y + parent.height], target: [child.x, child.y] }) as string;
  });
  for (const group of groups) {
    const parent = byId.get(group.parentId!)!, child = byId.get(group.id)!;
    paths.push(curve({ source: [parent.x, parent.y + parent.height], target: [child.x, child.y] }) as string);
  }
  const livePaths = graph.links().map(edge => edge.target.data.task?.status === 'active');
  for (const group of groups) livePaths.push((children.get(group.parentId!) || []).some(task => task.status === 'active'));
  return { nodes, paths, livePaths };
}
export function useGraphViewport(container: Ref<HTMLElement | null>, nodes: Ref<GraphNode[]>) {
  const transform = ref('translate(0px, 0px) scale(1)'), scale = ref(1);
  let behavior: ZoomBehavior<HTMLElement, unknown> | undefined;
  const fit = () => {
    if (!container.value || !nodes.value.length || !behavior) return;
    const width = container.value.clientWidth, height = container.value.clientHeight;
    const left = Math.min(...nodes.value.map(node => node.x - node.width / 2));
    const right = Math.max(...nodes.value.map(node => node.x + node.width / 2));
    const bottom = Math.max(...nodes.value.map(node => node.y + node.height));
    const factor = Math.min(1, (width - 64) / (right - left), (height - 96) / bottom);
    const dx = (width - (right - left) * factor) / 2 - left * factor;
    const dy = 15;
    select(container.value).call(behavior.transform, zoomIdentity.translate(dx, dy).scale(factor));
  };
  async function attach() {
    await nextTick();
    if (!container.value) return;
    behavior = zoom<HTMLElement, unknown>().scaleExtent([0.12, 2]).filter(event => event.type === 'wheel' || (!event.button && !event.target.closest('button'))).on('zoom', event => {
      scale.value = event.transform.k;
      transform.value = `translate(${event.transform.x}px, ${event.transform.y}px) scale(${event.transform.k})`;
    });
    select(container.value).call(behavior).on('dblclick.zoom', null);
    // 用户调整窗口或收起活动栏时保留现有缩放与平移。
    fit();
  }
  const changeZoom = (factor: number) => { if (container.value && behavior) select(container.value).call(behavior.scaleBy, factor); };
  onBeforeUnmount(() => { if (container.value) select(container.value).on('.zoom', null); });
  return { transform, scale, attach, fit, changeZoom };
}
