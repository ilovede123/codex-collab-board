export type SavedIcon={id:string;name:string;blob:Blob};
/** @author dengwei @date 2026-10-10 15:18:41 @desc 本地图标库使用IndexedDB保存图片，避免大图占满localStorage；图片始终留在本机。 */
function openLibrary(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('codex-board-icon-library',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('icons',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
export async function readSavedIcons():Promise<SavedIcon[]>{
  const db=await openLibrary();
  try{return await new Promise((resolve,reject)=>{const request=db.transaction('icons').objectStore('icons').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
  finally{db.close();}
}
export async function saveIcon(icon:SavedIcon){
  const db=await openLibrary();
  try{await new Promise<void>((resolve,reject)=>{const transaction=db.transaction('icons','readwrite');transaction.objectStore('icons').put(icon);transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error);});}
  finally{db.close();}
}
export async function validateIcon(file:File){
  if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))throw new Error('请选择 PNG、JPG、WebP 或 GIF 图片。');
  if(file.size>5*1024*1024)throw new Error('图片不能超过 5 MB。');
  const bitmap=await createImageBitmap(file).catch(()=>{throw new Error('图片无法读取，请换一张有效图片。');});
  const valid=bitmap.width<=4096&&bitmap.height<=4096;bitmap.close();
  if(!valid)throw new Error('图片尺寸不能超过 4096 × 4096。');
}
