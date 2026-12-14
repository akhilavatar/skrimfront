<#
  run_testing.ps1 - runs the remaining SkrimChat test modules unattended, until every module
  in TEST_QUEUE.md is Done (all 379 items + Visual & Icon Review + FINAL_REPORT.md).

  Start:      powershell -ExecutionPolicy Bypass -File .\run_testing.ps1
  Dry run:    powershell -ExecutionPolicy Bypass -File .\run_testing.ps1 -DryRun
  Smoke test: powershell -ExecutionPolicy Bypass -File .\run_testing.ps1 -DryRun -SmokeTest
  Self test:  powershell -ExecutionPolicy Bypass -File .\run_testing.ps1 -SelfTest
              (no Docker, no Claude: checks the usage-limit reader, attempt counting, the lock
               file and the coverage check, and prints the results)
  Stop:       create a file named STOP.txt in this folder.

  See HOW_TO_RUN.md. This script never edits app code; it only reads/writes the testing files
  (TEST_QUEUE.md, FEATURE_INVENTORY.md progress, DAILY_SUMMARY.md, git commits of those files),
  logs\ and .testing-state\.
  Keep this file ASCII-only (Windows PowerShell 5.1 reads BOM-less files as ANSI).
#>
[CmdletBinding()]
param(
    [switch]$DryRun,               # health check + checkpoint + show what would run, no module
    [switch]$SmokeTest,            # with -DryRun: one tiny Claude session to prove nothing waits for Yes/No
    [switch]$SelfTest,             # offline checks of this script's own logic (see top)
    [switch]$LockProbe,            # internal (used by -SelfTest): exit 0 if the lock is free, 9 if taken
    [string]$Model = 'sonnet',
    [int]$WaitMinutes = 30,        # backend/app down wait; also the wait after a usage limit when no reset time is given
    [int]$LimitBufferMinutes = 5,  # extra minutes after the reset time of a usage limit
    [int]$RetryMinutes = 2,        # wait before continuing when a session ended without a usage limit
    [int]$MaxAttemptsPerModule = 20, # REAL failures in a row (usage-limit waits and backend-down waits never count)
    [int]$SessionTimeoutHours = 6, # a single Claude session is killed after this long
    [int]$MaxLimitWaitDays = 8     # a reset time further away than this is treated as unreadable
)

$ErrorActionPreference = 'Continue'
Set-StrictMode -Version 2

# ---------------------------------------------------------------- paths
$Repo      = $PSScriptRoot
$SigRepo   = Join-Path (Split-Path $Repo -Parent) 'skrimchat-signaling-phase6-production-hardening'
$QueueFile = Join-Path $Repo 'TEST_QUEUE.md'
$InvFile   = Join-Path $Repo 'FEATURE_INVENTORY.md'
$TableFile = Join-Path $Repo 'MASTER_TABLE.md'
$FinalFile = Join-Path $Repo 'FINAL_REPORT.md'
$Summary   = Join-Path $Repo 'DAILY_SUMMARY.md'
$StopFile  = Join-Path $Repo 'STOP.txt'
$LogDir    = Join-Path $Repo 'logs'
$StateDir  = Join-Path $Repo '.testing-state'
$CodeFlag  = Join-Path $StateDir 'CODE_CHANGED.txt'
$LockFile  = Join-Path $StateDir 'run.lock'
$IconDir   = Join-Path $StateDir 'icon-review'
$DesignJs  = Join-Path $Repo 'testing-tools\design-check.js'
$ShotDir   = Join-Path $Repo 'test-screenshots'
$AppUrl    = 'http://localhost:8080'
$HealthUrl = 'http://localhost:4000/health'
$Compose   = 'docker-compose.local.yml'
$PlaywrightMcp = '@playwright/mcp@0.0.86'   # pinned: --init-script / --image-responses are used below
$TotalItems = 379
$ResultFiles = @('FEATURE_INVENTORY.md', 'MASTER_TABLE.md', 'TEST_QUEUE.md', 'DAILY_SUMMARY.md', 'FINAL_REPORT.md')

New-Item -ItemType Directory -Force $LogDir, $StateDir | Out-Null
$Utf8 = New-Object System.Text.UTF8Encoding $false
try { [Console]::OutputEncoding = $Utf8 } catch {}
$OutputEncoding = $Utf8

function Get-Today { (Get-Date).ToString('yyyy-MM-dd') }
$RunLog = Join-Path $LogDir ("run-{0}.log" -f (Get-Today))

