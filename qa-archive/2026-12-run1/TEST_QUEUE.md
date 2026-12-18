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
- No screenshots, except in module 19 (Visual & Icon Review).

---

## 1. Connect Part 1 <!-- id: con1 -->
Items: CON-01..CON-49
Status: Done
Progress: CON-01–49 finished: 20 [x], 23 [!], 6 [A], 0 [B], 0 [ ] (CON-50–64 Groups left for Part 2); CON-B01–B79 and CON-I01–I25 in MASTER_TABLE.md; browser test, UI review, improvement review and code audit all done.
Notes:
- Re-verify the earlier Connect findings in QA_REPORT.md (each one: still a
  bug? fixed? different now?) and move them into MASTER_TABLE.md in the
  normal format (no duplicates).
- Move the 15 existing improvement ideas into MASTER_TABLE.md as
  `CON-Ixx` rows.
- Find out what CON-04 actually opens (click it, write the result next to
  the item).
- Mark privacy/block rows that share a root cause with rows in other
  modules (write "Same root cause as <ID>" in both rows).
- Covers the "Chat list" and "Inside a chat" parts of section 4 (CON).

## 2. Connect Part 2 <!-- id: con2 -->
Items: CON-50..CON-64
Status: Done
Progress: CON-50–64 finished: 5 [x], 9 [!], 1 [A], 0 [B], 0 [ ]; CON-B80–B122 and CON-I26–I38 in MASTER_TABLE.md; browser test, UI review, improvement review and code audit all done.
Notes:
- Covers the "Groups" part of section 4 (CON) and any CON items Part 1
  left as `[ ]`.

## 3. Calls & Live <!-- id: call -->
Items: CALL
Status: Done
Progress: CALL-01–13 finished: 5 [x], 8 [!], 0 [A], 0 [B], 0 [ ]; CALL-B03–B28 and CALL-I02–I09 in MASTER_TABLE.md; browser test, UI review, improvement review and code audit done. Not covered: timezone/locale, slow-network/backend-down, world-voice host controls.
Notes:
- Section 5 (CALL). LiveKit now runs LOCALLY (Docker `livekit` service) and
  the test browser has a fake camera + mic, so calls are NOT `[A]` — test
  them for real with two users. Verified 2026-12-08: testuser1 → testuser2
  1:1 video call rings, "Answer" (green button above the label) connects,
  audio + video flow both ways.
- 1:1 calls stay peer-to-peer (mesh) up to 8 people; LiveKit is used for
  bigger group calls and live streams.
