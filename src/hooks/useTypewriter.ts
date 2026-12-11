import {watch,nextTick,onBeforeUnmount,computed,type Ref} from 'vue';
/** @author dengwei @date 2026-10-12 14:26:14 @desc 在安全 Markdown 上逐字呈现；可选渐进块布局防止未到达段落提前占位，结束或取消时恢复全部内容与原始显示样式。 */
export function useTypewriter(element:Ref<HTMLElement|undefined>,html:Ref<string>,enabled:Ref<boolean>,progressive?:Ref<boolean>){
  let frame=0,generation=0,rendered='',finish=()=>{};
  const progressiveEnabled=computed(()=>!!progressive?.value);
  function cancel(){cancelAnimationFrame(frame);finish();}
  watch([html,enabled,progressiveEnabled],async()=>{
    const current=++generation,previousRendered=rendered;cancel();await nextTick();
    if(current!==generation || !element.value || !enabled.value || document.hidden)return;
    const walker=document.createTreeWalker(element.value,NodeFilter.SHOW_TEXT),nodes:{node:Node;letters:string[];offset:number}[]=[];
    let offset=0;
    while(walker.nextNode()){const letters=Array.from(walker.currentNode.textContent||'');nodes.push({node:walker.currentNode,letters,offset});offset+=letters.length;}
    const text=nodes.map(item=>item.letters.join('')).join(''),total=Array.from(text).length,startAt=text.startsWith(previousRendered)?Array.from(previousRendered).length:0,duration=Math.min(6500,Math.max(700,(total-startAt)*26));
    // 按首个真实字符计算块的出现时机；Markdown 缩进及换行空白不提前撑开列表和段落。
    const blocks=progressiveEnabled.value?Array.from(element.value.querySelectorAll<HTMLElement>('p,li,h1,h2,h3,h4,h5,h6,pre,blockquote,ul,ol,table,thead,tbody,tfoot,tr,td,th,div,hr,figure,figcaption')).map(block=>{
      const first=nodes.find(item=>block.contains(item.node)&&item.letters.some(letter=>/\S/u.test(letter)));
      return {block,start:first?first.offset+first.letters.findIndex(letter=>/\S/u.test(letter)):total,display:block.style.getPropertyValue('display'),priority:block.style.getPropertyPriority('display')};
    }):[];
    function restoreBlocks(){for(const item of blocks){if(item.display)item.block.style.setProperty('display',item.display,item.priority);else item.block.style.removeProperty('display');}}
    function revealBlocks(count:number){for(const item of blocks){if(count<=item.start)item.block.style.setProperty('display','none','important');else if(item.display)item.block.style.setProperty('display',item.display,item.priority);else item.block.style.removeProperty('display');}}
    finish=()=>{rendered=text;nodes.forEach(item=>item.node.textContent=item.letters.join(''));restoreBlocks();element.value?.removeAttribute('data-typing');};
    element.value.setAttribute('data-typing','true');let initial=startAt;nodes.forEach(item=>{item.node.textContent=item.letters.slice(0,Math.max(0,initial)).join('');initial-=item.letters.length;});revealBlocks(startAt);rendered=Array.from(text).slice(0,startAt).join('');const start=performance.now();
    function tick(now:number){const count=startAt+Math.floor((total-startAt)*Math.min(1,(now-start)/duration));rendered=Array.from(text).slice(0,count).join('');let remaining=count;for(const item of nodes){item.node.textContent=item.letters.slice(0,Math.max(0,remaining)).join('');remaining-=item.letters.length;}revealBlocks(count);if(now-start<duration)frame=requestAnimationFrame(tick);else finish();}
    frame=requestAnimationFrame(tick);
  },{immediate:true,flush:'post'});
  const hidden=()=>{if(document.hidden)cancel();};document.addEventListener('visibilitychange',hidden);
  onBeforeUnmount(()=>{generation++;cancel();document.removeEventListener('visibilitychange',hidden);});
}
