<#
  setup_autostart.ps1 - turns the automatic start of the SkrimChat tests at login on or off.

  Turn on:        powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1
  Pause (keep):   powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1 -Disable
  Resume:         powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1 -Enable
  Remove:         powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1 -Remove
  Show status:    powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1 -Status

  The task "SkrimChat Automated Testing" runs autostart_testing.ps1 one minute after YOU log in
  (only for your user, only while you are logged in, no admin rights, never runs a second copy).
  Keep this file ASCII-only.
#>
param([switch]$Remove, [switch]$Disable, [switch]$Enable, [switch]$Status)
$ErrorActionPreference = 'Stop'
$TaskName = 'SkrimChat Automated Testing'
$Repo = $PSScriptRoot
$Wrapper = Join-Path $Repo 'autostart_testing.ps1'
$User = "$env:USERDOMAIN\$env:USERNAME"

function Show-Task {
    $t = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if (-not $t) { Write-Host "Task '$TaskName' does not exist."; return }
    $i = Get-ScheduledTaskInfo -TaskName $TaskName
    Write-Host ("Task '{0}': State={1}; Trigger={2} (user {3}, delay {4}); Runs: {5} {6}; Last run: {7} (result {8})" -f `
        $t.TaskName, $t.State, $t.Triggers[0].CimClass.CimClassName, $t.Triggers[0].UserId, $t.Triggers[0].Delay,
        $t.Actions[0].Execute, $t.Actions[0].Arguments, $i.LastRunTime, $i.LastTaskResult)
}

if ($Status) { Show-Task; exit 0 }
if ($Remove) {
    if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Host "Removed the task '$TaskName'. The tests will no longer start at login."
    } else { Write-Host "Task '$TaskName' does not exist - nothing to remove." }
    exit 0
}
if ($Disable) { Disable-ScheduledTask -TaskName $TaskName | Out-Null; Write-Host "Task '$TaskName' is now DISABLED (kept, will not run)."; exit 0 }
if ($Enable)  { Enable-ScheduledTask -TaskName $TaskName | Out-Null; Write-Host "Task '$TaskName' is now ENABLED."; exit 0 }

$action = New-ScheduledTaskAction -Execute 'powershell.exe' -WorkingDirectory $Repo `
    -Argument ("-NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File `"{0}`"" -f $Wrapper)
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $User
$trigger.Delay = 'PT1M'                     # give Windows a minute after login
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable
$principal = New-ScheduledTaskPrincipal -UserId $User -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
    -Description 'Starts Docker Desktop and the unattended SkrimChat tests (run_testing.ps1) when you log in. Turn off: setup_autostart.ps1 -Remove (or -Disable).' -Force | Out-Null
Write-Host "Task '$TaskName' created."
Show-Task
