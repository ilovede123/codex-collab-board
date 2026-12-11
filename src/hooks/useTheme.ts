import type { ThemeState } from '../../api/types';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 将真实主题设置映射到语义令牌，校验颜色后再使用。 */
export function applyTheme(theme: ThemeState): void {
  const root = document.documentElement;
  root.dataset.theme = theme.mode;
  for (const name of ['accent', 'background', 'foreground']) {
    const color = theme.colors[name];
    if (typeof color === 'string' && CSS.supports('color', color)) root.style.setProperty(`--${name}`, color);
    else root.style.removeProperty(`--${name}`);
  }
}
