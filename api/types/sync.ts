/** @author dengwei @date 2026-10-10 15:51:18 @desc 看板运行租约是同步开启标识，不携带凭据，不表示任何项目完成。 */
export interface BoardSyncStatus {
  version: 1;
  marker: 'codex-board-sync/v1';
  app: 'codex-collab-board';
  instanceId: string;
  enabled: boolean;
  endpoint: string;
  statusEndpoint: string;
  updatedAt: string;
  expiresAt: string;
}
