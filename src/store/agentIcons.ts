import {defineStore} from 'pinia';
import {computed,ref,shallowRef} from 'vue';
import sun from '../assets/images/celestial-sun-20261010.png';
import blue from '../assets/images/celestial-blue-20261010.png';
import mint from '../assets/images/celestial-mint-20261010.png';
import rose from '../assets/images/celestial-rose-20261010.png';
import saturn from '../assets/images/celestial-saturn-20261010.png';
import violet from '../assets/images/celestial-violet-20261010.png';
import lava from '../assets/images/celestial-lava-20261010.png';
import moon from '../assets/images/celestial-moon-20261010.png';
import {readSavedIcons,saveIcon,validateIcon} from '../hooks/useIconLibrary';
type IconOption={id:string;name:string;src:string};
const key='codex-board-agent-icons-v1';
/** @author dengwei @date 2026-10-10 15:18:41 @desc 图标库与固定身份绑定，支持默认角色及当前智能体单独设置，刷新后恢复本地选择和上传图片。 */
export const useAgentIcons=defineStore('agent-icons',()=>{
  const builtin:IconOption[]=[{id:'sun',name:'金色恒星',src:sun},{id:'blue',name:'冰川行星',src:blue},{id:'mint',name:'类地行星',src:mint},{id:'rose',name:'玫瑰气态星',src:rose},{id:'saturn',name:'琥珀环星',src:saturn},{id:'violet',name:'紫晶行星',src:violet},{id:'lava',name:'熔岩行星',src:lava},{id:'moon',name:'银色月球',src:moon}];
  const custom=shallowRef<IconOption[]>([]),choices=ref<Record<string,string>>({}),error=ref(''),loading=ref(true),uploading=ref(false);
  try{const saved=JSON.parse(localStorage.getItem(key)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))choices.value=Object.fromEntries(Object.entries(saved).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));}catch{/* 损坏的旧设置沿用默认形象。 */}
  const options=computed(()=>[...builtin,...custom.value]);
  function role(primary=false,slot=0){return primary?'role:main':['role:blue','role:mint','role:rose'][Math.max(0,slot)%3];}
  function selected(primary=false,slot=0,agentId?:string){return (agentId&&choices.value['agent:'+agentId])||choices.value[role(primary,slot)]||(primary?'sun':['blue','mint','rose'][Math.max(0,slot)%3]);}
  function source(primary=false,slot=0,agentId?:string){return options.value.find(item=>item.id===selected(primary,slot,agentId))?.src||(primary?sun:[blue,mint,rose][Math.max(0,slot)%3]);}
  function choose(target:string,id:string){
    if(!options.value.some(item=>item.id===id))return;
    const next={...choices.value,[target]:id};
    try{localStorage.setItem(key,JSON.stringify(next));choices.value=next;error.value='';}catch{error.value='图标选择未能保存，请检查本地存储空间。';}
  }
  function followDefault(agentId:string){
    const next={...choices.value};delete next['agent:'+agentId];
    try{localStorage.setItem(key,JSON.stringify(next));choices.value=next;error.value='';}catch{error.value='图标选择未能保存。';}
  }
  async function upload(file:File,target:string){
    if(uploading.value)return;uploading.value=true;error.value='';
    try{await validateIcon(file);const icon={id:'custom:'+crypto.randomUUID(),name:file.name.replace(/\.[^.]+$/,'').slice(0,48),blob:file};await saveIcon(icon);custom.value=[...custom.value,{id:icon.id,name:icon.name,src:URL.createObjectURL(file)}];choose(target,icon.id);}
    catch(cause){error.value=cause instanceof Error?cause.message:'图标保存失败，请检查本地存储空间。';}
    finally{uploading.value=false;}
  }
  async function load(){try{custom.value=(await readSavedIcons()).map(icon=>({id:icon.id,name:icon.name,src:URL.createObjectURL(icon.blob)}));}catch{error.value='本地图标库暂不可用，内置图标仍可正常选择。';}finally{loading.value=false;}}
  void load();
  return {options,choices,error,loading,uploading,role,selected,source,choose,followDefault,upload};
});