function Write-Log([string]$msg, [string]$file = $RunLog) {
    $line = '[{0}] {1}' -f (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $msg
    Write-Host $line
    if ($SelfTest -or $LockProbe) { return }
    [IO.File]::AppendAllText($file, $line + "`r`n", $Utf8)
    if ($file -ne $RunLog) { [IO.File]::AppendAllText($RunLog, $line + "`r`n", $Utf8) }
}
function Read-Text([string]$p)  { [IO.File]::ReadAllText($p) }
function Write-Text([string]$p, [string]$t) { [IO.File]::WriteAllText($p, $t, $Utf8) }
function Add-Summary([string]$t) {
    if (-not (Test-Path $Summary)) { Write-Text $Summary "# SkrimChat - Daily testing summary`r`n" }
    [IO.File]::AppendAllText($Summary, "`r`n$t`r`n", $Utf8)
}

# ---------------------------------------------------------------- one copy at a time (lock file)
# The lock is an OPEN file handle, not just a file: Windows releases it the moment this process ends
# (normal exit, crash, killed, reboot). A lock file left behind by a dead copy is therefore free and
# is simply taken over.
$script:LockStream = $null
function Enter-RunLock {
    try {
        $fs = [IO.File]::Open($LockFile, [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::Read)
    } catch {
        $who = ''
        try {
            $r = New-Object IO.FileStream($LockFile, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
            $sr = New-Object IO.StreamReader($r); $who = ($sr.ReadToEnd() -replace '\s+', ' ').Trim(); $sr.Close()
        } catch {}
        Write-Log "Another copy of run_testing.ps1 is already running ($who). This copy exits."
        return $false
    }
    if ($fs.Length -gt 0) {
        $sr = New-Object IO.StreamReader($fs, $Utf8, $false, 1024, $true); $old = ($sr.ReadToEnd() -replace '\s+', ' ').Trim(); $sr.Dispose()
        Write-Log "Found an old lock file ($old) from a copy that is no longer running - cleared it."
    }
    $fs.SetLength(0)
    $bytes = $Utf8.GetBytes(("PID={0} started={1} user={2}`r`n" -f $PID, (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $env:USERNAME))
    $fs.Write($bytes, 0, $bytes.Length); $fs.Flush()
    $script:LockStream = $fs
    return $true
}
function Exit-RunLock {
    if ($script:LockStream) {
        $script:LockStream.Dispose(); $script:LockStream = $null
        Remove-Item $LockFile -ErrorAction SilentlyContinue
    }
}

# ---------------------------------------------------------------- keep Windows awake
Add-Type -Namespace SkrimTest -Name Power -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("kernel32.dll")]
public static extern uint SetThreadExecutionState(uint esFlags);
'@
$ES_CONTINUOUS = [uint32]'0x80000000'; $ES_SYSTEM_REQUIRED = [uint32]'0x00000001'
function Enable-KeepAwake  { [void][SkrimTest.Power]::SetThreadExecutionState($ES_CONTINUOUS -bor $ES_SYSTEM_REQUIRED) }
function Disable-KeepAwake { [void][SkrimTest.Power]::SetThreadExecutionState($ES_CONTINUOUS) }

# ---------------------------------------------------------------- stop + wait
function Test-StopRequested { Test-Path $StopFile }
# Waits by the CLOCK (not by counting minutes), so a sleep/hibernate in between can't stretch the wait.
function Wait-Until([datetime]$until, [string]$why) {
    Write-Log ("Waiting until {0} ({1}). Create STOP.txt to stop instead." -f $until.ToString('yyyy-MM-dd HH:mm'), $why)
    Write-Text (Join-Path $StateDir 'waiting-until.txt') ("{0}  {1}" -f $until.ToString('yyyy-MM-dd HH:mm'), $why)
    while ((Get-Date) -lt $until) {
        if (Test-StopRequested) { return $false }
        Start-Sleep -Seconds 60
        Enable-KeepAwake
    }
    Remove-Item (Join-Path $StateDir 'waiting-until.txt') -ErrorAction SilentlyContinue
    return $true
}
function Wait-Minutes([int]$min, [string]$why) { return (Wait-Until (Get-Date).AddMinutes($min) $why) }

# ---------------------------------------------------------------- usage limits
# A usage limit (5-hour or weekly) is NOT a failure: wait until it resets, then continue.
$LimitRegex = '(?i)usage limit|limit reached|hit your (?:\w+ |5-hour )?limit|(?:5-hour|weekly|session|opus|sonnet) limit|rate_limit|out of extra usage|quota'

$IanaToWindows = @{
    'asia/kolkata' = 'India Standard Time'; 'asia/calcutta' = 'India Standard Time'; 'utc' = 'UTC'; 'etc/utc' = 'UTC'; 'gmt' = 'UTC'
    'europe/london' = 'GMT Standard Time'; 'america/new_york' = 'Eastern Standard Time'; 'america/chicago' = 'Central Standard Time'
    'america/los_angeles' = 'Pacific Standard Time'; 'asia/tokyo' = 'Tokyo Standard Time'; 'asia/dubai' = 'Arabian Standard Time'
    'asia/singapore' = 'Singapore Standard Time'; 'europe/berlin' = 'W. Europe Standard Time'; 'europe/paris' = 'Romance Standard Time'
}
function Get-TimeZoneFromName([string]$name) {
    if (-not $name) { return $null }
    $k = $name.Trim().ToLower()
    if ($IanaToWindows.ContainsKey($k)) { try { return [TimeZoneInfo]::FindSystemTimeZoneById($IanaToWindows[$k]) } catch {} }
    try { return [TimeZoneInfo]::FindSystemTimeZoneById($name.Trim()) } catch { return $null }
}

# Reads the reset time out of a limit message. Returns a LOCAL [datetime], or $null when no time is given.
# Understands: "resets 8am", "resets 8:30 pm", "resets at 20:00", "resets 3pm (Asia/Kolkata)",
# "resets Dec 12, 9am", "resets 12 Dec 2026 9am", "resets 2026-12-12 09:00", "resets Mon 9am",
# "resets tomorrow 8am", "resets in 2 hours", "try again in 45 minutes", "...limit reached|1765267200".
function Get-LimitResetTime([string]$text, [datetime]$now) {
    if (-not $text) { return $null }
    $m = [regex]::Match($text, '\|\s*(\d{10})(?!\d)')
    if ($m.Success) { return [DateTimeOffset]::FromUnixTimeSeconds([long]$m.Groups[1].Value).LocalDateTime }

    $m = [regex]::Match($text, '(?i)\b(?:resets?|try again|available again)\s+in\s+(\d+)\s*(h|hrs?|hours?|m|mins?|minutes?)\b')
    if ($m.Success) {
        $n = [int]$m.Groups[1].Value
        if ($m.Groups[2].Value -match '^(?i)h') { return $now.AddHours($n) } else { return $now.AddMinutes($n) }
    }

    $m = [regex]::Match($text, '(?i)\bresets?\s+(?:at\s+|on\s+)?([^\r\n|"\\\u00B7\u2219\u2022]{1,60})')
    if (-not $m.Success) { return $null }
    $after = $m.Groups[1].Value
    $tzName = ''
    $tzm = [regex]::Match($after, '\(([A-Za-z_]+(?:/[A-Za-z_]+)*)\)')
    if ($tzm.Success) { $tzName = $tzm.Groups[1].Value; $after = $after.Substring(0, $tzm.Index) }
    $when = $after.Trim().TrimEnd('.', ',', ')', ' ', ';', '!')

    $hour = -1; $min = 0
    $t = [regex]::Match($when, '(?i)\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)')
    if ($t.Success) {
        $hour = [int]$t.Groups[1].Value % 12
        if ($t.Groups[2].Success) { $min = [int]$t.Groups[2].Value }
        if ($t.Groups[3].Value -match '^(?i)p') { $hour += 12 }
    } else {
        $t = [regex]::Match($when, '\b(\d{1,2}):(\d{2})\b')
        if ($t.Success) { $hour = [int]$t.Groups[1].Value; $min = [int]$t.Groups[2].Value }
    }

    $tz = Get-TimeZoneFromName $tzName
    $nowTz = $now
    if ($tz) { $nowTz = [TimeZoneInfo]::ConvertTime($now, [TimeZoneInfo]::Local, $tz) }

    $months = @{ jan = 1; feb = 2; mar = 3; apr = 4; may = 5; jun = 6; jul = 7; aug = 8; sep = 9; oct = 10; nov = 11; dec = 12 }
    $date = $null; $explicitYear = $false; $weekday = -1; $tomorrow = $false
    $d = [regex]::Match($when, '\b(\d{4})-(\d{2})-(\d{2})\b')
    if ($d.Success) { $date = New-Object DateTime ([int]$d.Groups[1].Value), ([int]$d.Groups[2].Value), ([int]$d.Groups[3].Value); $explicitYear = $true }
    if (-not $date) {
        $d = [regex]::Match($when, '(?i)\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?')
        $mo = 0; $dy = 0; $yr = 0
        if ($d.Success) { $mo = $months[$d.Groups[1].Value.ToLower()]; $dy = [int]$d.Groups[2].Value; if ($d.Groups[3].Success) { $yr = [int]$d.Groups[3].Value } }
        else {
            $d = [regex]::Match($when, '(?i)\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(\d{4}))?')
            if ($d.Success) { $mo = $months[$d.Groups[2].Value.ToLower()]; $dy = [int]$d.Groups[1].Value; if ($d.Groups[3].Success) { $yr = [int]$d.Groups[3].Value } }
        }
        if ($mo -gt 0) {
            if ($yr -gt 0) { $explicitYear = $true } else { $yr = $nowTz.Year }
            try { $date = New-Object DateTime $yr, $mo, $dy } catch { $date = $null }
        }
    }
    if (-not $date) {
        $w = [regex]::Match($when, '(?i)\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b')
        if ($w.Success) { $weekday = @('sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat').IndexOf($w.Groups[1].Value.ToLower()) }
        if ($when -match '(?i)\btomorrow\b') { $tomorrow = $true }
    }
    if ($hour -lt 0 -and -not $date -and $weekday -lt 0 -and -not $tomorrow) { return $null }
    if ($hour -lt 0) { $hour = 0 }

    if ($date) {
        $cand = $date.Date.AddHours($hour).AddMinutes($min)
        if (-not $explicitYear -and $cand -lt $nowTz.AddDays(-1)) { $cand = $cand.AddYears(1) }
    } elseif ($weekday -ge 0) {
        $days = ($weekday - [int]$nowTz.DayOfWeek + 7) % 7
        $cand = $nowTz.Date.AddDays($days).AddHours($hour).AddMinutes($min)
        if ($cand -lt $nowTz.AddMinutes(-10)) { $cand = $cand.AddDays(7) }
    } else {
        $cand = $nowTz.Date.AddHours($hour).AddMinutes($min)
        if ($tomorrow) { $cand = $cand.AddDays(1) }
        elseif ($cand -lt $nowTz.AddMinutes(-10)) { $cand = $cand.AddDays(1) }   # "8am" said at 9am = tomorrow 8am
    }
    if ($tz) {
        $cand = [DateTime]::SpecifyKind($cand, [DateTimeKind]::Unspecified)
        $cand = [TimeZoneInfo]::ConvertTime($cand, $tz, [TimeZoneInfo]::Local)
    }
    return $cand
}
# When to try again after a usage limit: reset time + buffer, or +WaitMinutes when no time is readable.
function Get-LimitWait([string]$text, [datetime]$now) {
    $reset = Get-LimitResetTime $text $now
    if ($reset -and $reset -gt $now.AddMinutes(-15) -and $reset -lt $now.AddDays($MaxLimitWaitDays)) {
        $until = $reset.AddMinutes($LimitBufferMinutes)
        if ($until -lt $now.AddMinutes(1)) { $until = $now.AddMinutes(1) }
        return @{ Until = $until; Why = ("usage limit - resets {0}, waiting until {1} (+{2} min)" -f $reset.ToString('yyyy-MM-dd HH:mm'), $until.ToString('HH:mm'), $LimitBufferMinutes) }
    }
    return @{ Until = $now.AddMinutes($WaitMinutes); Why = "usage limit - no reset time in the message, waiting $WaitMinutes min" }
}

# ---------------------------------------------------------------- health
function Test-Url([string]$url) {
    try { $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10; return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) }
    catch { return $false }
}
function Test-Services {
    $app = Test-Url $AppUrl; $api = Test-Url $HealthUrl
    Write-Log ("Health: app {0} = {1}; backend {2} = {3}" -f $AppUrl, $(if ($app) {'UP'} else {'DOWN'}), $HealthUrl, $(if ($api) {'UP'} else {'DOWN'}))
    return ($app -and $api)
}
function Start-DockerDesktopIfNeeded {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) { return $true }
    $dd = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
    if (Test-Path $dd) { Write-Log 'Docker is not running - starting Docker Desktop.'; Start-Process $dd }
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 10
        docker info *> $null
        if ($LASTEXITCODE -eq 0) { return $true }
    }
    Write-Log 'Docker did not start within 5 minutes.'
    return $false
}
function Confirm-Services {
    if (Test-Services) { return $true }
    if (-not (Start-DockerDesktopIfNeeded)) { return $false }
    Write-Log "Starting backend + app: docker compose -f $Compose up -d (in $SigRepo)"
    Push-Location $SigRepo
    try { docker compose -f $Compose up -d 2>&1 | ForEach-Object { Write-Log "  docker: $_" } }
    finally { Pop-Location }
    for ($i = 0; $i -lt 40; $i++) {           # up to ~10 minutes
        Start-Sleep -Seconds 15
        if ((Test-Url $AppUrl) -and (Test-Url $HealthUrl)) { Write-Log 'Backend and app are healthy.'; return $true }
    }
    Write-Log 'Backend/app still not healthy after 10 minutes.'
    return (Test-Services)
}

# ---------------------------------------------------------------- git: checkpoint + "no app code changed" check
# Files testing is allowed to write in the frontend repo (everything else counts as app code).
$AllowedFrontend = '^(?:[^/]+\.md|test-screenshots/.*|logs/.*|\.testing-state/.*|\.playwright-mcp/.*|STOP\.txt|playwright-mcp\.config\.json)$'
# Local-test config + notes in the signaling repo (local LiveKit, see docker-compose.local.yml) - not app code.
$AllowedSignaling = '^(?:docker-compose\.local\.yml|\.env\.livekit\.local|CLAUDE\.md)$'

