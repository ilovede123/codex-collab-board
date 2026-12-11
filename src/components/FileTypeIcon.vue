<script setup lang="ts">
import {computed} from 'vue';
import sprite from '../assets/images/file-types.svg';
import {fileType} from '../hooks/useFileType';
import {fileTypeIcons} from '../assets/images/fileTypeIcons';
/** @author dengwei @date 2026-10-10 12:01:00 @desc 语言使用独立立体标识，常见格式按图形家族区分，未知文件保留备用文件图标。 */
const props=defineProps<{path:string}>();
const type=computed(()=>fileType(props.path));
const source=computed(()=>fileTypeIcons[type.value.icon]);
</script>
<template><img v-if="source" class="file-type-icon" :src="source" :alt="type.label+'文件'" :title="type.label+'文件'" draggable="false"/><svg v-else class="file-type-icon" viewBox="0 0 24 34" role="img" :aria-label="type.label+'文件'" :style="{color:type.color}"><use :href="sprite+'#sheet'" width="24" height="28"/><use :href="sprite+'#'+type.glyph" width="24" height="28"/><text x="12" y="33" text-anchor="middle" fill="currentColor" font-family="Arial,sans-serif" font-size="6" font-weight="700">{{type.label}}</text></svg></template>
