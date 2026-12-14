# SkrimChat — Testing Rules

Every module test (by a person or an agent) must follow these rules.
Checklist: `FEATURE_INVENTORY.md`. Findings: `MASTER_TABLE.md`.

## 1. Never change app code
- Testing only. Do not edit anything in `src/`, the backend repo, configs,
  `testing-tools/`, or the database by hand (except test data setup — below).
- Files you may write: `FEATURE_INVENTORY.md` (marks + short notes),
  `MASTER_TABLE.md` (findings), `TEST_QUEUE.md` (your module's Status /
  Progress lines), `DAILY_SUMMARY.md`, `FINAL_REPORT.md` (final step only).
- **Test data setup is allowed** when an item would otherwise be blocked
  (e.g. giving a test user a badge in the database, making a Spark look
  older than 24 h). Only test users' data — never app code, configs or the
  schema. Write down every piece (what, which user, how) in the module's
  section of `MASTER_TABLE.md` under "Test data set up".
- **Clean up after each module**: remove dangerous test data you left
  (`javascript:` links, HTML/script text, huge text, fake payments) —
  through the app if possible — and note it under "Test data set up".

## 2. Test every item, for real
- Test **every** item of your module end to end, with real clicks in the
  browser (Playwright). No skipping, no "light" testing, no marking from
  reading code alone. If something can't be clicked through, mark it `[B]`
  and say why.

## 3. Use only your module's test users
Login: the local test login on the sign-in screen (`/dev-auth/login` on the
backend, `http://localhost:4000`). App: `http://localhost:8080`.

| Lane | Users | Modules (in this order) |
|---|---|---|
| A | testuser1 – testuser5 | CON, CALL, VEL, SIG, CAL, GAM |
| B | testuser6 – testuser10 | IDN, SET, PUL, SPK, VIB |
| C | testuser11 – testuser15 | TRM, DIS, ORB, WLD, VYA, COI, MIS, CRT, PRO, BOK, ADM, SYS, VIS |

- testuser1–5 already have chats/posts from earlier testing.
- For the **empty state** check you may create one brand-new user per
  module via the test login, named `fresh-<module>` (e.g. `fresh-spk`).
  Don't use `rajani`, `priya` or `ravi`.
- Timezones / locales per user:

| User | Timezone | Locale |
|---|---|---|
| testuser1 / 6 / 11 | Asia/Kolkata | en-IN |
| testuser2 / 7 / 12 | Asia/Kolkata | hi-IN |
| testuser3 / 8 / 13 | America/New_York | en-US |
| testuser4 / 9 / 14 | Europe/London | en-GB |
| testuser5 / 10 / 15 | Asia/Tokyo | ja-JP |

- **How to give each user its own timezone/locale (works since 2026-12-11).**
  The browser config cannot set a different timezone per context, so do it
  per tab. One tab per user, each in its own isolated context:
  1. `browser_tabs` action `new`, `isolatedContext: "tu3"` (the user's
     name), `url: http://localhost:8080`.
  2. Right away, in that tab, `browser_run_code_unsafe` with (change the
     two values per the table above):
     ```js
     async (page) => { const tz = 'America/New_York', loc = 'en-US';
       const s = await page.context().newCDPSession(page);
       await s.send('Emulation.setTimezoneOverride', { timezoneId: tz });
       await s.send('Emulation.setLocaleOverride', { locale: loc });
       const ua = await page.evaluate(() => navigator.userAgent);
       await s.send('Emulation.setUserAgentOverride', { userAgent: ua, acceptLanguage: loc });
       await page.reload();
       return await page.evaluate(() => ({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language })); }
     ```
  3. Check the returned `tz`/`lang`, then log in. The setting stays for that
     tab through navigations and reloads; other tabs are not affected. It is
     lost if the tab is closed — then do step 2 again. A new tab opened by
     the app (popup) does NOT get it.
  - Before reporting a timezone result, confirm with `browser_evaluate`
    `() => Intl.DateTimeFormat().resolvedOptions().timeZone` in that tab.

## 4. What to check for each item
1. **Works correctly** — does what it says; result saved (still there after reload).
2. **Multi-user effect** — other users see it correctly (messages, posts,
   follows, reactions, notifications, blocks).
3. **Timezone** — times/dates right per user's timezone, incl. "Today/Yesterday".
4. **Empty state** — a brand-new user sees a clear, friendly empty screen
   (no fake/sample data, no crash).
5. **Error handling** — backend stopped, or slow network: clear message, no
   endless spinner, no fake success. Restart the backend afterwards
   (`docker start <signaling container>`).
6. **Design** — measured, not screenshotted (section 8), at phone
   (390×844) and desktop (1440×900).
7. **Security / privacy** — no other user's private data, no raw account
   ids where they shouldn't be, block and report actually work.
