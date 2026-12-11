/** @author dengwei @date 2026-10-12 16:21:05 @desc 离场前保存卡片在紧凑列中的位置，避免脱离文档流后跳到列顶。 */
export function useCardListMotion(){
  function beforeLeave(element:Element){
    const card=element as HTMLElement;
    card.style.top=card.offsetTop+'px';card.style.left=card.offsetLeft+'px';
  }
  return {beforeLeave};
}
