import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
/** @author dengwei @date 2026-09-30 16:32:00 @desc Vue 渲染器构建配置。 */
export default defineConfig({ plugins: [vue()], base: './', server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'^/api/(snapshot|events|recovery|reconnect|task-kind|plans|progress|theme)(?:\\?|$)':{target:'http://127.0.0.1:8766',changeOrigin:true,configure(proxy){proxy.on('proxyReq',request=>{request.setHeader('origin','http://127.0.0.1:8766');});}}}}, build: { outDir: 'dist/renderer', emptyOutDir: true } });