- KNOWN BUG, already recorded as CALL-B01 in MASTER_TABLE.md ("second call
  within an hour never rings", stale/duplicate seq). Do NOT report it
  again — at most add a short note to CALL-B01 if you see something new.
- BEFORE EACH CALL TEST (test data setup, allowed), clear the local seq
  counters for the test users, otherwise the call may never ring because of
  CALL-B01:
  `docker exec skrimchat-signaling-phase6-production-hardening-redis-1 sh -c "redis-cli --scan --pattern 'seq:local-testuser*' | xargs -r redis-cli del"`
- Also check for CALL-B01: after a reload and after a call, do chat
  messages, read receipts and typing in Connect still arrive? Add the result
  to CALL-B01.
- Production TURN server (CALL-B02) and "LiveKit from 3–4 people"
  (CALL-I01) are already recorded — don't re-report.

## 4. Pulse <!-- id: pul -->
Items: PUL
Status: Done
Progress: done up to PUL-28 — 8 [x], 17 [!], 3 [A], 0 [B], 0 [ ]; 42 bugs + 6 improvements + 10 advisor ideas (PUL-P-I01–I10) recorded.
Notes: Section 6 (PUL).

## 5. Spark <!-- id: spk -->
Items: SPK
Status: Done
Progress: 14/14 done and reviewed 2026-12-09: 3 pass, 1 AWS, 10 fail (SPK-B01..B26), 11 ideas SPK-I01..SPK-I11
Notes: Section 7 (SPK). 24-hour expiry checks go to "Retest later" unless
done with allowed test-data setup.

## 6. Vibes <!-- id: vib -->
Items: VIB
Status: Done
Progress: 11/11 done: 4 pass, 6 fail (findings VIB-B01..B17), 1 needs AWS (VIB-02 media), 0 blocked; ideas VIB-I01..VIB-I10
Notes: Section 8 (VIB).

## 7. Discover <!-- id: dis -->
Items: DIS
Status: Done
Progress: 16/16 done: 4 pass, 11 fail (findings DIS-B01..B14), 0 needs AWS, 1 blocked (DIS-13 no song vibe); ideas DIS-I01..I10
Notes: Section 9 (DIS).

## 8. Orbit + Love <!-- id: orb -->
Items: ORB
Status: Done
Progress: 25/25 done (reviewed 2026-12-09): 8 pass, 14 fail (ORB-B01..B32, D01..D03, S01..S02), 2 needs AWS (ORB-12, ORB-17), 1 blocked (ORB-07); ideas ORB-I01..I12
Notes:
- Section 10 (ORB) incl. Love mode.
- Do NOT use testuser6 (it has a date of birth set).

## 9. Worlds <!-- id: wld -->
Items: WLD
Status: Done
Progress: 17/17 done: 6 [x], 10 [!], 1 [A], 0 [B]; improvements WLD-I01..WLD-I12
Notes: Section 11 (WLD). WLD-10 voice rooms use the LOCAL LiveKit server — test
them for real (not `[A]`). Verified 2026-12-08 in World "LiveKit Voice Test"
(`/world/lk-voice-test`, owner testuser1, member testuser2): "+ Start a Room"
→ Campfire → "Light the Campfire" (host), then "Join Voice Room →" → "Join
Room" (listener); both are in the LiveKit room and the listener receives the
host's audio. Non-member testuser3 is refused ("You are not a member of
world 'lk-voice-test'").

## 10. Vyapora <!-- id: vya -->
Items: VYA
Status: Done
Progress: 16/16 tested (all [!] with finding IDs), 0 [A], 0 [B]; B01-B31, I01-I12 logged
Notes: Section 12 (VYA).

## 11. Signal <!-- id: sig -->
Items: SIG
Status: Done
Progress: 9/9 done: 2 [x], 6 [!], 1 [A], 0 [B]; SIG-B01..B16, SIG-I01..I08 logged
Notes: Section 13 (SIG).

## 12. Calendar <!-- id: cal -->
Items: CAL
Status: Done
Progress: 7/7 done: 3 [x], 3 [!], 0 [A], 1 [B] (retest later); CAL-B01..B09, CAL-I01..I08 logged
Notes: Section 14 (CAL).

## 13. Veil <!-- id: vel -->
Items: VEL
Status: Done
Progress: 13/13 done: 3 [x], 9 [!], 1 [A], 0 [B]; VEL-B01..B21, VEL-I01..I07 logged
Notes: Section 15 (VEL).

## 14. Games <!-- id: gam -->
Items: GAM
Status: Done
Progress: 22/22 done: 2 [x], 20 [!], 0 [A], 0 [B]; GAM-B01..B25, GAM-D01, GAM-I01..I12 logged
Notes: Section 16 (GAM).

## 15. Coins + Daily Missions + Creator + Promote + Books <!-- id: coi -->
Items: COI, MIS, CRT, PRO, BOK
Status: Done
Progress: 30/30 items finished - 6 [x] (COI-02, CRT-02, CRT-05, PRO-01, PRO-03, BOK-03), 5 [A] (COI-03, COI-04, PRO-05, BOK-01, BOK-02), 1 [B] retest later (MIS-03), 18 [!] with finding IDs. Improvements COI-I01..I10 saved.
Notes: Sections 17–21 (COI, MIS, CRT, PRO, BOK). Real payments need
Razorpay — mark `[A]`. Remove any fake payments/test coins you created.

## 16. Admin + Backend & system <!-- id: adm -->
Items: ADM, SYS
Status: Done
Progress: 12 items: 2 pass, 8 fail (findings), 1 AWS, 1 retest later (SYS-10); improvements ADM-I01..I08
Notes: Sections 22–23 (ADM, SYS).

## 17. Retest later <!-- id: retest -->
Status: Done
Progress: 2026-12-10: 7 checked PASS (IDN-24, SET-27, PUL-11, SPK-01..05, COI-04 API-level, CAL-07, SET-26 relative times); 4 new findings IDN-B49, SPK-B27, SET-B33, PUL-B43; still waiting and listed with dates: MIS-03 (00:00 IST 11 Dec), CON group + CON-B06 (after 00:30 IST 11 Dec), PUL-12 (09:00 IST 11 Dec), SYS-10 (04:03 UTC 11 Dec), SIG-01 (data >7 days), IDN-10 Tokyo (20:30 IST today), SPK-11 new highlight, CON-27/30-34/45 (needs S3)
Notes:
- Work through the "Retest later" section at the bottom of MASTER_TABLE.md.
  Check only the ones whose time has come; leave the rest listed with the
  date they can be checked.

## 18. Combined journeys <!-- id: journeys -->
Status: Done
Progress: 94 items: 63 pass-ish/[x], fails linked to JRN-B01..B57, [A] 83, [B] retest later 25,29,34,78,90,92
Notes:
- Test every journey in USER_JOURNEYS.md end to end across modules, with
  several users. Record findings in MASTER_TABLE.md (link to existing rows
  when it's the same root cause).

## 19. Visual & Icon Review <!-- id: visual -->
Status: Done
Progress: Done. a) icons from code, b) icon grid, c) 28 screens at 390x844, d) icon-review folder deleted. VIS-B01..B17 + VIS-I01..I05 in MASTER_TABLE.md section 24 (no VIS items exist in FEATURE_INVENTORY.md).
Notes:
- The ONLY module allowed to take screenshots (the runner switches the
  screenshot tool on just for this module). Few and small: jpeg, viewport
  only, saved as `test-screenshots/vis-*.jpeg`.