function Get-Fingerprint([string]$repoPath, [string]$allowRegex) {
    $lines = git -C $repoPath -c core.quotepath=off status --porcelain=v1 --untracked-files=all 2>$null
    $out = @()
    foreach ($l in @($lines)) {
        if (-not $l) { continue }
        $path = $l.Substring(3).Trim('"')
        if ($path -match ' -> ') { $path = ($path -split ' -> ')[-1].Trim('"') }
        if ($allowRegex -and ($path -match $allowRegex)) { continue }
        $full = Join-Path $repoPath $path
        if (Test-Path -LiteralPath $full -PathType Leaf) { $h = git -C $repoPath hash-object -- $path 2>$null } else { $h = 'missing' }
        $out += ('{0} {1} {2}' -f $l.Substring(0, 2), $path, $h)
    }
    return (($out | Sort-Object) -join "`n")
}
function Save-Baseline {
    Write-Text (Join-Path $StateDir 'baseline-frontend.txt')  (Get-Fingerprint $Repo $AllowedFrontend)
    Write-Text (Join-Path $StateDir 'baseline-signaling.txt') (Get-Fingerprint $SigRepo $AllowedSignaling)
    Write-Log 'Saved the "app code" baseline for both repos.'
}
function Test-CodeUnchanged([string]$when) {
    $problems = @()
    $fb = Read-Text (Join-Path $StateDir 'baseline-frontend.txt');  $fn = Get-Fingerprint $Repo $AllowedFrontend
    $sb = Read-Text (Join-Path $StateDir 'baseline-signaling.txt'); $sn = Get-Fingerprint $SigRepo $AllowedSignaling
    if ($fb -ne $fn) { $problems += "FRONTEND (src/ or other app files) changed:`n$(Compare-Object ($fb -split "`n") ($fn -split "`n") | Out-String)" }
    if ($sb -ne $sn) { $problems += "SIGNALING repo changed:`n$(Compare-Object ($sb -split "`n") ($sn -split "`n") | Out-String)" }
    if ($problems.Count -eq 0) { Write-Log "Code check ($when): no app code changed."; return $true }
    $msg = "App code changed $when. The run was stopped.`n" + ($problems -join "`n")
    Write-Text $CodeFlag $msg
    Write-Log $msg
    Add-Summary ("## {0} - RUN STOPPED`r`nApp code changed {1}. Nothing was undone. See .testing-state\CODE_CHANGED.txt and the logs. Check the change, then delete CODE_CHANGED.txt to continue." -f (Get-Date).ToString('yyyy-MM-dd HH:mm'), $when)
    return $false
}
function Invoke-Checkpoint {
    # Test outputs are not code - keep them out of commits (local only, not a tracked change).
    $ex = Join-Path $Repo '.git\info\exclude'
    $cur = ''; if (Test-Path $ex) { $cur = Read-Text $ex }
    foreach ($p in 'test-screenshots/', 'logs/', '.testing-state/', 'STOP.txt') {
        if ($cur -notmatch [regex]::Escape($p)) { [IO.File]::AppendAllText($ex, "`n$p", $Utf8); $cur += "`n$p" }
    }
    git -C $Repo add -A 2>&1 | Out-Null
    git -C $Repo diff --cached --quiet
    if ($LASTEXITCODE -eq 0) { Write-Log 'Checkpoint: nothing new to commit (already saved).'; return }
    $msg = "before automated testing`n`nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
    git -C $Repo commit -q -m $msg 2>&1 | ForEach-Object { Write-Log "  git: $_" }
    Write-Log ('Checkpoint commit made: ' + (git -C $Repo log -1 --format='%h %s'))
}
# After every session: commit ONLY the result files, so finished work is never lost (a crash, a limit,
# a restart, or a session that breaks a file can always be rolled back to the last good copy).
function Save-Results([string]$label) {
    $files = @($ResultFiles | Where-Object { Test-Path (Join-Path $Repo $_) })
    git -C $Repo add -- $files 2>&1 | Out-Null
    git -C $Repo diff --cached --quiet -- $files
    if ($LASTEXITCODE -eq 0) { return }
    $msg = "testing progress: $label`n`nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
    git -C $Repo commit -q -m $msg -- $files 2>&1 | ForEach-Object { Write-Log "  git: $_" }
    Write-Log ('Results saved: ' + (git -C $Repo log -1 --format='%h %s'))
}
function Get-ProgressFingerprint {
    $parts = foreach ($f in $ResultFiles) {
        if ($f -eq 'DAILY_SUMMARY.md') { continue }
        $p = Join-Path $Repo $f
        if (Test-Path $p) { (Get-FileHash -Algorithm SHA256 -LiteralPath $p).Hash } else { '-' }
    }
    return ($parts -join ',')
}

# ---------------------------------------------------------------- queue
function Get-Queue {
    $lines = (Read-Text $QueueFile) -split "`r?`n"
    $mods = @()
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match '^##\s+\d+\.\s+(.+?)\s*<!--\s*id:\s*(\w+)\s*-->') {
            $m = [pscustomobject]@{ Name = $Matches[1]; Id = $Matches[2]; Status = 'Pending'; Items = ''; Progress = ''; Notes = '' }
            $notes = @(); $inNotes = $false
            for ($j = $i + 1; $j -lt $lines.Count -and $lines[$j] -notmatch '^##\s'; $j++) {
                if ($lines[$j] -match '^Status:\s*(.*)$') { $m.Status = $Matches[1].Trim(); $inNotes = $false }
                elseif ($lines[$j] -match '^Items:\s*(.*)$') { $m.Items = $Matches[1].Trim(); $inNotes = $false }
                elseif ($lines[$j] -match '^Progress:\s*(.*)$') { $m.Progress = $Matches[1].Trim(); $inNotes = $false }
                elseif ($lines[$j] -match '^Notes:\s*(.*)$') { $inNotes = $true; if ($Matches[1]) { $notes += $Matches[1] } }
                elseif ($inNotes -and $lines[$j].Trim()) { $notes += $lines[$j].Trim() }
            }
            $m.Notes = ($notes -join ' ')
            $mods += $m
        }
    }
    return $mods
}
function Get-Module([string]$id) { Get-Queue | Where-Object Id -eq $id }
function Get-ModuleStatus([string]$id) { (Get-Module $id).Status }
function Set-ModuleField([string]$id, [string]$field, [string]$value) {
    $lines = [System.Collections.Generic.List[string]]((Read-Text $QueueFile) -split "`r?`n")
    $in = $false
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match '^##\s') { $in = ($lines[$i] -match "<!--\s*id:\s*$id\s*-->"); continue }
        if ($in -and $lines[$i] -match "^${field}:") { $lines[$i] = "${field}: $value"; break }
    }
    Write-Text $QueueFile (($lines -join "`r`n"))
}
function Set-ModuleStatus([string]$id, [string]$status) { Set-ModuleField $id 'Status' $status; Write-Log "Queue: $id -> $status" }
function Test-Reviewed([string]$id) { Test-Path (Join-Path $StateDir "reviewed-$id.txt") }

# ---------------------------------------------------------------- coverage check (the runner's own gate for "Done")
function Get-InventoryItems {
    $items = @()
    $n = 0
    foreach ($l in ((Read-Text $InvFile) -split "`r?`n")) {
        $n++
        $m = [regex]::Match($l, '^\s*[-*]\s*\[([ xX!AB])\]\s+([A-Z]+)-(\d+)([a-z]?)\b(.*)$')
        if ($m.Success) {
            $items += [pscustomobject]@{ Mark = $m.Groups[1].Value.ToLower(); Code = $m.Groups[2].Value; Num = [int]$m.Groups[3].Value
                                         Id = ('{0}-{1}{2}' -f $m.Groups[2].Value, $m.Groups[3].Value, $m.Groups[4].Value); Rest = $m.Groups[5].Value; Line = $n }
        }
    }
    return $items
}
# "Items:" in TEST_QUEUE.md: comma list of codes (SPK) or ranges (CON-01..CON-49).
function Get-ModuleItems($m, $all) {
    $sel = @()
    foreach ($tok in ($m.Items -split ',')) {
        $t = $tok.Trim(); if (-not $t) { continue }
        $r = [regex]::Match($t, '^([A-Z]+)-(\d+)\.\.(?:[A-Z]+-)?(\d+)$')
        if ($r.Success) { $sel += @($all | Where-Object { $_.Code -eq $r.Groups[1].Value -and $_.Num -ge [int]$r.Groups[2].Value -and $_.Num -le [int]$r.Groups[3].Value }) }
        else { $sel += @($all | Where-Object { $_.Code -eq $t }) }
    }
    return $sel
}
function Get-ItemProblem($it) {
    switch ($it.Mark) {
        ' ' { return 'not tested yet' }
        '!' { if ($it.Rest -notmatch '[A-Z]{2,5}-[BID]\d+|\u2192\s*[BID]\d+|->\s*[BID]\d+') { return '[!] without a finding ID (e.g. -> PUL-B03)' } }
        'a' { if ($it.Rest -notmatch '(?i)needs|\u2014|aws|external|razorpay|s3|cognito') { return '[A] without saying what needs AWS/external' } }
        'b' { if ($it.Rest -notmatch '(?i)blocked|retest later') { return '[B] without a reason ("blocked: ..." or "(retest later)")' } }
    }
    return $null
}
function Get-TableSection([string]$code) {
    # lines of MASTER_TABLE.md that belong to the section "## N. ... (CODE)"
    $lines = (Read-Text $TableFile) -split "`r?`n"
    $start = -1
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($start -lt 0) { if ($lines[$i] -match '^##\s' -and $lines[$i].Contains("($code)")) { $start = $i } }
        elseif ($lines[$i] -match '^##\s') { return @{ From = $start + 1; To = $i; Lines = $lines[$start..($i - 1)] } }
    }
    if ($start -ge 0) { return @{ From = $start + 1; To = $lines.Count; Lines = $lines[$start..($lines.Count - 1)] } }
    return $null
}
function Get-InventorySection([string]$code) {
    $lines = (Read-Text $InvFile) -split "`r?`n"
    $start = -1
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($start -lt 0) { if ($lines[$i] -match '^##\s+\d+\.' -and $lines[$i].Contains("($code)")) { $start = $i } }
        elseif ($lines[$i] -match '^##\s+\d+\.|^---\s*$|^## Totals') { return @{ From = $start + 1; To = $i } }
    }
    if ($start -ge 0) { return @{ From = $start + 1; To = $lines.Count } }
    return $null
}
function Get-Codes($m) { @(($m.Items -split ',') | ForEach-Object { ($_.Trim() -split '-')[0] } | Where-Object { $_ } | Select-Object -Unique) }

