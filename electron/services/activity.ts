import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createInterface } from 'node:readline';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, nativeTheme } from 'electron';
import type { Snapshot, ThemeSource, ChromeTheme } from '../../api/types';
import { ProgressService } from './progress';
import { PlanService } from './plans';
import { openRecovery } from './recovery';
import {DecisionService,validateDecisionAnswers} from './decisions';
import {submitNativeAnswer,type NativeAnswerFailure} from './nativeAnswers';
import type {DecisionRecord} from '../../api/types/decision';
/** @author dengwei @date 2026-12-11 11:04:58 @desc 管理只读采集与主题快照，首次启动使用黑色主题。 */
interface WorkerData { tasks: Snapshot['tasks']; nativeDecisions?:DecisionRecord[];nativeAnsweredIds?:string[]; codexTheme: { mode: string; dark: ChromeTheme; light: ChromeTheme; available: boolean; notice: string }; error: string; revision: string; syncedAt: number }
function isThemeSource(value: unknown): value is ThemeSource {
  return value === 'dark' || value === 'codex' || value === 'system';
}
export class ActivityService extends EventEmitter {
  readonly progress = new ProgressService(app.getPath('userData'));
  readonly plans = new PlanService(app.getPath('userData'));
  readonly decisions = new DecisionService(app.getPath('userData'));
  private child?: ChildProcessWithoutNullStreams;
  private retry?: NodeJS.Timeout;
  private stopped = false;
  private watchdog?: NodeJS.Timeout;
  private source: ThemeSource = 'dark';
  private nativeSubmitting=new Set<string>();
  private nativeAwaiting=new Set<string>();
  private nativeDismissed=new Set<string>();
  private nativeUiSubmitted=new Set<string>();
  private prefs = join(app.getPath('userData'), 'preferences.json');
  private data: WorkerData = { tasks: [], codexTheme: { mode: 'system', dark: {}, light: {}, available: false, notice: '正在读取 Codex 主题' }, error: '', revision: '', syncedAt: 0 };
  constructor() {
    super();
    try {
      const saved = JSON.parse(readFileSync(this.prefs, 'utf8'));
      if (isThemeSource(saved?.themeSource)) this.source = saved.themeSource;
    } catch { /* 首次启动或配置损坏时使用黑色主题。 */ }
    nativeTheme.on('updated', this.notify);
  }
  snapshot(): Snapshot {
    for(const id of this.data.nativeAnsweredIds||[])this.nativeAwaiting.delete(id);
    const theme = this.data.codexTheme;
    const codexMode = theme.mode === 'dark' || theme.mode === 'light' ? theme.mode : 'system';
    const systemMode = nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
    const mode = this.source === 'dark' ? 'dark' : this.source === 'codex' && codexMode !== 'system' ? codexMode : systemMode;
    return { app: 'codex-collab-board', revision: this.data.revision, syncedAt: this.data.syncedAt, tasks: this.plans.merge(this.progress.merge(this.data.tasks)), decisions:[...this.decisions.pending(),...(this.data.nativeDecisions||[]).filter(item=>!this.nativeDismissed.has(item.id))], source: 'Codex 本地活动 + 主动进度协议', error: this.data.error,
      theme: { source: this.source, mode, codexMode, colors: this.source === 'codex' ? theme[mode] || {} : {}, available: this.source !== 'codex' || theme.available, notice: this.source === 'codex' ? theme.notice : '' } };
  }
  notify = () => this.emit('snapshot', this.snapshot());
  async answerDecision(id:string,value:unknown){
    // 原生回答先于界面请求到达时，按同 ID 真实回执幂等确认，不误入自定义问答分支。
    if(this.data.nativeAnsweredIds?.includes(id)){this.nativeAwaiting.delete(id);this.notify();return {accepted:true,id};}
    if(this.nativeUiSubmitted.has(id))return {accepted:true,id,resolution:'native-ui-submitted'};
    if(this.nativeAwaiting.has(id))return {accepted:false,id,pending:true};
    const prompt=this.data.nativeDecisions?.find(item=>item.id===id);
    if(!prompt){const ack=this.decisions.answer(id,value);this.notify();return ack;}
    if(this.nativeSubmitting.has(id))throw new Error('该原生问题正在提交，请等待确认');
    const answers=validateDecisionAnswers(prompt,value);this.nativeSubmitting.add(id);
    try{
      const root=app.isPackaged?process.resourcesPath:app.getAppPath();
      const task=this.data.tasks.find(item=>item.id===prompt.threadId);
      if(!task)throw new Error('原问题所属会话不可用，请在 Codex 原问题中回答');
      if((this.data.nativeDecisions||[]).some(item=>item.id!==id&&JSON.stringify(item.questions.map(question=>question.question))===JSON.stringify(prompt.questions.map(question=>question.question))))throw new Error('多个原生请求问题相同，无法唯一定位，请在 Codex 原问题中回答');
      let dispatch;
      try{dispatch=await submitNativeAnswer(join(root,'backend','native_ui_bridge.py'),prompt,answers,task.title);}
      catch(failure){
        // 原生用户已提交时，控件可能先卸载再报焦点错误；以同 call 的真实回答恢复确认。
        const nativeFailure=failure as NativeAnswerFailure,nativeStage=nativeFailure.nativeStage;
        if(this.data.nativeAnsweredIds?.includes(id)){this.notify();return {accepted:true,id};}
        if(!answers.every(answer=>answer.skipped===true)&&nativeFailure.nativeDispatched===true&&nativeStage==='post_dispatch'&&nativeFailure.nativeCallId===prompt.nativeCallId){
          this.nativeAwaiting.add(id);return {accepted:false,id,pending:true};
        }
        const confirmUntil=Date.now()+(nativeStage==='submit'||nativeStage==='post_dispatch'?3000:0);
        do{
          if(this.data.nativeAnsweredIds?.includes(id)){this.notify();return {accepted:true,id};}
          if(Date.now()>=confirmUntil)break;
          await new Promise(resolve=>setTimeout(resolve,100));
        }while(Date.now()<=confirmUntil);
        throw failure;
      }
      // 原卡已核实 lastSubmission 时立即关闭看板提醒；后台回答事实仍由采集独立更新。
      if(!answers.every(answer=>answer.skipped===true)&&dispatch?.submitted===true&&dispatch.nativeUiSubmitted===true&&dispatch.nativeCallId===prompt.nativeCallId){
        this.nativeUiSubmitted.add(id);this.nativeDismissed.add(id);this.nativeAwaiting.delete(id);this.notify();
        return {accepted:true,id,resolution:'native-ui-submitted'};
      }
      // 原生跳过关闭提醒但不生成回答；不能等回答超时，更不能将跳过当成决策同意。
      if(answers.every(answer=>answer.skipped===true)&&dispatch?.nativeDismissed===true&&dispatch.nativeCallId===prompt.nativeCallId){
        this.nativeDismissed.add(id);this.notify();
        return {accepted:true,id,skipped:true,resolution:'native-ui-dismissed'};
      }
      // 已发送的答案可以晚于界面操作进入采集结果，短等后保持等待，禁止重复发送。
      this.nativeAwaiting.add(id);
      const deadline=Date.now()+2000;
      while(Date.now()<deadline){
        if(this.data.nativeAnsweredIds?.includes(id)){this.nativeAwaiting.delete(id);this.notify();return {accepted:true,id};}
        await new Promise(resolve=>setTimeout(resolve,200));
      }
      if(this.data.nativeAnsweredIds?.includes(id)){this.nativeAwaiting.delete(id);this.notify();return {accepted:true,id};}
      return {accepted:false,id,pending:true};
    }finally{this.nativeSubmitting.delete(id);}
  }
  report(value: unknown) { const result = this.progress.accept(value, this.data.tasks); this.notify(); return result; }
  setTaskKind(threadId: string, kind: import('../../api/types/plan').TaskKind) { this.plans.setKind(threadId, kind, this.data.tasks); this.notify(); return this.snapshot(); }
  openRecovery(threadId: string) { const task = this.data.tasks.find(item => item.id === threadId); if (!task) throw new Error('会话不存在'); return openRecovery(task); }
  reconnect(): Snapshot {
    clearTimeout(this.retry);
    clearInterval(this.watchdog);
    const previous = this.child;
    this.child = undefined;
    previous?.kill();
    // 新旧进程用实例隔离，旧退出事件不得清空新连接或重复调度。
    if (!this.stopped) this.start();
    return this.snapshot();
  }
  setThemeSource(source: ThemeSource): Snapshot {
    if (!isThemeSource(source)) throw new Error('主题来源无效');
    this.source = source;
    writeFileSync(this.prefs, JSON.stringify({ themeSource: source }), 'utf8');
    this.notify();
    return this.snapshot();
  }
  start(): void {
    if (this.child || this.stopped) return;
    clearInterval(this.watchdog);
    let lastResponse = Date.now();
    this.watchdog = setInterval(() => { if (Date.now() - lastResponse > 25000) { this.data.error = '采集心跳超时，正在自动恢复连接'; this.notify(); this.reconnect(); } }, 5000);
    const root = app.isPackaged ? process.resourcesPath : app.getAppPath();
    const embedded = join(root, 'runtime', 'python', 'python.exe');
    const executable = existsSync(embedded) ? embedded : 'python';
    const child = this.child = spawn(executable, ['-u', join(root, 'backend', 'worker.py')], { windowsHide: true, stdio: 'pipe', env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' } });
    createInterface({ input: child.stdout }).on('line', line => {
      if (this.child !== child || this.stopped) return;
      try { this.data = JSON.parse(line); lastResponse = Date.now(); this.notify(); } catch { /* 仅接受完整快照。 */ }
    });
    child.stderr.on('data', () => { /* 不将原始日志或本地路径发送给渲染层。 */ });
    child.on('error', () => { if (this.child !== child || this.stopped) return; this.data.error = '采集进程启动失败，请检查运行时'; this.notify(); });
    child.on('close', () => {
      if (this.child !== child) return;
      this.child = undefined;
      clearInterval(this.watchdog);
      if (this.stopped) return;
      this.data.error = '活动连接中断，正在自动重连'; this.notify();
      this.retry = setTimeout(() => this.start(), 3000);
    });
  }
  stop(): void {
    this.stopped = true;
    clearInterval(this.watchdog);
    clearTimeout(this.retry);
    nativeTheme.off('updated', this.notify);
    this.child?.kill();
  }
}
