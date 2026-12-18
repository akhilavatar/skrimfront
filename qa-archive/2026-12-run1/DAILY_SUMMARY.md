# SkrimChat - Daily testing summary

## 2026-12-06 23:57 - automated testing started (model: sonnet)

## 2026-12-07 10:41 - RUN STOPPED
Connect Part 1 did not finish after 20 attempts. See logs\con1-*.log.

## 2026-12-08 11:33 - automated testing started (model: sonnet)

## 2026-12-08 12:13 - automated testing started (model: sonnet)

## 2026-12-08 13:11 - Connect Part 1
- Counts (CON-01 to CON-49): 20 passed, 23 failed, 6 need AWS/external, 0 blocked. Groups (CON-50 to CON-64) are left for Part 2.
- Top 3 problems: (1) Block is only enforced on some server paths, and the chat "Report" button does nothing (CON-B17, CON-B18). (2) Game challenges, "disappearing messages", Forward and offline sending are fake or broken (CON-B37 to B39, B43, B46, B52). (3) A shared location gets a wrong place name, and failed sends are almost invisible (CON-B32, CON-B31).
- Review result:
  1. No app code changed in this run. The frontend repo shows only the 4 bookkeeping files. The signaling repo has 5 changed source files and 1 new test file, all dated 2026-12-06 07:45-07:53, before testing started. They are the earlier conversation-streak and inbox work, not new.
  2. Test users: OK (lane A, testuser1-5, plus the allowed fresh_con user).
  3. Dangerous test data: none left (no scripts, links, huge text or fake payments). The test data is listed in MASTER_TABLE.md.
  4. [B] items: there are none. Every item is [x], [!] or [A].
  5. Cross-module links: one was missing, so I added it. CON-B11 now says "Same root cause as TRM-B19". The other links were already there (IDN-B03, B11, B12, B40, SET-B12, B20).
  6. (code-only) marks: all present where the finding came from code reading. Rows that mix browser and code evidence say so.
- Module stays Done.

## 2026-12-08 16:33 - automated testing started (model: sonnet)

## 2026-12-08 17:16 - Connect Part 2
- Counts (CON-50 to CON-64, groups): 5 passed, 9 failed (marked [!]), 1 needs AWS (CON-60 media upload), 0 blocked.
- Top 3 problems: (1) A member who was removed from a group sees a raw server error with the room id, the message box stays open and sends fail (CON-B98). (2) Group admin actions give no visible feedback because the toast event has no listener, and "Edit Group Info", mute and "Delete Group" are fake or do nothing (CON-B80, B81, B93, B03). (3) Group News, Polls, Vibes and media count only read this device's local history, so members who have not opened the chat see them empty (CON-B86).
- Review result:
  1. No app code changed in this run. The frontend repo shows only the 4 bookkeeping files. The signaling repo has 5 changed source files and 1 new test file, all dated 2026-12-06 (before this module ran) and the same as at the Part 1 review, so they are not from this run.
  2. Test users: OK (lane A, testuser1-5; no forbidden accounts used).
  3. Dangerous test data: none left (no scripts, links, huge text or fake payments). The test group was emptied and deleted on the server, and the data is listed under "Test data set up (Part 2)" in MASTER_TABLE.md.
  4. [B] items: there are none. Every item is [x], [!] or [A].
  5. Cross-module links: checked, the shared causes are already linked (CON-B20, IDN-B03 in CON-B101). The dead toast (CON-B80) has no matching row in another module, so no link was needed.
  6. (code-only) marks: present on all code-reading findings (CON-B95, B99, B100, B101-B105 and the code parts of B80, B89, B98).
- Module stays Done.

## 2026-12-08 18:42 - automated testing started (model: sonnet)

## 2026-12-08 21:41 - automated testing started (model: sonnet)