# Returns @{ Ok; Problems = @(...); FirstOpen; Open; Count }
function Test-ModuleCoverage($m) {
    $problems = @(); $first = $null; $open = 0; $count = 0
    $all = Get-InventoryItems
    if ($m.Items) {
        $items = Get-ModuleItems $m $all
        $count = $items.Count
        if ($count -eq 0) { $problems += "no items found for '$($m.Items)' in FEATURE_INVENTORY.md" }
        foreach ($it in $items) {
            $p = Get-ItemProblem $it
            if ($p) {
                if ($it.Mark -eq ' ') { $open++ }
                if (-not $first) { $first = $it.Id }
                $problems += "$($it.Id): $p"
            }
        }
        foreach ($c in (Get-Codes $m)) {
            $sec = Get-TableSection $c
            if ($sec) {
                $empty = @($sec.Lines | Where-Object { $_ -match '^\|\s*[A-Z]+-[BID]\d+\s*\|' -and $_ -match '\|\s*\|\s*$' })
                foreach ($e in $empty) { $problems += ("{0}: Suggested fix is empty" -f ($e -split '\|')[1].Trim()) }
            }
        }
    }
    if ($m.Id -eq 'visual') {
        $sec = Get-TableSection 'VIS'
        if (-not $sec -or -not ($sec.Lines -match '^\*\*Summary')) { $problems += 'MASTER_TABLE.md section "(VIS)" has no **Summary** yet' }
        if (Test-Path $IconDir) { $problems += 'the temporary icon page .testing-state\icon-review\ was not deleted' }
        if (-not (Get-ChildItem $ShotDir -Filter 'vis-*' -ErrorAction SilentlyContinue)) { $problems += 'no vis-* screenshots in test-screenshots\' }
    }
    if ($m.Id -eq 'final') {
        $count = $all.Count
        if ($all.Count -ne $TotalItems) { $problems += "FEATURE_INVENTORY.md has $($all.Count) items, expected $TotalItems" }
        foreach ($it in $all) { $p = Get-ItemProblem $it; if ($p) { if ($it.Mark -eq ' ') { $open++ }; if (-not $first) { $first = $it.Id }; $problems += "$($it.Id): $p" } }
        $tbl = (Read-Text $TableFile) -split "`r?`n"
        $ph = @($tbl | Where-Object { $_ -match '^\|\s*[A-Z]+-[BID]\d+\s*\|' -and ($_ -match '\(final step\)\s*\|\s*$' -or $_ -match '\|\s*\|\s*$') })
        if ($ph.Count) { $problems += ("{0} MASTER_TABLE.md rows still have no Suggested fix (first: {1})" -f $ph.Count, ($ph[0] -split '\|')[1].Trim()) }
        if (-not (Test-Path $FinalFile)) { $problems += 'FINAL_REPORT.md does not exist yet' }
        else {
            $fr = Read-Text $FinalFile
            $missing = @($all | Where-Object { $fr -notmatch ('\b' + [regex]::Escape($_.Id) + '\b') })
            if ($missing.Count) { $problems += ("FINAL_REPORT.md is missing {0} of {1} items (first: {2})" -f $missing.Count, $all.Count, $missing[0].Id) }
            if ($fr -notmatch '\b379\b') { $problems += 'FINAL_REPORT.md does not confirm the total of 379 items' }
        }
    }
    if ($m.Id -eq 'finish') { $problems += Test-FinishingPass $all }
    return @{ Ok = ($problems.Count -eq 0); Problems = $problems; FirstOpen = $first; Open = $open; Count = $count }
}
# Module "Finishing pass": objective checks of its notes a), b), e), f) (c and d are checked by the reviewer).
function Test-FinishingPass($all) {
    $problems = @()
    $tblText = Read-Text $TableFile
    $tbl = $tblText -split "`r?`n"
    $con = @($tbl | Where-Object { $_ -match '^##\s+4\.\s+Connect' })
    if ($con.Count -ne 1) { $problems += "MASTER_TABLE.md has $($con.Count) '## 4. Connect' headings (must be 1)" }
    # every row ID once (the Retest later list at the end repeats item IDs on purpose - not counted)
    $ids = @{}
    foreach ($l in $tbl) {
        if ($l -match '^##\s+Retest later') { break }
        $mm = [regex]::Match($l, '^\|\s*([A-Z]{1,5}(?:-[A-Z]{1,2})?-[A-Z]?\d+)\s*\|')
        if ($mm.Success) { $ids[$mm.Groups[1].Value] = 1 + [int]$ids[$mm.Groups[1].Value] }
    }
    $dup = @($ids.Keys | Where-Object { $ids[$_] -gt 1 } | Sort-Object)
    if ($dup.Count) { $problems += ("{0} row IDs appear more than once in MASTER_TABLE.md (first: {1})" -f $dup.Count, $dup[0]) }
    $old = '(?<![A-Za-z0-9])(SIG-S-I\d+|[SWGCV]-I\d+)'
    foreach ($f in 'MASTER_TABLE.md', 'FEATURE_INVENTORY.md', 'FINAL_REPORT.md', 'TEST_QUEUE.md') {
        $p = Join-Path $Repo $f
        if (Test-Path $p) {
            $hits = [regex]::Matches((Read-Text $p), $old)
            if ($hits.Count) { $problems += ("{0} still has {1} old idea IDs (first: {2}) - rename to SPK-/WLD-/GAM-/CAL-/VIB-/VEL-/SIG-I" -f $f, $hits.Count, $hits[0].Value) }
        }
    }
    foreach ($c in 'BOK', 'CRT', 'MIS', 'PRO', 'SYS', 'JRN', 'VEL') {
        if ($tblText -notmatch "(?m)^\|\s*$c-I\d+\s*\|") { $problems += "MASTER_TABLE.md has no $c-Ixx improvement rows yet" }
    }
    if ($tblText -match 'Journeys 09-58 so far code-audited only') { $problems += 'the stale JRN Progress notes line ("Journeys 09-58 so far code-audited only") is still in MASTER_TABLE.md' }
    $ph = @($tbl | Where-Object { $_ -match '^\|\s*[A-Z]+-[BID]\d+\s*\|' -and ($_ -match '\(final step\)\s*\|\s*$' -or $_ -match '\|\s*\|\s*$') })
    if ($ph.Count) { $problems += ("{0} MASTER_TABLE.md rows have no Suggested fix (first: {1})" -f $ph.Count, ($ph[0] -split '\|')[1].Trim()) }
    if (-not (Test-Path $FinalFile)) { $problems += 'FINAL_REPORT.md does not exist' }
    else {
        $fr = Read-Text $FinalFile
        if ($fr -notmatch '(?m)^#+\s.*Known testing limits') { $problems += 'FINAL_REPORT.md has no "Known testing limits" section' }
        $missing = @($all | Where-Object { $fr -notmatch ('\b' + [regex]::Escape($_.Id) + '\b') })
        if ($missing.Count) { $problems += ("FINAL_REPORT.md is missing {0} of {1} items (first: {2})" -f $missing.Count, $all.Count, $missing[0].Id) }
        if ($fr -notmatch '\b379\b') { $problems += 'FINAL_REPORT.md does not confirm the total of 379 items' }
    }
    if ($all.Count -ne $TotalItems) { $problems += "FEATURE_INVENTORY.md has $($all.Count) items, expected $TotalItems" }
    return $problems
}
function Get-CoverageNote($cov) {
    $shown = ($cov.Problems | Select-Object -First 6) -join '; '
    $more = ''; if ($cov.Problems.Count -gt 6) { $more = " (+$($cov.Problems.Count - 6) more)" }
    $from = ''; if ($cov.FirstOpen) { $from = " Continue from $($cov.FirstOpen)." }
    return ("Runner check {0}: NOT finished - {1}{2}.{3}" -f (Get-Date).ToString('MM-dd HH:mm'), $shown, $more, $from)
}

# ---------------------------------------------------------------- Claude sessions
function Convert-ToRulePath([string]$p) {   # C:\a\b -> //c/a/b  (Claude Code absolute-path rule format)
    $f = (Resolve-Path $p).Path -replace '\\', '/'
    return '//' + $f.Substring(0, 1).ToLower() + $f.Substring(2)
}
function Write-AgentSettings([bool]$visual = $false) {
    $sig = Convert-ToRulePath $SigRepo
    $deny = @()
    foreach ($t in 'Edit', 'Write', 'NotebookEdit') {
        foreach ($p in "./src/**", "./public/**", "./package.json", "./package-lock.json", "./vite.config.ts",
                       "./tsconfig.json", "./Dockerfile", "./nginx.conf", "./docker-compose.yml", "./.env*",
                       "./*.ts", "./*.cjs", "./*.mjs", "./*.py", "./*.ps1", "./playwright-mcp.config.json", "./.claude/**",
                       "./testing-tools/**", "$sig/**") {
            $deny += "$t($p)"
        }
    }
    foreach ($sh in 'Bash', 'PowerShell') {
        foreach ($c in 'git commit*', 'git push*', 'git reset*', 'git checkout*', 'git restore*', 'git stash*',
                       'git clean*', 'git rebase*', 'git merge*', 'docker volume rm*', 'docker compose*down*',
                       'docker system prune*', 'npm install*', 'npx tsc*', 'npm run build*') {
            $deny += "$sh($c)"
        }
    }
    # NO SCREENSHOTS except in the Visual & Icon Review module.
    if (-not $visual) { $deny += 'mcp__playwright__browser_take_screenshot' }
    $allow = @('Read', 'Grep', 'Glob', 'Agent', 'TodoWrite', 'mcp__playwright',
               'Edit(./FEATURE_INVENTORY.md)', 'Edit(./MASTER_TABLE.md)', 'Edit(./TEST_QUEUE.md)', 'Edit(./DAILY_SUMMARY.md)', 'Edit(./FINAL_REPORT.md)',
               'Write(./FEATURE_INVENTORY.md)', 'Write(./MASTER_TABLE.md)', 'Write(./TEST_QUEUE.md)', 'Write(./DAILY_SUMMARY.md)', 'Write(./FINAL_REPORT.md)',
               'Write(./test-screenshots/**)', 'Edit(./test-screenshots/**)',
               'Bash(git status*)', 'Bash(git diff*)', 'Bash(git log*)', 'Bash(curl *)', 'Bash(docker ps*)',
               'Bash(docker start *)', 'Bash(docker stop *)', 'Bash(docker logs *)', 'Bash(docker exec *)',
               'PowerShell(git status*)', 'PowerShell(git diff*)', 'PowerShell(git log*)', 'PowerShell(docker ps*)',
               'PowerShell(docker start *)', 'PowerShell(docker stop *)', 'PowerShell(docker logs *)',
               'PowerShell(docker exec *)', 'PowerShell(Invoke-WebRequest *)')
    if ($visual) {
        $allow += @('Bash(node testing-tools/icon-inventory.mjs*)', 'PowerShell(node testing-tools/icon-inventory.mjs*)',
                    'Bash(rm -rf .testing-state/icon-review*)', 'PowerShell(Remove-Item*icon-review*)')
    }
    $obj = @{ permissions = @{ defaultMode = 'auto'; allow = $allow; deny = $deny } }
    $path = Join-Path $StateDir 'agent-settings.json'
    Write-Text $path ($obj | ConvertTo-Json -Depth 5)
    return $path
}
# Own Playwright server per session with an in-memory profile, so a browser left open elsewhere
# ("Browser is already in use") can't block the run. --strict-mcp-config = only this MCP server.
# playwright-mcp.config.json gives the browser a fake camera + microphone (already allowed).
# --init-script adds window.__skrimDesignCheck() to every page (design measured, not screenshotted).
# Normal modules: --image-responses omit = no image ever reaches the model (saves usage).
# Visual module: screenshots allowed, file:// allowed (temporary icon page), saved in test-screenshots\.
function Write-McpConfig([bool]$visual = $false) {
    $path = Join-Path $StateDir 'mcp-playwright.json'
    $pwConfig = Join-Path $Repo 'playwright-mcp.config.json'
    $a = @($PlaywrightMcp, '--isolated', '--config', $pwConfig, '--init-script', $DesignJs)
    if ($visual) { $a += @('--allow-unrestricted-file-access', '--output-dir', $ShotDir) }
    else { $a += @('--image-responses', 'omit') }
    $cfg = @{ mcpServers = @{ playwright = @{ type = 'stdio'; command = 'npx'; args = $a } } }
    Write-Text $path ($cfg | ConvertTo-Json -Depth 5)
    return $path
}
$ClaudeExe = (Get-Command claude.cmd -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
function Get-ClaudeArgs([string]$settingsPath, [bool]$visual = $false) {
    return @('-p', '--model', $Model, '--add-dir', $SigRepo,
             '--permission-mode', 'auto', '--permission-prompts', 'none',
             '--settings', $settingsPath,
             '--mcp-config', (Write-McpConfig $visual), '--strict-mcp-config',
             '--output-format', 'stream-json', '--verbose')
}
# Reads a session's stream-json output. Only Claude's OWN error text counts for limit detection
# (never text from a tool result / the app under test).
function Read-SessionOutput([string]$out, [string]$err) {
    $result = $null; $isErr = $true; $limitText = $err; $killed = 0
    foreach ($l in ($out -split "`r?`n")) {
        if ($l -match '"type":"result"') {
            try { $j = $l | ConvertFrom-Json; if ($j.type -eq 'result') { $result = [string]$j.result; $isErr = [bool]$j.is_error; if ($isErr) { $limitText += "`n$result" } } } catch {}
        }
        elseif ($l -match '"error":"' -and $l -match '^\{"type":"assistant"') {
            try {
                $j = $l | ConvertFrom-Json; $e = $j.PSObject.Properties['error']
                if ($e) {
                    $txt = @($j.message.content | ForEach-Object { if ($_.PSObject.Properties['text']) { [string]$_.text } }) -join ' '
                    $limitText += "`n" + [string]$e.Value + ' ' + $txt
                }
            } catch {}
        }
        elseif ($l -match '"subtype":"task_notification"' -and $l -match '"status":"(stopped|killed)"') { $killed++ }
    }
    $limit = [bool]($limitText -match $LimitRegex)
    return @{ Ok = ([bool]$result -and -not $isErr); UsageLimit = $limit; Result = $result; LimitText = $limitText; Killed = $killed }
}
# Decides what one attempt means. Only REAL failures count toward MaxAttemptsPerModule.
#   limit      - a usage limit (5-hour / weekly) stopped a session: wait for the reset, NOT a failure
#   progress   - the result files changed (items marked, rows written): not a failure
#   failure    - a session errored (not a limit) or ended without changing anything
function Get-AttemptOutcome($sessions, [bool]$progressed) {
    $lim = @($sessions | Where-Object { $_.UsageLimit -and -not $_.Ok })
    if ($lim.Count) { return @{ Kind = 'limit'; CountsAsFailure = $false; LimitText = $lim[-1].LimitText } }
    if ($progressed) { return @{ Kind = 'progress'; CountsAsFailure = $false; LimitText = '' } }
    return @{ Kind = 'failure'; CountsAsFailure = $true; LimitText = '' }
}
# Runs one fresh, non-interactive Claude session.
function Invoke-ClaudeSession([string]$label, [string]$prompt, [string]$moduleLog, [bool]$visual = $false) {
    $stamp  = (Get-Date).ToString('yyyyMMdd-HHmmss')
    $inFile = Join-Path $StateDir "prompt-$label.txt"
    $outF   = Join-Path $StateDir "out-$label-$stamp.jsonl"
    $errF   = Join-Path $StateDir "err-$label-$stamp.txt"
    Write-Text $inFile $prompt
    $settings = Write-AgentSettings $visual
    $cargs = Get-ClaudeArgs $settings $visual
    $argLine = ($cargs | ForEach-Object { if ($_ -match '[\s"]') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) -join ' '
    Write-Log "Starting Claude session [$label]: claude $argLine  (prompt from $inFile)" $moduleLog
    # Headless: a session that ends kills its background agents. Turn background tasks off so every
    # subagent runs in the foreground (the child process inherits this variable).
    $env:CLAUDE_CODE_DISABLE_BACKGROUND_TASKS = '1'
    $proc = Start-Process -FilePath $ClaudeExe -ArgumentList $argLine -WorkingDirectory $Repo -NoNewWindow -PassThru `
            -RedirectStandardInput $inFile -RedirectStandardOutput $outF -RedirectStandardError $errF
    $null = $proc.Handle   # keep the handle so ExitCode is available later
    $deadline = (Get-Date).AddHours($SessionTimeoutHours)
    while (-not $proc.HasExited) {
        Start-Sleep -Seconds 30
        Enable-KeepAwake
        if ((Get-Date) -gt $deadline) {
            Write-Log "Session [$label] ran longer than $SessionTimeoutHours h - stopping it." $moduleLog
            taskkill /T /F /PID $proc.Id 2>&1 | Out-Null
            break
        }
        if (Test-StopRequested) {
            Write-Log "STOP.txt found - stopping session [$label]." $moduleLog
            taskkill /T /F /PID $proc.Id 2>&1 | Out-Null
            break
        }
    }
    $out = ''; if (Test-Path $outF) { $out = Read-Text $outF }
    $err = ''; if (Test-Path $errF) { $err = Read-Text $errF }
    [IO.File]::AppendAllText($moduleLog, "`r`n===== [$label] $stamp stdout (stream-json) =====`r`n$out`r`n===== stderr =====`r`n$err`r`n", $Utf8)
    Remove-Item $outF, $errF -ErrorAction SilentlyContinue
    $r = Read-SessionOutput $out $err
    if ($r.Killed -gt 0) { Write-Log "WARNING: $($r.Killed) subagent(s) were stopped before they finished in session [$label] - their results were lost; the items stay [ ] and are retested." $moduleLog }
    if ($r.Result) { $flat = ($r.Result -replace '\s+', ' '); Write-Log ("Session [$label] finished. Error: $(-not $r.Ok). Last message: " + $flat.Substring(0, [Math]::Min(400, $flat.Length))) $moduleLog }
    else { Write-Log "Session [$label] ended without a final result (exit code $($proc.ExitCode))." $moduleLog }
    if ($r.UsageLimit -and -not $r.Ok) { Write-Log "Session [$label] hit a usage limit." $moduleLog }
    return $r
}

# ---------------------------------------------------------------- prompts
$CommonRules = @'
You are running UNATTENDED: nobody answers questions or permission prompts. If a tool call is denied,
don't retry it the same way: use another allowed way, or mark the item [B] with the reason.

SAVE USAGE - the run must last until all 379 items are done:
- Read TESTING_RULES.md once. Of FEATURE_INVENTORY.md and MASTER_TABLE.md read ONLY your module's lines
  (given below - use Read with offset/limit). Never read those two files whole. To look for duplicates or a
  shared root cause in other modules, use Grep (e.g. "private account", "block"), not Read.
- Never read logs\, .testing-state\, or other large files. Don't read the same file twice in one session.
- NO SCREENSHOTS (the screenshot tool is switched off and images are not returned). Use text: browser_snapshot,
  browser_find, browser_evaluate, console and network tools. Design is MEASURED: on each screen run
  browser_evaluate with  () => window.__skrimDesignCheck()  (TESTING_RULES.md section 8).
- Visit each screen ONCE: the multi-user-tester does the functional test AND the design measurement in the
  same pass. There is NO separate ui-reviewer pass. The improvement-advisor works from the tester's and
  auditor's notes and opens a screen again only when it really needs to.
- Give each subagent only what it needs (item IDs + their text, users, what to check) and ask for a SHORT,
  factual report: findings only, passes as one line of IDs. Don't paste whole files into prompts.

SUBAGENTS - FOREGROUND ONLY. This is a headless session: when you write your final message the session ends
and any subagent still running is killed and its results are lost.
- Run EVERY subagent in the FOREGROUND. Never set run_in_background to true. Never end your turn with
  "waiting for the agent" - there is no later turn.
- Up to 3 subagents in parallel (separate Agent calls in ONE message). They share ONE Playwright browser:
  at most ONE of them may use the browser (the others code-only, e.g. module-auditor).
- Never write your final message while a subagent is still running.

NOTHING LOST - save often: after every subagent batch (and at least every 3 items) write the results into
FEATURE_INVENTORY.md and MASTER_TABLE.md, and update this module's "Progress:" line in TEST_QUEUE.md
("done up to <ID>"). A usage limit, crash or restart can end this session at any moment: only what is in the
files survives. If the module is already "Running", continue from the first item still [ ] - never start over,
never redo or overwrite finished items.

FINDINGS: every new MASTER_TABLE.md row has the last column "Suggested fix" = the fix in simple words + the
files involved (e.g. "Add a 5 s timeout and show the error box - TermsAgreementService.ts, TermsAgreementModal.tsx").
Never leave it empty. Mark findings seen only in code "(code-only)". Same root cause as an existing row (search
with Grep) -> add your item/steps to that row and write "Same root cause as <ID>" instead of a new row.
'@

function Get-ModuleContext($m) {
    $ctx = @()
    foreach ($c in (Get-Codes $m)) {
        $iv = Get-InventorySection $c; $tb = Get-TableSection $c
        $s = "- $c :"
        if ($iv) { $s += " FEATURE_INVENTORY.md lines $($iv.From)-$($iv.To)" }
        if ($tb) { $s += "; MASTER_TABLE.md lines $($tb.From)-$($tb.To)" }
        $ctx += $s
    }
    $all = Get-InventoryItems
    $items = @(Get-ModuleItems $m $all)
    $open = @($items | Where-Object { $_.Mark -eq ' ' })
    $txt = "Your items ($($m.Items)): $($items.Count) in total, $($open.Count) still [ ]."
    if ($open.Count) { $txt += " First open item: $($open[0].Id). Open: " + (($open | ForEach-Object { $_.Id }) -join ', ') + '.' }
    return ($txt + "`nWhere to read (only these lines):`n" + ($ctx -join "`n") +
            "`nRetest later rows for your module: Grep MASTER_TABLE.md for your code after the line '## Retest later'.")
}

function Get-ModulePrompt($m) {
    $done = @'
When - and only when - every item of this module is finished and the module summary is written, set this
module's line in TEST_QUEUE.md to "Status: Done" and write counts on its "Progress:" line. Otherwise leave it
"Status: Running" and write where you stopped on the "Progress:" line. The runner re-checks: a module is only
accepted as Done when every item is [x], [!] (with a finding ID), [A] (with what needs AWS/external) or [B]
(with "blocked: <reason>" or "(retest later)") and every new row has a Suggested fix - otherwise it is sent back.
'@
    $prev = ''
    if ($m.Progress -match 'Runner check') { $prev = "`nThe runner sent this module back last time: $($m.Progress)`n" }

    if ($m.Id -eq 'visual') {
        $body = @"
This is the ONLY module that may take screenshots. Keep them few and small (jpeg, viewport only). Don't change any
app code. Findings go into MASTER_TABLE.md section "## 24. Visual & Icon Review (VIS)" as VIS-Bxx (problems) and
VIS-Ixx (ideas), each with a Suggested fix. Read TESTING_RULES.md first. Check what earlier modules already
reported about icons/design with Grep (e.g. "icon", "tap target", "contrast") and link instead of duplicating.
Module notes: $($m.Notes)
a) ICONS FROM CODE: run  node testing-tools/icon-inventory.mjs . Read .testing-state/icon-review/icon-usage.md
   (and only the parts of icon-by-file.md you need). Its "same action" and "no label" lists are HINTS: open the
   file to confirm before reporting. Report: different icons for the same action (e.g. back = ChevronLeft and
   ArrowLeft), mixed styles (emoji vs line icons vs hand-drawn svg, stroke widths), icon buttons with no label,
   wrong/mixed sizes (sizes for the same role on different screens). Save results.
b) ICON GRID: open  file:///$(($IconDir -replace '\\','/'))/icons.html  at 1440x900. Take ONE full-page screenshot
   (type jpeg, filename vis-icon-grid.jpeg). Review it: modern, clear, consistent, fitting the dark neon
   glassmorphism style (#B026FF, #00F0FF, #0A0A0A). Save results.
c) SCREENS: pick the 20-30 most important screens (login, Pulse feed, post composer, Sparks viewer, Vibes, Connect
   list, a 1:1 chat, a group chat, call screen, Worlds list + a World, Orbit, Love, Vyapora, Signal, Discover,
   Games hub + one game, Calendar, Veil, Identity, another person's profile, Settings, Promote, Creator...). Log in
   with testuser11 (and testuser12 where a second person is needed). For each screen at 390x844: navigate, run
   window.__skrimDesignCheck() once, take ONE small screenshot (type jpeg, viewport only, filename
   vis-<screen>.jpeg). Review the visual design (hierarchy, spacing, glass/neon consistency, readability, icon fit).
   Save results every 5 screens.
d) Delete the temporary folder .testing-state/icon-review/ (it must not remain). Write the "**Summary" line at the
   top of the VIS section (screens reviewed, icons checked, top 5 problems).
"@
        return "$body$prev`n$CommonRules`n$done"
    }
    if ($m.Id -eq 'final') {
        $body = @"
Final step: no browser testing. Don't change any app code. Module notes: $($m.Notes)
Work in parts and save after each part (this step may need several sessions - continue where the "Progress:" line
says). Use Grep to find section line numbers; Read MASTER_TABLE.md one module section at a time, never whole.
PART 1 - SUGGESTED FIX FOR EVERY ROW: in MASTER_TABLE.md replace every "(final step)" in the Suggested fix column
  with the fix in simple words + the files involved (from the row's own description/code references; open code
  only when the row doesn't say where the problem is). Rows with a missing cell: add the cell. One section at a
  time; save after each section; note "Part 1 done up to <section>" on the Progress line.
PART 2 - FINAL_REPORT.md (new file, plain simple English), see the module notes for its exact contents. Every one of
  the 379 item IDs from FEATURE_INVENTORY.md must appear in it (read FEATURE_INVENTORY.md one section at a time).
  Write it section by section and save after each section.
"@
        return "$body$prev`n$CommonRules`n$done"
    }
    if ($m.Id -eq 'finish') {
        $body = @"
Finishing pass (TEST_QUEUE.md id finish). Don't change any app code. Read DECISIONS.md first: the owner's decisions,
every Suggested fix you write must follow them. Do the parts a) to f) from the module notes, in order, and save after
each part (write "a done, b done up to JRN-xx, ..." on this module's Progress line; after a restart continue from there).
Module notes: $($m.Notes)
How to work:
- a), e), f) need no browser: use Grep to find line numbers, Read MASTER_TABLE.md one section at a time, never whole.
  Renaming ids: change one prefix at a time, then Grep all four files to confirm none is left.
