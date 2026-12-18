# How to run the automated testing

`run_testing.ps1` tests the modules in `TEST_QUEUE.md` one by one, with no
one at the keyboard, until everything is Done: all 379 items, the Visual &
Icon Review, `FINAL_REPORT.md`, and the Finishing pass (table clean-up, journey
and timezone re-checks; see `TEST_QUEUE.md` module 24). Owner decisions that
every fix must follow are in `DECISIONS.md`. Each module gets a fresh Claude Code
session (Sonnet), then a short fresh session that reviews the work.

## Before you start (once)
1. Plug the laptop in. In Windows **Settings → System → Power → Lid close
   action**, choose **Do nothing** (when plugged in). The script keeps
   Windows awake, but closing the lid can still put it to sleep.
2. Docker Desktop installed (the script starts it, and the backend + app).
3. Logged in to Claude Code (run `claude` once).

## Start
It starts **by itself when you log in to Windows** (Task Scheduler task
"SkrimChat Automated Testing", see below). To start it by hand, open
PowerShell in this folder
(`C:\Users\Hp\Downloads\dockerskrim\srkskrimv15-main-merged`) and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\run_testing.ps1
```

Only ONE copy can run at a time. A second copy (by hand or by the task)
says "Another copy of run_testing.ps1 is already running" and exits.
The lock is `.testing-state\run.lock`; it frees itself when the running copy
ends or crashes (it is an open file handle, not just a file), so a leftover
lock file never blocks a new start.

Other ways to run it:
```powershell
.\run_testing.ps1 -DryRun              # health check + git checkpoint + show the next module, runs nothing
.\run_testing.ps1 -DryRun -SmokeTest   # + one tiny Claude session (no Yes/No prompts, screenshots refused)
.\run_testing.ps1 -SelfTest            # offline: usage-limit reader, attempt counting, lock, coverage check
```

## Run 2 (testing everything again after the fixes)
The tracking files were reset on 2026-12-18: every module in `TEST_QUEUE.md` is
Pending again and all 379 items are `[ ]`. Run 1's results are kept in
`qa-archive/2026-12-run1/`. What is new in run 2:
- Three modules were added at the top: **Terms & Login**, **Identity** and
  **Settings** (run 1 tested them before the queue existed).
- Each module section in `FEATURE_INVENTORY.md` ends with **"Built improvements
  (CODE) - test these too"**: the 202 improvement ideas that were built in the 11
  rounds (IDs like `CON-I01`, `PUL-P-I04`). The runner doesn't count them (the total
  stays 379); the module and its review check them. The 31 ideas that were held
  back are listed at the top of `FEATURE_INVENTORY.md` and are NOT tested.

Before starting run 2 on the PC (once):
1. Both repos must be on the newest `main`, side by side, with these folder names:
   `srkskrimv15-main-merged` (this app repo) and
   `skrimchat-signaling-phase6-production-hardening` (the backend repo).
2. Copy `.env.livekit.local` into the backend folder (it is not in git).
3. Rebuild once so the new code is used (the runner itself does not rebuild).
   In the backend folder:
   `docker compose -f docker-compose.local.yml up -d --build`
   (this also runs the new database migrations).
4. Delete `STOP.txt` if it exists, then start as above (`-DryRun` first is fine).

## Auto-start at login (Task Scheduler)
`setup_autostart.ps1` created the task **"SkrimChat Automated Testing"**. One
minute after you log in it runs `autostart_testing.ps1`, which starts Docker
Desktop, waits until Docker is ready (up to 15 min), then runs
`run_testing.ps1` in a minimized window. It does nothing if `STOP.txt` exists.
Log: `logs\autostart-<date>.log`.

| To… | Run (in this folder) |
|---|---|
| **Turn auto-start off for good** | `powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1 -Remove` |
| Pause it (keep the task) | `powershell -ExecutionPolicy Bypass -File .\setup_autostart.ps1 -Disable` |
| Turn it back on | `… .\setup_autostart.ps1 -Enable` (or run it with no option to re-create it) |
| See if it exists / is on | `… .\setup_autostart.ps1 -Status` |

Or by mouse: Start → **Task Scheduler** → Task Scheduler Library → right-click
"SkrimChat Automated Testing" → **Disable** or **Delete**.

## Stop
- **Nicely:** create an empty file `STOP.txt` in this folder
  (`New-Item STOP.txt`). The script stops within about a minute (also during
  a long usage-limit wait), and the auto-start does nothing while it exists.
- **Right now:** press `Ctrl+C` in the window (or close it), then create
  `STOP.txt` too.
- **To start again:** delete `STOP.txt` and run the start command (or log in
  again). Nothing starts over.

## Check progress
- `TEST_QUEUE.md` — which modules are Pending / Running / Done, and the
  `Progress:` line of each.
- `DAILY_SUMMARY.md` — short plain-English summary after each module.
- `FEATURE_INVENTORY.md` / `MASTER_TABLE.md` — item marks and findings
  (with a "Suggested fix" column). `FINAL_REPORT.md` at the very end.
- `.testing-state\waiting-until.txt` — when it's waiting for a usage limit,
  until when and why.
- `logs\run-<date>.log` — what the script did (easy to read).
- `logs\<module>-<date>.log` — the full Claude session output (long).
- `git log` — the result files are committed after every session
  ("testing progress: …"), so nothing finished is ever lost.

## What happens on its own
- **Usage limit (5-hour or weekly):** NOT counted as a failure. The script
  reads the reset time from the message ("resets 8am", "resets Mon 9am",
  "resets Dec 12, 9am", "resets 3pm (Asia/Kolkata)", "try again in 45
  minutes"…) and waits until then **+ 5 minutes**. If the message has no
  time, it waits 30 minutes. Then it continues the same module.
- **Module says Done but isn't:** the script checks FEATURE_INVENTORY.md
  itself. Every item of the module must be `[x]`, `[!]` (with a finding ID),
  `[A]` (with what needs AWS) or `[B]` (with "blocked: …" or "(retest
  later)"), and every new row needs a Suggested fix. If not, the module goes
  back to Running, the reason is written on its `Progress:` line, and the next
  session continues from the first `[ ]` item.
- **Session ended (no limit), module not finished:** waits 2 minutes and
  continues. If the session saved progress, that's fine; only a session that
  errors or saves nothing counts as a **real failure**.
- **20 real failures in a row** on one module: the run stops so you can look.
- **Backend or app down:** starts them with `docker-compose.local.yml` and
  waits until healthy (never counted as a failure).
- **A session runs more than 6 hours:** it is stopped and retried.
- **Helper agents** run in the foreground (up to 3 at once). If one is still
  stopped early, the log says `WARNING: … subagent(s) were stopped` and those
  items stay `[ ]`.

## How usage is kept low
- **No screenshots** (except the Visual & Icon Review module): the screenshot
  tool is switched off and no images are returned. Design is measured with
  `window.__skrimDesignCheck()` (`testing-tools/design-check.js`, added to
  every page by Playwright's `--init-script`): tap sizes, labels, overlap,
  cut-off text, contrast from computed styles, icon sizes.
- Each session reads only its module's lines of FEATURE_INVENTORY.md and
  MASTER_TABLE.md (the script puts the line numbers and the open item IDs in
  the prompt) and uses Grep for duplicates.
- Each screen is visited once: the multi-user-tester tests and measures in
  the same pass (no separate ui-reviewer pass); the improvement-advisor works
  from the notes. Agent reports are short.

## If something goes wrong
| You see | What to do |
|---|---|
| `RUN STOPPED — App code changed` in DAILY_SUMMARY.md | A session changed app code (not allowed). Nothing was undone. Open `.testing-state\CODE_CHANGED.txt`, check with `git diff` (both repos), undo what you don't want, delete `CODE_CHANGED.txt`, start again. |
| `Another copy … is already running` | Fine — one copy is already working. Look for its window, or check `.testing-state\run.lock`. |
| `backend/app not healthy` | Open Docker Desktop and check the containers, or in the backend folder run `docker compose -f docker-compose.local.yml up -d`. |
| `claude.cmd not found` | Claude Code isn't installed for this user / not on PATH. Run `claude --version`. |
| Logged-out / auth errors in the module log | Run `claude` once and log in again. |
| `failed 20 times in a row` | Read the end of `logs\<module>-<date>.log`. Fix the cause (or set the module to `Done` by hand to skip it — the coverage check will still send it back if items are `[ ]`), then start again. |
| Script says `STOP.txt exists` | Delete `STOP.txt`. |
| Want to redo a module | Set its line in TEST_QUEUE.md to `Status: Pending` and delete `.testing-state\reviewed-<id>.txt`. |

## Settings you can change
```powershell
.\run_testing.ps1 -WaitMinutes 30 -LimitBufferMinutes 5 -RetryMinutes 2 -MaxAttemptsPerModule 20 -SessionTimeoutHours 6 -Model sonnet
```

## Permissions (what the sessions may do)
Sessions run in Claude Code's **auto mode**; anything that would need a
Yes/No is refused automatically (`--permission-prompts none`).
`.testing-state\agent-settings.json` (rewritten each session):
- allows: reading files, the Playwright browser, subagents, editing the
  testing files (FEATURE_INVENTORY.md, MASTER_TABLE.md, TEST_QUEUE.md,
  DAILY_SUMMARY.md, FINAL_REPORT.md, test-screenshots), `git status/diff/log`,
  `curl`, `docker start/stop/ps/logs/exec`; in the Visual module also
  `node testing-tools/icon-inventory.mjs` and deleting its temporary folder;
- refuses: screenshots (except the Visual module), editing `src/`, `public/`,
  configs, scripts, `testing-tools/`, anything in the backend repo,
  `git commit/push/reset/checkout/stash/clean`, `docker compose down`,
  deleting volumes.

The script also compares both repos after every session and stops the whole
run if any app code changed.
