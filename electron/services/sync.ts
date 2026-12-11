import { writeFileSync, renameSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { BoardSyncStatus } from '../../api/types/sync';
/** @author dengwei @date 2026-10-10 15:51:18 @desc 仅在真实服务监听后发布同步租约，退出失效、崩溃自然过期；旧实例不得关闭新实例租约。 */
export class BoardSyncSession {
  private readonly instanceId = randomUUID();
  private readonly file: string;
  private timer?: NodeJS.Timeout;
  private enabled = false;
  constructor(directory: string) { mkdirSync(directory,{recursive:true}); this.file=join(directory,'board-sync-active.json'); }
  status(): BoardSyncStatus {
    const now=Date.now();
    return {version:1,marker:'codex-board-sync/v1',app:'codex-collab-board',instanceId:this.instanceId,enabled:this.enabled,endpoint:'http://127.0.0.1:8766/api/progress',statusEndpoint:'http://127.0.0.1:8766/api/sync-status',updatedAt:new Date(now).toISOString(),expiresAt:new Date(this.enabled?now+45000:now).toISOString()};
  }
  private publish() {
    const temporary=this.file+'.'+this.instanceId+'.tmp';
    writeFileSync(temporary,JSON.stringify(this.status()),'utf8'); renameSync(temporary,this.file);
  }
  start() {
    if(this.enabled)return;
    this.enabled=true;this.publish();
    this.timer=setInterval(()=>{
      try { if(JSON.parse(readFileSync(this.file,'utf8')).instanceId===this.instanceId)this.publish(); else this.stop(); }
      catch { this.stop(); }
    },15000);this.timer.unref();
  }
  stop() {
    clearInterval(this.timer); this.enabled=false;
    try { if(JSON.parse(readFileSync(this.file,'utf8')).instanceId===this.instanceId)this.publish(); } catch { /* 未发布租约时不影响服务退出。 */ }
  }
}