## 2026-12-08 22:24 - Calls & Live
- Counts (CALL-01 to CALL-13): 5 passed, 8 failed (marked [!]), 0 needs AWS, 0 blocked.
- Top 3 problems: (1) Group-call media never connects, and answering a group-call ring opens a stuck 1:1 screen (CALL-B17, B18). (2) Video call controls are off-screen on phone and missing on desktop, so users cannot hang up or mute (CALL-B04, B24). (3) No ring timeout, busy signal or missed-call log; /live discovery fails on first load and viewers see no video (CALL-B05, B16, B19).
- Review result:
  1. No app code changed in this run. The frontend repo shows only the 4 bookkeeping files. The signaling repo shows 5 changed source files and 1 new test file; the ones checked (server.ts, inboxService.ts) are dated 2026-12-06, before this module ran, and the list is the same as in earlier reviews, so they are not from this run.
  2. Test users: OK (lane A, testuser1-5; CALL notes in TEST_QUEUE.md followed, seq counters cleared before call tests).
  3. Dangerous test data: none left (no scripts, links, huge text or fake payments). The test group, stream and bookmarks are listed under "Test data set up" in MASTER_TABLE.md.
  4. [B] items: there are none. Every item is [x] or [!].
  5. Cross-module links: added "Same root cause as CON-B33 / CALL-B01" to CALL-B07 and "Same root cause as CALL-B18" to CALL-B03. Other CALL rows have no matching row elsewhere.
  6. (code-only) marks: present on CALL-B11 to B15; the other rows were seen in the browser.
- Module stays Done. Gaps noted in TEST_QUEUE.md (timezone/locale, slow network, world-voice host controls) are tool limits or belong to the Worlds module, not missing work.

## 2026-12-09 06:18 - automated testing started (model: sonnet)

## 2026-12-09 09:27 - automated testing started (model: sonnet)

## 2026-12-09 09:29 - Pulse
- Result: 8 passed, 17 failed, 3 need AWS (05, 06, 14), 0 blocked, 0 still open (28 items).
- Top 3 problems:
  1. Private and blocked users' posts can still be read, reposted, commented on and listed in For You, Trending and hashtags (PUL-B17 to B20).
  2. Drafts and scheduled posts leak to the next account that logs in on the same browser (PUL-B06). Related: with the backend down, the feed sends an endless stream of requests (PUL-B01).
  3. On a phone, the comment box, Send button and other sheets sit under the bottom nav (PUL-B33), and "Comment settings" never opens (PUL-B32).
- Review of checks 1-6:
  1. Test users: OK. Lane B (testuser6-10) plus `fresh_pul` for the empty state. `fresh-pul` is refused by the login form, so the underscore name is fine.
  2. Suggested fixes: all 48 new PUL rows (B01-B42, I01-I06) still had the placeholder "(final step)". I replaced each with a plain-words fix plus files. The 10 advisor rows already had real fixes.
  3. Dangerous test data: OK. The XSS/HTML post, the scheduled post, all other PUL posts and the drafts were deleted through the app. The one harmless capsule is left on purpose for the Retest later row. I did not re-check it in the browser.
  4. [B] reasons: no [B] items, so nothing to check.
  5. Shared root causes: added "Same root cause as SET-B08 / IDN-B40" to PUL-B17 and PUL-B18 (private account not private). PUL-B25 and PUL-B41 already link to CON-B80.
  6. Code-only marks: PUL-B12 is marked (code-only). B23 is marked too. The "Original code note" parts of the other rows are mixed with live confirmation and labelled that way.
- Module stays Done. No testing work is missing, and the "Retest later" row for PUL-11 and PUL-12 exists.

## 2026-12-09 10:13 - Spark
- Result: 3 passed, 10 failed, 1 needs AWS (photo/video upload needs S3), 0 blocked (14 items). 26 findings + 11 improvement ideas.
- Top 3 problems: (1) GET /sparks/:id ignores blocks and private accounts (SPK-B22, same root as PUL-B17); (2) stickers, challenge, Add Yours, tags, filters and trim are never saved to the server (SPK-B01); (3) fake success: Q&A answer, Send to Connect, Save and Delete show success but only act locally (SPK-B04/B14/B19/B20).
- Review: 1 test users OK (lane B, testuser6-10, plus fresh_spk). 2 suggested fixes are real, with files. 3 dangerous data (script Spark) was deleted, none left; Sparks from testuser6 are plain text and expire in 24h. 4 only [A] for S3, no [B] items. 5 shared causes linked (SPK-B22 -> PUL-B17 / SET-B12). 6 code-only findings are marked. Fixed a stale "not tested yet" summary line. Retest later has SPK-11 (24h highlight expiry).

