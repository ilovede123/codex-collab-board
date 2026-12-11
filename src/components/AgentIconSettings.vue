<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {useAgentIcons} from '../store/agentIcons';
import {useBoard} from '../store/board';
import {useStableTasks} from '../hooks/useStableTasks';
import {displayName} from '../hooks/useTask';
/** @author dengwei @date 2026-10-10 15:18:41 @desc 图标设置提供角色默认、当前智能体独立选择及本地上传，实时预览且自动持久保存。 */
const icons=useAgentIcons(),board=useBoard(),target=ref('role:main'),input=ref<HTMLInputElement>();
const ordered=useStableTasks(computed(()=>[...board.agents].sort((a,b)=>a.id.localeCompare(b.id))));
const targets=computed(()=>[
  {id:'role:main',name:'默认 · 主智能体',primary:true,slot:0,agentId:undefined},
  ...['蓝色子星','青绿子星','玫瑰子星'].map((name,slot)=>({id:icons.role(false,slot),name:'默认 · '+name,primary:false,slot,agentId:undefined})),
  ...(board.root?[{id:'agent:'+board.root.id,name:'当前 · 主智能体',primary:true,slot:0,agentId:board.root.id}]:[]),
  ...ordered.value.map((task,slot)=>({id:'agent:'+task.id,name:'#'+String(slot+1).padStart(2,'0')+' '+displayName(task),primary:false,slot,agentId:task.id}))
]);
watch(targets,items=>{if(!items.some(item=>item.id===target.value))target.value='role:main';});
const current=computed(()=>targets.value.find(item=>item.id===target.value)!);
const selected=computed(()=>icons.selected(current.value.primary,current.value.slot,current.value.agentId));
async function uploaded(event:Event){const element=event.target as HTMLInputElement,file=element.files?.[0];if(file)await icons.upload(file,target.value);element.value='';}
</script>
<template><section class="agent-icon-settings" aria-labelledby="agent-icon-settings-title"><header><h3 id="agent-icon-settings-title">智能体图标</h3><span>即时预览 · 自动保存</span></header><label class="icon-target">替换对象<select v-model="target" aria-label="图标替换对象"><option v-for="item in targets" :key="item.id" :value="item.id">{{item.name}}</option></select></label><div class="agent-icon-gallery" aria-label="可选行星图标"><button v-for="icon in icons.options" :key="icon.id" class="agent-icon-option" :class="{selected:selected===icon.id}" :aria-label="'使用'+icon.name" :aria-pressed="selected===icon.id" @click="icons.choose(target,icon.id)"><img :src="icon.src" alt=""/><span>{{icon.name}}</span></button></div><div class="agent-icon-actions"><input ref="input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="上传本地图标文件" hidden @change="uploaded"/><button :disabled="icons.uploading||icons.loading" @click="input?.click()">{{icons.uploading?'正在保存…':'上传自己的图标'}}</button><button v-if="current.agentId" @click="icons.followDefault(current.agentId)">跟随默认图标</button></div><small>PNG / JPG / WebP / GIF · 最大 5 MB · 推荐透明背景。图片只保存在本机。</small><p v-if="icons.error" class="agent-icon-error" role="alert">{{icons.error}}</p></section></template>
<style>
.dashboard-settings-dialog {max-height:calc(100dvh - 40px);overflow-y:auto;}
.agent-icon-settings {margin-top:24px;padding-top:20px;border-top:1px solid var(--border);}
.agent-icon-settings>header {display:flex;justify-content:space-between;align-items:center;gap:12px;}
.agent-icon-settings h3 {font-size:15px;margin:0;}
.agent-icon-settings>header span,.agent-icon-settings>small {font-size:11px;color:var(--muted);}
.icon-target {display:flex;align-items:center;gap:16px;font-size:12px;margin:16px 0;}
.icon-target select {flex:1;min-width:0;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--background);}
.agent-icon-gallery {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;max-height:300px;overflow-y:auto;padding:2px;}
.agent-icon-option {display:flex;flex-direction:column;align-items:center;gap:8px;border:1px solid var(--border);border-radius:12px;padding:8px 6px;background:color-mix(in srgb,var(--background) 70%,transparent);min-width:0;}
.agent-icon-option.selected {border-color:var(--agent-lead);box-shadow:0 0 12px color-mix(in srgb,var(--agent-lead) 18%,transparent);}
.agent-icon-option img {width:64px;height:64px;object-fit:contain;}
.agent-icon-option span {font-size:11px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.agent-icon-actions {display:flex;gap:10px;margin:14px 0 8px;}
.agent-icon-actions button {border:1px solid var(--border);border-radius:8px;padding:8px 12px;font-size:12px;}
.agent-icon-settings .agent-icon-error {color:var(--amber);margin:8px 0;font-size:12px;}
@media(max-width:540px) {.agent-icon-gallery {grid-template-columns:repeat(3,minmax(0,1fr));}}
</style>
