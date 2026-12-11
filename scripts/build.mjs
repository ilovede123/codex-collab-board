import { build as bundle } from 'esbuild';
import { build } from 'vite';
/** @author dengwei @date 2026-09-30 17:18:26 @desc 分别构建主进程、隔离预加载和 Vue 渲染器。 */
await bundle({ entryPoints: { main: 'electron/main.ts', preload: 'electron/preload.ts' }, bundle: true, platform: 'node', format: 'cjs', external: ['electron'], outdir: 'dist-electron', outExtension: { '.js': '.cjs' }, sourcemap: true });
await build();
