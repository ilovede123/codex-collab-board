<script setup lang="ts">
import {computed,ref} from 'vue';
import {useTypewriter} from '../hooks/useTypewriter';
import {renderSummaryMarkdown} from '../hooks/useSummaryMarkdown';
/** @author dengwei @date 2026-10-12 14:26:14 @desc 最新与历史摘要共用安全 Markdown 正文；全息屏可选择渐进显示段落，避免未来内容预占滚动空间。 */
const props=defineProps<{text?:string;typing?:boolean;progressive?:boolean}>();
const html=computed(()=>renderSummaryMarkdown(props.text || ""));
const element=ref<HTMLElement>();
useTypewriter(element,html,computed(()=>!!props.typing),computed(()=>!!props.progressive));
</script>
<template><div ref="element" class="summary-markdown" v-html="html"/></template>