## 2026-12-09 13:05 - Vibes
- Result: 4 passed, 6 failed, 1 needs AWS (VIB-02 photo/video/music upload), 0 blocked (11 items). 17 findings (VIB-B01..B17) + 10 improvement ideas.
- Top 3 problems: (1) private/blocked users' Vibes show in open feeds and by link (VIB-B10, code-only, same root as SET-B08 / PUL-B17 / PUL-B18 / SPK-B22); (2) "Send in Connect" sends nothing and shows no message (VIB-B02); (3) the hold-to-react picker is 566 px wide and half off-screen on phones (VIB-B01). Also: Hindi/Telugu hashtags are cut to the first letter (VIB-B13).
- Review: 1 users OK (lane B, testuser6-9, plus fresh_vib; name differs a little from "fresh-vib"). 2 suggested fixes are real, with files. 3 dangerous data (script/HTML Vibes) was deleted via the app, none left. 4 no [B] items, so nothing to check. 5 links added: VIB-B10 now points to SET-B08, PUL-B17, PUL-B18, SPK-B22; VIB-B09 to PUL-B02. 6 code-only findings are marked (B04 part, B09 part, B10, B12). Summary tally fixed (6 failed, not 5). Not verified by the tester: Orbit tab with a city, per-timezone times, real backend-stop test. No redo needed; module stays Done.

## 2026-12-09 13:28 - Discover
- Result: 4 passed, 11 failed, 0 needs AWS, 1 blocked (16 items). 14 findings (DIS-B01..B14) + 10 improvement ideas.
- Top 3 problems: (1) search and suggested creators ignore blocks and private accounts (DIS-B03, High, live-confirmed; same root as IDN-B42); (2) backend errors shown as fake empty states with no retry (DIS-B02/B13); (3) Hindi/Telugu hashtags missing from Trending Hashtags (DIS-B01); also ~25 API calls per load (DIS-B07).
- Review: 1 users OK (lane C, testuser11-15, plus fresh_dis; name differs a little from "fresh-dis"). 2 suggested fixes are real, with files. 3 no dangerous test data left, no browser cleanup needed. 4 the one [B] (DIS-13, no vibe with a song track, no S3 locally) is a real reason. 5 links added: DIS-B08 -> TRM-B05, DIS-B03 -> IDN-B42/IDN-B12, DIS-B13 -> PUL-B29. 6 code-only findings DIS-B04, B05, B06 are marked (code-only). No retest-later rows needed. Nothing sent back.

## 2026-12-09 14:44 - Orbit + Love
**Counts (25 items):** 8 passed, 14 failed, 2 need AWS (ORB-12, ORB-17), 1 blocked (ORB-07).
**Top 3 problems:**
1. ORB-B01: date of birth can be overwritten, so the 18+ gate for Orbit/Love can be bypassed (confirmed live).
2. ORB-B03/B04/B24: blocks are not shared between Orbit and Love/global; accept, reveal and matches ignore blocks.
3. ORB-B02: with no location the Orbit list shows an endless spinner (also ORB-B18/B19: age filter shows 0 people; mood/settings kept only in localStorage).

**Review result:**
1. Test users: OK (testuser11-15 in lane C; one extra `fresh_orb` user, name differs slightly from `fresh-orb` but harmless). testuser6 not used.
2. Suggested fixes: OK - all rows have plain words + files.
3. Dangerous data: OK - evil.example.com photo/video URLs and HTML bio were removed. Left: harmless placeholder SVG data-URL photos on 4 Love test profiles (noted, shown only in img tags). No browser cleanup needed.
4. [B] reason: OK (ORB-07 daily limit unreachable because all local accounts are verified; ORB-B22 says retest with unverified users).
5. Shared root causes: fixed - linked ORB-S01 to TRM-B17/CON-B12, ORB-B15 to PUL-B02/VIB-B09/DIS-B13, ORB-B08 to CON-B101/IDN-B48.
6. Code-only marks: OK (B01, B03-B11, B13, B14, B17 marked "(code-only)").
Module stays Done.