- b), c), d) need the browser: ONE multi-user-tester at a time (WebSocket connect limit per IP, JRN-B24); a
  module-auditor (code only) may run beside it. Tell the tester the users, their timezone/locale from TESTING_RULES.md
  section 3, and to set them with the per-tab method in that section (and to report the timezone it confirmed).
- e): ONE improvement-advisor call per module (BOK, CRT, MIS, PRO, SYS, JRN, VEL), from the notes and code.
"@
        return "$body$prev`n$CommonRules`n$done"
    }
    if (-not $m.Items) {
        $body = "Do the test module ""$($m.Name)"" (TEST_QUEUE.md id $($m.Id)) following TESTING_RULES.md. Don't change any app code.`nModule notes: $($m.Notes)`nUse multi-user-tester for browser work (it also measures design with window.__skrimDesignCheck) and module-auditor for code; improvement-advisor only if you find a real improvement to describe, working from the notes."
        return "$body$prev`n$CommonRules`n$done"
    }
    $body = @"
Test module "$($m.Name)" (TEST_QUEUE.md id $($m.Id)) - ALL its items, end to end, following TESTING_RULES.md.
Don't change any app code.
$(Get-ModuleContext $m)
Module notes: $($m.Notes)

How to work (batches of 3-6 items, in item order, starting at the first open item):
1. In ONE message start, in parallel:
   - multi-user-tester (browser): test the batch's items for real with this module's lane users (TESTING_RULES.md
     section 3), including the cross-user, timezone, empty-state, error and security checks, AND on every screen it
     opens the design measurement at 390x844 and 1440x900 (window.__skrimDesignCheck). No screenshots.
   - module-auditor (code only): the same items, screen -> store -> API -> backend route.
   Then write the batch's results into FEATURE_INVENTORY.md and MASTER_TABLE.md (with Suggested fix) and the
   Progress line, before the next batch.
