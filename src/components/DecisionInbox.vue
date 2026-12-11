<script setup lang="ts">
import {watch} from 'vue';
import {useBoard} from '../store/board';
import {useDecisionInbox} from '../hooks/useDecisionInbox';
import DecisionProjection from './DecisionProjection.vue';
import {useDecisionPending} from '../hooks/useDecisionPending';
/** @author dengwei @date 2026-10-12 17:08:00 @desc 所有任务的真实待决询问使用最高层全息弹窗，不随任务切换丢失。 */
const board=useBoard();
const decisions=useDecisionPending();
const inbox=useDecisionInbox(decisions.current,()=>board.refresh());
watch(()=>board.rootId,()=>inbox.reopen());
</script>
<template><DecisionProjection v-if="inbox.current.value" :key="inbox.current.value.id" :prompt="inbox.current.value" connected :submitting="inbox.submitting.value" :error="inbox.error.value" @submit="inbox.submit" @defer="inbox.defer"/><button v-else-if="inbox.pending.value.length" class="decision-reopen" @click="inbox.reopen">待处理决策 · {{inbox.pending.value.length}}</button></template>
<style scoped>.decision-reopen{position:fixed;right:24px;bottom:24px;z-index:2147482000;padding:12px 20px;border:1px solid #65d6ff;border-radius:8px;background:#071e30db;color:#bcecff;box-shadow:0 0 18px #49bbff44;cursor:pointer;font:inherit;}</style>