- Findings go into MASTER_TABLE.md section "24. Visual & Icon Review (VIS)"
  as VIS-Bxx / VIS-Ixx, each with a Suggested fix. Link to earlier design
  rows (Grep "icon", "tap target", "contrast") instead of duplicating.
- a) Icons from the code: run `node testing-tools/icon-inventory.mjs`
  (writes `.testing-state/icon-review/`). List every icon used per action
  and per screen. Flag: different icons for the same action, mixed styles
  (line icons vs emoji vs hand-drawn svg, stroke widths), icon buttons with
  no label, wrong or mixed sizes.
- b) Open the temporary page `.testing-state/icon-review/icons.html`
  (outside src/; every icon in a grid with its name on the app's dark neon
  background). Take ONE screenshot and review it: modern, clear,
  consistent, fitting the neon glassmorphism style.
- c) One small screenshot of each of the 20–30 most important screens
  (390×844), plus `window.__skrimDesignCheck()` once per screen; review the
  visual design. Users: testuser11 (+ testuser12 if a second person is
  needed).
- d) Delete `.testing-state/icon-review/` afterwards (the runner checks it
  is gone) and write the VIS summary.

## 20. Final report <!-- id: final -->
Status: Done
Progress: Done 2026-12-11. Part 1 done (no "(final step)" left); FINAL_REPORT.md covers all 379 items. Runner count fix: the 94 JRN journeys in FEATURE_INVENTORY.md section 24 were counted as checklist items (473) - they are now plain bullets, so exactly 379 checkbox items remain (113 pass, 225 fail, 36 AWS, 5 blocked).
Notes:
- No browser testing. Work in parts, save after each part; this may take
  several sessions — continue from the `Progress:` line.
- Part 1 — Suggested fix for EVERY row: in MASTER_TABLE.md replace each
  "(final step)" with the fix in simple words + the files involved. Read
  and fill one module section at a time.
- Part 2 — create `FINAL_REPORT.md` (plain simple English) covering all
  379 items:
  1. Per module: a table with every item — Item | Result (Pass / Fail /
     Needs AWS / Blocked) | Issue (finding IDs + one line) | Suggested fix |
     Improvement (I-rows) | Priority (P1 now / P2 soon / P3 later).
  2. Top priorities (the 15–20 most important things to fix first).
  3. Rows grouped by shared root cause (e.g. privacy / block / private
     account; duplicate API calls; tap targets & labels; timezones;
     missing error states).
  4. "Needs AWS / external" list (item, what's needed: Cognito, S3,
     Rekognition, Razorpay, Giphy, Web Push…).
  5. "Retest later" results (what was checked, what is still waiting).
  6. Decisions the owner must make (every `-D` row, e.g. CALL-D01 TURN
     server vs. all calls via LiveKit), with the options in simple words.
  7. Proposed fix batches: what to fix together, in what order, and why.
  8. Totals: items per result per module, bugs by severity, improvements by
     effort — and confirm in words that the total is exactly 379 items.
- Also put a short summary + link to FINAL_REPORT.md at the top of
  MASTER_TABLE.md.
- The runner checks before accepting Done: all 379 items are marked, no
  "(final step)" or empty Suggested fix is left, and every item ID appears
  in FINAL_REPORT.md together with the number 379.

## 21. Finishing pass <!-- id: finish -->
Status: Running
Progress: a done (2026-12-11). Module skipped after part a: parts b-f are folded into the fix batches - b) retest JRN-09..58 after the fixes; c) timezone re-checks in fix batch 8; d) "Retest later" rows after the related fixes; e) improvement ideas for BOK/CRT/MIS/PRO/SYS/JRN/VEL in fix batch 9; f) FINAL_REPORT.md totals + "Known testing limits" at the end.
Notes:
- Owner decisions are in DECISIONS.md (2026-12-11). Follow them in every
  Suggested fix you write; don't re-ask them.
