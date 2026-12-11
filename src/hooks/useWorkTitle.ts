/** @author dengwei @date 2026-10-10 14:31:31 @desc 将工作项末尾的括号说明分为辅助文案，保留业务标题正文，不依赖特定任务名称。 */
export function workTitleParts(title:string){
  const match=title.match(/^(.*?)\s*[（(]([^（）()]*)[）)]\s*$/);
  return match&&match[1].trim()?{title:match[1].trim(),note:match[2].trim()}:{title,note:''};
}