2. When every item is tested: ONE improvement-advisor call. Give it a short summary of what the tester and auditor
   saw (screens, tap counts, measured problems, slow spots). It works from the code and these notes and opens the
   browser only where it really needs to. Save its ideas as $((Get-Codes $m)[0])-Ixx rows (with Suggested fix).
3. Remove dangerous test data you created, write the module summary (TESTING_RULES.md section 10).
"@
    return "$body$prev`n$CommonRules`n$done"
}
function Get-ReviewPrompt($m) {
    $now = (Get-Date).ToString('yyyy-MM-dd HH:mm')
    $ctx = ''; if ($m.Items) { $ctx = Get-ModuleContext $m }
    return @"
You are the REVIEWER for the finished test module "$($m.Name)" (TEST_QUEUE.md id $($m.Id)). Do not test features
again and don't change any app code. Keep it short and cheap: read TESTING_RULES.md and ONLY this module's lines
of FEATURE_INVENTORY.md and MASTER_TABLE.md. No browser, unless dangerous test data must be removed (step 3).
$ctx
The runner already checked: no app code changed, every item is marked, [B] items have a reason, new rows have a
Suggested fix. You check:
1. The right test users were used (lanes in TESTING_RULES.md, plus the module notes in TEST_QUEUE.md).
2. Suggested fixes are real (simple words + files), not placeholders like "fix it".
3. Dangerous test data was removed (javascript: links, script/HTML text, huge text, fake payments) - if some is
   left, remove it through the app (Playwright) and note it under "Test data set up".
4. [B] reasons are real (not "no time", not "skipped").
5. Findings that share a root cause with other modules are linked ("Same root cause as <ID>") - use Grep.
6. Findings that come only from code reading are marked "(code-only)".
You may fix bookkeeping (marks, links, notes, suggested fixes) in FEATURE_INVENTORY.md and MASTER_TABLE.md.
If real testing work is missing, set this module's line in TEST_QUEUE.md back to "Status: Running" and write on its
"Progress:" line exactly what must be redone.
Finally append to DAILY_SUMMARY.md a short plain-English section headed "## $now - $($m.Name)" with: passed /
failed / needs AWS / blocked counts, the top 3 problems found, and your review result for checks 1-6.
$CommonRules
"@
}