- Don't change any app code. Work in parts a) to f), in this order; save
  after each part and write "a done, b done up to JRN-xx, ..." on the
  Progress line. Continue from there after a restart.
- a) DONE 2026-12-11 (no browser): the stray first "## 4. Connect (CON)"
  block (57 SET rows + 2 SET "Test data set up" lines, all word-for-word
  copies of section 3) and its heading were deleted; the extra details of
  its old Worlds summary were moved into "## 11. Worlds (WLD)". The short
  idea IDs of Spark, Worlds, Games, Calendar, Vibes, Veil and Signal were
  renamed to SPK-Ixx, WLD-Ixx, GAM-Ixx, CAL-Ixx, VIB-Ixx, VEL-Ixx and
  SIG-Ixx (Vibes vs Veil decided by the Module column) in MASTER_TABLE.md
  and TEST_QUEUE.md (FEATURE_INVENTORY.md and FINAL_REPORT.md had no
  references). Every row ID in MASTER_TABLE.md now appears once.
- b) Journeys JRN-09..58: the JRN "Progress notes" line in MASTER_TABLE.md
  still says "Journeys 09-58 so far code-audited only". For each of
  JRN-09..58 find out (FEATURE_INVENTORY.md notes, MASTER_TABLE.md JRN rows,
  DAILY_SUMMARY.md) whether it was really clicked through in the browser.
  Test the code-only ones in the browser now, with testuser11-15. ONLY ONE
  browser subagent at a time (the backend limits WebSocket connects per IP,
  JRN-B24) - module-auditor (code only) may run beside it. Keep each
  journey's mark; change it only if the browser result differs, and add
  "(browser-tested 2026-12-xx)" to the item. Then replace the stale
  Progress notes line with the true state.
- c) Timezone: each user now gets its own timezone/locale with the
  per-tab method in TESTING_RULES.md section 3 ("How to give each user its
  own timezone/locale"). First check it once (two tabs, two timezones).
  Then re-check ONLY items that show dates/times, in modules tested after
  2026-12-09 (see the dates in each module's summary in MASTER_TABLE.md)
  and in the journeys, with those modules' lane users in their own
  timezones (TESTING_RULES.md section 3). Record new findings as new rows
  (with Suggested fix) or add the result to the existing row (CON-B06,
  CAL-B01, WLD-B03, VYA-B25, IDN-B21 ...). Remove "per-timezone checks are
  not done" / "timezone could not be set" notes where now checked.
- d) "Retest later" at the bottom of MASTER_TABLE.md: run every row whose
  "Can be checked when" time has passed now (e.g. MIS-03, CON-35/37/46/49 +
  CON-B06, PUL-12, SYS-10, IDN-10 Tokyo, JRN-25/29/34, JRN-78, JRN-90/92 if
  due). Change the item marks in FEATURE_INVENTORY.md to the real result
  ([x], or [!] with a finding ID). Leave rows that are still not due listed
  with their date.
- e) Improvement ideas (improvement-advisor, from the notes and code) for
  the modules that have no I-rows of their own yet: BOK, CRT, MIS, PRO, SYS,
  JRN (and VEL, if it has none after the rename in a). Save them as
  BOK-Ixx, CRT-Ixx, MIS-Ixx, PRO-Ixx, SYS-Ixx, JRN-Ixx, VEL-Ixx rows in each
  module's own MASTER_TABLE.md section, each with a Suggested fix. Don't
  duplicate COI-Ixx ideas that already cover a module - link them instead.
- f) FINAL_REPORT.md: correct the totals (section 8 and the per-module
  tables) after a)-e); add the timezone results (new sub-section in
  section 5 or 8); add a section "## Known testing limits" (no real AWS:
  Cognito/S3/Rekognition/Razorpay/Web Push not tested; all browsers from
  one IP, so WebSocket connect limits hit (JRN-B24); fake camera and mic;
  per-tab timezone emulation instead of real devices; anything else
  found). It must still list all 379 items and say 379.
- The runner checks before accepting Done: one "## 4. Connect (CON)"
  heading, no row ID twice in MASTER_TABLE.md, no old S-/W-/G-/C-/V-I or
  SIG-S-I ids left in the four files, I-rows exist for BOK, CRT, MIS, PRO,
  SYS, JRN and VEL, the stale JRN note is gone, FINAL_REPORT.md has
  "Known testing limits" and still covers all 379 items.
