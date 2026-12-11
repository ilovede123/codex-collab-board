/** @author dengwei @date 2026-10-10 12:01:00 @desc 根据真实扩展名选择独立立体图标，覆盖常用文件及配置命名，未知格式保留文件标签。 */
const iconGroups:Record<string,string>={
  'js':'js','cjs':'cjs','mjs':'mjs','jsx':'react','ts mts cts':'ts','tsx':'tsx','vue':'vue',
  'php phtml php3 php4 php5':'php','html htm xhtml':'html','css':'css','scss sass':'sass','less':'less',
  'py pyw pyi ipynb':'python','java class jar':'java','kt kts':'kotlin','swift':'swift','go':'go','rs':'rust',
  'rb erb gem':'ruby','c h':'c','cpp hpp cc cxx hxx':'cpp','cs csx':'csharp','dart':'dart','lua':'lua','r rmd':'r',
  'json jsonc json5 jsonl ndjson':'json','xml xsl xslt xsd plist pom':'xml','yaml yml':'yaml','toml':'toml',
  'env':'env','ini conf config properties lock editorconfig':'config','md mdx markdown rst':'markdown','txt text':'text','log':'log',
  'pdf':'pdf','doc docx odt rtf pages':'word','xls xlsx xlsm ods':'excel','csv tsv':'csv','ppt pptx odp key':'powerpoint',
  'png jpg jpeg gif webp avif bmp ico tiff tif heic raw':'image','svg eps':'svg',
  'mp4 webm mov avi mkv m4v flv mpg mpeg':'video','mp3 wav ogg flac m4a aac aiff wma opus':'audio',
  'zip 7z tar gz tgz bz2 xz zst cab':'zip','rar':'rar','sql':'sql','db sqlite sqlite3 mdb parquet arrow':'database',
  'sh bash zsh bat cmd fish':'shell','ps1 psm1 psd1':'powershell','wasm':'wasm','exe dll so dylib bin apk iso dmg':'binary',
  'ttf otf woff woff2 eot':'font','fig':'figma','psd psb':'photoshop','ai':'illustrator','sketch':'sketch',
  'gitignore gitattributes gitmodules':'git',
};
const iconsByExtension=Object.fromEntries(Object.entries(iconGroups).flatMap(([extensions,icon])=>extensions.split(' ').map(ext=>[ext,icon])));
export function fileType(path:string) {
  const name=path.split(/[\\/]/).pop()?.toLowerCase() || '';
  const ext=name.includes('.')?name.split('.').pop() || '':name;
  const groups:[string,string,string,string][]=[
    ['js jsx mjs cjs','code','JS','#e5c85c'],['ts tsx mts cts','code','TS','#70b6ed'],
    ['vue','code','VUE','#68d7a4'],['html htm svelte astro','code','HTML','#ed9671'],
    ['css scss sass less','code','CSS','#ba9bf0'],['py pyw ipynb','code','PY','#8bc7ec'],
    ['php','code','PHP','#b4a3e7'],['java kt kts scala','code','JVM','#edb083'],
    ['c h cpp hpp cc cs rs go swift rb dart lua r pl ex exs','code',ext.toUpperCase(),'#8ebedb'],
    ['json jsonl ndjson','data','JSON','#dbc17a'],['sql db sqlite sqlite3 parquet','data','DB','#82cbbf'],
    ['md mdx markdown rst txt log','document',ext==='log'?'LOG':ext==='txt'?'TXT':'MD','#9ec2dd'],
    ['pdf','document','PDF','#ef9295'],['doc docx odt rtf pages','document','DOC','#89b9ef'],
    ['xls xlsx ods csv tsv','table',ext==='csv'?'CSV':'XLS','#77cea8'],
    ['ppt pptx odp key','document','PPT','#eda083'],
    ['png jpg jpeg gif webp avif bmp ico tiff tif heic','image','IMG','#b5a0eb'],
    ['svg eps ai','design','SVG','#ecbb78'],['fig sketch psd xd blend obj glb gltf','design',ext.toUpperCase(),'#e6a4ce'],
    ['mp4 webm mov avi mkv m4v','media','VID','#b19ee8'],['mp3 wav ogg flac m4a aac','audio','AUD','#eda6c6'],
    ['zip rar 7z tar gz tgz bz2 xz zst','archive','ZIP','#d5ac7f'],
    ['yaml yml toml ini conf config env properties lock editorconfig gitignore','config','CFG','#b1bdce'],
    ['sh bash zsh ps1 bat cmd fish','terminal',ext==='ps1'?'PS':'SH','#a4bfdc'],
    ['exe dll so dylib bin wasm class jar apk','terminal','BIN','#aeb4c2'],
    ['ttf otf woff woff2','document','FONT','#c0a6d5'],
  ];
  if(name==='dockerfile' || name.startsWith('dockerfile.'))return {glyph:'terminal',label:'Docker',color:'#a4bfdc',icon:'docker'};
  if(['makefile','cmakelists.txt'].includes(name))return {glyph:'terminal',label:'MAKE',color:'#a4bfdc',icon:'shell'};
  if(name.startsWith('.env.'))return {glyph:'config',label:'ENV',color:'#b1bdce',icon:'env'};
  const group=groups.find(([extensions])=>extensions.split(' ').includes(ext));
  const fallback=group?{glyph:group[1],label:group[2],color:group[3]}:{glyph:'document',label:ext.slice(0,4).toUpperCase() || 'FILE',color:'#acb8c7'};
  return {...fallback,icon:iconsByExtension[ext],label:iconsByExtension[ext]?ext.toUpperCase():fallback.label};
}
