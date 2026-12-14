<#
  autostart_testing.ps1 - started by the Windows Task Scheduler task "SkrimChat Automated Testing"
  when you log in (see setup_autostart.ps1 and HOW_TO_RUN.md).

  1. If STOP.txt exists: does nothing.
  2. Starts Docker Desktop (if it is not running) and waits until Docker is ready (up to 15 minutes).
  3. Runs run_testing.ps1. That script allows only ONE copy at a time (lock file), so a second
     start (e.g. you also started it by hand) exits by itself.
  Keep this file ASCII-only.
#>
$ErrorActionPreference = 'Continue'
$Repo = $PSScriptRoot
$LogDir = Join-Path $Repo 'logs'
New-Item -ItemType Directory -Force $LogDir | Out-Null
$Log = Join-Path $LogDir ("autostart-{0}.log" -f (Get-Date).ToString('yyyy-MM-dd'))
function Write-Log([string]$m) {
    $l = '[{0}] {1}' -f (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $m
    Write-Host $l
    Add-Content -LiteralPath $Log -Value $l -Encoding UTF8
}

Write-Log '===== autostart (logon) ====='
if (Test-Path (Join-Path $Repo 'STOP.txt')) { Write-Log 'STOP.txt exists - not starting the tests. Delete STOP.txt to allow it.'; exit 0 }

function Test-Docker { docker info *> $null; return ($LASTEXITCODE -eq 0) }
if (-not (Test-Docker)) {
    $dd = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
    if (Test-Path $dd) { Write-Log 'Starting Docker Desktop.'; Start-Process $dd }
    else { Write-Log "Docker Desktop not found at $dd." }
    $deadline = (Get-Date).AddMinutes(15)
    while (-not (Test-Docker) -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 10 }
}
if (Test-Docker) { Write-Log 'Docker is ready.' }
else { Write-Log 'Docker is still not ready after 15 minutes - starting run_testing.ps1 anyway (it waits and retries).' }

Write-Log 'Starting run_testing.ps1'
& (Join-Path $Repo 'run_testing.ps1')
Write-Log ("run_testing.ps1 ended with exit code {0} (0 = finished or stopped, 2 = app code changed, 4 = too many real failures, 5 = another copy is already running)." -f $LASTEXITCODE)