## 2026-12-09 18:39 - Worlds
- Result: 6 passed, 10 failed, 1 needs AWS (Razorpay), 0 blocked (17 items).
- Top 3 problems: (1) future scheduled posts are visible to every member (WLD-B02); (2) an Admin can demote/remove the Owner through the role API (WLD-B24); (3) owner/member real account ids are exposed in World ids and member lists (WLD-B14/B31, code-only). Also: possible double payment (WLD-B38, code-only).
- Review: 1 users OK (lane C testuser11-15 + fresh_wld) | 2 suggested fixes real, with files | 3 test data harmless text only, throwaway Worlds deleted, nothing to remove | 4 no [B] items | 5 links added (B08 -> PUL-B02/ORB-B15, B36 -> TRM-B16/CON-B34/DIS-B08) | 6 code-only findings are marked. Module summary line filled in. No re-test needed.

## 2026-12-09 23:27 - Vyapora
- Result: 0 passed, 16 failed, 0 needs AWS (only parts of VYA-04/06 need it), 0 blocked (16 items).
- Top 3 problems: (1) real account ids exposed in URLs and API answers (VYA-B03); (2) repeat enquiry silently dropped and a seller can change a quote after the buyer accepted/declined (VYA-B16, B17); (3) group-buy "Join by" date shows a different day in other timezones (VYA-B25).
- Review: 1 users OK (lane C testuser11-13 + fresh_vya) | 2 suggested fixes real, with files | 3 only harmless escaped text left (a review and a category suggestion with HTML characters; the app has no delete for them), group buys cancelled, nothing dangerous active | 4 no [B] items | 5 links added (IDN-B14, CON-B101, IDN-B48, DIS-B08, TRM-B05), no new ones needed | 6 code-only findings are marked.

## 2026-12-09 23:44 - Signal
Counts: 2 passed / 6 failed / 1 needs AWS (SIG-09, VAPID keys) / 0 blocked (9 items).
Top 3 problems: (1) SIG-B05 notifications and unread count stay in localStorage after logout, so the next account sees them (code-only, High); (2) SIG-B11 Signal settings sheet is broken on phone, cards shrink and switches are covered (High); (3) SIG-B01 bell counts only the loaded page (20 shown, 38 on server) and SIG-B10 follow-request approve/decline is not saved.
Review result: 1 OK (lane A testuser1-5; fresh user is named fresh_sig, not fresh-sig - minor). 2 OK (suggested fixes name real files and steps). 3 OK (no dangerous data created; none left). 4 OK (no [B] items; SIG-09 [A] reason valid). 5 Fixed (SIG-B14 now linked to TRM-B16 / CON-B34; no other shared causes found). 6 OK (B05, B09, B13, B15, B16 marked code-only). Retest-later row SIG-01 exists. No rework needed; module stays Done.

## 2026-12-09 23:56 - Calendar
Counts: 3 passed / 3 failed / 0 needs AWS / 1 blocked (7 items; CAL-07 retest later, job runs from 09:00 IST).
Top 3 problems: (1) CAL-B01 "Today"/"Tomorrow" uses the server's India date, not the user's timezone (Tokyo user saw "Tomorrow!" for a Dec 10 local date); (2) CAL-B02 any account id can be linked to a reminder and that user's profile read, bypassing block/privacy (code-only); (3) CAL-B03 the reminder job marks a day as sent before sending, so a failed send loses that day's notification (code-only). Also: no length limits (CAL-B04), festival data ends Nov 2027 (CAL-B05), 18 of 26 tap targets under 44 px (CAL-B07).
Review result: 1 OK (lane A testuser1/3/5; fresh user is named fresh_cal, not fresh-cal - minor). 2 OK (fixes name real files and steps). 3 OK (script title and 2000-char note were deleted via the app; none left). 4 OK (CAL-07 reason is real: needs time to pass, listed in Retest later). 5 FIXED (added "Same root cause as PUL-B02" to CAL-B08 and a link to CON-B06 on CAL-B01). 6 OK (CAL-B02, B03, B05, B06, B09 marked code-only). Note: CAL-05 message-request path was not tested (stated in the inventory).