8. **Speed** — no duplicate or repeated API calls (network log), no slow screens.
9. **Regional languages** — where there is text or a language option, try
   at least one Indian language (e.g. Hindi, Telugu).

## 5. Mark every item in FEATURE_INVENTORY.md
- `[x]` PASS
- `[!]` FAIL — with the finding ID: `[!] IDN-07 ... → IDN-B03`
- `[A]` NEEDS AWS / EXTERNAL (Cognito, S3, Rekognition, Razorpay, Giphy,
  Web Push) — say what's needed; test what you can locally.
  NOT LiveKit: it runs locally in Docker and the test browser has a fake
  camera + mic, so calls / group calls / World voice rooms are really tested.
- `[B]` BLOCKED — always with a reason: `[B] ... (blocked: needs a 2nd device)`
- **The runner checks this.** A module is only accepted as Done when every
  item is marked this way; otherwise it is sent back to Running and
  continues from the first `[ ]`.

## 5b. Retest later
- Checks that need time to pass (Sparks older than 24 h, "Today/Yesterday"
  at midnight per timezone, streaks over days) — don't fake them with app
  code changes. Add them to "Retest later" at the bottom of
  `MASTER_TABLE.md` (item ID, what to check, when, which users/data) and
  mark the item `[B] ... (retest later)`.

## 6. Record every finding in MASTER_TABLE.md
- ID: `<MODULE>-B01` bugs, `<MODULE>-I01` improvements, `<MODULE>-D01`
  decisions for the owner (numbering per module, never reuse a number).
- Columns: ID | Module | Type (Bug / Improvement / Design / Security /
  Speed) | Description | Steps to reproduce | Severity (High/Medium/Low)
  or Effort (Small/Medium/Big) | Screenshot (= evidence: the measurement or
  snapshot text, e.g. "Send 28×28, no label"; a file name only in the VIS
  module) | Recommendation (Now / Later / Skip) | **Suggested fix**.
- **Suggested fix** — the fix in simple words + the files involved, e.g.
  "Add a 5 s timeout and show the error box — `TermsAgreementService.ts`,
  `TermsAgreementModal.tsx`". Never empty for a new row. (Old rows show
  "(final step)" — the final module fills them.)
- Findings seen only in code: add "(code-only)".
- **No duplicates.** Search with Grep before adding a row (e.g. "block",
  "private account", "duplicate calls"). Same root cause as an existing row
  (even another module) → add your item/steps to that row and write "Same
  root cause as <ID>".

## 7. Save progress often — nothing may be lost
- Write results into FEATURE_INVENTORY.md and MASTER_TABLE.md after every
  subagent batch and at least every 3 items, and update your module's
  `Progress:` line in TEST_QUEUE.md ("done up to SPK-06"). A usage limit, a
  crash or a restart can end a session at any moment.
- If restarted, continue from the first item that is still `[ ]`; never
  redo or overwrite finished items. (The runner also commits the result
  files after every session.)

## 8. No screenshots — measure instead
- **Never take screenshots** (the tool is switched off), except in the
  "Visual & Icon Review" module. Use Playwright's text tools:
  `browser_snapshot` (accessibility tree), `browser_find`,
  `browser_evaluate`, console and network.
- **Design checks are measurements.** Every page has
  `window.__skrimDesignCheck()` (from `testing-tools/design-check.js`,
  injected by the runner). On each screen, at 390×844 and 1440×900, run
  with `browser_evaluate`: `() => window.__skrimDesignCheck()` (or
  `({root:'[role=dialog]'})` for an open sheet). It returns short JSON:
  tap targets under 44 px / 24 px, buttons with no label, crowded or
  overlapping targets, targets covered by something, cut-off text, "…"
  text, low contrast (WCAG from computed colours), text under 12 px,
  sideways page scroll, icon sizes and stroke widths, off-palette colours.
  If it is undefined, Read `testing-tools/design-check.js` and run its text
  once with `browser_evaluate`.
- Report numbers, e.g. "Back button 28×28 (needs 44), no aria-label;
  '4 followers' 9 px, contrast 2.1:1".

## 9. Save usage
- Read TESTING_RULES.md once, and only your module's lines of
  FEATURE_INVENTORY.md and MASTER_TABLE.md (the runner gives the line
  numbers). Never read those two files whole; use Grep for duplicates.
- Never read `logs\`, `.testing-state\` or other large files.
- Visit each screen once: the multi-user-tester does the functional test
  and the design measurement in the same pass (no separate ui-reviewer
  pass). The improvement-advisor works from the tester's and auditor's
  notes and opens a screen again only when it really needs to.
- Agents' reports: short and factual — findings only, passes as one line
  of IDs.
- At most 3 agents in parallel, only one of them using the browser.

## 10. At the end of each module
Write a short summary in simple words (in the reply and at the top of the
module's section in `MASTER_TABLE.md`):
- items passed / failed / needs AWS / blocked
- top 5 issues (by severity)
