import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';
/** @author dengwei @date 2026-10-09 16:42:00 @desc 摘要 Markdown 共用有界缓存，禁用原始 HTML 并净化输出；外部图片不自动请求。 */
const parser=new MarkdownIt({html:false,linkify:true,breaks:true});
parser.renderer.rules.image=(tokens,index)=>parser.utils.escapeHtml(tokens[index].content || '图片');
parser.renderer.rules.link_open=(tokens,index,options,_env,self)=>{
  tokens[index].attrSet('target','_blank');tokens[index].attrSet('rel','noopener noreferrer');
  return self.renderToken(tokens,index,options);
};
const cache=new Map<string,string>();
export function renderSummaryMarkdown(text:string) {
  const existing=cache.get(text);if(existing!==undefined)return existing;
  const result=DOMPurify.sanitize(parser.render(text),{ADD_ATTR:['target'],FORBID_TAGS:['img','style','iframe','form'],FORBID_ATTR:['style']});
  cache.set(text,result);if(cache.size>100)cache.delete(cache.keys().next().value!);
  return result;
}