## 2026-12-10 04:45 - Veil
Counts (13 items): 3 passed, 9 failed (findings logged), 1 needs AWS/WebAuthn config (VEL-03), 0 blocked.
Top 3 problems: (1) Stealth mode does not work - Veil tab stays visible and there is no way back in (VEL-B18). (2) PIN lockout lives only in page memory so a reload resets it, and decoy mode still exposes Settings and Clear All (VEL-B01, VEL-B02). (3) The bottom nav covers the Veil composer and invite button on phones (VEL-B03); per-message Destroy never fires (VEL-B13).
Review: 1 OK (lane A users testuser1/2/3/5 used; per-user timezones could not be set - noted in the summary). 2 OK (all Suggested fixes name real files and steps). 3 OK (no scripts, links or fake payments created). 4 OK (no [B] items; VEL-03 [A] reason is real). 5 FIXED (linked VEL-B03 to CON-B106, VEL-B06 to CON-B101/IDN-B48/SIG-B09, VEL-B09 to SET-B26, VEL-B11 to PUL-B02/ORB-B15/WLD-B08). 6 OK (VEL-B01, B02, B06, B12, B20 marked code-only). Module stays Done.

## 2026-12-10 05:42 - Games

- Counts: 2 passed, 20 failed (with findings), 0 needs AWS, 0 blocked (22 items).
- Top 3 problems: (1) GAM-B23 game invite shows "Sent" but never arrives (High); (2) GAM-B07 leaderboard returns every player real account id (High, code-only); (3) GAM-B04 level progress caches not tied to a user, leak across accounts on a shared phone (High, code-only).
- Review: (1) users OK - testuser1-3 (+testuser4 invite target) are lane A; empty-state user was named fresh_gam, not fresh-gam (minor). (2) Suggested fixes are real, with files. (3) No dangerous data left; only harmless open party rooms and invites, already listed. (4) No [B] items. (5) Linked GAM-B11 to TRM-B16/CON-B34 and GAM-B07 to WLD-B31/WLD-B14. (6) Code-only findings are marked. Module stays Done.

## 2026-12-10 09:25 - Coins + Daily Missions + Creator + Promote + Books

- Counts: 6 passed, 18 failed (with findings), 5 needs AWS/external (Razorpay, S3), 1 blocked (MIS-03, retest later) - 30 items.
- Top 3 problems: (1) PRO-B10 an active ad crashes the Pulse feed for a targeted viewer (High); (2) CRT-B03/B04 Monetization hub shows hardcoded earnings and Tips/Premium/Subscriptions/Tickets have no backend (High); (3) PRO-B02 / CRT-B05 / CRT-B06 - Rs 1 can pay for any ad campaign, and creator APIs return real account ids (High, mostly code-only).
- Review: (1) Users OK - testuser11-13 (lane C) plus fresh_coi / fresh_bok for empty state (named fresh_<module>, not fresh-<module>, minor). (2) Suggested fixes are real, with files. (3) One dangerous item was left: testuser11 post with HTML caption "CRT seed <b>x</b>" - deleted by the reviewer through the API; PRO campaigns already deleted, no fake payments. (4) [B] reason for MIS-03 is real (needs a day rollover) and is in Retest later. (5) Shared root causes linked (GAM-B07, WLD-B31, GAM-B11, DIS-B08, TRM-B16). (6) Code-only findings are marked. Minor: improvement rows are numbered COI-I01..I10 although they belong to PRO/BOK. No module sent back.

## 2026-12-10 09:46 - Admin + Backend & system
- Result: 2 passed (SYS-06, SYS-11), 8 failed with findings (ADM-01, SYS-01, 02, 03, 05, 07, 08, 09), 1 needs AWS (SYS-04), 1 blocked/retest later (SYS-10).
- Top 3 problems: (1) No real admin feature - admin check is client-only and the backend has no admin routes (ADM-B01, High). (2) Key routes' rate limit can be bypassed with a fake X-Forwarded-For header (SYS-B03, High, code-only; same root cause as TRM-B11). (3) Normal chatting hits the rate limit because one send fans out to every device (SYS-B01), plus public /metrics (SYS-B02).
- Review: 1 OK (lane C users testuser11-15). 2 OK (suggested fixes are real, with files). 3 Fixed: a content report with <script> text was left in the database; I overwrote it directly (no app path exists) and noted it. 4 OK (SYS-04 needs AWS, SYS-10 needs the next daily run, both real reasons). 5 Fixed: SYS-B03 now links to TRM-B11. 6 OK (code-only findings are marked).

