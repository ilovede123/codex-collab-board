/** @author dengwei @date 2026-09-30 17:24:53 @desc 主任务与子智能体共用的主动进度上报协议。 */
export type ProgressEventType = 'started' | 'progress' | 'tool_started' | 'tool_finished' | 'delegated' | 'heartbeat' | 'blocked' | 'completed' | 'failed';
export interface ProgressReport {
  version: 1;
  eventId: string;
  threadId: string;
  agentId: string;
  parentAgentId?: string;
  agentName?: string;
  type: ProgressEventType;
  message: string;
  tool?: string;
  percent?: number;
}
export interface StoredReport extends ProgressReport { receivedAt: number }
