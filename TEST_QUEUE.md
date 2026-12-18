# SkrimChat — Test Queue

`run_testing.ps1` works through this list from top to bottom.
Status values: **Pending** → **Running** → **Done**.

Rules for the testing session that works on a module:
- Set your module to **Done** only when EVERY item of it is finished
  (marked `[x]`, `[!]`, `[A]` or `[B]` with a reason in FEATURE_INVENTORY.md)
  and the module summary is written in MASTER_TABLE.md.
- If you run out of time/usage, leave it **Running**. The next session
  continues from the first item that is still `[ ]` — never start over.
- Only change the `Status:` line of your own module (and its `Progress:` line).
- Do not edit the module names, the `<!-- id -->` markers or the `Items:` lines.
- `Items:` = the FEATURE_INVENTORY.md items this module covers. The runner
  checks them itself: a module is only accepted as **Done** when every one of
  its items is `[x]`, `[!]` (with a finding ID), `[A]` (with what needs
  AWS/external) or `[B]` (with "blocked: <reason>" or "(retest later)"), and
  every new MASTER_TABLE.md row has a Suggested fix. Otherwise it is set back
  to **Running** and the next session continues from the first `[ ]` item
  (the reason is written on the `Progress:` line).
- No screenshots, except in module 22 (Visual & Icon Review).
- Run 2 (reset 2026-12-18): every module starts again from Pending. Run 1's queue,
  results and screenshots are kept in `qa-archive/2026-12-run1/`. Each module also tests the
  "Built improvements" items at the end of its FEATURE_INVENTORY.md section (IDs like
  `CON-I01`); the runner doesn't count them, so the module checks them itself.

---

