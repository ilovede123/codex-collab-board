param(
  [string]$ProofPath,
  [switch]$DryRun
)
# 用户于2026-10-02删除额度保护规则；保留空操作入口，旧调用不再停止进程或休眠。
Write-Output '额度自动停工与休眠规则已由用户删除；不执行任何停止或电源操作。'
exit 0
