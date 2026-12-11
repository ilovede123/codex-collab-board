<script setup lang="ts">
import { FullScreen, Close } from '../assets/images/icons';
import { useFullScreen } from '../hooks/useFullScreen';
/** @author dengwei @date 2026-10-10 14:57:54 @desc 顶部按钮根据真实全屏状态直接切换进入与退出，退出按钮随工具栏统一唤出。 */
const { fullScreen, error, setFullScreen } = useFullScreen();
</script>

<template>
  <button class="fullscreen-entry" :title="fullScreen?'退出全屏（Esc）':'进入全屏'" :aria-label="fullScreen?'退出全屏':'全屏'" @click="setFullScreen(!fullScreen)"><component :is="fullScreen?Close:FullScreen" class="icon"/><span>{{fullScreen?'退出全屏':'全屏'}}</span></button>
  <span v-if="error" role="alert" class="fullscreen-error">{{ error }}</span>
</template>

<style scoped>
.fullscreen-entry { display: inline-flex; align-items: center; gap: 7px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 8px; }
.fullscreen-error { color: var(--amber); font-size: 12px; }
</style>