## 1. Terms & Login <!-- id: trm -->
Items: TRM
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (TRM) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (TRM-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 1 (TRM). Sign-up, email code, password and passkey screens need real AWS Cognito:
  check the screens and messages locally, mark the real sign-in parts `[A]`.

## 2. Identity <!-- id: idn -->
Items: IDN
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (IDN) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (IDN-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 2 (IDN). Photo and cover uploads need S3 (`[A]`); everything else works locally.
- Cross-checks for the module: empty state with a new user `fresh-idn`, slow network /
  backend stopped, the lane B timezones, desktop 1440x900.

## 3. Settings <!-- id: set -->
Items: SET
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (SET) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (SET-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 3 (SET). Change email, passkeys and backup codes need AWS Cognito for the real
  part (`[A]`). Devices older than 30 days can't be made locally: put that in Retest later.

## 4. Connect Part 1 <!-- id: con1 -->
Items: CON-01..CON-49
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (CON)" items at the end of the CON section of
  FEATURE_INVENTORY.md. This module tests the ones marked "(round 1)" and "(built before round 1)"
  (Connect Part 2 does the "(round 4)" ones). Same marks; none of yours may stay `[ ]`.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Covers the "Chat list" and "Inside a chat" parts of section 4 (CON).
- Mark privacy/block rows that share a root cause with rows in other modules
  (write "Same root cause as <ID>" in both rows).

## 5. Connect Part 2 <!-- id: con2 -->
Items: CON-50..CON-64
Status: Pending
Progress: not started (run 2)
Notes:
- Also test the "(round 4)" items under "Built improvements (CON)" at the end of the CON
  section of FEATURE_INVENTORY.md (chats and groups), and any CON or CON-I item Part 1 left `[ ]`.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Covers the "Groups" part of section 4 (CON).

## 6. Calls & Live <!-- id: call -->
Items: CALL
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (CALL) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (CALL-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 5 (CALL). LiveKit runs LOCALLY (Docker `livekit` service, needs the file
  `.env.livekit.local` in the backend folder) and the test browser has a fake camera + mic, so
  calls are NOT `[A]` — test them for real with two users. In run 1 a 1:1 video call rang with
  testuser1 -> testuser2 and "Answer" connected audio + video both ways.
- 1:1 calls stay peer-to-peer (mesh) up to 8 people; LiveKit is used for bigger group calls
  and live streams. Production TURN server and "LiveKit from 3-4 people" are owner decisions
  (DECISIONS.md / held improvement CALL-I01) - don't report them.
- Run 1 found "a second call within an hour never rings" (CALL-B01, stale seq). First try
  without any clean-up. If a call does not ring, record it ("Seen in run 1 as CALL-B01"), then
  as allowed test-data setup clear the local seq counters and go on:
  `docker exec skrimchat-signaling-phase6-production-hardening-redis-1 sh -c "redis-cli --scan --pattern 'seq:local-testuser*' | xargs -r redis-cli del"`

## 7. Pulse <!-- id: pul -->
Items: PUL
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (PUL) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (PUL-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done. (IDs PUL-Ixx and PUL-P-Ixx)
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 6 (PUL).

## 8. Spark <!-- id: spk -->
Items: SPK
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (SPK) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (SPK-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 7 (SPK). 24-hour expiry checks go to "Retest later" unless done with allowed
  test-data setup.

## 9. Vibes <!-- id: vib -->
Items: VIB
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (VIB) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (VIB-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 8 (VIB).

## 10. Discover <!-- id: dis -->
Items: DIS
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (DIS) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (DIS-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 9 (DIS).

## 11. Orbit + Love <!-- id: orb -->
Items: ORB
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (ORB) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (ORB-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 10 (ORB) incl. Love mode.
- Do NOT use testuser6 (it has a date of birth set).

## 12. Worlds <!-- id: wld -->
Items: WLD
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (WLD) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (WLD-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 11 (WLD). WLD-10 voice rooms use the LOCAL LiveKit server - test them for real
  (not `[A]`). Worked in run 1 in World "LiveKit Voice Test" (`/world/lk-voice-test`, owner
  testuser1, member testuser2): "+ Start a Room" -> Campfire -> "Light the Campfire" (host),
  then "Join Voice Room" -> "Join Room" (listener). Non-member testuser3 must be refused.
- Paid Worlds need Razorpay for real payments (`[A]`).

## 13. Vyapora <!-- id: vya -->
Items: VYA
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (VYA) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (VYA-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 12 (VYA). Listing photos need S3 (`[A]`).

## 14. Signal <!-- id: sig -->
Items: SIG
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (SIG) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (SIG-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 13 (SIG). Phone push needs Web Push keys (`[A]`).

## 15. Calendar <!-- id: cal -->
Items: CAL
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (CAL) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (CAL-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 14 (CAL). Festival dates in `public/festivals-<year>.json` still wait on the owner's
  check: report wrong dates as findings, don't fix them.

## 16. Veil <!-- id: vel -->
Items: VEL
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (VEL) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (VEL-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 15 (VEL).

## 17. Games <!-- id: gam -->
Items: GAM
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (GAM) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (GAM-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Section 16 (GAM).

## 18. Coins + Daily Missions + Creator + Promote + Books <!-- id: coi -->
Items: COI, MIS, CRT, PRO, BOK
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (COI) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (COI-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Sections 17-21 (COI, MIS, CRT, PRO, BOK). Real payments need Razorpay - mark `[A]`.
  Remove any fake payments/test coins you created.

## 19. Admin + Backend & system <!-- id: adm -->
Items: ADM, SYS
Status: Pending
Progress: not started (run 2)
Notes:
- FIRST read the "Built improvements (ADM) — test these too" items at the end of this
  module's FEATURE_INVENTORY.md section (ADM-Ixx IDs). Test them in the same batches as the
  normal items and mark them the same way. The runner does not count them, so check yourself that
  none is left `[ ]` before you set Done.
- improvement-advisor: at most 5 new ideas for this module (run 1 ideas are in the archive; don't repeat them).
- Sections 22-23 (ADM, SYS). The System health page (ADM-I) is shown only to user ids in the
  backend setting ADMIN_USER_IDS (empty = nobody). If it isn't set locally, check that
  non-admins are refused and mark the admin view `[B]` with "blocked: ADMIN_USER_IDS not set".

## 20. Retest later <!-- id: retest -->
Status: Pending
Progress: not started (run 2)
Notes:
- Work through the "Retest later" section at the bottom of MASTER_TABLE.md.
  Check only the ones whose time has come; leave the rest listed with the
  date they can be checked.

## 21. Combined journeys <!-- id: journeys -->
Status: Pending
Progress: not started (run 2)
Notes:
- Test every journey in USER_JOURNEYS.md end to end across modules, with
  several users. Mark each `- JRN-xx [ ]` line in FEATURE_INVENTORY.md section 24
  ([x], [!] -> finding ID, [A], [B] with a reason). Record findings in
  MASTER_TABLE.md section 25 (link to existing rows when it's the same root cause).
- ONLY ONE browser subagent at a time (the backend limits WebSocket connects per IP);
  a module-auditor (code only) may run beside it.
- Users testuser11-15, each in its own timezone (TESTING_RULES.md section 3).

## 22. Visual & Icon Review <!-- id: visual -->
Status: Pending
Progress: not started (run 2)
Notes:
- The ONLY module allowed to take screenshots (the runner switches the
  screenshot tool on just for this module). Few and small: jpeg, viewport
  only, saved as `test-screenshots/vis-*.jpeg`.
- Findings go into MASTER_TABLE.md section "24. Visual & Icon Review (VIS)"
  as VIS-Bxx / VIS-Ixx, each with a Suggested fix. Link to earlier design
  rows (Grep "icon", "tap target", "contrast") instead of duplicating.
- Also check the look improvements built in round 5 (VIS-I01..I05 of run 1:
  one icon set `ui/icons.ts`, IconButton with labels, EmptyState screens for
  Connect / Calendar / Love, stat bar only on the main tabs and hidden on scroll,
  glass pill bottom tabs). Write the result for each in the VIS summary
  ("VIS-I01 run 1: works / problem -> VIS-Bxx").
- a) Icons from the code: run `node testing-tools/icon-inventory.mjs`
  (writes `.testing-state/icon-review/`). List every icon used per action
  and per screen. Flag: different icons for the same action, mixed styles
  (line icons vs emoji vs hand-drawn svg, stroke widths), icon buttons with
  no label, wrong or mixed sizes.
- b) Open the temporary page `.testing-state/icon-review/icons.html`
  (outside src/; every icon in a grid with its name on the app's dark neon
  background). Take ONE screenshot and review it: modern, clear,
  consistent, fitting the neon glassmorphism style.
- c) One small screenshot of each of the 20-30 most important screens
  (390x844), plus `window.__skrimDesignCheck()` once per screen; review the
  visual design. Users: testuser11 (+ testuser12 if a second person is
  needed).
- d) Delete `.testing-state/icon-review/` afterwards (the runner checks it
  is gone) and write the VIS summary.

## 23. Final report <!-- id: final -->
Status: Pending
Progress: not started (run 2)
Notes:
- No browser testing. Work in parts, save after each part; this may take
  several sessions - continue from the `Progress:` line.
- Part 1 - Suggested fix for EVERY row: in MASTER_TABLE.md replace each
  "(final step)" or empty Suggested fix with the fix in simple words + the
  files involved. Read and fill one module section at a time.
- Part 2 - create `FINAL_REPORT.md` (plain simple English) for run 2, covering all
  379 items:
  1. Per module: a table with every item - Item | Result (Pass / Fail /
     Needs AWS / Blocked) | Issue (finding IDs + one line) | Suggested fix |
     Priority (P1 now / P2 soon / P3 later).
  2. Built improvements: per module, every `-Ixx` item from the "Built
     improvements" lists in FEATURE_INVENTORY.md with its result (works / problem
     -> finding ID / needs AWS / blocked), plus VIS-I01..I05 from the VIS summary.
  3. Compared with run 1 (`qa-archive/2026-12-run1/FINAL_REPORT.md`): items that
     failed in run 1 and pass now, items that still fail ("Seen in run 1 as ..."),
     and items that passed in run 1 but fail now (new breakage).
  4. Top priorities (the 15-20 most important things to fix first).
  5. Rows grouped by shared root cause.
  6. "Needs AWS / external" list (item, what's needed: Cognito, S3,
     Rekognition, Razorpay, Giphy, Web Push...).
  7. "Retest later" results (what was checked, what is still waiting).
  8. Decisions the owner must make (every `-D` row), with the options in simple words.
  9. Totals: items per result per module, bugs by severity, built improvements
     by result - and confirm in words that the total is exactly 379 items.
- Also put a short summary + link to FINAL_REPORT.md at the top of
  MASTER_TABLE.md.
- The runner checks before accepting Done: all 379 items are marked, no
  "(final step)" or empty Suggested fix is left, and every item ID appears
  in FINAL_REPORT.md together with the number 379.

## 24. Finishing pass <!-- id: finish -->
Status: Pending
Progress: not started (run 2)
Notes:
- Owner decisions are in DECISIONS.md. Follow them in every Suggested fix you
  write; don't re-ask them.
- Don't change any app code. Work in parts a) to d), in this order; save after
  each part and write "a done, b done, ..." on the Progress line. Continue from
  there after a restart.
- a) No browser: tidy MASTER_TABLE.md - exactly one "## 4. Connect (CON)" heading,
  every row ID once (rename duplicates and fix the references).
- b) "Retest later" at the bottom of MASTER_TABLE.md: run every row whose
  "Can be checked when" time has passed now. Change the item marks in
  FEATURE_INVENTORY.md to the real result ([x], or [!] with a finding ID).
  Leave rows that are still not due listed with their date. ONLY ONE browser
  subagent at a time.
- c) Improvement ideas (improvement-advisor, from the notes and code) for the
  modules that have no I-rows of their own yet: BOK, CRT, MIS, PRO, SYS, JRN, VEL
  (at most 3 each). Save them as BOK-Ixx, CRT-Ixx, ... rows in each module's own
  MASTER_TABLE.md section, each with a Suggested fix.
- d) FINAL_REPORT.md: correct the totals after a)-c); add a section
  "## Known testing limits" (no real AWS: Cognito/S3/Rekognition/Razorpay/Web
  Push not tested; all browsers from one IP, so WebSocket connect limits; fake
  camera and mic; per-tab timezone emulation instead of real devices; anything
  else found). It must still list all 379 items and say 379.
- The runner checks before accepting Done: one "## 4. Connect (CON)"
  heading, no row ID twice in MASTER_TABLE.md, I-rows exist for BOK, CRT, MIS,
  PRO, SYS, JRN and VEL, FINAL_REPORT.md has "Known testing limits" and still
  covers all 379 items.