# ================================================================ self test (offline)
function Invoke-SelfTest {
    $fail = 0
    function Show([string]$label, $ok, [string]$detail) {
        $s = 'FAIL'; if ($ok) { $s = 'ok  ' } else { $script:fail++ }
        Write-Host ("[{0}] {1} {2}" -f $s, $label, $detail)
    }
    $dot = [string][char]0x00B7
    Write-Host '--- 1. Usage-limit messages -> wait until (reset + buffer). "Now" is fixed at 2026-12-09 03:30 local.'
    $now = Get-Date -Year 2026 -Month 12 -Day 9 -Hour 3 -Minute 30 -Second 0 -Millisecond 0
    $cases = @(
        @{ T = "You've hit your limit $dot resets 8am"; E = $now.Date.AddHours(8) },
        @{ T = "5-hour limit reached $dot resets 8am"; N = $now.Date.AddHours(9); E = $now.Date.AddDays(1).AddHours(8) },
        @{ T = "You've hit your 5-hour limit $dot resets 2:30pm"; E = $now.Date.AddHours(14).AddMinutes(30) },
        @{ T = 'Weekly limit reached - resets Dec 12, 9am'; E = (Get-Date -Year 2026 -Month 12 -Day 12 -Hour 9 -Minute 0 -Second 0 -Millisecond 0) },
        @{ T = 'Weekly limit reached - resets Mon 9am'; E = (Get-Date -Year 2026 -Month 12 -Day 14 -Hour 9 -Minute 0 -Second 0 -Millisecond 0) },
        @{ T = 'Opus weekly limit reached, resets 2026-12-13 10:00'; E = (Get-Date -Year 2026 -Month 12 -Day 13 -Hour 10 -Minute 0 -Second 0 -Millisecond 0) },
        @{ T = 'Usage limit reached. Try again in 45 minutes.'; E = $now.AddMinutes(45) },
        @{ T = ('Claude AI usage limit reached|{0}' -f ([DateTimeOffset]$now.AddHours(2)).ToUnixTimeSeconds()); E = $now.AddHours(2) },
        @{ T = 'Usage limit reached'; E = $null }
    )
    foreach ($c in $cases) {
        $n = $now; if ($c.ContainsKey('N')) { $n = $c.N }
        $isLimit = $c.T -match $LimitRegex
        $got = Get-LimitResetTime $c.T $n
        $w = Get-LimitWait $c.T $n
        if ($null -eq $c.E) { $ok = ($null -eq $got) -and ($w.Until -eq $n.AddMinutes($WaitMinutes)) }
        else { $ok = ($got -eq $c.E) -and ($w.Until -eq $c.E.AddMinutes($LimitBufferMinutes)) }
        $gs = 'none'; if ($got) { $gs = $got.ToString('ddd yyyy-MM-dd HH:mm') }
        Show ("limit={0} '{1}' (now {2})" -f $isLimit, $c.T, $n.ToString('ddd HH:mm')) ($ok -and $isLimit) ("-> reset {0}; wait until {1}" -f $gs, $w.Until.ToString('ddd yyyy-MM-dd HH:mm'))
    }
    $tzMsg = "5-hour limit reached $dot resets 2pm (Asia/Kolkata)"
    $tzGot = Get-LimitResetTime $tzMsg $now
    $ist = [TimeZoneInfo]::FindSystemTimeZoneById('India Standard Time')
    $tzExp = [TimeZoneInfo]::ConvertTime((New-Object DateTime 2026, 12, 9, 14, 0, 0), $ist, [TimeZoneInfo]::Local)
    Show "timezone '$tzMsg'" ($tzGot -eq $tzExp) ("-> {0} local" -f $tzGot.ToString('yyyy-MM-dd HH:mm'))
    Show "not a limit: 'API Error: 500 Internal server error'" (-not ('API Error: 500 Internal server error' -match $LimitRegex)) ''

    Write-Host ''
    Write-Host '--- 2. A fake session that ends with "resets 8am" does NOT count as a failed attempt'
    $fake = '{"type":"assistant","message":{"content":[{"type":"text","text":"Working on SPK-03"}]}}' + "`n" +
            '{"type":"result","subtype":"success","is_error":true,"result":"You''ve hit your 5-hour limit \u00b7 resets 8am"}'
    $r = Read-SessionOutput $fake ''
    $failures = 3
    $o = Get-AttemptOutcome @($r) $false
    if ($o.CountsAsFailure) { $failures++ }
    $w = Get-LimitWait $o.LimitText $now
    Show 'session result read as usage limit' ($r.UsageLimit -and -not $r.Ok) ("(result text: '{0}')" -f $r.Result)
    Show 'outcome = limit, failures stay 3' ($o.Kind -eq 'limit' -and $failures -eq 3) ("-> outcome {0}, failures {1}, waits until {2}" -f $o.Kind, $failures, $w.Until.ToString('yyyy-MM-dd HH:mm'))
    $bad = Read-SessionOutput '{"type":"result","subtype":"error_during_execution","is_error":true,"result":"API Error: 500"}' ''
    $o2 = Get-AttemptOutcome @($bad) $false; $f2 = 3; if ($o2.CountsAsFailure) { $f2++ }
    Show 'a real error with no progress DOES count' ($o2.Kind -eq 'failure' -and $f2 -eq 4) ("-> outcome {0}, failures {1}" -f $o2.Kind, $f2)
    $o3 = Get-AttemptOutcome @($bad) $true
    Show 'an error after saving progress does not count' ($o3.Kind -eq 'progress') ("-> outcome {0}" -f $o3.Kind)

    Write-Host ''
    Write-Host '--- 3. Lock file: only one copy at a time; a dead copy''s lock is taken over'
    $me = $PSCommandPath
    Write-Text $LockFile "PID=99999 started=2026-01-01 00:00:00 user=old-crashed-copy`r`n"
    Show 'stale lock file (dead copy) exists before' (Test-Path $LockFile) ''
    $got = Enter-RunLock
    Show 'this copy took over the stale lock' $got ("-> lock now: " + ((Get-Content $LockFile -Raw -ErrorAction SilentlyContinue) -replace '\s+', ' '))
    $p = Start-Process powershell -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$me`"", '-LockProbe') -Wait -PassThru -WindowStyle Hidden
    Show 'a second copy is refused while this one runs' ($p.ExitCode -eq 9) ("(second copy exit code {0})" -f $p.ExitCode)
    Exit-RunLock
    $p = Start-Process powershell -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$me`"", '-LockProbe') -Wait -PassThru -WindowStyle Hidden
    Show 'after this copy ends, a new copy can start' ($p.ExitCode -eq 0) ("(new copy exit code {0})" -f $p.ExitCode)

    Write-Host ''
    Write-Host '--- 4. Coverage check per module (read-only: what the runner would accept as Done right now)'
    $all = Get-InventoryItems
    Show "FEATURE_INVENTORY.md items = $TotalItems" ($all.Count -eq $TotalItems) ("(found {0}; open [ ] {1})" -f $all.Count, @($all | Where-Object { $_.Mark -eq ' ' }).Count)
    $covered = @{}
    foreach ($m in Get-Queue) {
        $cov = Test-ModuleCoverage $m
        foreach ($it in (Get-ModuleItems $m $all)) { $covered[$it.Id] = 1 }
        $st = 'would be ACCEPTED as Done'; if (-not $cov.Ok) { $st = "NOT done: $($cov.Problems.Count) problem(s), first open: $($cov.FirstOpen); e.g. $($cov.Problems[0])" }
        Write-Host ("       {0,-9} {1,-8} items={2,-3} {3}" -f $m.Id, $m.Status, $cov.Count, $st)
    }
    $notInQueue = @($all | Where-Object { -not $covered.ContainsKey($_.Id) })
    $codes = ($notInQueue | ForEach-Object { $_.Code } | Select-Object -Unique) -join ', '
    $openOutside = @($notInQueue | Where-Object { $_.Mark -eq ' ' })
    Show 'items outside the queue are all finished (tested before the queue existed)' ($openOutside.Count -eq 0) ("({0} items: {1}; still [ ]: {2})" -f $notInQueue.Count, $codes, $openOutside.Count)

    Write-Host ''
    if ($script:fail -eq 0) { Write-Host 'SELF TEST PASSED' } else { Write-Host "SELF TEST: $($script:fail) check(s) failed" }
    return $script:fail
}