## 2026-12-10 10:47 - Retest later
- Counts: passed 7 (IDN-24, SET-27, PUL-11, SPK-01..05, COI-04 at API level, CAL-07, SET-26 relative times) / failed 0 (4 new low findings) / needs AWS 1 (CON-27/30-34/45 still need S3) / blocked-waiting 8 (MIS-03, CON group + CON-B06, PUL-12, SYS-10, SIG-01, IDN-10 Tokyo, SPK-11 new highlight, SET-23 30-day) - all listed with dates.
- Top problems: (1) IDN-B49 Spark Archive always says "Saved today"; (2) SPK-B27 deleting a Spark leaves an orphan highlight row; (3) SET-B33 Devices list shows identical names and small/unlabelled buttons (PUL-B43 "Unlocks at" wording is also wrong for scheduled posts).
- Review: 1 users OK (lanes B/C/A match the original modules); 2 suggested fixes real (simple words + files); 3 no dangerous data left, but ~2.4M test coins remain on testuser11 (noted under "Test data set up"; no browser/DB cleanup done); 4 no [B] items in this module, waiting items have real time reasons; 5 no shared root cause found (Grep); 6 no code-only findings - all four were seen live. Bookkeeping fixed: CAL-07 changed from [B] to [x]; test-data note added.

## 2026-12-11 07:35 - automated testing started (model: sonnet)

## 2026-12-11 08:07 - Combined journeys
- Counts (94 items): about 63 passed, 25 failed (linked to JRN-B01..B57), 3 needs AWS/Razorpay (JRN-23, 41, 83), 6 blocked/retest later (JRN-25, 29, 34, 78, 90, 92).
- Top 3 problems: (1) JRN-B53 /live is broken on a fresh load, and viewers are not told when the stream ends. (2) JRN-B48 date of birth can be edited freely, so the 18+ checks can be passed. (3) JRN-B49 raw user ids are shown in live-stream guest requests. Also high: JRN-B47 (Monetization screens are mock) and JRN-B31 (game challenge has no accept path for the recipient).
- Review: 1 Users OK (testuser11-15 from lane C, plus fresh_jrn and a second-context tu12b). 2 Suggested fixes are real (simple words + files). 3 No dangerous data left. Not restored: tu12 date of birth, and large coin balances on tu11. Both are noted under "Test data set up". 4 [B] reasons are real (WS rate limit from a shared IP, hourly job, 24h+ waits). 5 Added links: JRN-B53 = CALL-B16, JRN-B43 = BOK-B01, JRN-B31 related to CON-B39. 6 Code-only findings are marked (code-only): B04, B05, B06, B07, B16, B47, B48, B49, B50.
- Not redone: no testing work was missing, so the module stays Done.

## 2026-12-11 08:17 - Visual & Icon Review
- Counts: this module has no FEATURE_INVENTORY items (it is a review). Result: 28 screens and 215 icons reviewed; 17 design bugs (VIS-B01..B17) and 5 improvements (VIS-I01..I05) logged. Passed/failed counts do not apply; 0 needs AWS, 0 blocked.
- Top 3 problems: (1) VIS-B05 icon-only buttons have no accessible name (365 likely cases). (2) VIS-B07 Pulse bottom nav covers the post action row, and the tooltip says "Hover" on phones. (3) VIS-B08 other-user profile action row runs off the right edge ("Message" cut off).
- Review: 1 Users OK (testuser11 + testuser12, lane C). 2 Suggested fixes are real (simple words + files). 3 No dangerous data left; the icon-review folder is deleted. 4 No [B] items. 5 Root-cause links are present (GAM-B10, JRN-B41, TRM-B42, SYS-B12, CON-B13, IDN-B26...); I added JRN-B17/B09/B18 to VIS-B14. 6 Findings come from screens and measurements; code-based ones (icon counts, line numbers) are backed by browser checks, so no extra "(code-only)" marks were needed.
- Not redone: no testing work was missing; the module stays Done.

## 2026-12-11 08:35 - all modules Done (FINAL_REPORT.md written)

## 2026-12-14 19:20 - automated testing started (model: sonnet)
