# Codex 看板进度协议 v1

适用于主任务、子智能体及更深层协作。不要为了上报暂停业务任务，不要另起同一个正在运行的任务。被动采集继续工作；主动协议补充阶段、委派与工具执行语义。

## 接入

运行中的看板接收 `POST http://127.0.0.1:8766/api/progress`，返回 ACK 后立即向界面 SSE/桌面 IPC 推送。仅监听本机，拒绝其他网页来源；请求需要本应用生成的 Bearer 凭据。凭据位于 `%APPDATA%\Codex 协作看板\progress-connection.json`，辅助脚本自动读取，禁止将 token 写入聊天或进展文本。

推荐使用辅助脚本，无需安装 npm 包：

```powershell
& 'D:\code\codex-collab-board\scripts\report-progress.ps1' -ThreadId '<主对话 UUID>' -Type progress -Message '正在核对课程管理迁移差异，下一步验证权限路由'
```

子智能体优先使用自己的真实会话 UUID；无法取得 UUID 时使用稳定的协作路径（例如 `course/permissions`），不能每次随机生成 agentId。每次上报传相同 parentAgentId。主任务 agentId 默认等于 threadId。

```powershell
& 'D:\code\codex-collab-board\scripts\report-progress.ps1' -ThreadId '<主对话 UUID>' -AgentId 'course/permissions' -ParentAgentId '<主对话 UUID>' -AgentName '课程权限核对' -Type started -Message '收到权限迁移核对任务'
```

父节点必须先登记；真实子会话必须属于该主对话，不能伪装其他任务。不存在的协作路径会作为“主动上报节点”显示，与原生会话状态分开。

## 事件格式

```json
{
  "version": 1,
  "eventId": "一次事件的唯一 UUID，重试沿用原值",
  "threadId": "主对话 UUID",
  "agentId": "真实子会话 UUID 或稳定路径",
  "parentAgentId": "父节点 UUID 或已登记的路径",
  "agentName": "可读名称",
  "type": "progress",
  "message": "当前动作、已完成的结果、下一步或阻塞原因",
  "tool": "可选，仅工具名",
  "percent": 25
}
```

`percent` 可省略，只能来自明确的工作项计数，例如 2/8 项完成。禁止猜测进度、编造 ETA。主任务不能因某一个子智能体完成而上报 completed。

| type | 何时发送 |
| --- | --- |
| started | 开始一轮明确工作或子智能体收到任务 |
| progress | 阶段推进、发现或验证结果，附下一步 |
| delegated | 派发协作任务，说明负责节点与目标；子节点自行 started |
| tool_started | 实际调用重要工具前，仅工具名和目的 |
| tool_finished | 工具返回后，简短结果；不上传原始输出或参数 |
| heartbeat | 运行期间约 30–60 秒一次，无新进展也可发送 |
| blocked | 等待审批、依赖、网络或其他明确阻塞，说明恢复条件 |
| completed | 当前轮次/约定工作项实际完成，附验证结果 |
| failed | 执行确实失败，附简短可操作原因 |

每次重要动作和协作状态变化立即上报；正常工作约 30–60 秒合并一次简短 progress/heartbeat，避免逐 token 上报或为心跳增加无意义轮次。长工具不能插入心跳时，在工具开始/结束时上报即可。超过 5 分钟无心跳仅提示“待确认”，不能断定智能体死亡，更不能自动重复启动。

主智能体在派发指令里附本协议路径、根 threadId、父 agentId、子 agentId。子智能体遵循同一协议；若其执行环境无法访问本机，由主智能体根据收到的真实消息代报，并在 message 标注“主任务代报”。禁止捏造子智能体输出。

## ACK、离线与持久化

成功 `200 {accepted:true,duplicate:false,eventId:...}`；重复事件返回 duplicate:true，不重复展示。400 为格式或归属错误，401 为凭据错误，413 为大小超限。仅接受 16 KiB 请求，message 最多 1800 字符。

辅助脚本先写入自有发件箱，再发送最多 20 条待发事件，ACK 后才移除。看板关闭或网络异常时最多等待单次请求 3 秒，输出暂存提示，业务任务继续；下次上报重试。不要连续调用失败接口形成忙循环。发件箱按文件时间发送，同一智能体自行串行上报。

服务端以接收时间排序，保留最近 7 天、最多 5000 条主动事件，重启可恢复；单节点界面显示最近 40 条。心跳不进入活动文字流。离线重放表示接收时间，不等于原始执行时间。看板不能让休眠、关机或耗尽额度的 Codex 自动继续执行，也不会绕过审批。

## 信息最小化

只上报业务摘要、阶段、父子关系和工具名。禁止 token、密码、源码全文、工具参数、原始命令输出、用户私密资料。该接口不是任意命令执行接口，不会改写 Codex 数据库。