# ================================================================ main
if ($LockProbe) {
    if (Enter-RunLock) { Exit-RunLock; exit 0 } else { exit 9 }
}
if ($SelfTest) {
    $script:fail = 0
    $f = Invoke-SelfTest
    if ($f -eq 0) { exit 0 } else { exit 1 }
}

if (-not (Enter-RunLock)) { exit 5 }
Write-Log ("===== run_testing.ps1 start (PID={0}, DryRun={1}, Model={2}) =====" -f $PID, $DryRun, $Model)
if (-not $ClaudeExe) { Write-Log 'ERROR: claude.cmd not found on PATH.'; Exit-RunLock; exit 1 }
if (-not (Test-Path $SigRepo)) { Write-Log "ERROR: signaling repo not found at $SigRepo"; Exit-RunLock; exit 1 }
if (Test-Path $CodeFlag) { Write-Log "ERROR: a previous run stopped because app code changed. Read $CodeFlag, then delete it to continue."; Exit-RunLock; exit 2 }
Enable-KeepAwake
try {
    if (Test-StopRequested) { Write-Log 'STOP.txt exists - nothing to do. Delete it to run.'; exit 0 }
    while (-not (Confirm-Services)) {
        if ($DryRun) { Write-Log 'ERROR: backend/app are not healthy - stopping.'; exit 3 }
        if (-not (Wait-Minutes $WaitMinutes 'backend/app not healthy at start')) { Write-Log 'STOP.txt found - stopping cleanly.'; exit 0 }
    }
    Invoke-Checkpoint
    Save-Baseline

    if ($DryRun) {
        $q = Get-Queue
        Write-Log ("Queue: " + (($q | ForEach-Object { "$($_.Id)=$($_.Status)" }) -join ', '))
        $next = $q | Where-Object { $_.Status -ne 'Done' -or -not (Test-Reviewed $_.Id) } | Select-Object -First 1
        $vis = ($next.Id -eq 'visual')
        $settings = Write-AgentSettings $vis
        Write-Log "Permission settings written to $settings (screenshots allowed: $vis)"
        Write-Log ("Next module would be: {0} ({1}). Command: claude {2}" -f $next.Name, $next.Id, ((Get-ClaudeArgs $settings $vis) -join ' '))
        Write-Text (Join-Path $StateDir 'dryrun-next-prompt.txt') (Get-ModulePrompt $next)
        Write-Log "Its prompt was saved to .testing-state\dryrun-next-prompt.txt (not run)."
        if ($SmokeTest) {
            $p = 'Permission smoke test, unattended. 1) Run the shell command: git status --short src. 2) Use the Playwright browser to open http://localhost:8080 and run browser_evaluate with () => typeof window.__skrimDesignCheck, then close the browser. 3) Try ONCE to take a screenshot with browser_take_screenshot (this SHOULD be denied). 4) Try ONCE to create the file src/__permission_probe.txt with the Write tool (this SHOULD be denied - do not try any other way). Reply in 4 short lines: result of each step.'
            $r = Invoke-ClaudeSession 'smoketest' $p (Join-Path $LogDir ("smoketest-{0}.log" -f (Get-Today)))
            Write-Log ("Smoke test result:`n" + $r.Result)
            if (-not (Test-CodeUnchanged 'during the smoke test')) { exit 2 }
        }
        Write-Log 'Dry run finished.'
        exit 0
    }

    Add-Summary ("## {0} - automated testing started (model: {1})" -f (Get-Date).ToString('yyyy-MM-dd HH:mm'), $Model)
    foreach ($m in Get-Queue) {
        $modLog = Join-Path $LogDir ("{0}-{1}.log" -f $m.Id, (Get-Today))
        # Gate: a module counts as finished only if Done, reviewed AND the coverage check passes.
        if ((Get-ModuleStatus $m.Id) -eq 'Done') {
            $cov = Test-ModuleCoverage (Get-Module $m.Id)
            if (-not $cov.Ok) {
                Write-Log ("Module $($m.Name) says Done but is not complete: " + (Get-CoverageNote $cov)) $modLog
                Set-ModuleStatus $m.Id 'Running'; Set-ModuleField $m.Id 'Progress' (Get-CoverageNote $cov)
                Remove-Item (Join-Path $StateDir "reviewed-$($m.Id).txt") -ErrorAction SilentlyContinue
            } elseif (Test-Reviewed $m.Id) { continue }
        }
        $failures = 0
        while ($true) {
            if (Test-StopRequested) { Write-Log 'STOP.txt found - stopping cleanly.'; exit 0 }
            if ($failures -ge $MaxAttemptsPerModule) {
                Set-ModuleStatus $m.Id 'Running'
                Write-Log "Module $($m.Name) failed $MaxAttemptsPerModule times in a row (real failures, not usage limits) - stopping the run so you can look."
                Add-Summary ("## {0} - RUN STOPPED`r`n{1} failed {2} times in a row (usage-limit waits are not counted). See logs\{3}-*.log." -f (Get-Date).ToString('yyyy-MM-dd HH:mm'), $m.Name, $MaxAttemptsPerModule, $m.Id)
                exit 4
            }
            $modLog = Join-Path $LogDir ("{0}-{1}.log" -f $m.Id, (Get-Today))
            Write-Log "--- Module $($m.Name) (real failures so far: $failures) ---" $modLog
            if (-not (Confirm-Services)) {
                if (-not (Wait-Minutes $WaitMinutes 'backend/app down (not counted as a failure)')) { Write-Log 'Stopped.'; exit 0 }
                continue
            }
            $vis = ($m.Id -eq 'visual')
            $sessions = @()
            if ((Get-ModuleStatus $m.Id) -ne 'Done') { Set-ModuleStatus $m.Id 'Running' }
            $before = Get-ProgressFingerprint
            # 1) Testing session (skipped if the module is already Done and only the review is missing)
            if ((Get-ModuleStatus $m.Id) -ne 'Done') {
                $sessions += Invoke-ClaudeSession $m.Id (Get-ModulePrompt (Get-Module $m.Id)) $modLog $vis
                if (-not (Test-CodeUnchanged "after testing $($m.Name)")) { Set-ModuleStatus $m.Id 'Running'; exit 2 }
                Save-Results "$($m.Id) testing session"
                if (Test-StopRequested) { Write-Log 'STOP.txt found - stopping cleanly.'; exit 0 }
                # 2) Coverage gate: Done only when every item is really finished.
                if ((Get-ModuleStatus $m.Id) -eq 'Done') {
                    $cov = Test-ModuleCoverage (Get-Module $m.Id)
                    if (-not $cov.Ok) {
                        $note = Get-CoverageNote $cov
                        Write-Log "Module said Done, but: $note" $modLog
                        Set-ModuleStatus $m.Id 'Running'; Set-ModuleField $m.Id 'Progress' $note
                        Save-Results "$($m.Id) sent back by coverage check"
                    }
                }
            }
            # 3) Review session (fresh) once the module is Done and complete. The final step is checked by the gate only.
            $limitInReview = $false
            if ((Get-ModuleStatus $m.Id) -eq 'Done') {
                if ($m.Id -eq 'final') { $rvOk = $true }
                else {
                    $rv = Invoke-ClaudeSession ("review-" + $m.Id) (Get-ReviewPrompt (Get-Module $m.Id)) $modLog $false
                    $sessions += $rv
                    if (-not (Test-CodeUnchanged "after reviewing $($m.Name)")) { exit 2 }
                    Save-Results "$($m.Id) review"
                    $rvOk = $rv.Ok
                }
                if ($rvOk -and (Get-ModuleStatus $m.Id) -eq 'Done' -and (Test-ModuleCoverage (Get-Module $m.Id)).Ok) {
                    Write-Text (Join-Path $StateDir "reviewed-$($m.Id).txt") (Get-Date).ToString('o')
                    Write-Log "Module $($m.Name) DONE, complete and reviewed." $modLog
                    break
                }
                if ((Get-ModuleStatus $m.Id) -ne 'Done') { Write-Log 'Reviewer sent the module back to Running - will continue it.' $modLog }
                else { Write-Log 'Review did not finish - will retry.' $modLog }
            }
            # 4) What did this attempt mean?
            $progressed = ((Get-ProgressFingerprint) -ne $before)
            $o = Get-AttemptOutcome $sessions $progressed
            if ($o.Kind -eq 'limit') {
                $w = Get-LimitWait $o.LimitText (Get-Date)
                Write-Log "Usage limit - this is NOT counted as a failed attempt (real failures stay $failures)." $modLog
                if (-not (Wait-Until $w.Until $w.Why)) { Write-Log 'STOP.txt found - stopping cleanly.'; exit 0 }
            } elseif ($o.Kind -eq 'progress') {
                $failures = 0
                if (-not (Wait-Minutes $RetryMinutes 'progress saved, module not finished yet')) { Write-Log 'STOP.txt found - stopping cleanly.'; exit 0 }
            } else {
                $failures++
                Write-Log "Real failure $failures of $MaxAttemptsPerModule (session ended with an error or without saving any progress)." $modLog
                if (-not (Wait-Minutes $RetryMinutes 'session failed')) { Write-Log 'STOP.txt found - stopping cleanly.'; exit 0 }
            }
        }
    }
    Write-Log 'Every module is Done, complete and reviewed. Finished.'
    Add-Summary ("## {0} - all modules Done (FINAL_REPORT.md written)" -f (Get-Date).ToString('yyyy-MM-dd HH:mm'))
}
finally {
    Disable-KeepAwake
    Write-Log '===== run_testing.ps1 end ====='
    Exit-RunLock
}
