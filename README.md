# Codex 协作看板

本地桌面应用，按所选的第 2 个设计实现任务列表、协作关系图、智能体详情与实时活动流。

从 [GitHub Releases](https://github.com/ilovede123/codex-collab-board/releases/latest) 下载并运行 `CodexCollabBoard-Setup-*-win-x64.exe`。安装向导使用简体中文。安装完成后，可直接启动，或在开始菜单打开 **Codex Collab Board**。安装面向当前 Windows 用户，也可从系统的「已安装的应用」卸载。

程序运行后，可在本机打开 http://127.0.0.1:8766/。浏览器预览与桌面窗口共用同一采集进程，关闭桌面程序后本机预览也随之关闭。

## 功能

- 自动读取本机 Codex 的主任务、子智能体及真实父子关系，约每 750 ms 增量检查活动；只在数据变化时推送，10 秒发送一次连接心跳。无需同步按钮。
- 按任务展开协作关系，支持缩放、拖动画布、适应视图。默认展示最相关的四个直属智能体，其他记录渐进展开；选中智能体结束本轮后仍保留其上下文。
- 智能体详情包含最新文字进展及近期执行事件；活动流可切换所有任务或当前任务，点击活动可定位所属任务和智能体。
- 搜索任务、展开历史任务；归档任务继续可查。
- 首次使用默认采用黑色主题和双域轨道。看板设置中可调整布局，主题菜单提供“黑色主题”“跟随 Codex 主题”和“跟随系统主题”。

## 数据与状态来源

默认使用 `CODEX_HOME` 环境变量指向的目录，未设置时使用当前用户的 `.codex`。

| 数据 | 只读来源 |
| --- | --- |
| 任务标题、模型、归档与关系 | 最新 `state_*.sqlite` 的 `threads`、`thread_spawn_edges` |
| 长会话的当前轮次状态 | 最新 `thread_history_*.sqlite` 的 `thread_turns` |
| 最新进展与事件 | JSONL 增量日志；必要时查询历史库中最新一条 `agentMessage` |
| Codex 主题 | `config.toml` 的 `[desktop]`：`appearanceTheme`、`appearanceLightChromeTheme`、`appearanceDarkChromeTheme` |

“本轮结束”表示本轮执行结束，不能据此认定整个项目完成。15 分钟未出现活动的运行状态会降为“状态待确认”。无法确认、日志不可读或数据格式变化时显示相应状态，不伪造进度百分比。

跟随 Codex 会同步明暗模式与显式配置的 `accent`、`background`、`foreground`；未设置自定义颜色时采用方案 2 的语义配色。跟随系统使用系统明暗模式与本应用对应配色。主题配置暂不可读时会提示并临时跟随系统，不修改 Codex 设置。

采集器使用隔离的 Python 标准库读取 SQLite，避免 Electron 的原生模块 ABI 问题。发行目录已包含运行时，终端用户不需要安装 Python。源码中的主进程、IPC、前端及图布局使用 TypeScript。原 Codex 的数据库、配置、鉴权与程序文件均不写入。

## 开发与构建

源码开发需要 Node.js 20+、Python 3.11+。在仓库根目录从 npm 官方源安装锁定依赖。

```powershell
npm ci --registry=https://registry.npmjs.org/
npm run dev
```

`npm run dev` 构建并启动真实 Electron 窗口。修改源码后重新执行构建或开发命令。

```powershell
npm run typecheck
npm test
npm run build
npm run package
```

打包会自动准备独立的 Python 标准运行时，并在 `release` 下生成 Windows x64 桌面程序。可复用 Electron 官方下载缓存；其他构建机器也可通过 `ELECTRON_ZIP_DIR` 指定与项目 Electron 版本一致的官方压缩包目录。

构建安装版时，先安装 Inno Setup 6.3 或以上版本，再运行 `npm run package:installer`。编译器位于其他位置时，可用 `ISCC_PATH` 指定 `ISCC.exe`。安装程序输出到 `release/`。

## 目录

```text
api/                  共用接口类型、请求入口与功能接口
electron/             桌面主进程、隔离预加载与服务
backend/              只读 SQLite / JSONL 适配器
src/components/       公共卡片、图、侧栏、详情与活动流
src/hooks/            时间、文本、任务关系、图布局与主题工具
src/store/            Pinia 状态和字典
src/assets/images/    统一图标入口
scripts/              构建、运行时准备与打包
tests/                数据源合同验证
design-qa.md          设计对比与实际交互验证结果
```

前端节点图采用 D3 的树布局、曲线和缩放能力，标准图标采用 Element Plus Icons。来源：[D3](https://d3js.org/)、[Element Plus Icons](https://element-plus.org/en-US/component/icon.html)、[Electron 上下文隔离](https://www.electronjs.org/docs/latest/tutorial/context-isolation)。

当前适配的是这台机器已核实的 Codex 本地记录结构；Codex 升级改变本地格式后，需要更新采集适配器。看板打开后持续同步，未设置自动开机启动。

主动进度接入详见 [PROGRESS-PROTOCOL.md](./PROGRESS-PROTOCOL.md)，辅助脚本为 `scripts/report-progress.ps1`。


## 两级看板与增量台账

默认打开协作总览，保留关系图、智能体详情和实时活动。选择任务后点“打开任务看板”进入二级页面，按实际台账下钻工作分组、阶段、功能或交互按钮；“协作总览”可随时返回。任务类型可调整，迁移任务才显示源/目标对比。项目数、分组数和验收分母从现有台账读取，不固定项目数量，也不强制全交叉比较。

已安装的 `project-delivery`（项目开发与交付，原 codex-board）skill 统筹新建项目、迭代升级、功能增改、设计、开发及验收。新项目先选择前后端技术栈；UI 稿直接还原，原型先设计；缺少 Product Design 时使用技能内置设计流程。优先恢复原台账，保留稳定 ID 与证据，再增量写入状态；范围盘点未完成时总进度显示“待确定”，已登记项计数不是全项目分母。技能更名不改变 `.codex-board` 历史数据与同步协议。Codex 原生摘要不存在时标注对话预览，业务进展独立来自台账。

动态呈现包括任务排序、两级页面滑动、协作连线流动、运行节点呼吸、工具执行节奏、工作项切换、摘要刷新、验收进度过渡及异常边框提醒。循环动画只绑定真实运行状态，减少动态效果的系统设置受到尊重。

连接中断自动重试并显示恢复连接按钮。原生主会话明确中断时可打开原工作目录的 Codex 交互式恢复终端，保留原审批配置；不会自动重复执行活跃会话。关机、休眠、额度或审批阻塞仍需对应恢复条件。

最新动效统一为工作节奏点、柔和位移与事件触发的一次性通知；已替换整卡循环呼吸。协作总览右侧以绿色进展、紫色工具调用和黄色状态提示区分事件。当前验证 15 项测试通过。

当前工作项采用约 5 秒的柔和呼吸光晕，左侧台账同步标记当前节点。任务最新动态来自真实进展/结果事件，到达时短暂亮起，不改变台账中的验收结果。协作总览底部支持收起为 58px 单行动态，继续自动更新并可点击定位；收起状态在切换页面时保留。

动效审查后的版本集中使用 src/styles/motion.css：页面只保留选中执行主体的6秒主呼吸，常规状态点/列表/连线不再各自循环。工作项信息和主任务动态分开标注，无法确定当前工作项在执行时明确显示待定位。阅读进展卡时暂缓替换正文并提示有新进展，离开后自动更新；切换智能体立即切换归属。活动栏收起不改变图缩放或平移。
