import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import {createServer} from 'vite';
import {build} from 'esbuild';
import {backendReadyPlugin} from './dev-backend.mjs';
/** @author dengwei @date 2026-10-10 14:03:31 @desc dev 启动 Vite 热更新与真实 Electron，仅编译主进程；已有桌面实例时仍保留浏览器 dev 预览。 */
await build({entryPoints:{main:'electron/main.ts',preload:'electron/preload.ts'},bundle:true,platform:'node',format:'cjs',external:['electron'],outdir:'dist-electron',outExtension:{'.js':'.cjs'},sourcemap:true});
const server=await createServer({plugins:[backendReadyPlugin()]});await server.listen();
server.printUrls();
const require = createRequire(import.meta.url);
const env = { ...process.env,BOARD_DEV_URL:'http://127.0.0.1:5173' }; delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(require('electron'), ['.'], { stdio: 'inherit', env });
child.on('exit', code => {if(code) console.error('桌面进程退出：'+code);console.log('dev 预览继续运行：http://127.0.0.1:5173/；按 Ctrl+C 关闭。');});
process.on('SIGINT', async () => {child.kill();await server.close();process.exit(0);});
