<# author:dengwei; date:2026-10-19 10:02:24; desc:主任务和子智能体上报进展，离线事件暂存并在下次上报重试。 #>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$ThreadId,
  [string]$AgentId,
  [string]$ParentAgentId,
  [string]$AgentName,
  [Parameter(Mandatory)][ValidateSet('started','progress','tool_started','tool_finished','delegated','heartbeat','blocked','completed','failed')][string]$Type,
  [string]$Message = '',
  [string]$Tool,
  [ValidateRange(0,100)][double]$Percent,
  [string]$EventId = [guid]::NewGuid().ToString()
)
$ErrorActionPreference = 'Stop'
if (!$AgentId) { $AgentId = $ThreadId }
$report = @{ version = 1; eventId = $EventId; threadId = $ThreadId; agentId = $AgentId; type = $Type; message = $Message }
if ($ParentAgentId) { $report.parentAgentId = $ParentAgentId }
if ($AgentName) { $report.agentName = $AgentName }
if ($Tool) { $report.tool = $Tool }
if ($PSBoundParameters.ContainsKey('Percent')) { $report.percent = $Percent }
$client = Join-Path $PSScriptRoot '../skill/project-delivery/scripts/sync_client.py'
$previousEncoding = $OutputEncoding
try {
  $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  $report | ConvertTo-Json -Compress | & python -X utf8 $client report
  if ($LASTEXITCODE -ne 0) { Write-Output '同步未完成，请核对事件结构；业务工作可继续。' }
} finally { $OutputEncoding = $previousEncoding }
