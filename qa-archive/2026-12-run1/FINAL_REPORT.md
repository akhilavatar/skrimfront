# SkrimChat - Final Report

Written 2026-12-11 from the testing of all **379 items** (23 modules) in `FEATURE_INVENTORY.md`, plus 94 extra combined journeys (JRN). Every finding row, with its full text and "Suggested fix", is in `MASTER_TABLE.md`. No app code was changed while testing or writing this report.

**Short summary (all numbers are checked in section 8):**
- 379 items tested: **113 pass, 225 fail, 36 need AWS or an outside service, 5 are blocked or waiting for time to pass (retest later).**
- About 930 rows in `MASTER_TABLE.md` (bugs, design problems, security problems, speed problems, improvement ideas and decisions).
- 95 problem rows are rated High (699 problem rows in total, 233 improvement ideas). The worst groups: private-account and block rules are not enforced on the server (data leaks), fake buttons that look like they work, logout that does not end the login, group/live calls that do not connect, and payment / ad problems.
- Several screens pass the "does it work" test but fail the design test (tap targets under 44 px, missing labels, bottom bar covering buttons).

**How to read the tables in section 1**
- *Result*: Pass / Fail / Needs AWS (also used for outside services like Razorpay, Giphy, Web Push) / Blocked.
- *Issue*: finding IDs from `MASTER_TABLE.md` with one line each (IDs after "+N more" are in the same file).
- *Suggested fix*: the fix for the first finding, in simple words with the files. The other fixes are in `MASTER_TABLE.md`.
- *Improvement*: idea rows (I-rows) linked to the item.
- *Priority*: **P1 now** (a High bug or a security problem), **P2 soon** (Medium), **P3 later** (Low, design polish, or waiting on AWS).
- A dash means: nothing to do.

---

## 1. Every item, per module

### 1.1 Terms & Privacy / Login (TRM)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| TRM-01 Terms & Privacy agreement popup ("Accept & Continue", 13+ age box, DPDP Act text) | Fail | TRM-B02: Terms popup gets stuck forever on "Compiling real-time regional guidelines…" if...; TRM-B03: Wrong law for users outside India. The law is chosen only from the IP address,...; TRM-B05: Privacy: every visitor's IP is sent to two outside services (ipapi.co, then...; +5 more | Add a 4 s timeout to both IP lookups, fall back to the browser language/timezone, and let the "Legal Fetch Failure" state show with a Retry -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| TRM-02 Terms & Privacy link in the sidebar  — works on desktop (review mode); missing on... | Fail | TRM-B31: The "Terms & Privacy" link is low in the desktop sidebar (y≈816) and doesn't...; TRM-B22: Terms review mode (sidebar link): pressing "Accept & Continue" again overwrites... | Add a Terms & Privacy link to Identity/Settings on phones and move it higher in the desktop sidebar - DashboardSidebar.tsx, IdentityScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| TRM-03 Splash / onboarding slides ("Scroll Down", Pulse / Connect / Rewards)  — splash + 3... | Fail | TRM-B23: Onboarding slide 3 (Rewards) shows made-up numbers "1.2M Views / 128K Followers... | Replace the made-up dollar numbers on slide 3 with real, honest text or product screenshots - AuthScreen.tsx splash | - | P3 later |
| TRM-04 Sign up with email: full name, username, email, password, confirm password, date of... | Needs AWS | TRM-B06: Age rules don't match the app. The Terms box says "at least 13" and signup...; TRM-B10: Backup-code recovery can burn the one-time code. The server uses up the code...; TRM-B19: Login and Signup share form state: the red "Network error" banner and the typed...; +3 more; Needs AWS/external service: AWS, Cognito  | Set one age policy (e.g. 18+ for the whole app or a real parental-consent flow), fix the Terms wording, and check age on the server at signup -... (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| TRM-05 Email code screen ("Check Your Email", where-to-find-your-code help, resend code)  ... | Needs AWS | TRM-B29: Code screen: after a wrong code the digits stay. The boxes have no...; Needs AWS/external service: AWS | Add autocomplete="one-time-code", clear the digits on a wrong code, highlight the active box, and let the email wrap properly - AuthScreen.tsx code... | - | P3 later |
| TRM-06 Log in with email + password   — UI tested; real login needs Cognito | Needs AWS | TRM-B19: Login and Signup share form state: the red "Network error" banner and the typed...; Needs AWS/external service: AWS, Cognito  | Give Login and Signup separate state, validate empty fields with a friendly message, add autocomplete attributes and a show-password button, and map... | - | P3 later |
| TRM-07 Log in with phone number + country code picker + SMS code   — fake: no SMS is sent,... | Fail | TRM-B04: "Continue with Phone Number" is fake. It waits 0.8 s with no network call,... | Hide the phone-number and Google buttons until real SMS (Cognito/SNS) and Google login exist; then wire them to real calls - AuthScreen.tsx | - | P1 now |
| TRM-08 Wrong password / unverified account messages   — unverified | Needs AWS | TRM-B15: Possible account guessing: Cognito's raw error text is shown ("User does not...; Needs AWS/external service: AWS, Cognito  | Turn on PreventUserExistenceErrors in the Cognito pool and show one generic "wrong email or password" message - AuthScreen.tsx, Cognito pool settings | - | P3 later |
| TRM-09 Forgot password | Needs AWS | Needs AWS/external service: AWS | - | - | P3 later |
| TRM-10 Log in with a backup code   — real local backend: generic error, rate limit works... | Pass | - | - | - | - |
| TRM-11 Log in with QR code (show QR on signed-in device, scan on new device,... | Needs AWS | TRM-B25: QR sign-in approval shows only the other device's raw browser string...; Needs AWS/external service: Cognito passkey; camera scan needs a real device  | Show a friendly device name and approximate place, send tokens in headers/first WS message instead of URLs - QrLoginShowSheet.tsx, qrLogin.ts,... | - | P3 later |
| TRM-12 Passkey sign-in during QR pairing   — needs real Cognito/WebAuthn; error messages... | Needs AWS | Needs AWS/external service: AWS, real Cognito/WebAuthn; error messages checked | - | - | P3 later |
| TRM-13 Local dev test login (quick pick of test users)  — quick pick, separate sessions,... | Pass | - | - | - | - |
| TRM-14 Log out (with "Log Out?" confirm)  — confirm dialog works, local tokens cleared;... | Fail | TRM-B01: Logging out does not end the login on the server. The old token still works for...; TRM-B08: Logout leaves the previous account's data on the browser: known-device ids,... | On logout call Cognito GlobalSignOut/RevokeToken, call a server "sign out this device" route, and make the backend revocation check real; make device... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| TRM-15 Data Retention first-time setup screen after signup  — saves 7 values to server;... | Fail | TRM-B09: The Data Retention first-time setup uses a per-browser flag... | Store the "retention set up" flag on the server per account, load saved values before showing the screen, and send one combined PATCH instead of 7 -... | - | P2 soon |
| TRM-16 Error screen "Something went wrong" when a screen crashes  — triggered with a broken... | Pass | - | - | - | - |

### 1.2 Identity (IDN)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| IDN-01 Profile photo shown — needs S3 to upload a real photo; avatar upload tested | Needs AWS | Needs AWS/external service: S3 to upload a real photo; avatar upload tested  | - | - | P3 later |
| IDN-02 No photo | Fail | IDN-B01: an account with no photo shows a grey generic person silhouette on its own... | Use the shared UserAvatar letter fallback instead of the grey silhouette on Identity and Edit Profile - IdentityScreen.tsx, UserAvatar component | - | P3 later |
| IDN-03 Edit cover photo (upload, saved to profile)  — file | Needs AWS | Needs AWS/external service: AWS, S3 — re-checked 2026-12-06: still true (file  | - | - | P3 later |
| IDN-04 Banner theme (choose theme, shown to visitors) — 12 themes; Diwali saved to server,... | Pass | IDN-B23: Sheets and pop-ups on Identity and on another person's profile...; IDN-B28: Primary buttons in the Identity sheets do not match: Banner Theme "✓ Apply" is...; IDN-B29: The four stat sheets (and other sheets) are flat opaque grey panels (#161616),... | Build one shared Sheet component with role="dialog", aria-modal, Esc and focus trap and use it for all Identity sheets - ui components,... (+ other fixes in MASTER_TABLE.md) | - | - |
| IDN-05 Edit profile (name, username, bio, location, links, photo, cover)  —... | Fail | IDN-B03: profile links are not checked. The server (PATCH /users/me) saves...; IDN-B08: picking a non-image file (a .txt) for the profile photo still opens the photo...; IDN-B46: Edit Profile limits. A photo or cover can never be removed... | Server accepts only http/https links (zod check) on PATCH /users/me and the app also refuses other schemes when showing a link - backend... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| IDN-06 Share profile (copy link, WhatsApp, Telegram, X, Facebook, LinkedIn, Email, more... | Pass | IDN-B09: opening the Share sheet loads an icon from the outside service...; IDN-B27: Share sheet: the profile card hologram is pastel (white text on light... | Bundle the zap icon locally and remove the api.iconify.design call - ShareProfileSheet.tsx:521 (+ other fixes in MASTER_TABLE.md) | - | - |
| IDN-07 QR code of my profile — My QR shows; same low-contrast purple QR as TRM-B36 —... | Pass | TRM-B36: The QR code for QR login is purple (#B026FF) on dark grey: inverted and low...; IDN-B27: Share sheet: the profile card hologram is pastel (white text on light...; IDN-B38: Smaller sheet polish: Create Highlight shows one gradient tile "1 Spark / Dec... | Draw the QR as dark modules on a white background with a quiet border; raise warning text contrast to 4.5:1 - QrLoginShowSheet.tsx, Share sheet, My... (+ other fixes in MASTER_TABLE.md) | - | - |
| IDN-08 Scan someone's QR / enter username or link  — username/link/@ work, camera-denied... | Fail | IDN-B07: the "enter username or link" box in the QR sheet sends any text to a profile...; IDN-B39: the camera QR scanner can never scan. QRScannerSheet.tsx:78-88 sets... | Check the QR box text: accept only a real username or a SkrimChat link and show "That is not a valid username" otherwise - QRScannerSheet.tsx:32-37 (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| IDN-09 Pulse Score (stat card + explanation sheet) — sheet + levels OK; score 10 after 1... | Pass | IDN-B23: Sheets and pop-ups on Identity and on another person's profile...; IDN-B29: The four stat sheets (and other sheets) are flat opaque grey panels (#161616),... | Build one shared Sheet component with role="dialog", aria-modal, Esc and focus trap and use it for all Identity sheets - ui components,... (+ other fixes in MASTER_TABLE.md) | - | - |
| IDN-10 Blaze Run (daily streak card + explanation) — sheet OK; text says days count in... | Pass | - | - | - | - |
| IDN-11 Profile views (real count + explanation) — real count: 1 after testuser7 viewed; own... | Pass | IDN-B43: Profile Views is inflated by ordinary scrolling. AvatarWithRing (ui.tsx:43)... | Do not call the profile API from avatars that show no online dot, and count a view only when a profile screen is opened - ui.tsx AvatarWithRing... | - | - |
| IDN-12 Vibe Rating (1–5 stars, "Not yet rated" when empty) — "Not yet rated" empty | Pass | IDN-B10: on another person's profile the small stat tile "Rating" shows 0 while the real... | Remove the old mock "Rating" tile (or show the real creator rating) so only one rating is shown - OtherUserProfileScreen.tsx, backend... | - | - |
| IDN-13 Creator (opens Creator Dashboard) — opens /creator dashboard (real zeros, no fake... | Pass | - | - | - | - |
| IDN-14 Promote (opens Promote) — opens /promote; "Not eligible yet" for account with no... | Pass | - | - | - | - |
| IDN-15 Books (opens Books) — opens /books | Pass | - | - | - | - |
| IDN-16 Settings menu (see Settings module) — gear opens Settings menu (see SET module);... | Pass | TRM-B33: Identity: the icon-only Settings button has no label, and the bottom-bar... | Add aria-label to the Identity gear button, raise small buttons to 44 px, and shorten bottom-bar labels so none are cut off - IdentityScreen.tsx,... | - | - |
| IDN-17 Followers / Following counts and lists  — Followers/Following counts are not... | Fail | IDN-B04: the Followers and Following counts on Identity look tappable (pointer cursor,...; IDN-B40: anyone signed in can read the full followers and following lists of ANY... | Make Followers/Following open a list sheet using the existing followers/following API (and respect privacy, see IDN-B40) -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| IDN-18 Complete-your-profile checklist (photo, bio, location, link)  — 0% | Pass | IDN-B32: New-account (fresh_idn) first impression: the "Complete your profile 0%" card... | Move the "Complete your profile" card under the action buttons and hide it when 100% - IdentityScreen.tsx | - | - |
| IDN-19 Status / away message shown on profile  — Hindi+Telugu status saved, shown on own... | Pass | - | - | - | - |
| IDN-20 Profile tabs: Posts, Vibes, Reposts, Saved, Tagged, Portfolio  — all tabs open,... | Fail | IDN-B06: on your own Identity the Posts tab (first icon) has no empty state at all — a... | Add a "No posts yet" empty state to the Posts tab and aria-labels on the tab icons - IdentityScreen.tsx | - | P3 later |
| IDN-21 Portfolio: add / edit / delete / reorder entries with media   —... | Needs AWS | IDN-B41: portfolio entries of private accounts are public. Backend...; IDN-B48: missing audit/cleanup on the server: no logAudit for portfolio...; Needs AWS/external service: AWS for media, S3 · code audit:  | Add the private-account and follower check to the portfolio route and stop the app downloading it when locked - backend... (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| IDN-22 Spark highlights row: create, rename, delete, open  — text Spark | Pass | IDN-B45: Identity downloads EVERY user's Sparks every 10 s and filters to your own in... | Request only your own sparks (authorIds=[me]) and poll less often or use a push event - IdentityScreen.tsx:568-601 | IDN-I01 | - |
| IDN-23 "⭐ Highlighted" real highlights section  — old separate "⭐ Highlighted" block no... | Pass | - | - | - | - |
| IDN-24 My Sparks + Spark Archive (expired Sparks by day)  — My Sparks opens own Spark... | Pass | - | - | - | - |
| IDN-25 People you may know (real suggestions, hide one)  — real suggestions, hide... | Fail | IDN-B16: the hide (✕) buttons on "People you may know" are 14×14 px (same at 390×844 and...; IDN-B42: search leaks hidden content. Backend discoverService.ts:103-116 searchUsers...; IDN-B02: one Identity load fires many duplicate calls: GET /user-stats/me ×3,... | Enlarge the hide (x) hit area to 44 px while keeping the small icon - IdentityScreen.tsx:1660-1666 (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| IDN-26 Badges and avatar frame from real creator badges, badge celebration  — blocked: real... | Blocked | Retest later / blocked (see section 5) | - | - | P3 later |
| IDN-27 Daily missions panel on profile  — 4 real missions; "Post content" became claimable... | Pass | IDN-B37: Daily Missions panel on Identity: the progress bars have no numbers (no "3/5"),... | Show "3/5" next to the mission bars, a readable "Resets daily" and a clear done/claim state - IdentityScreen.tsx daily missions card | - | - |
| IDN-28 Other person's profile: photo, cover, theme, status, stats, tabs... | Fail | IDN-B24: Another person's profile on a phone: the action row does not fit even in the...; IDN-B33: Profile tab icons are not the same on your own profile and on someone else's:...; IDN-B47: leftover fake data in code. OtherUserProfileScreen.tsx:38-47 getStats() makes...; +3 more | Put the profile action buttons on their own full-width, wrapping row with 44 px buttons - OtherUserProfileScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| IDN-29 Other profile: Follow / Unfollow / "Requested" for private accounts  — Follow | Fail | IDN-B05: the Followers count on the other person's profile does not change when you tap...; IDN-B15: opening the profile of a PRIVATE account that you do not follow crashes the... | Update the follower count locally the moment Follow succeeds (and roll back on error) - OtherUserProfileScreen.tsx (+ other fixes in MASTER_TABLE.md) | IDN-I02 | P1 now |
| IDN-30 Other profile: Message button / "Follow to connect"  — stranger "Send Request",... | Fail | IDN-B14: Message button opens /chat/dm-local-testuser6:local-testuser7 — the URL holds... | Use opaque conversation ids or a short chat id in URLs instead of two raw account ids - conversationsApi.ts, ChatThreadScreen route,... | - | P2 soon |
| IDN-31 Other profile: Block / Mute / Restrict / Close Friends / Report  —... | Fail | IDN-B11: Report on another person's profile cannot be sent. Menu → Report @user → pick a...; IDN-B12: Block does not hide the blocker's profile. After testuser6 blocks testuser7,...; IDN-B13: Block is one tap with no confirmation. Right after blocking, the blocker's own...; +2 more | Send profile reports to the general POST /content-reports (not the Orbit-only endpoint) with the right id type - OtherUserProfileScreen.tsx:996-1001,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| IDN-32 Other profile: Rate this Creator (1–5 stars, remove)  — rate 1-5 shows avg+count,... | Pass | IDN-B44: creator rating can be abused. Backend creatorRatingsRegistry.ts:56-139 has no... | Add block check, require the rated user to exist and a follow/interaction before rating, with a rate limit - backend creatorRatingsRegistry.ts:56-139 | - | - |
| IDN-33 Other profile: private account notice, "Profile Unavailable"  — private visitor view... | Fail | IDN-B15: opening the profile of a PRIVATE account that you do not follow crashes the...; IDN-B40: anyone signed in can read the full followers and following lists of ANY... | Default links to [] and show a locked-profile card for private accounts you do not follow - OtherUserProfileScreen.tsx (+ other fixes in MASTER_TABLE.md) | IDN-I02 | P1 now |
| IDN-34 Other profile: People also follow  — with real follows among testuser6–10 (7 | Fail | IDN-B17: "People also follow" on another person's profile can never appear. The code... | Build a server endpoint for "people also follow" (accounts followed by this person's followers) and wire it in; until then hide the section -... | - | P3 later |
| IDN-35 Other profile: their highlights  — visitor (testuser7) sees the highlight ring | Pass | - | - | - | - |
| IDN-36 Pinned posts on profile  — pin is NOT in the Pulse post menu (Edit/Comment... | Fail | IDN-B18: pinning a post is hard to find. There is no Pin in the Pulse post ⋯ menu (only... | Add "Pin to profile" to the post three-dot menu and make the pin button always visible on the Posts grid - PulseScreen.tsx post menu,... | - | P2 soon |
| IDN-37 Username availability check  — API: own/free name available, taken name "That... | Pass | - | - | - | - |
| IDN-38 Account verified badge (email/phone verified)   — verification-status API returns... | Needs AWS | Needs AWS/external service: AWS, Cognito | - | - | P3 later |

### 1.3 Settings (SET)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| SET-01 Personal details (name, username, email, location, date of birth) — name, username... | Fail | SET-B01: the server accepts values the app screen refuses. PATCH /users/me saves an...; SET-B03: typing a bad email (not-an-email) in Personal Details and pressing SAVE CHANGES...; SET-B11: SET-08/09/01 with the backend stopped: (a) Data Retention — tapping "56 days"...; +1 more | Add the same zod rules on the server (display name 2+ chars, minimum age, safe text) as the screen uses - backend userProfileRegistry.ts PATCH... (+ other fixes in MASTER_TABLE.md) | SET-I02 | P1 now |
| SET-02 Change email with code   — email box + "Send code" appear; Cognito unreachable... | Needs AWS | SET-B03: typing a bad email (not-an-email) in Personal Details and pressing SAVE CHANGES...; Needs AWS/external service: AWS, Cognito | Check the email format before saving and say "verify the new email first" instead of the green success message - SettingsScreen.tsx Personal Details,... | - | P3 later |
| SET-03 Data & storage (Data Saver: videos don't auto-play) — Data Saver saved (this browser... | Pass | SET-B06: Data Saver, Regional Boost and the Screen Time Timer are kept only in this... | Save Data Saver, Regional Boost and Screen Timer on the account (server settings) or clear them on logout - settingsStore.ts, SettingsScreen.tsx,... | SET-I01 | - |
| SET-04 Feed preferences (Regional content boost) — default ON; request has regionalBoost=1,... | Fail | SET-B02: Regional Content Boost has no visible effect. The app does send regionalBoost=1...; SET-B06: Data Saver, Regional Boost and the Screen Time Timer are kept only in this...; SET-B26: settings switches are plain buttons with no role="switch", aria-checked or... | Do not re-sort the feed when Regional Boost is on, or sort only inside the same time bucket so the boost is visible - backend pulsePostsService.ts,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SET-05 Coin wallet (opens wallet) — opens /wallet: balance 50, earned/spent, History/How to... | Pass | - | - | - | - |
| SET-06 Screen time timer (30 min – 12 h; Reminder / Soft Lock / Hard Logout; Off) — modes... | Fail | SET-B06: Data Saver, Regional Boost and the Screen Time Timer are kept only in this...; SET-B04: the Screen Time Timer only works while you are on the Identity screen.... | Save Data Saver, Regional Boost and Screen Timer on the account (server settings) or clear them on logout - settingsStore.ts, SettingsScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SET-07 Screen time popup "You've been on Skrim for…"  — Reminder, Soft Lock and Hard Logout... | Fail | SET-B04: the Screen Time Timer only works while you are on the Identity screen....; SET-B05: Reminder pop-up "Time Check": (a) pressing Dismiss only hides it; 30 s later it...; SET-B07: Soft Lock and Hard Logout are easy to get around. After a reload the lock is... | Mount ScreenTimerGuard once at app level instead of only inside Identity - App.tsx, IdentityScreen.tsx:3037, ScreenTimerGuard.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SET-08 Data retention (per category: Pulse, Vibes, Saved, Reshares, Tags, Connect messages,... | Fail | TRM-B09: The Data Retention first-time setup uses a per-browser flag...; SET-B11: SET-08/09/01 with the backend stopped: (a) Data Retention — tapping "56 days"...; SET-B19: SET-08 (code audit, confirmed by Part 1's live job run): Data Retention deletes...; +1 more | Store the "retention set up" flag on the server per account, load saved values before showing the screen, and send one combined PATCH instead of 7 -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SET-09 Privacy & safety (menu) — menu opens: Private Account, Online Status, Typing, Read... | Fail | SET-B11: SET-08/09/01 with the backend stopped: (a) Data Retention — tapping "56 days"...; SET-B22: PrivacySettingsSheet.tsx:40 swallows errors when loading the Online Status flag...; SET-B26: settings switches are plain buttons with no role="switch", aria-checked or... | Show an error and roll back the switch/chip when a settings save fails (retention, privacy, status) - DataRetention sheet, PrivacySettingsSheet.tsx,... (+ other fixes in MASTER_TABLE.md) | SET-I05 | P2 soon |
| SET-10 Private account  — switch saves (PATCH /users/me/privacy), non-follower Follow | Fail | SET-B08: Private Account does not hide the person's content from non-followers on the...; IDN-B15: opening the profile of a PRIVATE account that you do not follow crashes the...; IDN-B40: anyone signed in can read the full followers and following lists of ANY...; +3 more | Apply the private-account filter in feed, sparks, vibes, search and direct post/spark/vibe fetches (only approved followers see content) - backend... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SET-11 Follow requests: approve / decline  — Follow Requests lists requester names; approve... | Fail | SET-B10: turning Private OFF leaves old follow requests behind. After testuser6 switched...; SET-B09: the "Requested" state of the Follow button is kept only in this browser.... | When an account turns Private off, auto-accept or clear its pending follow requests - backend privacy settings route, follow-requests registry (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SET-12 Blocked users list + unblock  — block (profile menu) puts the person in Blocked... | Fail | IDN-B12: Block does not hide the blocker's profile. After testuser6 blocks testuser7,...; SET-B12: a blocked user can still COMMENT on the blocker's posts. testuser6 blocked... | Return 404 / "Profile unavailable" to a viewer who is blocked by the profile owner and hide blocked users from search, posts and followers - backend... (+ other fixes in MASTER_TABLE.md) | SET-I03 | P2 soon |
| SET-13 Muted users list + unmute  — Mute from profile menu | Pass | IDN-B42: search leaks hidden content. Backend discoverService.ts:103-116 searchUsers... | Make search respect private accounts and blocks, and stop searching private spark text and bio/location of private users - backend... | - | - |
| SET-14 Restricted users list  — Restrict: restricted person's comments on your posts are... | Pass | - | - | SET-I03 | - |
| SET-15 Close friends list: search + add + remove  — search by name | Fail | IDN-B42: search leaks hidden content. Backend discoverService.ts:103-116 searchUsers... | Make search respect private accounts and blocks, and stop searching private spark text and bio/location of private users - backend... | - | P1 now |
| SET-16 Keyword filters (hide comments with words)  — add by typing + Enter (English, Hindi... | Pass | - | - | SET-I04 | - |
| SET-17 Hidden words (hide feed posts with words)  — add English/Hindi/Telugu words;... | Fail | IDN-B42: search leaks hidden content. Backend discoverService.ts:103-116 searchUsers...; SET-B21: Hidden Words is applied AFTER a page is fetched (pulsePostsService.ts:499,...; SET-B23: a long word with no spaces (80 chars) in Keyword Filters overflows the row...; +1 more | Make search respect private accounts and blocks, and stop searching private spark text and bio/location of private users - backend... (+ other fixes in MASTER_TABLE.md) | SET-I04 | P1 now |
| SET-18 Online status on/off  — testuser6 OFF: testuser7 sees no "Online now" in the chat... | Fail | SET-B13: the "Online Status" OFF setting does not follow the account to another...; SET-B22: PrivacySettingsSheet.tsx:40 swallows errors when loading the Online Status flag... | Use one server setting for online status, loaded before the first heartbeat - PrivacySettingsSheet.tsx, PulseSheets.tsx, backend presence and... (+ other fixes in MASTER_TABLE.md) | SET-I09 | P2 soon |
| SET-19 Read receipts on/off (global)  — ON: sender gets blue double tick; OFF: reader sends... | Fail | SET-B06: Data Saver, Regional Boost and the Screen Time Timer are kept only in this...; SET-B16: every time a chat is opened the phone sends a read receipt for EVERY old... | Save Data Saver, Regional Boost and Screen Timer on the account (server settings) or clear them on logout - settingsStore.ts, SettingsScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SET-20 Typing indicators on/off  — ON: WS frames typing:true / typing:false and peer sees... | Fail | SET-B06: Data Saver, Regional Boost and the Screen Time Timer are kept only in this...; SET-B20: the server relays typing frames to the room without checking the sender's or...; SET-B16: every time a chat is opened the phone sends a read receipt for EVERY old...; +1 more | Save Data Saver, Regional Boost and Screen Timer on the account (server settings) or clear them on logout - settingsStore.ts, SettingsScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | SET-I09 | P2 soon |
| SET-21 Camera & microphone / location / gallery permission info  — Privacy Center is a... | Pass | - | - | SET-I08 | - |
| SET-22 Accessibility (font size Small/Normal/Large, high contrast, reduce motion, theme... | Fail | SET-B14: "Reduce Motion" only sets a CSS class that stops CSS animations. Most screens...; SET-B15: Font Size changes only the rem-based text. Bottom-bar labels, time stamps,...; SET-B06: Data Saver, Regional Boost and the Screen Time Timer are kept only in this...; +2 more | Also respect the OS reduce-motion setting and set the motion library to reduced motion - settingsStore.ts, App.tsx MotionConfig (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SET-23 Devices & sessions (this device, other devices, revoke) — 3 contexts of fresh_set... | Fail | TRM-B01: Logging out does not end the login on the server. The old token still works for...; TRM-B43: Devices & Sessions sheet: "Show QR Code" button 126×29 px, close X 36×36 px...; SET-B17: opening Settings → Devices & Sessions calls GET /devices 3 times and the...; +1 more | On logout call Cognito GlobalSignOut/RevokeToken, call a server "sign out this device" route, and make the backend revocation check real; make device... (+ other fixes in MASTER_TABLE.md) | SET-I06 | P1 now |
| SET-24 Passkeys list + remove   — Passkeys block shows "Add Passkey" and raw red "Failed to... | Needs AWS | Needs AWS/external service: AWS | - | - | P3 later |
| SET-25 Backup codes: create, status, save   — Generate gives 10 codes (real backend, no AWS... | Pass | - | - | - | - |
| SET-26 New-device sign-in alert in Signal  — fresh_set logging in on a new context gave... | Fail | SET-B18: the "New device signed in" alert is built by the OTHER browser, not by the... | Create the new-device alert on the server and push it by WebSocket plus a Signal notification - backend POST /devices/register, notifications route,... | SET-I06 | P2 soon |
| SET-27 Status (set away message) — Settings | Pass | - | - | SET-I07 | - |
| SET-28 Log out  — confirm box | Fail | TRM-B01: Logging out does not end the login on the server. The old token still works for...; TRM-B08: Logout leaves the previous account's data on the browser: known-device ids,...; SET-B30: Log Out is not in Settings; it's the last chip in a sideways-scrolling row... | On logout call Cognito GlobalSignOut/RevokeToken, call a server "sign out this device" route, and make the backend revocation check real; make device... (+ other fixes in MASTER_TABLE.md) | - | P1 now |

### 1.4 Connect (CON)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| CON-01 New chat (search anyone, mutual | Pass | - | - | - | - |
| CON-02 Group chat (create: name, type, photo, rules, members, quick-add presets) — group... | Fail | CON-B02: group description, rules and Private/Public type entered in the create flow are...; CON-B03: (Part 2 re-confirmed twice, also by UI review: Delete Group and "Group...; CON-B05: wrong unread badges (re-verified QA_REPORT Time Zones #4 — partly fixed: your...; +1 more | Save group description, rules and Private/Public type on the server (new columns + zod) and return them from GET /groups, or remove the fields from... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-03 Add contact by username — opens duplicate custom_ thread, no request gate,... | Fail | CON-B01: "Add Contact by Username" opens /chat/custom_<typed text> (a separate local... | Look up the username on the server and open the real dm-<a>:<b> chat (openOrRequestDirect) instead of /chat/custom_<text>; lowercase the typed name -... | - | P2 soon |
| CON-04 Connect settings — CLICKED: the gear opens /identity?openSettings=1 = the app-wide... | Fail | CON-B10: the Connect "Settings" gear does not open Connect settings. It navigates to... | Rename the gear to "Settings" with a clear label or open a real Connect settings sheet - ConnectScreen.tsx:1107 | - | P3 later |
| CON-05 Message requests tab: accept / decline, see their hello  — accept/decline/hello... | Fail | CON-B04: after a message request is accepted, the sender's hello is not in the chat...; CON-B09: message-request abuse loop. Decline sets "declined", but the sender's next POST... | When a request is accepted, insert the hello as the first message (or clear the "Say hi" placeholder and the unread badge) - ConnectScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-06 Send a message request with an optional hello  — composer, 200-char hello, receiver... | Pass | CON-B11: Chat-list loading/error states: with GET /conversations blocked the list shows...; CON-B09: message-request abuse loop. Decline sets "declined", but the sender's next POST... | Show a friendly "Could not load chats" message with Retry and keep the last saved list while loading - ConnectScreen.tsx, conversationsApi.ts (+ other fixes in MASTER_TABLE.md) | - | - |
| CON-07 Search people  — name/@username/Hindi search, 1 call per query; failure shows "No... | Pass | CON-B11: Chat-list loading/error states: with GET /conversations blocked the list shows... | Show a friendly "Could not load chats" message with Retry and keep the last saved list while loading - ConnectScreen.tsx, conversationsApi.ts | - | - |
| CON-08 Swipe a chat: mute / pin / delete  — mute/pin work and persist; delete not exercised... | Fail | CON-B16: on desktop (1440) there is no non-swipe way to mute/pin/delete/move (no hover...; CON-B13: Tap targets under 44 px on the chat list: header bell 37×29, New chat and... | Add hover buttons / three-dot menu on chat rows for mute, pin, delete and move on desktop - ConnectScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-09 Chat folders: move to folder, new folder  — move/new folder (Hindi name) work; chips... | Fail | CON-B08: folder chips (All / Unread / Groups / each folder) appear only while the search... | Show the filter chips (All / Unread / Groups / folders) all the time, not only while searching - ConnectScreen.tsx | - | P2 soon |
| CON-10 Locked chats section (vault PIN)  — vault PIN create/mismatch/wrong/correct,... | Pass | - | - | - | - |
| CON-11 Unread dots + "🔒 New messages waiting" offline count  — "New messages waiting" count... | Fail | CON-B05: wrong unread badges (re-verified QA_REPORT Time Zones #4 — partly fixed: your... | Count unread only for messages from others and sync the badge with the server read position - ConnectScreen.tsx:244-254, backend... | - | P2 soon |
| CON-12 Live vibe stories (create: preset vibes, emoji, custom text, chime; view, reply,... | Fail | CON-B14: the vibe-story viewer closes by itself after a few seconds with no progress... | Keep the vibe-story viewer open with a progress bar and a "2h ago" time; do not close on reaction tap - vibe story viewer component, ConnectScreen.tsx | - | P3 later |
| CON-13 "Your People" / "Your Contacts" rows  — People = mutual follows; duplicate with... | Fail | CON-B01: "Add Contact by Username" opens /chat/custom_<typed text> (a separate local... | Look up the username on the server and open the real dm-<a>:<b> chat (openOrRequestDirect) instead of /chat/custom_<text>; lowercase the typed name -... | - | P2 soon |
| CON-14 Chat streak flame  — in-chat flame + sheet work; Started date wrong timezone | Fail | CON-B06: the streak sheet "Started:" date follows one timezone, not each user's own....; CON-B07: the chat row in the list shows no streak flame although the in-chat header... | Format the streak start date in the viewer's own timezone (and retest at the time listed in Retest later) - BondDetailModal.tsx, backend streak... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-15 Join group from invite link /join/:token  — valid/garbage/reset/already-member all... | Pass | CON-B15: the system notice after joining a group by link reads "You added you".... | Fix the join notice text (use "<name> joined"), and add a confirm before resetting the invite link - group join handler, GroupInfoScreen.tsx | - | - |
| CON-16 Mood (set my mood, see their mood live) — tu1 set Chill, tu2 saw "Feeling Chill"... | Pass | CON-B19: Moods: PATCH /users/me/mood pushes user-mood-updated to everyone from the...; CON-B36: At 390 px the chat header name wraps to 2–3 lines ("Test / User / 1") when a... | Filter blocked users out of the mood push - backend userProfileRegistry.ts:259-310 (+ other fixes in MASTER_TABLE.md) | - | - |
| CON-17 Chat background (wallpaper, colours, custom hue, glass/tinted, from gallery) — only... | Fail | CON-B28: Chat Background offers only 12 themes (Dark Space, Diwali, Holi…) + Apply. No... | Wire the existing wallpaper sheet (solid colour, gallery picture, hue, glass bubbles) into Chat Background - ChatThreadScreen.tsx, chat theme... | - | P2 soon |
| CON-18 Chat theme + energy animation  — toggle + embers work after Diwali; speed-up with... | Pass | - | - | - | - |
| CON-19 Lock chat / unlock chat — PIN mismatch/wrong-PIN messages, locks after reload, list... | Pass | - | - | - | - |
| CON-20 Read receipts on/off for this chat — Off: one tick; On: blue double ticks (only last... | Pass | CON-B33: Opening a chat with ≥2 unread messages (and sending a sticker) fires WebSocket... | Batch read receipts into one frame per chat and respect the message-read rate limit - ChatThreadScreen.tsx read-receipt effect | - | - |
| CON-21 Send text message (end-to-end encrypted)  — English + Hindi arrive live both ways... | Fail | CON-B31: a failed send (network off) is almost invisible — a tiny crossed-out icon, no...; CON-B35: tu2's open Connect list did not show a brand-new conversation or its unread...; CON-B01: "Add Contact by Username" opens /chat/custom_<typed text> (a separate local... | Show "Failed - tap to retry" text, retry automatically when the network returns, and show a header banner while offline - ChatThreadScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-22 Emoji picker — grid + tabs OK; search box does nothing | Fail | CON-B29: the "Search emoji…" box in the emoji picker does not filter ("heart" and "zzzq"... | Make the emoji search box filter the list by name/keyword - EmojiPicker.tsx | - | P3 later |
| CON-23 GIFs (search)   — /media/gif-search 503, app copes (tab silently disappears | Needs AWS | CON-B29: the "Search emoji…" box in the emoji picker does not filter ("heart" and "zzzq"...; Needs AWS/external service: external: Giphy | Make the emoji search box filter the list by name/keyword - EmojiPicker.tsx | - | P3 later |
| CON-24 Stickers (Indian sticker packs)  — Desi Vibes pack sends and arrives; clipped for... | Fail | CON-B30: a received sticker (Desi Vibes → NAMASTE) is cut off at the left screen edge on... | Fix sticker bubble width/alignment on the receiver side (keep it inside the screen) - MessageBubble.tsx sticker render | - | P2 soon |
| CON-25 Voice note (record, send, play, transcript copy)   — no mic in test browser: clear... | Needs AWS | Needs AWS/external service: AWS | - | - | P3 later |
| CON-26 Location (real GPS, place name, Open Map)  — works, but offline geocoder gives wrong... | Fail | CON-B32: wrong place name for a shared location. POST /geo/reverse... | Show only coordinates (or the nearest city from a better data set) when the place name is not trusted - backend geo reverse route, location share in... | - | P1 now |
| CON-27 Game challenge (pick game, accept / decline, play, result back in chat) — Tic Tac... | Fail | CON-B37: the challenger never enters the game. After tu2 accepts, tu2 is taken into the...; CON-B38: "result back in chat" broken. tu2 forfeits → "Send Result" makes a card only on...; CON-B39: a challenge sent while the receiver is not in that chat is lost. Server has it...; +1 more | Give the challenger a "Join match" button / auto-open the game when the challenge is accepted - ChatThreadScreen.tsx, gamesApi.ts,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CON-28 Contact share (View Profile) — tu1 shares tu4; tu2 sees it live and after reload;... | Pass | CON-B55: Contact share puts the third person's real account id (Cognito sub), @handle... | Send only the handle (not the real account id) when sharing a contact and respect blocks - ChatThreadScreen.tsx:3015-3021 | - | - |
| CON-29 Poll (create, vote, end; encrypted) — Hindi/Telugu/emoji options; votes sync both... | Pass | CON-B57: a failed poll send gets status 'queued' but is never put in the outbox (:3073);... | Put failed polls in the outbox and show an error when voting/ending while offline - ChatThreadScreen.tsx:2541,2559,3073, e2ePolls.ts | - | - |
| CON-30 Song (trending songs, upload audio file, play)  — Share a Song works, card arrives... | Needs AWS | CON-B41: every trending song shows "No preview" so cards cannot be played (receiver...; Needs AWS/external service: AWS | Use songs with real preview URLs from the server, hide unplayable cards, and let Escape close the sheet - song share sheet in ChatThreadScreen.tsx | - | P3 later |
| CON-31 Photo (with image editor filters)  — sheet + editor open, Vivid applies; filter... | Needs AWS | CON-B42: in the photo editor at 390 px the filter chips (Original/Vivid/Cool/Warm) are...; Needs AWS/external service: AWS | Put the filter chips above the scroll layer (z-index/pointer-events) and make them 44 px - AttachmentPicker.tsx:243 | - | P3 later |
| CON-32 Video  — sheet opens; file pick | Needs AWS | Needs AWS/external service: AWS | - | - | P3 later |
| CON-33 File  — sheet opens ("up to 50 MB"); Hindi-named PDF | Needs AWS | CON-B52: fake "sent" and fake progress. sendAttachmentEnvelope returns silently with no...; CON-B56: receiver does fetch(ref.cdnUrl) on a URL from the peer's decrypted payload with...; CON-B63: CON-31–33 (code-only, backend s3PresignedUrlService.ts:281-296): the presigned...; Needs AWS/external service: AWS | Return an error (not silent success) when the socket/keys are missing and show real upload progress, not Math.random -... (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| CON-34 View-once  — text: "Tap to view" | Pass | CON-B61: prepareHistory copies unopened view-once items with their keys to other... | Do not copy unopened view-once keys to other devices and fix history chunking - historySync.ts:13-41 | - | - |
| CON-35 Schedule message  — clock button, In 1 hour / Tonight 8 PM / Tomorrow 9 AM / custom;... | Pass | CON-B59: the outbox keeps message PLAINTEXT in localStorage['skrimchat_message_outbox'],...; CON-B60: removeOutboxItem runs BEFORE sendQueuedMessage (:1520-1521) so a throw loses... | Encrypt (or avoid storing) outbox plaintext and decrypted history per account and clear it on logout - messageOutbox.ts:35-50,... (+ other fixes in MASTER_TABLE.md) | - | - |
| CON-36 Offline queue (messages sent when back online)  — offline send stays "queued"... | Fail | CON-B31: a failed send (network off) is almost invisible — a tiny crossed-out icon, no...; CON-B59: the outbox keeps message PLAINTEXT in localStorage['skrimchat_message_outbox'],...; CON-B60: removeOutboxItem runs BEFORE sendQueuedMessage (:1520-1521) so a throw loses... | Show "Failed - tap to retry" text, retry automatically when the network returns, and show a header banner while offline - ChatThreadScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-37 Disappearing messages timer  — no timer in 1:1; only Group Settings, not saved, no... | Fail | CON-B43: "Disappearing Messages" is not real. Only in Group Settings (1:1 has none). The... | Build real disappearing messages for 1:1 and groups (setting stored on server, inside the encrypted payload, admin check) or remove the option -... | - | P1 now |
| CON-38 Message actions: reply, react, copy, edit, recall, delete for me, forward, pin,... | Fail | CON-B44: Reply quote only shown to the sender; the quote is not in the encrypted payload...; CON-B45: "Copy" does nothing (ChatThreadScreen.tsx:3792-3799 only closes the menu; no...; CON-B46: "Forward" is fake. Sheet lists hard-coded "Priya, Arjun, Meera, Dev, Nisha"...; +3 more | Put the replied-to message id and a short quote inside the encrypted payload so the receiver sees the reply - ChatThreadScreen.tsx:1835... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CON-39 Pinned messages bar  — pin/2 pins/cycle/unpin work; lost on reload, not shared,... | Fail | CON-B47: pinned messages are screen state only (copies of full messages): lost on... | Store pinned message ids per chat (and share them with the chat) and re-read the live text - ChatThreadScreen.tsx pinned bar, conversations API | - | P2 soon |
| CON-40 Suggested replies  — chips invisible/untappable at 390 and 1440, fixed English | Fail | CON-B48: suggested-reply chips exist in the page but are invisible and untappable at 390... | Move the suggested-reply chips above the glow layer, translate them, and test in both languages - ChatThreadScreen.tsx:1810-1813, SuggestedReplies | CON-I03 | P2 soon |
| CON-41 Typing indicator  — tu2 sees "Typing…" live, clears by itself; emptying the box... | Pass | SET-B20: the server relays typing frames to the room without checking the sender's or... | Store the typing flag on the server and drop typing frames when sender or receiver disabled it - backend server.ts:2511-2523 | - | - |
| CON-42 Online now / real online status  — shows while the other is in app, gone ~30–40 s... | Pass | - | - | - | - |
| CON-43 Message ticks: sent / read / failed — one tick on send, blue double on read when... | Fail | CON-B33: Opening a chat with ≥2 unread messages (and sending a sticker) fires WebSocket...; CON-B52: fake "sent" and fake progress. sendAttachmentEnvelope returns silently with no...; CON-B53: the chat lock is only a render gate (:3175); WS join, inbox drain, history sync...; +1 more | Batch read receipts into one frame per chat and respect the message-read rate limit - ChatThreadScreen.tsx read-receipt effect (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CON-44 Translate a message  — Hindi/Telugu translate on device, "Only understood part of... | Pass | - | - | CON-I11 | - |
| CON-45 Shared Pulse / Spark / Vibe cards in chat — Pulse + Spark cards arrive live, survive... | Fail | CON-B49: in the "Send to…" sheet at 390 px the "Send to N" button is half behind the...; CON-B58: a shared Vibe becomes post_share and opens /post/<id>, which doesn't resolve... | Lift the "Send to N" button above the bottom bar and show a "Sent" toast - share/forward sheet component (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-46 Birthday wish pre-filled from Calendar — reminder today for tu2: "🎂 Wish" opens chat... | Pass | CON-B50: the pre-filled birthday text comes back after every reload, even after it was... | Clear the birthday pre-fill after it is sent (do not keep it in history state) - ChatThreadScreen.tsx birthday flow | - | - |
| CON-47 Offline delivery (missed messages arrive on open)  — tu2 away, tu1 sent Hindi +... | Pass | - | - | - | - |
| CON-48 History sync to my other devices  — tu1 on a second context/new device got the whole... | Pass | CON-B61: prepareHistory copies unopened view-once items with their keys to other... | Do not copy unopened view-once keys to other devices and fix history chunking - historySync.ts:13-41 | - | - |
| CON-49 Chat bond / streak details sheet  — flame opens sheet (1 Day, Started 8 Dec 2026,... | Pass | - | - | - | - |
| CON-50 Group info — opens from chat header; name/count/tabs OK phone+desktop; non-member... | Pass | CON-B84: Owner shown as "Admin" (API role is "owner"); no Owner label though only the...; CON-B88: Group Info tab labels cut: "MEMB", "POLL", "VIBE", phone and desktop.; CON-B85: Group avatar differs between chat header and Group Info for the same group.; +2 more | Show an "Owner" label for the owner role - GroupInfoScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | - |
| CON-51 Members — list/add/make admin/remove work across users and are role-checked by... | Fail | CON-B80: No visible feedback for group admin actions: GroupInfoScreen fires window event...; CON-B82: UI offers actions the server forbids: any admin sees Make Admin / Dismiss /...; CON-B83: Confirms and list preview use only the first word of the name: "Make Test an...; +4 more | Add a global toast listener for the skrimchat_toast event (or call the toast store directly) so admin actions and server refusals are shown -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CON-52 News — admin posts, members see it with correct timezone, Hindi OK; list is... | Fail | CON-B86: News / Polls / Vibes tabs and media count read this device's local chat history... | Read group media/polls/news from the server or history sync so new devices see them - GroupInfoScreen.tsx, historySync.ts | - | P2 soon |
| CON-53 Polls tab — create, vote, shows for all, Hindi/Telugu OK; device-local list | Pass | CON-B86: News / Polls / Vibes tabs and media count read this device's local chat history... | Read group media/polls/news from the server or history sync so new devices see them - GroupInfoScreen.tsx, historySync.ts | - | - |
| CON-54 Vibes tab — empty state OK; Send-to picker has no groups so tab can't be filled | Fail | CON-B92: Vibes tab says "Send in Connect" but the Send-to picker lists people only, no...; CON-B86: News / Polls / Vibes tabs and media count read this device's local chat history... | Include groups in the Send-to picker or change the tab text - Send-to sheet, GroupInfoScreen.tsx Vibes tab (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CON-55 Group settings — Edit Group Info only changes local state (not saved, others never... | Fail | CON-B81: "Edit Group Info" (name/description/emoji/photo) only does local setGroup(...)...; CON-B03: (Part 2 re-confirmed twice, also by UI review: Delete Group and "Group...; CON-B02: group description, rules and Private/Public type entered in the create flow are...; +1 more | Call updateGroup() (PATCH /groups/:id) from Edit Group Info and show the server result - GroupInfoScreen.tsx:~1632, groupsApi (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CON-56 Signal / mute — Mute sheet label lost on reload, muted member still gets Signal... | Fail | CON-B93: Group mute is fake in Group Info: isMuted is useState(false); 8 h / 1 week /... | Save group mute on the server per user with real durations and stop notifications while muted - GroupInfoScreen.tsx, ConnectScreen.tsx, backend... | - | P1 now |
| CON-57 Exit group — confirm, notice for others, group leaves list; lands on Pulse not... | Pass | CON-B94: After Exit Group the app goes to Pulse /, not Connect; no warning that an owner... | After Exit Group go to Connect and warn that the owner role passes on - GroupInfoScreen.tsx | - | - |
| CON-58 Delete group — button does nothing (re-confirmed) | Fail | CON-B03: (Part 2 re-confirmed twice, also by UI review: Delete Group and "Group... | Wire Delete Group (admin only, with confirm) and the Group Settings row to real server calls - GroupInfoScreen.tsx:525,551, backend groups route | - | P2 soon |
| CON-59 Invite link — copy/share/reset (with native confirm) work, old link 404 after reset,... | Fail | CON-B15: the system notice after joining a group by link reads "You added you"....; CON-B95: Copy Invite shows "Copied!" even if the clipboard write fails (empty catch)....; CON-B96: Opening Group Info as admin fires POST /groups/:id/invite-link every time...; +1 more | Fix the join notice text (use "<name> joined"), and add a confirm before resetting the invite link - group join handler, GroupInfoScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| CON-60 Media & files count — needs S3: group upload shows clear 'Upload failed'; count... | Needs AWS | CON-B86: News / Polls / Vibes tabs and media count read this device's local chat history...; Needs AWS/external service: S3: group upload shows clear 'Upload failed'; count could not be tested (device-local count  | Read group media/polls/news from the server or history sync so new devices see them - GroupInfoScreen.tsx, historySync.ts | - | P3 later |
| CON-61 Group 'Seen by' — names shown after all open it, survives reload; unbounded... | Pass | CON-B10: the Connect "Settings" gear does not open Connect settings. It navigates to... | Rename the gear to "Settings" with a clear label or open a real Connect settings sheet - ConnectScreen.tsx:1107 | - | - |
| CON-62 System notices — created/added/admin/removed/left/joined correct per viewer with... | Fail | CON-B97: Late-opened chat orders system notices by receive time (tu4: "removed tu5"...; CON-B15: the system notice after joining a group by link reads "You added you".... | Order system notices by the server event time and hide history from before the member re-joined - ChatThreadScreen.tsx, backend group events (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| CON-63 Removed from group banner — no banner; raw 'Not authorized to join room gconv-…'... | Fail | CON-B98: Removed member (CON-63): no "removed" banner. Raw "Not authorized to join room... | Show a "You were removed" banner, disable the composer and hide the raw room id error - ChatThreadScreen.tsx, groupAccess helper | - | P1 now |
| CON-64 Sender name/photo on group messages — coloured name + avatar + admin crown correct... | Pass | CON-B83: Confirms and list preview use only the first word of the name: "Make Test an...; CON-B10: the Connect "Settings" gear does not open Connect settings. It navigates to... | Use the full display name in the confirms and list preview - GroupInfoScreen.tsx, ConnectScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | - |

### 1.5 Calls & Live (CALL)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| CALL-01 Voice call 1:1 (ring, answer, decline, busy, timeout, hang up)  —... | Fail | CALL-B03: Callee sees placeholder name "Chat" instead of caller's name on incoming and...; CALL-B05: No ring timeout, no busy signal, no missed-call/call-log. After 90s both still...; CALL-B06: Callee hang-up can leave caller stuck in the call (timer keeps running 3+ min)....; +1 more | Pass the caller's real display name through the invite and show it on the incoming and in-call screens instead of "Chat" - callEngine.ts,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CALL-02 Video call 1:1  — ring/answer/two-way video PASS; phone layout broken, caller... | Fail | CALL-B04: Phone (390px) video call control bar is off-screen (x -233 to 623, not...; CALL-B10: Design: incoming voice screen overlaps title/buttons on short desktop and... | Make the video call control bar fit the phone width (flex-wrap, safe area, fixed bottom) - calling video call screen / CallControls component (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CALL-03 Mute mic / camera off / switch  — mute/camera/flip/speaker work; no remote... | Fail | CALL-B09: No remote mute / camera-off indicator: muted peer still shows speaking...; CALL-B04: Phone (390px) video call control bar is off-screen (x -233 to 623, not... | Show a muted icon and "camera off" avatar tile based on the remote's mute/camera state, and stop the speaking waveform when muted - calling tile... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CALL-04 Group call from a group chat — panel opens, controls have aria-labels; remote media... | Fail | CALL-B17: Group-call media never connects: caller sees phantom 'Guest local-…' tiles...; CALL-B18: Answering a group-call ring opens a 1:1 screen stuck on CONNECTING (named... | Debug group-call joining: use the real roster/roomId and fix the phantom guest tiles so every joiner sees all others - groupCall.ts, callEngine.ts,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CALL-05 Screen share — PASS in 1:1 (remote sees stream + banner); group remote receipt not... | Pass | - | - | - | - |
| CALL-06 Raise hand — callee's hand not shown to caller in 1:1; group remote not verifiable | Fail | CALL-B21: Raise hand one-way in 1:1: caller never sees callee's raised hand (peer id is... | Use the same peer id on both sides (the real user id, not chat id) for raise-hand events - callEngine.ts, callStore.ts | - | P2 soon |
| CALL-07 Emoji reactions — PASS in 1:1 and live stream; group: u2's reaction reached u1 but... | Pass | - | - | - | - |
| CALL-08 Picture-in-picture — PASS in 1:1 video (enter/exit); no PiP in group panel... | Pass | - | - | - | - |
| CALL-09 Call bookmarks — save works (POST 201, DB row); no screen lists bookmarks, callee... | Pass | CALL-B22: Call bookmarks can be saved but no screen lists or opens them; caller-side row...; CALL-B03: Callee sees placeholder name "Chat" instead of caller's name on incoming and...; CALL-B15: (code-only) Call bookmarks: silent localStorage fallback, save errors only... | Add a "Saved calls" screen that lists and opens call bookmarks, and store the real user id as contactId - callBookmarksStore.ts, new screen under... (+ other fixes in MASTER_TABLE.md) | - | - |
| CALL-10 Polls and tasks in a group call — sync works; panels unclickable (hidden behind chat... | Fail | CALL-B20: Group-call Polls and Tasks panels cannot be clicked (render behind chat... | Put the Polls and Tasks panels above the chat background (z-index) and show names instead of ids for assignees - GroupCollabCallPanel.tsx | - | P2 soon |
| CALL-11 Call error banner — PASS (mic blocked shows message, auto-dismiss ~7s); generic title | Pass | CALL-B15: (code-only) Call bookmarks: silent localStorage fallback, save errors only... | Remove the silent localStorage fallback, show save errors, and load bookmarks only after login; show names, not raw ids -... | - | - |
| CALL-12 Live streams /live — go live, discover, chat, reactions, polls, guest request work;... | Fail | CALL-B16: /live discover fails on first full page load: first stream-list request goes to...; CALL-B19: Live stream: approved guest never connects (host sees 'Guest local-…'...; CALL-B14: (code-only) Host controls (ParticipantList mute/remove/lock) unreachable in... | Call ensureStreamApiConfigured() before the first stream-list request so it goes to the backend URL - LiveStreamScreen.tsx:60-87 (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| CALL-13 Host controls — none reachable in group calls or live streams (no... | Fail | CALL-B14: (code-only) Host controls (ParticipantList mute/remove/lock) unreachable in... | Mount the host controls (ParticipantList) in group calls, send the viewer role on join so viewer counts work - GroupCollabCallPanel.tsx,... | - | P2 soon |

### 1.6 Pulse (PUL)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| PUL-01 Mood (pick mood for post, mood tabs on feed) — PASS: 6 mood cards in composer, label... | Pass | PUL-B01: with the backend down the Pulse feed fires an endless chain of page requests:...; PUL-B02: with the backend down the feed shows the raw browser text 'Failed to fetch' +... | Stop 'load more' after an error: show Try Again once, add back-off, only re-trigger on user action - PulseScreen.tsx (feed load-more sentinel),... (+ other fixes in MASTER_TABLE.md) | - | - |
| PUL-02 Write a post — works + persists + tu8/tu9 see it (Hindi/Telugu/emoji/HTML text... | Fail | PUL-B01: with the backend down the Pulse feed fires an endless chain of page requests:...; PUL-B02: with the backend down the feed shows the raw browser text 'Failed to fetch' +...; PUL-B03: PUL-01/02 (network log; re-checked 2026-12-09 with fresh_pul: /presence x11 in...; +3 more | Stop 'load more' after an error: show Try Again once, add back-off, only re-trigger on user action - PulseScreen.tsx (feed load-more sentinel),... (+ other fixes in MASTER_TABLE.md) | PUL-I01 | P1 now |
| PUL-03 Emoji — PASS: emoji (incl. ZWJ family, 🙏🎵📝) typed, saved and shown the same to... | Pass | - | - | PUL-I02 | - |
| PUL-04 Text post (background colour) — PASS: 10 colours, yellow post (dark text) saved as... | Pass | PUL-B15: composer toolbar at 390 px is a sideways-scrolling row, 'Write' is cut at the... | Wrap the composer toolbar into 2 rows at 390 px, centre the sheet at max ~560 px on desktop, use dark icons on light colours - PulseSheets.tsx | - | - |
| PUL-05 Photo post (one or many)  — picker + previews (many tiles, X to remove) work; Post | Needs AWS | Needs AWS/external service: AWS | - | PUL-I04 | P3 later |
| PUL-06 Video post  — video picker + preview work; Post | Needs AWS | Needs AWS/external service: AWS | - | - | P3 later |
| PUL-07 Music on a post — PASS: Library + Picks tabs (Picks = same tracks with rank numbers... | Pass | PUL-B11: in the Add Music picker the genre chip row is squashed to 13 px high (labels... | Give the genre chip row a fixed height (min 32 px); label the Picks tab honestly or drop rank numbers - music picker in PulseSheets.tsx | PUL-I04 | - |
| PUL-08 Poll post + voting  — PASS: 3-option Hindi/Telugu poll, tu8 voted + changed vote,... | Pass | - | - | - | - |
| PUL-09 Long article post (themes Dawn/Forest/Neon…)  — article with forest cover posts,... | Fail | PUL-B08: if the article cover PHOTO can't be uploaded, Post does nothing and shows... | Show the error inside the composer (same banner as photo posts) instead of the dead skrimchat_toast - PulseSheets.tsx, PulseScreen.tsx | PUL-I04 | P2 soon |
| PUL-10 Pulse Battle post  — not available: no way to create or see a battle, only dead mock... | Fail | PUL-B12: Pulse Battle does not exist for real users. PulseBattleCard... | Remove the dead PulseBattleCard and fake vote code (or build battles for real with a backend) - PulseScreen.tsx:1462, skrimAlgorithm.ts | - | P3 later |
| PUL-11 Time capsule (opens later)  — create via UI works, sealed card with live countdown... | Fail | PUL-B05: reacting and commenting is NOT blocked for sealed Time Capsules or unpublished...; PUL-B10: Time Capsule composer: the default time is now+5 min but the same screen says... | Make comments/reactions routes use the same visibility check as GET /posts/:id (hide sealed capsules and unpublished scheduled posts) - signaling... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| PUL-12 Schedule a post + "Scheduled Pulses" list  — scheduling works (UI 'Tomorrow 9AM' =... | Fail | PUL-B09: the 'Scheduled Pulses' list is dead. Scheduling is now done by the server, but...; PUL-B06: unpublished data is shown to a DIFFERENT account on the same browser. (a) tu6's...; PUL-B05: reacting and commenting is NOT blocked for sealed Time Capsules or unpublished... | Fill the Scheduled Pulses list from the server's scheduled:true posts and add Reschedule / Post now / Cancel in the menu - PulseScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | PUL-I03 | P1 now |
| PUL-13 Drafts  — Cancel saves ('Saved to Drafts'), badge, resume after reload (text, mood,... | Fail | PUL-B06: unpublished data is shown to a DIFFERENT account on the same browser. (a) tu6's...; PUL-B07: 'Saved to Drafts' is shown but nothing is saved when the draft is large (7 MB...; PUL-B13: Collab post accepts 'Add 2 photos — yours, then theirs' with 4 photos ; no... | Key drafts, scheduled device copies and other skrimchat_* device keys by user id, and clear them on logout - PulseScreen.tsx, PulseSheets.tsx,... (+ other fixes in MASTER_TABLE.md) | PUL-I03 | P1 now |
| PUL-14 Tag people / collab partner  — Tag works (tu8+tu9 tagged, 'with @…' line, mention... | Needs AWS | PUL-B13: Collab post accepts 'Add 2 photos — yours, then theirs' with 4 photos ; no...; PUL-B14: the 'tagged you in a post' notification opens the Pulse feed at the top (not...; Needs AWS/external service: 2 photos = S3, so the real collab post could not be sent; no photo-count check  | Check exactly 2 photos for a collab post, and keep the partner/poll/schedule/capsule/article settings in saved drafts - PulseSheets.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| PUL-15 Comment controls (turn off, filter words)  — server side works (comments off | Fail | PUL-B32: 'Comment settings' (turn comments off / filter words) is dead for the author. ⋯...; PUL-B25: PARTLY CONFIRMED in browser (tu8, 2026-12-09): (1) a keyword-filtered comment...; PUL-B33: at 390x844 the bottom nav bar and the + button sit ON TOP of every Pulse bottom... | Compare the post author with currentUser.username/id instead of the missing handle field - PulseScreen.tsx:4280, useCurrentUser (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PUL-16 Feed tabs: For You / Following / Trending  — For You, Following (only followed... | Fail | PUL-B24: CONFIRMED in browser (tu8, Following tab, 390 px): tu8 follows only tu6/tu9;...; PUL-B29: CONFIRMED in browser (tu9 follows 3 people, backend stopped): the Following tab...; PUL-B01: with the backend down the Pulse feed fires an endless chain of page requests:...; +3 more | Make pull-to-refresh and the new-posts button use the Following authorIds on that tab, add try/catch with an error message, and call setNewPostsCount... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PUL-17 Reactions (pick reaction, who reacted)  — PASS: long-press picker (9 reactions), tu8... | Pass | PUL-B20: CONFIRMED live. (private) tu10 non-follower of private tu6: POST... | Use the visibility helper in comments/reactions/saves and skip notifications from blocked users - signaling reactionsRegistry.ts:117,... | - | - |
| PUL-18 Comments + replies, delete comment  — comment + reply (Hindi/Telugu/emoji) work, tu6... | Fail | PUL-B27: CONFIRMED in browser (tu8 + tu6, comment sheet has only ⚡ count and Reply under...; PUL-B33: at 390x844 the bottom nav bar and the + button sit ON TOP of every Pulse bottom...; PUL-B25: PARTLY CONFIRMED in browser (tu8, 2026-12-09): (1) a keyword-filtered comment...; +2 more | Add a Delete button on your own comments (and 'Remove' for the post owner) that calls the existing deleteComment - PulseSheets.tsx,... (+ other fixes in MASTER_TABLE.md) | PUL-I05 | P1 now |
| PUL-19 Save / unsave post  — PASS: save from feed (toast, bookmark fills), appears in... | Pass | PUL-B34: the full-screen viewer (opened from a profile tile too: shows 'Just now' for a... | Rename the viewer's red Delete to 'Remove from Saved', use the real author handle, real time label, hide 'Original Audio' on text posts, show Saved... | - | - |
| PUL-20 Repost, Quote & Repost, undo  — Instant Repost + Quote & Repost (Hindi/Telugu quote)... | Fail | PUL-B35: there is no way to undo a Pulse repost. After an Instant Repost, tapping repost...; PUL-B36: the repost counter is only on the device: tu8 saw '1' right after reposting but...; PUL-B19: CONFIRMED live: (private) tu10 (non-follower) POST /reposts {pulse_post,...; +2 more | Add 'Undo repost' in the post menu and Reposts tab using deleteRepost - repostsApi.ts, PulseScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PUL-21 Share: Send in Connect, Share as Spark, share externally (WhatsApp etc.), copy link ... | Fail | PUL-B33: at 390x844 the bottom nav bar and the + button sit ON TOP of every Pulse bottom...; PUL-B37: 'Send in Connect' says 'Pulse sent to @testuser8!' and the message IS stored...; PUL-B38: 'Share as Spark' makes the Spark from the plain text only (server Spark text =...; +1 more | Raise the bottom-sheet z-index above the nav bar or add bottom padding equal to the nav height - PulseSheets.tsx (comments/share/reshare sheets), nav... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PUL-22 Post "⋯" menu: edit, delete, copy link, follow, hide, mute, block, report  — Edit... | Fail | PUL-B31: CONFIRMED part (tu8): ⋯ → Hide this post removes the post and shows 'Hidden —...; PUL-B17: CONFIRMED live (2026-12-09), both parts. (a) PRIVATE: tu6 set account private;...; PUL-B19: CONFIRMED live: (private) tu10 (non-follower) POST /reposts {pulse_post,...; +3 more | Filter reposts by the hidden-ids list, and move Hide to the server per account - PulseScreen.tsx, savedStore.ts; device-key scoping same root cause... (+ other fixes in MASTER_TABLE.md) | PUL-I06 | P1 now |
| PUL-23 Full-screen post viewer  — opens from Identity tiles (own, Saved, Reposts, other's... | Fail | PUL-B34: the full-screen viewer (opened from a profile tile too: shows 'Just now' for a...; PUL-B33: at 390x844 the bottom nav bar and the + button sit ON TOP of every Pulse bottom...; PUL-B42: on ANOTHER user's profile (tu9 → /profile/testuser6) the tile of a sealed Time... | Rename the viewer's red Delete to 'Remove from Saved', use the real author handle, real time label, hide 'Original Audio' on text posts, show Saved... (+ other fixes in MASTER_TABLE.md) | PUL-I06 | P1 now |
| PUL-24 Hashtag page /hashtag/:tag  — works for English tags (count, posts, tap | Fail | PUL-B40: hashtags with vowel signs are broken. A post 'PUL24 हिंदी टैग #पोस्ट और #తెలుగు...; PUL-B18: CONFIRMED live + in the browser (screenshot... | Allow \p{M} (combining marks) in the client hashtag regex and the server tag rule, and fix the 400 error text - HashtagScreen.tsx:14/45, signaling... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PUL-25 Open a shared post link /post/:id  — other user's post and own post open (feed with... | Fail | PUL-B30: CONFIRMED in browser (tu8): /post/<id of a deleted post> and...; PUL-B17: CONFIRMED live (2026-12-09), both parts. (a) PRIVATE: tu6 set account private;... | Show a 'Post not available' message when the post is deleted, blocked or invalid - PulseScreen.tsx:4231-4254, PostDetailScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PUL-26 "New posts" button / pull to refresh  — pull-to-refresh refreshes the list, but on... | Fail | PUL-B24: CONFIRMED in browser (tu8, Following tab, 390 px): tu8 follows only tu6/tu9;... | Make pull-to-refresh and the new-posts button use the Following authorIds on that tab, add try/catch with an error message, and call setNewPostsCount... | - | P1 now |
| PUL-27 Pinned posts  — pin up to 3 on Identity (server enforces: 4th | Fail | PUL-B41: works (3 pins on Identity, pinned first with a pin icon, tu9 sees them first on...; PUL-B22: GET /users/local-testuser6/pinned-posts as non-follower tu10 of a PRIVATE user...; PUL-B42: on ANOTHER user's profile (tu9 → /profile/testuser6) the tile of a sealed Time... | Show the pin control always on phone (44 px, ⋯ menu) and show the server error for the 4th pin; Same root cause as CON-B80 for the dead toast -... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| PUL-28 Add a post as a chapter to a book  — PASS: article | Pass | - | - | - | - |

### 1.7 Spark (stories) (SPK)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| SPK-01 Create a text Spark (theme, mood)  — PASS: Hindi/Telugu text, mood saved, 1 POST... | Pass | - | - | - | - |
| SPK-02 Create a photo / video Spark (camera or gallery, filters, trim)   — needs S3:... | Needs AWS | SPK-B01: (Also SPK-09: Add Yours prompt/chain has no backend field, chain count is a...; SPK-B12: GET /sparks twice per Pulse load, /user-stats/me and saved-items doubled,...; Needs AWS/external service: AWS, S3: /media/presigned-url returns 503 locally; honest alert shown, no POST /sparks, no blob: URL sent. Camera/filters/trim not exercised. Filters/trim not saved to server  | Add a validated size-capped stickers JSON (+ overlay, filter, trim) to the backend schema/service/migration, send and render it; or hide the UI that... (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| SPK-03 Music, mentions, tag people, question, challenge, link on a Spark | Fail | SPK-B01: (Also SPK-09: Add Yours prompt/chain has no backend field, chain count is a...; SPK-B02: Q&A, quiz, slider, link, countdown panels cannot be opened:...; SPK-B04: Fake success: Q&A answer toasts "Answer sent to @user!" but is only written to...; +1 more | Add a validated size-capped stickers JSON (+ overlay, filter, trim) to the backend schema/service/migration, send and render it; or hide the UI that... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SPK-04 Who can see: Everyone / Followers / Close Friends | Fail | SPK-B03: Text Sparks have no Everyone/Followers/Close Friends picker; it shows only for... | Show the audience picker in text mode too - SparkCreator.tsx (~1268) | - | P2 soon |
| SPK-05 Collab Spark (invite partner, accept) | Fail | SPK-B06: collabPartnerUserId not validated: self, unknown or blocking users accepted;...; SPK-B07: respondToCollab skips the expiry check and the partner-visibility check;...; SPK-B08: Collab accept/decline writes localStorage and uses an...; +1 more | Reject self/unknown/blocked partners at create; hide declined collabs from non-authors - sparksService.ts, contentRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SPK-06 Spark row on Pulse, mood filter for Sparks | Fail | SPK-B09: If GET /sparks fails only own cached Sparks show, silently, no error or retry;...; SPK-B17: SparkRow calls the unverified third backend apiClient.get('/sparks') on every...; SPK-B18: Viewer: Space does not pause; intensity meter (27x259 at x351) covers the right... | Show an error/"Try again" state and an "offline, showing yours" note; add friendly empty text - mockServices.ts, PulseScreen.tsx:4634 (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SPK-07 Spark viewer: next/prev, pause  — PASS: 5.0s per Spark, progress bars, tap 30%/70%,... | Pass | SPK-B18: Viewer: Space does not pause; intensity meter (27x259 at x351) covers the right...; SPK-B11: Insights @390: Quick actions covered by text, 32x32 unlabeled buttons,... | Add Space toggle, pointer-events:none on meter outside thumb, filter grouped Sparks by mood, cache replies per id - SparkViewer.tsx (~954, ~2037),... (+ other fixes in MASTER_TABLE.md) | - | - |
| SPK-08 Reply to a Spark (goes to chat) | Fail | SPK-B13: Reply to a Spark is a private server comment (POST /comments/spark/:id,... | Decide intent: send via sendChatMessageHeadless to the author's real dm- chat, or correct the item/CLAUDE.md - SparkViewer.tsx, e2e/chatSend.ts | - | P2 soon |
| SPK-09 "Add Yours" | Fail | SPK-B01: (Also SPK-09: Add Yours prompt/chain has no backend field, chain count is a... | Add a validated size-capped stickers JSON (+ overlay, filter, trim) to the backend schema/service/migration, send and render it; or hide the UI that... | - | P1 now |
| SPK-10 Insights: total views + seen by (owner only) | Fail | SPK-B15: POST /content/spark/:id/view skips the visibility check (getSpark(id,null)):...; SPK-B16: "Seen by" preview order is reversed (.reverse() on an already newest-first... | Call getSpark(id, viewerUserId) and return 404 if not visible - contentRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SPK-11 Add to highlight / create highlight / remove | Fail | SPK-B25: Highlights: no per-user cap on Sparks/collections, client-chosen collection id,... | Add caps (e.g. 100 Sparks/20 collections), https-only cover, show added state + visible remove button, cache calls - sparksService.ts,... | - | P3 later |
| SPK-12 Delete, save, copy link, report Spark, block user | Fail | SPK-B19: Delete shows "Spark deleted successfully" and closes before the server answers;...; SPK-B20: Save is fake: writes Spark id to non-per-user localStorage...; SPK-B21: Report sheet: story auto-advances while the sheet is open, so the report goes...; +1 more | Make onDelete return a result; toast success only on success, error toast otherwise - SparkViewer.tsx, SparkDetailScreen.tsx, PulseScreen onDelete (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SPK-13 Re-share a post as a Spark | Fail | SPK-B23: Re-share source not validated: u8 re-shared u6's close-friends Spark (201) and...; SPK-B24: Re-shared Spark shows no "Re-shared from @user" credit though resharedFrom is... | On create load the source with visibility+block rules; reject 404/403 if missing/hidden, notify only then, inherit/limit visibility -... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SPK-14 Open a shared Spark link /spark/:id  — PASS: owner/other user open it,... | Pass | SPK-B26: Malformed id /spark/not-a-real-id shows "couldn't load, check connection" + Try... | Treat 400/404 as not available; use shareLinkFor everywhere and toast on clipboard failure - SparkDetailScreen.tsx, SparkViewer.tsx | - | - |

### 1.8 Vibes (VIB)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| VIB-01 Vibes feed: For You / Fresh / Trending / Orbit (nearby) | Fail | VIB-B08: at 390 the tab strip is crowded: Refresh (40×40) and "+" (40×40) overlap...; VIB-B10: (code-only) Feed lists (For You/Fresh/Trending/Orbit) and GET /vibes/:id...; VIB-B11: Opening Vibes calls GET /vibes?limit=12 then GET /vibes?limit=8&offset=1;... | Move +/Refresh out of the tab row, make tabs 44 px with scroll fade, use buttons not divs, raise small text/contrast - VibesScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| VIB-02 New Vibe: video / photo / text, mood, colour, language, hashtags, music   — text... | Needs AWS | VIB-B05: Many Vibes buttons have no aria-label: 9 colour swatches 36×36, comment Send...; VIB-B06: post hard-codes creatorCountry "India" (and local copy vibeScore 100);...; VIB-B09: Offline post alert shows raw "Failed to fetch" in a browser alert(); comment...; Needs AWS/external service: AWS | Add aria-labels - VibesScreen.tsx, PulseSheets.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| VIB-03 ⚡ react, double-tap, hold for reaction picker | Fail | VIB-B01: press-and-hold reaction picker is 566 px wide on a 390 px phone (x=-254..312):... | Make the picker wrap/scroll and stay inside the viewport (left/right 8px, flex-wrap), use buttons with aria-labels - VibesScreen.tsx (~1790,... | - | P2 soon |
| VIB-04 Comments  (cross-user OK, Hindi/Telugu OK, script text escaped; comment-load error... | Pass | - | - | - | - |
| VIB-05 Reshare + undo, "🔁 X reshared" in feed | Fail | VIB-B03: after reshare + reload the original shows twice in For You (once "You...; VIB-B04: reshare count shows 0 after reload while button is green; also (code-only)... | De-duplicate repost items against originals in the feed merge - VibesScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| VIB-06 Share / send to chat | Fail | VIB-B02: "Send in Connect" closes the sheet with no toast and no error; no message...; VIB-B07: "Send to N" button (350×52 at y=760) sits under the bottom nav (starts y=783.7)... | Check handleSendInApp and sendChatMessageHeadless, show success/error toast - PulseSheets.tsx (~797), chatSend.ts, VibesScreen.tsx (~1260/2003) (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| VIB-07 Save  (minor: VIB-B16, B17) | Pass | - | - | - | - |
| VIB-08 Follow the creator from a Vibe | Pass | - | - | - | - |
| VIB-09 Delete my Vibe  (stale notification: VIB-B15) | Pass | - | - | - | - |
| VIB-10 Tappable #tags and @mentions | Fail | VIB-B13: Devanagari/Telugu hashtags are cut to the first letter ("#हिंदी" shows chip...; VIB-B14: tapping your own @mention opens /profile/<yourself> with "Follow ⚡"; tapping... | Add \p{M} to the tag character class - VibesScreen.tsx (~141,143,163,167,1492, 2228); check server filter vibesService.ts (~283) and Pulse hashtag... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VIB-11 Open a shared Vibe link | Fail | VIB-B15: link to a missing or deleted Vibe (/vibes?id=...) shows no message, just the... | Show "This Vibe was removed or doesn't exist" on 404; delete notifications when a Vibe is deleted - VibesScreen.tsx (?id= handler), vibesService.ts... | - | P2 soon |

### 1.9 Discover (DIS)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| DIS-01 All — content/cross-user/reload OK; slow/duplicate calls, design | Fail | DIS-B07: Every filter tab (even Games/Surprise/Your People) loads the Vibes bundle:...; DIS-B09: Measured: filter pills 36px high (5), "Hashtags" pill off-screen at 390 with no...; DIS-B02: Fetch failures are swallowed on every tab; with the backend down the screen... | Load Vibes only on All/Surprise/Trending, share one cached recent-vibes fetch and one trending fetch, batch follow-status, bind only touch or only... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| DIS-02 Games — works, empty state OK; unnamed 16x16 button | Fail | DIS-B09: Measured: filter pills 36px high (5), "Hashtags" pill off-screen at 390 with no... | Make pills 44px, add button roles/aria-labels, use role=dialog on room overlay, raise font sizes, add bottom padding for nav, pick text colour by... | - | P2 soon |
| DIS-03 Trending — ranks by reactions, cross-user OK; errors shown as empty | Fail | DIS-B02: Fetch failures are swallowed on every tab; with the backend down the screen...; DIS-B07: Every filter tab (even Games/Surprise/Your People) loads the Vibes bundle:... | Keep an error flag per section and show "Couldn't load, try again" + Retry button - DiscoverScreen.tsx (loadAll, TrendingSection, HashtagsSection,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| DIS-04 Hashtag — Hindi/Telugu tags missing | Fail | DIS-B01: Hindi/Telugu hashtags never show in Trending Hashtags: regex...; DIS-B02: Fetch failures are swallowed on every tab; with the backend down the screen... | Add \p{M} to the character class - DiscoverScreen.tsx (~line 796, HashtagsSection); check the Pulse/Vibes hashtag-click code too. (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| DIS-05 Rising — works, relative times OK; errors shown as empty, design | Fail | DIS-B02: Fetch failures are swallowed on every tab; with the backend down the screen...; DIS-B09: Measured: filter pills 36px high (5), "Hashtags" pill off-screen at 390 with no... | Keep an error flag per section and show "Couldn't load, try again" + Retry button - DiscoverScreen.tsx (loadAll, TrendingSection, HashtagsSection,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| DIS-06 Language (language rooms) — 50 rooms, Hindi/Telugu search OK; div-as-button, small... | Fail | DIS-B09: Measured: filter pills 36px high (5), "Hashtags" pill off-screen at 390 with no... | Make pills 44px, add button roles/aria-labels, use role=dialog on room overlay, raise font sizes, add bottom padding for nav, pick text colour by... | - | P2 soon |
| DIS-07 Top creators — list/profile open OK; blocked/private can appear, followed excluded | Fail | DIS-B03: Search ignores blocks and privacy: searchUsers returns private accounts'...; DIS-B09: Measured: filter pills 36px high (5), "Hashtags" pill off-screen at 390 with no... | Pass caller id and filter blocked-either-way pairs, strip private fields, skip private authors unless followed - discoverService.ts,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| DIS-08 Surprise me — opens a real vibe in 2 taps (backend-down: no message | Pass | DIS-B13: Backend stopped: Your People says "Follow creators to see their newest Vibes"... | Same fix as DIS-B02, plus a toast on Surprise failure - DiscoverScreen.tsx. | - | - |
| DIS-09 Your people — follow | Fail | DIS-B13: Backend stopped: Your People says "Follow creators to see their newest Vibes"...; DIS-B14: Profile showed "0 POSTS / No posts yet" for users who have vibes, and follower... | Same fix as DIS-B02, plus a toast on Surprise failure - DiscoverScreen.tsx. (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| DIS-10 Search (people, posts, Vibes, worlds, recent searches) — works, no crash on ( c++;... | Fail | DIS-B03: Search ignores blocks and privacy: searchUsers returns private accounts'...; DIS-B04: HighlightText builds new RegExp((${highlight})) from the raw query; typing (,...; DIS-B10: Searching your own name lists yourself in PEOPLE with a Follow button; own...; +3 more | Pass caller id and filter blocked-either-way pairs, strip private fields, skip private authors unless followed - discoverService.ts,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| DIS-11 Suggested creators + follow — follow/unfollow OK; Hype issues | Fail | DIS-B06: Rising Creators "Hype" follow button: re-resolves username to id per row (N...; DIS-B12: Rate-limit text "Too many requests. Try again later." shows raw inside... | Replace with FollowButton userId={creator.userId} and drop local state - PreSearchBentoGrid.tsx. (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| DIS-12 Hot Vibe / Trending Now — card opens vibe, Trending Now lists #1 | Pass | - | - | - | - |
| DIS-13 Songs in Vibes  (blocked: card only shows when a vibe has a real song track; no test... | Blocked | Retest later / blocked (see section 5) | - | - | P3 later |
| DIS-14 Suggested worlds / "Top community hubs" card — world card opens /world/lk-voice-test... | Pass | - | - | - | - |
| DIS-15 Vyapora card (phone entry to Vyapora) — opens /vyapora at 390 | Pass | - | - | - | - |
| DIS-16 Pull to refresh — one refresh per pull, but ~10 repeat calls | Fail | DIS-B07: Every filter tab (even Games/Surprise/Your People) loads the Vibes bundle:... | Load Vibes only on All/Surprise/Trending, share one cached recent-vibes fetch and one trending fetch, batch follow-status, bind only touch or only... | - | P2 soon |

### 1.10 Orbit (ORB)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| ORB-01 Request accept (icebreaker requests inbox: accept / decline) | Fail | ORB-B12: Icebreaker sheet says "Your identity stays hidden until X accepts", but... | Either hide nickname/bio/interests until accepted or change the sheet copy to say the nickname is visible - OrbitScreen.tsx / IcebreakerSheet.tsx,... | - | P2 soon |
| ORB-02 Message (after match, reveal + chat) - reveal only on explicit tap, no real id... | Pass | - | - | - | - |
| ORB-03 Match percentage | Fail | ORB-B16: Match % is asymmetric (viewer's own interest count): Sam saw Ravi 53% while... | Use a symmetric formula (e.g. Jaccard) and fix singular text - orbitService.ts, OrbitScreen.tsx. ORB-03, ORB-06 | - | P3 later |
| ORB-04 Love (opens Love mode) - opens /orbit/love, DOB gate shown | Pass | - | - | - | - |
| ORB-05 Orbit profile setup + edit  - validates, persists, HTML escaped (design | Pass | ORB-D01: Measured: @390 profile setup bio textarea (335x61 @y776) covered by bottom nav;... | Add bottom padding to the setup sheet, raise tap targets to 44 px, add aria-label to close/icon buttons, darken low-contrast labels -... | - | - |
| ORB-06 Share location / nearby people list | Fail | ORB-B02: With location denied/unsupported the Orbit list never loads: banner says...; ORB-B15: Error screen shows raw "Failed to fetch"; "Try Again" does...; ORB-B16: Match % is asymmetric (viewer's own interest count): Sam saw Ravi 53% while... | When location is denied, set isLoading=false and show an honest empty state "Turn on location to see people nearby" with an Enable button; drop the... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| ORB-07 Send icebreaker ("Say Hi"), daily limit  (blocked: Say Hi + counter 9/10 work; limit... | Blocked | Retest later / blocked (see section 5) | - | - | P3 later |
| ORB-08 "Your matches" list  - works, hidden for new user (matched person also repeats in... | Pass | - | - | - | - |
| ORB-09 Orbit mood | Fail | ORB-B19: Mood, visible-for, radius and age filter live only in localStorage... | Read mood/radius/duration from the server (add to preferences GET) or do not post defaults - useOrbit.ts, orbitApi.ts. ORB-09, ORB-10 | - | P2 soon |
| ORB-10 Settings: distance, age filter, visibility, safety mode | Fail | ORB-B18: Age filter is applied twice: server filters on real DOB, then the app filters...; ORB-B19: Mood, visible-for, radius and age filter live only in localStorage...; ORB-B21: With backend stopped, changing a setting shows raw "Failed to fetch" and the... | Delete the age check in visibleUsers and trust the server - useOrbit.ts. ORB-10 (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| ORB-11 Date of birth prompt for age filter | Fail | ORB-B20: DOB prompt silently accepts an under-18 date; after Save the user is locked out...; ORB-B01: (code-only) Date of birth can be overwritten any time (date_of_birth =...; ORB-B11: (code-only) "Has DOB" flag is read from localStorage... | Warn/block under-18 in the DOB prompt and give the lockout screen a real explanation, no Try Again - OrbitSettingsSheet.tsx DOB prompt,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| ORB-12 Verified badge | Needs AWS | Needs AWS/external service: AWS: real Cognito verification; badge + verified-only mode work locally | - | - | P3 later |
| ORB-13 Block / unblock, blocked list | Fail | ORB-B03: (code-only) Orbit blocks (orbit_blocks) and Love/global blocks (blocked_users)...; ORB-B04: (code-only) respondToRequest/revealRequest never re-check blocks: after B...; ORB-B06: (code-only) Blocked list is only a localStorage cache (no GET endpoint): new...; +1 more | Make Orbit findNearby/createRequest/accept/reveal also check blocked_users, and make blocks write to both (one shared helper) - orbitService.ts,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| ORB-14 Report user  - 8 reasons, validation 400s OK (raw error text | Pass | ORB-B28: If Love "enable" fails, the whole consent screen is replaced by "Couldn't load... | Show inline friendly error on the consent screen - LoveScreen.tsx, ReportUserSheet.tsx. ORB-14, ORB-16 | - | - |
| ORB-15 Follow a match after reveal  - works, Signal notification shown (only on People... | Pass | - | - | - | - |
| ORB-16 18+ gate and consent screen | Fail | ORB-B01: (code-only) Date of birth can be overwritten any time (date_of_birth =...; ORB-B28: If Love "enable" fails, the whole consent screen is replaced by "Couldn't load... | Make DOB write-once (reject a later change of a stored DOB) - userProfileService.ts and the users PATCH route (backend). ORB-11, ORB-16 (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| ORB-17 Love profile | Needs AWS | Needs AWS/external service: AWS: S3 photo/video upload "not configured"; basics/prompts/Hindi saved OK; see ORB-B25 | - | - | P3 later |
| ORB-18 Compatibility questions + Vibe Check picks | Fail | ORB-B26: PUT /love/answers and /love/vibe-picks return 200 for unknown questionId / pick...; ORB-B27: Compatibility question "What are you looking for?" repeats the profile "Looking... | Return 400 for unknown ids - loveRegistry.ts, loveService.ts. ORB-18 (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| ORB-19 Discover tab modes | Fail | ORB-B29: Love discover: when the fetch fails the screen shows "Failed to fetch" AND the... | Show error + Retry instead of empty state; remove card only after server success; save or label the mode as temporary - LoveScreen.tsx. ORB-19,... | - | P2 soon |
| ORB-20 Like photo/answer/video with note, pass | Fail | ORB-B29: Love discover: when the fetch fails the screen shows "Failed to fetch" AND the... | Show error + Retry instead of empty state; remove card only after server success; save or label the mode as temporary - LoveScreen.tsx. ORB-19,... | - | P2 soon |
| ORB-21 Likes tab  - incoming/outgoing, notes, like back, persists | Pass | - | - | - | - |
| ORB-22 Matches tab | Pass | ORB-B32: WebSocket connect limit is per IP ("connect rate limit exceeded", ~160... | Raise or key the WS connect limit per user/token instead of only IP - signaling ws rate limiter (backend) | - | - |
| ORB-23 The Experiment | Fail | ORB-B31: Experiment sheet: Connection game row label "TEST USE?" cut off at 390 (peer... | Let the label wrap, add dialog role + Esc + 44 px close - ExperimentSheet.tsx | - | P3 later |
| ORB-24 Unmatch, report, block | Fail | ORB-B29: Love discover: when the fetch fails the screen shows "Failed to fetch" AND the...; ORB-B08: (code-only) No logAudit on any Love route (enable/consent, delete-all, report,... | Show error + Retry instead of empty state; remove card only after server success; save or label the mode as temporary - LoveScreen.tsx. ORB-19,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| ORB-25 Who can see me, pause, delete my dating data | Fail | ORB-B10: (code-only) Delete my dating data is fragile: S3 delete failures swallowed,...; ORB-B30: Delete my dating data failure shows raw "Failed to fetch" at the top of the... | Wrap DB deletes in a transaction, log S3 failures, delete related notifications - loveService.ts. ORB-25 (+ other fixes in MASTER_TABLE.md) | - | P2 soon |

### 1.11 Worlds (WLD)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| WLD-01 Worlds list, categories, search with filters | Fail | WLD-B12: (code-only) Search overlay: interest chips/Category filter send "Gaming" but...; WLD-B13: (code-only) Category lists disagree: Worlds home has 12 tiles,...; WLD-B10: Worlds home repeats the same cards in My Worlds, Trending and Explore; a member... | Use worldInCategory; escape query before RegExp; remove unsupported filters - WorldSearch.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| WLD-02 Create a World (free / paid, public / private, category, photo) | Fail | WLD-B01: World name box strips every non a-z/0-9/space character; Hindi/Telugu names,...; WLD-B15: (code-only) Every paid World card shows fixed "7 days free" badge and create...; WLD-B16: (code-only) Cover photo is read as data: URI and anything over 2048 chars is... | Allow Unicode letters/numbers: /[^\p{L}\p{N} '\-&]/gu - CommunityCreateFlow.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| WLD-03 Join / leave / request to join / cancel request | Fail | WLD-B06: A user who requested to join a private World cannot cancel the request: button...; WLD-B08: Offline Join shows raw "Failed to fetch" under the card (no fake success, join... | Make "Request Sent" a button calling cancelRequest - WorldDetailScreen.tsx, WorldsScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| WLD-04 Approve / deny join requests | Fail | WLD-B07: Denied user gets no notification; World page just shows "Request to Join" again...; WLD-B20: (code-only) Approve/deny UPDATE without status='pending': an owner can approve... | Send a world_join_denied notification or show "Request declined" - worldsService.ts (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| WLD-05 World feed: post text / image / video, tags, announcements, events with RSVP, polls,... | Fail | WLD-B02: Future scheduled posts are returned by the API to every member with full text;...; WLD-B03: Event date/time is stored without a timezone, so every viewer sees the...; WLD-B04: Schedule picker accepts past dates; post goes live immediately with no warning. | Server: in listPosts/getPost hide scheduled_for>now() except for author/admins; delay notification until release; client: render queue only for... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| WLD-06 Comments and likes on World posts  (note: WLD-B29, WLD-B30) | Pass | - | - | - | - |
| WLD-07 Members tab with roles (Owner / Admin / Mod / Member), change role | Fail | WLD-B24: Admin can demote/remove an Owner (or another Admin) through the role API; UI...; WLD-B31: (code-only) Members list returns every member's real Cognito sub to any member... | In changeRole reject changes to an owner unless caller is owner; decide/enforce admin-vs-admin rule - worldsService.ts, worldsRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| WLD-08 About tab: rules, owner, "You might also like"  (note: WLD-B03, WLD-B32 code-only) | Pass | - | - | - | - |
| WLD-09 Wiki  (HTML shown as plain text, member has no Edit, non-member 403) | Pass | - | - | - | - |
| WLD-10 Voice room: start, join, speak/listen, raise hand, host controls, end for everyone ... | Fail | WLD-B25: Voice room listener roster is wrong: a listener joining after the host does not...; WLD-B26: Non-member sees "+ Start a Room" and can finish the start flow; fails silently...; WLD-B27: Voice room controls (mic, hand, react, volume, manage, leave 60x60,...; +1 more | Seed roster from room.remoteParticipants on connect and use world member names - sfuCall.ts (~278), voiceRoomStore.ts displayFor (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| WLD-11 World activity page | Fail | WLD-B35: World activity: "Read"/"Delete" row buttons are covered by the row text on...; WLD-B36: Opening /worlds/activity calls user-stats/me twice and notifications twice... | Add visible mark-read/delete buttons for non-touch; persist hidden ids or server delete; add loading/error state; label old group "Earlier"; filter... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| WLD-12 World notifications settings  (toggle persists; Comments off created no notification... | Pass | - | - | - | - |
| WLD-13 Paid access: set price, disable, pay (UPI / card / coins) | Needs AWS | Needs AWS/external service: external: Razorpay; fails honestly locally, error text bug PRO-B04; payment bypass PRO-B02 code-only, Razorpay for real UPI/card payment; set price/disable/403s/coins 402 tested live; findings WLD-B37, WLD-B38, WLD-B39 | - | - | P3 later |
| WLD-14 My membership screen  (member/non-member views OK) | Pass | - | - | - | - |
| WLD-15 World earnings screen | Fail | WLD-B40: Earnings screen says "Price / month" but paid Worlds are one-time; error state... | Relabel "one-time"; friendly "Only the owner can see this"; remove mock fallbacks; split rupee and coin revenue; show error state -... | - | P2 soon |
| WLD-16 Share World link, report World, delete World | Fail | WLD-B41: Report World not de-duplicated: same user reports twice, both 201; owner can...; WLD-B42: Share World only opens an in-app send sheet and Copy Link gives no confirmation... | One report per user per World ("already reported"), block own World, add limiter - worldExtrasService.ts, worldExtrasRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| WLD-17 Private / deleted World screens  (private shows only Request-to-Join card;... | Pass | - | - | - | - |

### 1.12 Vyapora (VYA)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| VYA-01 Category setup (language, buy/sell/both, presets) | Fail | VYA-B09: sticky footer covers last category rows (3 tiles 81x82, __skrimDesignCheck...; VYA-B11: only category names change language; setup sheet, sort chips, headings stay... | Add bottom padding = footer height; 44px buttons - CategoryViews.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| VYA-02 My categories (show/hide, pin, reorder, reset) | Fail | VYA-B08: My categories has no autosave/warning: pin/hide/move are lost if sheet closed...; VYA-B09: sticky footer covers last category rows (3 tiles 81x82, __skrimDesignCheck... | Warn on close when dirty, or autosave - CategoryViews.tsx ~237 (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| VYA-03 Browse: search, categories, nearby / newest / lowest price, sub-categories, listing... | Fail | VYA-B01: if the Vyapora request fails, Browse shows "Nothing here yet / Be the first to...; VYA-B12: on first load GET /vyapora/listings is called twice (without then with... | Render error + Retry in the browse tab; add request counter/AbortController - VyaporaScreen.tsx:112-129,225 (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-04 Your area (auto-detect, PIN code, state/district) | Fail | VYA-B05: PIN code is not used. AreaSheet keeps pincode in local state, but... | Persist pincode in area and send nearPincode in runSearch - VyaporaScreen.tsx:267-273, ui.tsx:143-153, vyaporaApi.ts | - | P3 later |
| VYA-05 Open / edit my shop | Fail | VYA-B03: raw account id exposed to other users: /vyapora?shop=local-testuser11,...; VYA-B07: saving shop offline shows raw "Failed to fetch". | Add opaque shop public id for URL/API; drop userId/reviewerId/person.userId/members[].userId from responses - vyaporaService.ts, vyaporaRegistry.ts,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-06 Add / edit / pause / sold-out / delete listing with photos | Fail | VYA-B02: listing price "-5" is silently saved as ₹5 (same for quote price -4 → ₹4/kg,...; VYA-B06: Sold out/Pause/Make live/Delete, Accept/Decline/Close request, Withdraw quote,...; VYA-B23: VYA-06..11 measured @390 (same @1440): listing sheet Save/Folder/Share/Report... | Reject negative/zero in the form with inline error and in the zod schema - SellerViews.tsx listing form, vyaporaRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-07 Listing page: enquire ("Get best price") | Fail | VYA-B16: repeat enquiry on the same listing within 24 h is silently dropped (server...; VYA-B06: Sold out/Pause/Make live/Delete, Accept/Decline/Close request, Withdraw quote,...; VYA-B15: (code-only, Low) group buys not filtered by area (BuyerViews.tsx:326); sold-out... | Update the existing lead or tell buyer "You already enquired"; post the message into the chat - vyaporaService.ts:450-456, ListingViews.tsx:125 (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-08 Folders for saved listings  (works; only design/code notes) | Fail | VYA-B23: VYA-06..11 measured @390 (same @1440): listing sheet Save/Folder/Share/Report...; VYA-B24: (code-only, Low) folders ignore block list/suspended shop... | 44px tap targets, min 12px text, scrollable/wrapping tabs, bottom padding above nav, raise badge contrast - components/vyapora/*.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-09 Shop page + reviews | Fail | VYA-B19: weak review gate - one enquiry (no reply needed) allows a 1-star + 500 chars;...; VYA-B21: reviews show no date (createdAt returned but not shown; timezone check... | Require replied enquiry/accepted quote; run assertAllowed on text; add review report - vyaporaService.ts, vyaporaRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-10 Buyer requests: post a need, quotes, accept / decline, close | Fail | VYA-B20: accepting a quote has no side effects - requirement stays open, several quotes...; VYA-B22: Withdraw quote and Close request (even with accepted quote) have no confirm...; VYA-B18: date zod schema is only a regex - "2026-13-45" reaches Postgres → 500; past...; +1 more | Decide rule: close requirement or auto-decline others; show declined label; block updates on closed requirements - vyaporaService.ts:630,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-11 Seller quotes: send, withdraw | Fail | VYA-B02: listing price "-5" is silently saved as ₹5 (same for quote price -4 → ₹4/kg,...; VYA-B17: quote upsert resets ANY status incl. accepted back to sent and re-notifies, so...; VYA-B22: Withdraw quote and Close request (even with accepted quote) have no confirm...; +1 more | Reject negative/zero in the form with inline error and in the zod schema - SellerViews.tsx listing form, vyaporaRegistry.ts (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-12 Group buys: start, join, leave, target reached / cancelled | Fail | VYA-B25: group-buy "Join by" date shows wrong day in other timezones (u11/u12 IST see 20...; VYA-B26: join not atomic (two joins can double/skip "target reached", no cap, joins... | Format date-only strings with timeZone 'UTC' / parse as local y-m-d; build today() from local parts; compare deadline in SQL >= current_date -... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-13 Seller dashboard: stats, leads, enquiry status | Fail | VYA-B28: leads "replied"/"closed" have no label and a closed lead can't be reopened in...; VYA-B06: Sold out/Pause/Make live/Delete, Accept/Decline/Close request, Withdraw quote,... | Show status label, use local date format, same status set for both stats, forward-only transitions - SellerViews.tsx:370-385,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-14 Suggest a category | Fail | VYA-B29: duplicate category suggestions accepted ("QA Bee keeping 14" twice shown... | Case-insensitive dedupe per user + reject existing categories; suggestion-specific message - vyaporaPrefsService.ts:197-208, CategoryViews.tsx | - | P3 later |
| VYA-15 Report / block, safety tips | Fail | VYA-B27: /vyapora/report has no dedupe or per-target cap (fresh_vya sent 8 reports on...; VYA-B30: after "Report seller + Also block" Browse still shows the blocked seller's... | Unique (reporter,target) or daily cap, require exactly one target, validate user, add logAudit - vyaporaRegistry.ts:122-129, vyaporaService.ts:681-697 (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VYA-16 Category names in 13 languages  (all 61 categories + 59 sub-categories translated in... | Fail | VYA-B11: only category names change language; setup sheet, sort chips, headings stay...; VYA-B31: Urdu (RTL) page stays direction: ltr; no test checks all 13 languages for every... | Translate UI strings with locale files; normalise nukta + add transliteration aliases - CategoryViews.tsx, backend catalog (+ other fixes in MASTER_TABLE.md) | - | P3 later |

### 1.13 Signal (notifications) (SIG)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| SIG-01 Notification list grouped Today / This week / Earlier  — Today/This week pass;... | Pass | SIG-B06: Hindi user sees Signal UI/text in English (timeAgo, 'started following you',... | Add i18n to SignalScreen.timeAgo and notification text - SignalScreen.tsx, notificationsApi.ts | - | - |
| SIG-02 Bell with unread count (phone top bar + sidebar) | Fail | SIG-B01: Unread bell counts only the loaded page, not the server. u1 had 38 unread, bell... | Call GET /notifications/unread-count in the poll and after loadMore; merge page 1 into existing rows instead of replacing - notificationsApi.ts,... | - | P2 soon |
| SIG-03 Live new notifications (no refresh needed) | Fail | SIG-B02: Follow/unfollow spam makes a new notification every time (15 rows each from... | Dedupe new_follower per actor+recipient in a time window - signaling notificationsService.ts | - | P2 soon |
| SIG-04 Pull to refresh, load older | Fail | SIG-B03: Refresh and Load older failures show no message (only console.warn); no...; SIG-B04: Two identical GET /user-stats/me fire on a live notification. | Add loading/error flags and a toast/retry banner - signalStore.ts, SignalScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| SIG-05 Delete one / clear all  — passes; design notes SIG-B07, Blaze Run row has no delete... | Pass | - | - | - | - |
| SIG-06 Approve / decline follow requests inline | Fail | SIG-B10: Approve/Decline result not saved in the list: after reload handled requests... | Take row state from API / hide when not pending, show error on 409; notify requester on accept - SignalScreen.tsx respondToFollow,... | - | P2 soon |
| SIG-07 Tap a notification opens the right place (post, chat, world, orbit, calendar,... | Fail | SIG-B13: Reaction/comment/reply/mention/repost notifications all open the feed '/', not...; SIG-B14: Same root cause as TRM-B16 / CON-B34 (GET /call-bookmarks 401 on every page... | Pass postId+commentId and open comment sheet; add fallback screens - SignalScreen.tsx:150-169 (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| SIG-08 Settings: likes, comments, replies, milestones only, new vibes, Blaze reminder +... | Fail | SIG-B11: Signal settings sheet broken: Likes/Comments/Blaze cards shrink (79/182px...; SIG-B12: Sound effects toggle does nothing for new Signals (playChime only called from... | Add shrink-0 to card wrapper - SignalScreen.tsx:455 (container :346) (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SIG-09 Phone push notifications + list of devices with push on   — needs VAPID keys; local:... | Needs AWS | SIG-B15: Push: when server says not configured (503) Enable stays and can be retried...; Needs AWS/external service: external: Web Push keys, VAPID keys; local: denied/not-configured messages OK, no endless spinner, Enable stays retryable  | Hide Enable on not_configured; unsubscribe on logout - signalStore.ts, authStore.ts, pushSubscriptionsService.ts | - | P3 later |

### 1.14 Calendar (CAL)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| CAL-01 Upcoming / Today / All tabs  — counts match, hold after reload; fresh user 0/0/0 | Pass | - | - | - | - |
| CAL-02 Add / edit / delete reminder (birthday, anniversary, other) | Fail | CAL-B01: "Today"/"Tomorrow"/days-before use the server's fixed Asia/Kolkata date, while...; CAL-B04: name and note inputs have no maxLength; a 2000-char note is accepted and the...; CAL-B06: reminder chips offer only 1/3/5/7/14 days; no "on the day" (0) though the... | Send the user's timezone (or local date) with the request and compute daysUntilNext/isToday with it, or default the form to the India date and label... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CAL-03 Link a SkrimChat account to a reminder | Fail | CAL-B02: linkedUserId is any string ≤128 chars with no check the user exists or is not... | On create/update verify the linked user exists, is not blocked and is allowed by privacy; return linkedProfile only under the same rules as... | - | P2 soon |
| CAL-04 Reminder on/off (bell), phone alert on/off  — persists after reload | Pass | - | - | - | - |
| CAL-05 Wish button | Pass | - | - | - | - |
| CAL-06 Festivals & national days, Today's special days banner | Fail | CAL-B01: "Today"/"Tomorrow"/days-before use the server's fixed Asia/Kolkata date, while...; CAL-B05: festival dates are hardcoded and end 2027-11-13; no festivals after Nov 24 2026... | Send the user's timezone (or local date) with the request and compute daysUntilNext/isToday with it, or default the form to the India date and label... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| CAL-07 Reminder notification in Signal on the day  — PASS on retest 2026-12-10: hourly job... | Pass | - | - | - | - |

### 1.15 Veil (private chats) (VEL)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| VEL-01 Set Veil PIN, unlock, lock  — works; PIN attempt limit bypassable, no audit, toggles... | Fail | VEL-B01: PIN attempt lockout (3 tries/5 min) lives only in React state; closing auth...; VEL-B06: No logAudit on PIN routes (/veil/pin/verify, PUT /veil/pin, /veil/decoy-pin)...; VEL-B09: Keypad buttons have no aria-label; 7 settings toggles have no... | Store failed count + lockout end in localStorage; long term verify PIN on server (scrypt+rate limit) - veilLock.ts, VeilAuthScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| VEL-02 Decoy PIN (shows empty inbox)  — empty inbox works; Settings reachable in decoy,... | Fail | VEL-B02: Veil Settings fully reachable in decoy mode (no isDecoyMode prop): Clear All...; VEL-B08: After decoy PIN is set the locked screen still says "1 SECURE CONVERSATION",... | Pass isDecoyMode to VeilSettings and hide/fake PIN, passkey and clear-data sections - VeilUnlockedInbox.tsx, VeilSettings.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| VEL-03 Fingerprint / face unlock (passkey)  — needs WebAuthn config on backend (local says... | Needs AWS | Needs AWS/external service: WebAuthn config on backend (local says 'not configured' | - | - | P3 later |
| VEL-04 Invite someone, accept / decline invites, pending / sent lists  — flow works... | Fail | VEL-B03: At 390x844 the bottom nav (y784-844) covers the Veil chat composer (Send 40x40...; VEL-B05: Decline removes invite from list even when request failed (finally block); plus...; VEL-B11: Failed invite send shows raw browser text "Failed to fetch"; hi-IN date... | Same root cause as CON-B106 (bottom nav covers sheets/composers at 390). Add bottom padding / hide bottom nav inside Veil thread and invite sheet -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| VEL-05 Veil chat: send, self-destruct timer, "after read" messages  — works, but composer... | Fail | VEL-B03: At 390x844 the bottom nav (y784-844) covers the Veil chat composer (Send 40x40...; VEL-B04: Timed (5 min) message sent while receiver has thread open only shows a toast;...; VEL-B07: After recipient reads an "after read" message the sender's copy stays visible... | Same root cause as CON-B106 (bottom nav covers sheets/composers at 390). Add bottom padding / hide bottom nav inside Veil thread and invite sheet -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| VEL-06 Cloak mode (auto-cloak, cloak new messages, auto-recloak)  — works; in-thread cloak... | Fail | VEL-B12: In-thread Cloak settings (auto-recloak, auto-cloak, cloak new messages) are... | Write toggles through veilSettings writer or relabel - VeilChatThread.tsx, veilSettings.ts | - | P2 soon |
| VEL-07 Destroy messages / remove from Veil  — Remove works for both; per-message Destroy... | Fail | VEL-B13: Per-message Destroy never destroys: bubble shows "disappears in 0s" and stays...; VEL-B14: "Destroy messages"/"Destroy Chat" clear only own copy; copy does not say so;... | Make activeExpiresAt follow message.destruct.expiresAt with a useEffect - VeilMessageBubble.tsx, VeilChatThread.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VEL-08 Search, pin, mute Veil chats  — search/pin/mute work; muted chat still shows banner | Fail | VEL-B15: Mute only hides row dot; global banner and signal still fire for muted chat | Carry conversation id in veil-message-waiting and skip banner/badge for muted - VeilSignalManager.tsx | - | P2 soon |
| VEL-09 Settings: auto-lock on background, inactivity timer, signal banners, privacy shield ... | Pass | - | - | - | - |
| VEL-10 Panic lock  — locks tab; other tabs stay open, toggle does nothing | Fail | VEL-B16: Panic lock locks only the current tab; other open tabs stay unlocked; VEL-B17: Panic lock toggle controls nothing: row says "enabled" with toggle OFF and ESC... | Broadcast lock via BroadcastChannel/storage event - VeilScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| VEL-11 Stealth mode  — does not hide Veil tab, no way back in | Fail | VEL-B18: Stealth mode non-functional: Veil tab stays in nav; StealthAvatar imported in... | Hide Veil nav item when stealth on, render StealthAvatar on Home, lift sheet above nav - nav/layout component, WorldsScreen.tsx, VeilStealth sheet | - | P1 now |
| VEL-12 Clear all Veil data  — passes (raw 'Failed to fetch' on error: VEL-B11; leftovers... | Pass | - | - | - | - |
| VEL-13 Missed Veil messages arrive on open, unread dots  — passes; stale row time VEL-B19 | Pass | - | - | - | - |

### 1.16 Games (GAM)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| GAM-01 Snake (snake picker, power-ups, mongooses) | Fail | GAM-B01: Level-picker grid cells have no accessible name (24-34 unnamed 65x65 buttons...; GAM-B02: Small tap targets: Back 40x40, prev/next 36x36, Go 51x37, go-to input 37 high,...; GAM-B04: Level progress and mid-level save caches in localStorage (bubble_progress_v2,... | Add aria-label "Level N" to cells, add bottom padding so the grid clears the nav, make hub cards real buttons - shared level picker component,... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| GAM-02 Bubble Shooter | Fail | GAM-B01: Level-picker grid cells have no accessible name (24-34 unnamed 65x65 buttons...; GAM-B05: Bubble Shooter result coins come from client formula coinsForScore, ignoring... | Add aria-label "Level N" to cells, add bottom padding so the grid clears the nav, make hub cards real buttons - shared level picker component,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-03 Lagori (2D / 3D view, keyboard) | Fail | GAM-B01: Level-picker grid cells have no accessible name (24-34 unnamed 65x65 buttons...; GAM-B02: Small tap targets: Back 40x40, prev/next 36x36, Go 51x37, go-to input 37 high,... | Add aria-label "Level N" to cells, add bottom padding so the grid clears the nav, make hub cards real buttons - shared level picker component,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-04 Kancha Strike | Fail | GAM-B01: Level-picker grid cells have no accessible name (24-34 unnamed 65x65 buttons...; GAM-B03: Score/progress save failure is silent: gamesStorage.ts only console.warns; with... | Add aria-label "Level N" to cells, add bottom padding so the grid clears the nav, make hub cards real buttons - shared level picker component,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-05 Gilli Danda | Fail | GAM-B01: Level-picker grid cells have no accessible name (24-34 unnamed 65x65 buttons...; GAM-D01: Coin payouts look arbitrary: Snake score 114 -> +570, Gilli 653 -> +2,000,... | Add aria-label "Level N" to cells, add bottom padding so the grid clears the nav, make hub cards real buttons - shared level picker component,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-06 Emoji Guess | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B13: Emoji: GET /games/emoji_guess/levels and /levels/save fire twice on first open;...; GAM-B10: Level numbers hint total count: snake picker says "Clear 300 levels to unlock",... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-07 Quiz Battle | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... | - | P2 soon |
| GAM-08 Bluff Quiz | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B14: Bluff win screen shows 3 stars with only 2 truths found; hub then shows "1... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-09 Truth or Dare | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B02: Small tap targets: Back 40x40, prev/next 36x36, Go 51x37, go-to input 37 high,... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-10 Word Chain | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B15: Word Chain: typing the full word on a keyboard ("apple" for A) is rejected... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-11 Tic Tac Toe | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B16: Tic Tac Toe board is canvas-only (2D and 3D): no buttons, labels or keyboard... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-12 Snakes & Ladders | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B17: Result screen shows 3 stars but the map saves 2: Snakes & Ladders level 1 "23... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-13 Ludo | Fail | GAM-B12: Result screen of every game shows a coin amount the player does not get (Emoji...; GAM-B17: Result screen shows 3 stars but the map saves 2: Snakes & Ladders level 1 "23... | Show the server-credited amount from the score-save result on every result panel - EmojiGuessScreen.tsx, QuizBattleScreen.tsx, BluffQuizScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-14 Level map: pages, go-to level, stars, pause, replay, coins earned | Fail | GAM-B18: "Go to level" with a locked number (75) silently opens the highest unlocked...; GAM-B06: Level completion trusts client stars (1-3) and score (up to 10M); no min play... | Show "Reach level N first" instead of clamping - Go handler in level-picker screens (e.g. TicTacToeScreen.tsx ~103) (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-15 Save and continue a level later | Fail | GAM-B19: After relogin, opening ?level=2 directly starts fresh (squares 0/0) with no...; GAM-B04: Level progress and mid-level save caches in localStorage (bubble_progress_v2,... | Load the server save when the level screen opens - SnakesLaddersScreen.tsx, levelSave.ts (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| GAM-16 Party rooms | Fail | GAM-B20: Party rooms polish: winner sees "You win!" with no "opponent left" reason and... | Add "Opponent left" text + confirm on leave, sync theme from host, mark disconnected players - party room components, party services | - | P3 later |
| GAM-17 Same-phone mode  — TTT same-phone win + score OK | Pass | - | - | - | - |
| GAM-18 Online 1v1 matchmaking | Fail | GAM-B21: Leaving the online queue without pressing Cancel (Back / browser back / page...; GAM-B08: Matchmaking and party room views expose both players' real userIds (and party... | Send DELETE queue on unmount/Back/pagehide (sendBeacon) and add a server TTL/heartbeat for queue entries; confirm before forfeit -... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-19 Classic modes | Fail | GAM-B24: Classic setup screens: 2 unlabeled icon buttons, Easy/Med/Hard and...; GAM-B09: Classic modes (Quiz, Snakes&Ladders, Truth/Dare, Emoji) keep best scores and... | Add aria-labels, 44px targets, spacing, contrast - Classic screens, GamesLeaderboardScreen.tsx, GameInviteModal.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| GAM-20 Leaderboard + my best scores | Fail | GAM-B22: Per-game leaderboard with fewer than 3 players shows nobody (podium needs 3,...; GAM-B07: Leaderboard returns the real Cognito userId of top 50 players to any logged-in...; GAM-B25: Leaderboard fires 13 parallel GET /games/<id>/leaderboard?limit=50 on open,... | Render entries 1-2 in the list when fewer than 3, add an empty-state message, label the rank metrics - GamesLeaderboardScreen.tsx ~158-159, 258 (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| GAM-21 Invite friends to a game | Fail | GAM-B23: In-room "Invite a friend" shows "Sent" for testuser2 but nothing arrives (no... | Confirm real delivery (server-created game_invite notification) and show a real failure otherwise; remove placeholder text - GameInviteModal.tsx... | - | P1 now |
| GAM-22 Kabaddi / Mafia  — both redirect to /discover | Pass | - | - | - | - |

### 1.17 Coins & Payments (COI)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| COI-01 Coin wallet: balance, earned / spent totals, history | Fail | COI-B02: When coin APIs fail the wallet shows "0 coins / 0 earned / 0 spent" and the...; COI-B04: History rows show raw key "daily_mission_post_content" and only "Just now" (no...; COI-B03: (code-only) spendCoins still calls old apiClient and falls back to a local... | Show "-" or an error state for balance/totals when the fetch fails - CoinWalletScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| COI-02 Ways to earn coins  (4 ways listed; 140/day matches mission rewards; copy issues... | Pass | - | - | - | - |
| COI-03 Buy coins (UPI / card) | Needs AWS | COI-B06: (code-only) Coin pack payment is marked paid first, coins credited in a second...; COI-B07: (code-only) After Razorpay success, if verifyPayment or callback throws (incl....; Needs AWS/external service: external: Razorpay — packs and UPI/card choice work; create-order 500 "Razorpay 401 Authentication failed", needs real Razorpay test keys; verify/credit untested | Do mark-paid + credit in one DB transaction, or make credit idempotent on payment id and re-run it on a paid order - paymentsService.ts,... (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| COI-04 Pay with coins (worlds, ads)  (Promote path: server returns clear 402... | Needs AWS | COI-B03: (code-only) spendCoins still calls old apiClient and falls back to a local...; COI-B08: (code-only) Coin packs (coins + price) hardcoded in the client while the server...; Needs AWS/external service: ~17.6M coins, can't seed/earn locally; no World screen offers pay-with-coins | Delete spendCoins, spendCoinsLocal and the local balance/log code; point retention at server only - coinsWallet.ts, dataRetention.ts (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| COI-05 Payment sheet: success / failed screens | Fail | COI-B01: Failed payment screen shows "Reason: [object Object]" (server returns... | Use data?.error?.message ?? data?.error as a string; check other API clients for the same pattern - signalingPayments.ts | - | P2 soon |

### 1.18 Daily Missions (MIS)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| MIS-01 Today's missions list (sidebar + profile) | Fail | MIS-B02: Missions sheet has no close button (only backdrop; Escape does nothing), no...; MIS-B03: (code-only) Reaction and comment missions/Pulse Score can be farmed: no check... | Add labelled close + Escape, show "3/10" progress, loading/error text, "Resets at midnight IST", bigger Claim - DashboardSidebar.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| MIS-02 Claim reward | Fail | MIS-B01: Double tap on Claim sends two POSTs (200 then 409); sheet shows "+50 coins!"... | Disable the Claim button while the request runs - DashboardSidebar.tsx (MissionsSheet handleClaim) | - | P3 later |
| MIS-03 Resets daily  (retest later: needs a day rollover; server resets at midnight IST, UI... | Blocked | MIS-B02: Missions sheet has no close button (only backdrop; Escape does nothing), no...; Retest later / blocked (see section 5) | Add labelled close + Escape, show "3/10" progress, loading/error text, "Resets at midnight IST", bigger Claim - DashboardSidebar.tsx,... | - | P3 later |

### 1.19 Creator Dashboard & Monetization (CRT)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| CRT-01 Overview tab (views, reach, followers, top content) | Fail | CRT-B01: Overview "Engagement" shows 600.0% (backend engagementRate 500/600 with 0... | Compute engagement as (reactions+comments)/reach, cap at 100%, show "-" when reach/views are 0; rank top content by reactions -... | - | P2 soon |
| CRT-02 Content tab (post insights, reactions breakdown)  (reactions breakdown right; HTML... | Pass | - | - | - | - |
| CRT-03 Audience tab (top fans, top locations) | Fail | CRT-B06: topFans in /creator/audience returns each fan's raw user_id (also people who... | Return opaque id + public display name/avatar, not the raw id - creatorAnalyticsService.ts, AudienceTab.tsx | - | P1 now |
| CRT-04 Earnings tab (by source, payout history) | Fail | CRT-B07: Earnings tab shows developer text to users ("Coin Wallet (Phase 8A,... | Replace with plain "Coming soon"; consolidate to one earnings route - EarningsTab.tsx, creatorRegistry.ts, creatorAnalyticsRegistry.ts | - | P3 later |
| CRT-05 Payout method (UPI)  (invalid ids rejected, valid saved, masked after reload; audit... | Pass | - | - | - | - |
| CRT-06 Live tab (schedule a live stream) | Fail | CRT-B02: Live tab "Schedule Stream" is fake: only sets local state, no API call, shows... | Add a scheduled-stream route (store UTC), reject past times, show in user timezone; until then hide button or say "coming soon" - LiveTab.tsx, new... | - | P1 now |
| CRT-07 Monetization hub | Fail | CRT-B03: Monetization hub shows hardcoded "Active - Rs2,210 earned" (Tips) and "Rs1,105... | Remove mock active/earned, derive from real data or "Not set up"; drop the apiClient call; expose loading/error in the hook -... | - | P1 now |
| CRT-08 Tips settings | Fail | CRT-B04: Tips, Premium, Subscriptions and Tickets manage screens have NO backend: they... | Build signaling routes first (zod, requireJwtAuth, logAudit, verified payments, server price lookup, owner checks), wire real *Api.ts; until then... | - | P1 now |
| CRT-09 Premium content | Fail | CRT-B04: Tips, Premium, Subscriptions and Tickets manage screens have NO backend: they... | Build signaling routes first (zod, requireJwtAuth, logAudit, verified payments, server price lookup, owner checks), wire real *Api.ts; until then... | - | P1 now |
| CRT-10 Creator subscriptions | Fail | CRT-B04: Tips, Premium, Subscriptions and Tickets manage screens have NO backend: they... | Build signaling routes first (zod, requireJwtAuth, logAudit, verified payments, server price lookup, owner checks), wire real *Api.ts; until then... | - | P1 now |
| CRT-11 Ticketed events | Fail | CRT-B04: Tips, Premium, Subscriptions and Tickets manage screens have NO backend: they... | Build signaling routes first (zod, requireJwtAuth, logAudit, verified payments, server price lookup, owner checks), wire real *Api.ts; until then... | - | P1 now |

### 1.20 Promote (ads) (PRO)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| PRO-01 Eligibility check ("Not eligible yet") | Pass | - | - | - | - |
| PRO-02 Create ad: format, creative (my posts or upload), goal | Fail | PRO-B01: At 390x844 the Continue button on every create step is covered by the bottom...; PRO-B03: Creative picker: text-only posts can be chosen (blank thumbnail) and fail only...; PRO-B04: Pay failure shows "Reason: [object Object]" because client reads data.error as...; +1 more | Add bottom padding / raise footer above the nav - PromoteScreen.tsx footer (z-index, bottom offset), StepTargeting.tsx top padding (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| PRO-03 Targeting + estimated reach | Pass | - | - | - | - |
| PRO-04 Duration, dates, cost with GST | Fail | PRO-B06: Date/cost display: todayIso() uses UTC (wrong default start for New York/Tokyo... | Use local-date formatting, show paise, fix plural, skip estimate until state+city chosen, cap 90 days and reject past dates server-side -... | - | P3 later |
| PRO-05 Pay (UPI / card / coins) | Needs AWS | Needs AWS/external service: external: Razorpay | - | - | P3 later |
| PRO-06 Campaign dashboard: pause / resume | Fail | PRO-B08: Dashboard says analytics "aren't available yet" though backend GET...; PRO-B09: "Total spent (all campaigns)" counts unpaid campaigns (Rs198 = Rs22 active +... | Add getCampaignDashboard to promoteApi.ts and show impressions/clicks/CTR - CampaignDashboard.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| PRO-07 "Sponsored" ads in feeds, ad clicks | Fail | PRO-B10: An active ad CRASHES the Pulse feed for a targeted viewer: backend puts...; PRO-B11: Ad click route counts clicks for paused/unpaid campaigns, by the owner, and... | Filter/map isAd items in pulseContentApi.ts, render a Sponsored card with dismiss in PulseScreen/VibesScreen, call new recordAdClick in... (+ other fixes in MASTER_TABLE.md) | - | P1 now |

### 1.21 Books (BOK)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| BOK-01 Upload a PDF publication | Needs AWS | Needs AWS/external service: AWS S3; validation + honest error PASS; BOK-B05, BOK-B06 | - | - | P3 later |
| BOK-02 Read a book, bookmark a page  (Skrim-book reading PASS; PDF reader + bookmarks need... | Needs AWS | Needs AWS/external service: see section 4 | - | - | P3 later |
| BOK-03 Write a book on SkrimChat (chapters from posts)  (BOK-B07 note) | Pass | - | - | - | - |
| BOK-04 Someone else's books /books/:username | Fail | BOK-B01: Another user's /books/:username page shows only PDF publications; their... | Call listBooks(authorId) and render SkrimShelf for others, fix heading copy and unknown-user state - BooksScreen.tsx, SkrimShelf.tsx | - | P2 soon |

### 1.22 Admin (ADM)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| ADM-01 Admin dashboard: active users, content flags, reports queue, access denied for... | Fail | ADM-B01: There is no real admin feature. /admin decides admin on the client only...; ADM-B02: Access Denied screen: "Signal, 17 unread" 37x29, 13 small-text items (9-11px)... | Add a server-side admin role + admin-gated routes (active users, flags, reports list/resolve; zod, logAudit, rate limit), wire screen to them via a... (+ other fixes in MASTER_TABLE.md) | - | P1 now |

### 1.23 Backend & system (SYS)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| SYS-01 Health / ready / live / metrics endpoints | Fail | SYS-B02: /metrics is public (200, ~1 MB, Access-Control-Allow-Origin: *; route names,... | Require a bearer/shared secret (env) or internal-only port for /metrics, drop registeredKeysCount from /health - server.ts:3419,3525 | - | P2 soon |
| SYS-02 End-to-end encryption keys: device register, key bundles, rotate / replenish, group... | Fail | SYS-B01: Normal chatting gets rate-limited: one send fans out a copy per device...; SYS-B03: (code-only) Same root cause as TRM-B11 (trusting first X-Forwarded-For). Key... | Count one send as one unit against the WS limit; leave revoked / long-unused devices out of the fan-out; reuse sessions instead of refetching bundles... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| SYS-03 Offline inbox (store, fetch, acknowledge) | Fail | SYS-B01: Normal chatting gets rate-limited: one send fans out a copy per device...; SYS-B04: (code-only) ackInbox deletes by id + recipient user only, not recipient device;... | Count one send as one unit against the WS limit; leave revoked / long-unused devices out of the fan-out; reuse sessions instead of refetching bundles... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SYS-04 Media upload links | Needs AWS | SYS-B05: Presign accepts pulse-media/<me>/x.exe with contentType image/png (extension...; Needs AWS/external service: AWS, AWS | Match extension to contentType, add a max size, hide env names from the error - mediaRegistry.ts, s3PresignedUrlService.ts | - | P3 later |
| SYS-05 Location lookup: PIN code, states, reverse place name | Fail | SYS-B06: /geo/states returns English names only (0 Devanagari), so Hindi users see... | Add local-language names (or a lang param) - geoService.ts, geoRegistry.ts | - | P3 later |
| SYS-06 Content view counting  (once per viewer, author excluded, 401/400/404 OK) | Pass | - | - | - | - |
| SYS-07 Content reports | Fail | SYS-B07: (code-only) Content reports: no dedupe per reporter+content and no existence...; SYS-B08: Content reports accept bad input: same user reporting same content twice makes... | Unique (reporter,type,id) with ON CONFLICT DO NOTHING + check content exists; add logAudit to payments/coins - contentReportsService.ts, new... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SYS-08 Rate limits on every route | Fail | SYS-B09: No route sends a Retry-After header; every 429 body is the generic "Too many... | Set Retry-After in the shared token-bucket middleware - ratelimit/tokenBucket.ts and route helpers | - | P2 soon |
| SYS-09 WebSocket: join room, presence, typing, heartbeat, reconnect | Fail | SYS-B10: Chat header still says "Online now" while the socket is down ("Real-time...; SYS-B11: Opening /chat/dm-a:b for a conversation that does not exist yet (404 on...; SYS-B12: Chat thread @390: composer row (358x48 at y=772) covers all 8 bottom-nav links... | Grey/hide presence when the socket is closed - ChatThreadScreen.tsx (~600-680) (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| SYS-10 Daily jobs: data retention cleanup, calendar reminders, Blaze reminders  (retest... | Blocked | Retest later / blocked (see section 5) | - | - | P3 later |
| SYS-11 LiveKit webhook  (401 on no/bad signature/garbage, no data leak; valid-signature... | Pass | - | - | - | - |

### 1.24 Combined journeys (JRN)

| Item | Result | Issue | Suggested fix | Improvement | Priority |
|---|---|---|---|---|---|
| JRN-01 Login screen | Pass | - | - | - | - |
| JRN-02 Profile (/profile/:username) | Pass | - | - | - | - |
| JRN-03  | Fail | IDN-B15: opening the profile of a PRIVATE account that you do not follow crashes the... | Default links to [] and show a locked-profile card for private accounts you do not follow - OtherUserProfileScreen.tsx | - | P1 now |
| JRN-04  | Fail | CON-B04: after a message request is accepted, the sender's hello is not in the chat...; JRN-B03: Message Request sheet placeholder is "Hey Raju bhai! Your posts are fire..." -... | When a request is accepted, insert the hello as the first message (or clear the "Say hi" placeholder and the unread badge) - ConnectScreen.tsx,... (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| JRN-05 Profile | Pass | - | - | - | - |
| JRN-06  | Fail | JRN-B01: Restrict has no visible effect in Connect: a restricted user's message lands in...; JRN-B02: Block removes follows in both directions and Unblock restores neither (tu12... | Route restricted senders to the Requests tab and hide/mark blocked chats - ConnectScreen.tsx, conversationsApi.ts / backend conversations list (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| JRN-07 Profile | Pass | - | - | - | - |
| JRN-08 Discover | Pass | - | - | - | - |
| JRN-09 Discover | Pass | - | - | - | - |
| JRN-10 Discover | Pass | - | - | - | - |
| JRN-11 Discover | Pass | - | - | - | - |
| JRN-12 Discover | Pass | - | - | - | - |
| JRN-13 Discover | Pass | - | - | - | - |
| JRN-14 Pulse post | Pass | - | - | - | - |
| JRN-15 Pulse post | Pass | - | - | - | - |
| JRN-16 Pulse post | Pass | - | - | - | - |
| JRN-17 Pulse post | Pass | - | - | - | - |
| JRN-18 Pulse post | Pass | - | - | - | - |
| JRN-19 Pulse post | Pass | - | - | - | - |
| JRN-20 Pulse post | Pass | - | - | - | - |
| JRN-21 Pulse post | Pass | - | - | - | - |
| JRN-22 Pulse post | Pass | - | - | - | - |
| JRN-23 Pulse | Needs AWS | JRN-B19: "From your content" allows a text-only post; summary shows its text as Creative...; JRN-B18: Promote wizard "Continue" at 390x844 sits y776-828 behind bottom nav (starts...; Needs AWS/external service: Razorpay for pay step; wizard tested up to payment; see JRN-B19, JRN-B18 | Only offer posts with media (or allow text creatives); preselect a valid scope and explain requirement - components/promote/* (+ other fixes in MASTER_TABLE.md) | - | P3 later |
| JRN-24 Spark (tray) | Pass | - | - | - | - |
| JRN-25 Spark viewer | Blocked | JRN-B24: Backend refuses WebSocket upgrades per IP: 825 "connect rate limit exceeded" in...; Retest later / blocked (see section 5) | Limit per user id as well as IP; back off after 429 in callEngine reconnect; raise local-dev limit; always show a toast when headless send fails -... | - | P3 later |
| JRN-26 Spark viewer | Pass | - | - | - | - |
| JRN-27 Spark viewer | Pass | - | - | - | - |
| JRN-28 Spark | Fail | JRN-B21: "Who can see this" (Everyone/Followers/Close Friends) exists only in... | Add audience selector to text mode (SparkCreator.tsx ~1265); confirm before Block (SparkViewer.tsx ~3178) | - | P2 soon |
| JRN-29 Vibes | Blocked | JRN-B24: Backend refuses WebSocket upgrades per IP: 825 "connect rate limit exceeded" in...; Retest later / blocked (see section 5) | Limit per user id as well as IP; back off after 429 in callEngine reconnect; raise local-dev limit; always show a toast when headless send fails -... | - | P3 later |
| JRN-30 Vibes | Pass | - | - | - | - |
| JRN-31 Vibes | Pass | - | - | - | - |
| JRN-32 Vibes | Pass | - | - | - | - |
| JRN-33 Orbit | Pass | - | - | - | - |
| JRN-34 Orbit | Blocked | JRN-B24: Backend refuses WebSocket upgrades per IP: 825 "connect rate limit exceeded" in...; Retest later / blocked (see section 5) | Limit per user id as well as IP; back off after 429 in callEngine reconnect; raise local-dev limit; always show a toast when headless send fails -... | - | P3 later |
| JRN-35 Orbit | Fail | JRN-B25: no Follow after Orbit reveal. Matches card has only "Message"; opens... | After reveal return real username and use it for onProfileClick - mockChatDirectory.ts:154-162, orbitReveal.ts, ChatThreadScreen.tsx | - | P2 soon |
| JRN-36 Orbit | Pass | - | - | - | - |
| JRN-37 Orbit | Pass | - | - | - | - |
| JRN-38 Love | Pass | - | - | - | - |
| JRN-39 Love | Pass | - | - | - | - |
| JRN-40 Worlds (/worlds) | Pass | - | - | - | - |
| JRN-41 Worlds | Needs AWS | JRN-B27: paid World UPI shows "Payment Failed. Reason: [object Object]" because server...; Needs AWS/external service: Razorpay for UPI/card; failure shown: JRN-B27 | Read data.error.message or stringify safely; remove/flag Test Failure button - signalingPayments.ts:76,130, PaymentModal.tsx:111,624 | - | P3 later |
| JRN-42 World | Pass | - | - | - | - |
| JRN-43 World | Pass | - | - | - | - |
| JRN-44 World | Pass | - | - | - | - |
| JRN-45 World | Pass | - | - | - | - |
| JRN-46 World | Pass | - | - | - | - |
| JRN-47 World | Pass | - | - | - | - |
| JRN-48 Connect | Pass | - | - | - | - |
| JRN-49 Connect | Pass | - | - | - | - |
| JRN-50 Connect | Pass | - | - | - | - |
| JRN-51 Connect | Pass | - | - | - | - |
| JRN-52 Connect | Pass | - | - | - | - |
| JRN-53 Connect chat | Fail | JRN-B31: (Related CON-B39: challenge card missing for recipient) game challenge card is... | Render game_challenge card with Accept in recipient chat / open the room on tap; drop "10 levels" text - ChatThreadScreen.tsx ~2708,... | - | P1 now |
| JRN-54 Connect chat | Pass | - | - | - | - |
| JRN-55 Connect chat | Pass | - | - | - | - |
| JRN-56 Connect chat | Fail | JRN-B37: a Spark reply is saved only as a Spark comment (SparkViewer.tsx:1237-1263),... | Either send a DM card on reply or change the journey to "reply appears in Spark insights" - SparkViewer.tsx, VibesScreen.tsx | - | P2 soon |
| JRN-57 Connect chat | Pass | - | - | - | - |
| JRN-58 Connect | Fail | JRN-B06: J58 (code-only): accepting a message request only switches tab and shows a...; CON-B04: after a message request is accepted, the sender's hello is not in the chat... | After accept navigate to /chat/<conversationId>; add error + retry states - ConnectScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P2 soon |
| JRN-59 Veil (/veil) | Pass | - | - | - | - |
| JRN-60 Veil | Fail | JRN-B32: Veil signal stored once (veil_signals) for first message, none for the second;... | Check per-message signal dedupe (VeilSignalManager.tsx, veilInvitesApi); skip biometric when not configured; raise menu above nav... | - | P2 soon |
| JRN-61 Veil | Pass | - | - | - | - |
| JRN-62 Vyapora listing | Fail | JRN-B35: Vyapora "Get best price" and "Send quote" only create an empty conversation and... | Send the text from the client via sendChatMessageHeadless after the API call; show "You already enquired" - vyaporaService.ts ~447-467,... | - | P2 soon |
| JRN-63 Vyapora listing | Pass | - | - | - | - |
| JRN-64 Vyapora listing | Pass | - | - | - | - |
| JRN-65 Vyapora | Fail | JRN-B35: Vyapora "Get best price" and "Send quote" only create an empty conversation and... | Send the text from the client via sendChatMessageHeadless after the API call; show "You already enquired" - vyaporaService.ts ~447-467,... | - | P2 soon |
| JRN-66 Vyapora | Pass | - | - | - | - |
| JRN-67 Vyapora | Pass | - | - | - | - |
| JRN-68 Signal (notifications) | Pass | - | - | - | - |
| JRN-69 Signal | Pass | - | - | - | - |
| JRN-70 Signal | Fail | JRN-B36: re-following a private account after an approved request leaves a dead... | Reset status to 'pending' on conflict when no follows row exists (or delete request on unfollow); treat 409 as already handled / persist handled... | - | P2 soon |
| JRN-71 Signal | Pass | - | - | - | - |
| JRN-72 Signal | Pass | - | - | - | - |
| JRN-73 Signal | Pass | - | - | - | - |
| JRN-74 Signal | Pass | - | - | - | - |
| JRN-75 Signal | Pass | - | - | - | - |
| JRN-76 Signal | Pass | - | - | - | - |
| JRN-77 Signal | Pass | - | - | - | - |
| JRN-78 Signal | Blocked | Retest later / blocked (see section 5) | - | - | P3 later |
| JRN-79 Social Calendar | Pass | JRN-B45: sending any chat message in tu11/tu12 chat fails with WS "Rate limit exceeded... | Do not retry rate-limited sends in a loop; show one clear error with retry - ChatThreadScreen.tsx, wsRateLimiter.ts | - | - |
| JRN-80 Social Calendar | Fail | JRN-B42: after linking @testuser12 to a calendar reminder the card (All tab and Today... | Show @username/display name on the card - SocialCalendarScreen.tsx (~683-720) | - | P3 later |
| JRN-81 Games | Pass | - | - | - | - |
| JRN-82 Games (Snake / Emoji Guess) | Fail | JRN-B39: Games leaderboard podium and rows are not tappable, so no way from a player to...; JRN-B16: leaderboard rows are not tappable (no player > profile step; entries carry only... | Wrap podium/rows in a button to /profile/:username (API must return username); fix back route and coin pill target - GamesLeaderboardScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| JRN-83 Coin Wallet | Needs AWS | JRN-B40: Buy Coins > Rs 1 > UPI > Pay Now: POST /payments/create-order 500...; Needs AWS/external service: Razorpay keys; create-order 500 locally; coins spend only in Promote | Turn the error into a readable string before showing it - SharedPaymentModal.tsx, signalingPayments.ts | - | P3 later |
| JRN-84 Identity (/identity) | Pass | - | - | - | - |
| JRN-85 Identity | Fail | JRN-B43: (Same root cause as BOK-B01) visitor on /books/testuser11 sees "No publications... | Also list the user's public written books and use visitor copy - BooksScreen.tsx | - | P2 soon |
| JRN-86 Identity | Pass | JRN-B44: other-user profile at 390px: Message button x350-468 (vw 390), mostly off... | Let the action row wrap or shrink buttons; add aria-labels - OtherUserProfileScreen.tsx | - | - |
| JRN-87 Identity | Fail | JRN-B47: the four Monetization manage screens (Tips, Premium, Subscriptions, Tickets)...; JRN-B52: Creator Earnings shows developer text ("Confirmed by reading... | Build signaling routes first, add monetizationApi.ts, show honest empty/error or "coming soon" instead of mock - the 4 *ManageScreen.tsx (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| JRN-88 Identity | Fail | JRN-B51: Hidden Words setting saves but has no visible effect (tu11 comment with hidden... | Apply hidden words and keyword filters to feed, all comment lists and profile post sheet, make the count match; use the shared time formatter; treat... | - | P2 soon |
| JRN-89 Identity | Pass | JRN-B50: upsertDevice ON CONFLICT sets status='active' so a revoked device un-revokes on...; JRN-B56: opening a 1:1 chat floods the socket: 5x rate limit "message-read" then 35x... | Keep 'revoked' on conflict; refuse inbox for non-active devices - keyRegistry.ts, inboxService.ts (+ other fixes in MASTER_TABLE.md) | - | - |
| JRN-90 Identity | Blocked | JRN-B54: Retention setup screen shows on every new browser/device (localStorage flag...; Retest later / blocked (see section 5) | Load GET /data-retention-settings first, skip or prefill setup - dataRetention.ts:128, retentionStore.ts, App.tsx:474 | - | P3 later |
| JRN-91 Identity | Fail | JRN-B48: date of birth is freely editable any time (COALESCE overwrite), so an under-18... | Lock DOB once set (changes via support, audit-logged); return hasDateOfBirth/isMinor from GET /users/me - userProfileService.ts,... | - | P1 now |
| JRN-92 Identity | Blocked | Retest later / blocked (see section 5) | - | - | P3 later |
| JRN-93 Live stream (/live) | Fail | JRN-B53: (Same root cause as CALL-B16 for the fresh-load /streams bug; raw ids =...; JRN-B49: guest-request-received / guest-approved broadcast the requester's raw user id... | Call configureStreamApiBaseUrl before first render (module load); handle stream-ended push; show host name as title; hide raw URL in error -... (+ other fixes in MASTER_TABLE.md) | - | P1 now |
| JRN-94 Shared link opened while logged out | Fail | JRN-B55: shared link opened logged out (/post/<id>) keeps URL during Terms + login, but... | Keep the original path/id through login and retention step - AuthScreen.tsx, App.tsx, /post/:postId redirect | - | P2 soon |

Note: Visual & icon review findings (VIS-B01 to VIS-B17, VIS-I01 to VIS-I05) have no checklist item of their own; they are in `MASTER_TABLE.md` section 24 and are covered in batch 7 below.

---

## 2. Top priorities (fix these first)

1. **Private account and block rules are not enforced on the server** - SET-B08, IDN-B12, IDN-B40, IDN-B41, IDN-B42, PUL-B17, PUL-B18, PUL-B19, SPK-B22, VIB-B10, DIS-B03, SET-B12, CON-B17. Private posts, followers lists, portfolios, search results and shared links can be read by strangers or blocked people. One central "can this person see this?" check in the backend fixes most of them.
2. **Logout does not end the login on the server** - TRM-B01 (also device Revoke is only cosmetic). The old token works for up to 30 days. Also clear all per-account data on logout - TRM-B08, CON-B59, PUL-B06, SIG-B05, GAM-B04.
3. **Data Retention deletes old content for everyone by default (365 days)** - SET-B19. Default to "keep" until the user chooses. Related: TRM-B09.
4. **Anyone can pay Rs 1 for any ad campaign** - PRO-B02. Check the amount on the server. Also WLD-B38 (double payment for a World).
5. **An active ad crashes the Pulse feed** - PRO-B10.
6. **Fake earnings and fake features in Creator screens** - CRT-B02, CRT-B03, CRT-B04 (hard-coded "Rs 2,210 earned", fake "Stream scheduled").
7. **Fake buttons in chat that look like they work** - CON-B43 (disappearing messages), CON-B46 (Forward), CON-B52 (fake "sent"), CON-B45 (Copy), CON-B18 and IDN-B11 (Report does nothing / cannot be sent), CON-B93 and CON-B99 (mute).
8. **Calls: the second call within an hour never rings** - CALL-B01. Group and live calls do not connect - CALL-B17, CALL-B18, CALL-B19. No ring timeout/busy/missed call - CALL-B05. No control bar on phone or desktop video - CALL-B04, CALL-B24.
9. **No TURN server for production calls** - CALL-B02 (needs owner decision CALL-D01).
10. **Group chat is half-built** - CON-B80, CON-B81, CON-B82 (edit group, admin feedback, forbidden actions), CON-B98 (removed member sees raw errors), CON-B02 (description/rules not saved), CON-B03 (Delete Group does nothing).
11. **First-time user can be locked out** - TRM-B02 (Terms popup never finishes if the IP lookup hangs). Also TRM-B05 (everyone's IP is sent to two outside services), TRM-B03 (wrong law outside India).
12. **Phone login and Google login are fake** - TRM-B04. Hide until real.
13. **Date of birth can be changed at any time** - ORB-B01 / JRN-B48 (an under-18 can become 18+). Age policy is also unclear - TRM-B06.
14. **Admin screen decides who is admin on the client only** - ADM-B01.
15. **Rate limits trust a fake X-Forwarded-For header** - TRM-B11 / SYS-B03.
16. **Pulse feed storms the server when it is down** - PUL-B01 (endless page requests). Also duplicate calls everywhere (see section 3).
17. **Veil: the PIN lock-out is only in React state, and Veil Settings open in decoy mode** - VEL-B01, VEL-B02; the bottom bar covers the Veil composer - VEL-B03.
18. **Real account ids are shown or sent to other people** - GAM-B07, CRT-B05, CRT-B06, WLD-B14, WLD-B31, JRN-B49, IDN-B14, CON-B55, CON-B104.
19. **Owner and admin roles can be changed by the wrong person** - WLD-B24 (admin can remove the Owner), and Worlds scheduled posts leak - WLD-B02.
20. **Bottom nav and buttons overlap on phones** - PRO-B01 (Continue hidden), PUL-B33, CON-B106/107, TRM-B35 (Terms tabs invisible), TRM-B36 (QR code not scannable), SET-B25, SET-B23.

---

## 3. Rows grouped by shared root cause

**A. Privacy, block and private-account rules (server side).** Fix once in a shared backend check, then reuse in every route.
IDN-B12, IDN-B40, IDN-B41, IDN-B42, SET-B08, SET-B09, SET-B10, SET-B12, SET-B13, SET-B20, PUL-B17, PUL-B18, PUL-B19, SPK-B22, VIB-B10, DIS-B03, CON-B17, CON-B19, ORB-B03, ORB-B04, WLD-B02, CALL-B11, CALL-B13, IDN-B44.

**B. Fake or dead buttons, mock data and fake "success" messages.** Either build the real feature or remove the button.
CON-B43, CON-B45, CON-B46, CON-B47, CON-B52, CON-B62, CON-B93, CON-B99, CON-B100, CON-B80, CON-B81, SPK-B01, SPK-B04, SPK-B14, VIB-B02, CRT-B02, CRT-B03, CRT-B04, TRM-B04, TRM-B20, TRM-B23, IDN-B17, IDN-B47, CALL-B08, GAM-B23, ADM-B01, JRN-B47.

**C. Logout, sessions and data left on the device.**
TRM-B01, TRM-B07, TRM-B08, TRM-B13, TRM-B14, CON-B59, PUL-B06, SIG-B05, GAM-B04, SET-B06, SET-B18, SET-B07.

**D. Duplicate or too many API calls (speed).**
TRM-B17, TRM-B16, CON-B34, IDN-B02, IDN-B45, IDN-B43, CON-B12, CON-B33, CON-B96, SET-B16, SET-B17, PUL-B01, CALL-B07. Fix: one shared fetch per screen, batch read receipts, wait for the login token before calling.

**E. Tap targets under 44 px, missing labels and keyboard use.**
TRM-B33, TRM-B37, TRM-B38, TRM-B40, TRM-B43, TRM-B45, IDN-B16, IDN-B25, IDN-B26, SET-B26, SET-B29, SET-B31, CON-B13, CON-B67, CON-B68, CON-B74, CON-B108, CON-B109, CALL-B26, WLD-D01, ORB-D02, ORB-D03. Fix: one shared Button, IconButton, Switch and Sheet component with 44 px size, aria-label, focus ring.

**F. Sheets and pop-ups are not real dialogs (no Escape, no focus trap).**
IDN-B23, CON-B66, CON-B115, SET-B28, SET-B29, TRM-B44, TRM-B40.

**G. Bottom bar or fixed footer covers content on phones.**
TRM-B39, VEL-B03, PRO-B01, PUL-B33, CON-B106, CON-B107, CON-B49, WLD-D02, ORB-D01.

**H. Timezones and dates.**
IDN-B21, CON-B06, CON-B26, CON-B23, TRM-B21, SET-I06, MIS-B02. Fix: show the viewer's local date; say "resets at 12:00 am IST (your time ...)" where the server uses India time.

**I. Missing loading and error states (zeros shown as real, raw "Failed to fetch").**
IDN-B19, IDN-B20, CON-B11, CON-B89, SET-B11, SET-B22, TRM-B19, TRM-B18, PUL-B01, CALL-B28, SET-B03.

**J. Real user ids and private data in URLs, payloads or third-party calls.**
IDN-B14, IDN-B09, TRM-B05, TRM-B25, CON-B55, CON-B104, CALL-B15, GAM-B07, CRT-B05, CRT-B06, WLD-B14, WLD-B31, JRN-B49.

**K. Server rules missing (zod, audit log, rate limit, abuse).**
SET-B01, TRM-B10, TRM-B11, TRM-B26, TRM-B27, CON-B09, CON-B20, CON-B63, CON-B64, CON-B101, CON-B102, IDN-B03, IDN-B44, IDN-B48, ORB-B01, SYS-B03, PRO-B02.

**L. Calls and live.**
CALL-B01 to CALL-B07, CALL-B09, CALL-B10, CALL-B14, CALL-B16 to CALL-B25, CALL-D01.

**M. Design style (off-palette colours, emoji instead of line icons, flat sheets, desktop width).**
TRM-B46, TRM-B47, IDN-B27 to IDN-B38, SET-B32, SET-I05, SET-I10, CON-B69 to CON-B79, CON-B110 to CON-B121, CALL-B25, plus VIS-B01 to VIS-B17.

---

## 4. Needs AWS / external service

| Item | What is needed | What was checked without it |
|---|---|---|
| TRM-04 Sign up with email | Cognito (real user pool) | Form validation |
| TRM-05 Email code screen | Cognito + email sending | Screen, 30 s timer with mocked Cognito |
| TRM-06 Log in with email | Cognito | Screen only |
| TRM-08 Wrong password messages | Cognito | Unverified-account path with mocked Cognito |
| TRM-09 Forgot password | Cognito | Full flow on mocked Cognito |
| TRM-11 QR login | Cognito passkey; a real phone camera to scan | Show QR, claim, reject |
| TRM-12 Passkey during QR | Cognito / WebAuthn | Error messages |
| IDN-01 Profile photo, IDN-03 cover photo | S3 | Upload fails honestly (503), nothing fake saved |
| IDN-21 Portfolio media | S3 | Entries without media |
| IDN-38 Verified badge | Cognito verification | API answers |
| SET-02 Change email with code | Cognito | Email box |
| SET-24 Passkeys list/remove | Cognito WebAuthn | Raw error shown (TRM-B19) |
| CON-23 GIF search | Giphy key | App copes when missing |
| CON-25 Voice note | A real microphone (test browser has none) | Permission message |
| CON-30 Songs, CON-31 Photo, CON-32 Video, CON-33 File, CON-60 Media count | S3 | Sheets open; upload fails cleanly |
| PUL-05 Photo post, PUL-06 Video post, PUL-14 Tag/collab | S3 | Clean "Upload failed" |
| SPK-02 Photo/video Spark | S3 | Honest alert, nothing posted |
| VIB-02 Vibe with video/photo/music | S3 | Text vibe passes |
| ORB-12 Verified badge | Cognito verification | Badge and verified-only mode |
| ORB-17 Love profile photos | S3 | Text parts saved |
| WLD-13 Paid World | Razorpay | Fails honestly |
| SIG-09 Phone push | Web Push (VAPID) keys | "Not configured" messages |
| VEL-03 Fingerprint unlock | WebAuthn config on backend | "Not configured" message |
| COI-03 Buy coins | Razorpay test keys | Packs and UPI/card choice |
| COI-04 Pay with coins | A balance of about 17.6 M coins (cannot earn locally) | API-level check passed 2026-12-10 |
| PRO-05 Pay for campaign | Razorpay | Wizard up to payment |
| BOK-01 Upload PDF, BOK-02 Read PDF | S3 | Validation and Skrim-book reading |
| SYS-04 Media upload links | S3 | Auth and bad-input checks |
| JRN-23 Promote post to payment, JRN-41 paid World, JRN-83 buy coins | Razorpay | Up to the payment step |

LiveKit (calls, World voice, live) now runs locally and is NOT in this list.

---

## 5. "Retest later" results

| Item | What was checked | What is still waiting |
|---|---|---|
| MIS-03 Missions reset daily | 2026-12-10: reset not yet due (India midnight) | Check after 00:00 IST 11 Dec that claimed/completed missions reset |
| COI-04 Pay with coins | DONE 2026-12-10: PASS at API level (balance 20,000,050 to 2,418,050, second pay refused, no second debit) | The Create-Ad button and World pay-with-coins UI |
| CAL-07 Calendar reminder | DONE 2026-12-10: PASS (one reminder in Signal, opens /calendar) | Next hourly run not duplicating (code uses ON CONFLICT DO NOTHING) |
| SIG-01 Signal groups | Not done | Needs data older than 7 days; Today/This week boundary per timezone |
| CON-35, CON-37, CON-46, CON-49, CON-B06 | 2026-12-10: not yet due; code unchanged | After 00:30 IST 11 Dec test streak dates and scheduled sends in London, New York and Tokyo |
| CON-27, CON-30 to CON-34, CON-45 | Not done | After CON-B37/B38 are fixed and S3 is available |
| IDN-24 Spark archive | DONE 2026-12-10: PASS | - |
| IDN-10 / IDN-B21 Blaze Run dates | New York vs India checked, local dates correct | Tokyo (ahead of India) boundary after 20:30 IST |
| SET-26 / SET-23 Device times | Relative times PASS | Calendar-date fallback for devices older than 30 days (about 8 Jan 2027) |
| SET-27 Status and Hindi/Telugu bio | DONE 2026-12-10: PASS | - |
| PUL-11 Time capsule | DONE 2026-12-10: PASS | - |
| PUL-12 Scheduled post | Not yet due | Must go live at 09:00 IST 11 Dec; check wording at local midnight in each timezone |
| SPK-01 to SPK-05 | DONE 2026-12-10: PASS | - |
| SPK-11 Highlights | Partly done: old highlight still visible 3 days after expiry | Highlight of a NEW Spark after expiry |
| SYS-10 Daily jobs | Job scheduled and ran with 0 due | After 04:03 UTC 11 Dec check the reminder arrived and logs show the retention and Blaze jobs |
| JRN-25, JRN-29, JRN-34 | Blocked by the WebSocket connect rate limit on a shared IP (JRN-B24) | Retest card delivery and Orbit reveal chat when no other agent shares the IP |
| JRN-78 Calendar reminder to Signal | Blocked: job has no manual trigger | After the reminder job runs |
| JRN-90 Data retention sweep | Setup overwrite found (JRN-B54) | After 24 h, set 1-day retention and check old posts are removed |
| JRN-92 Online status off | Typing off verified | Clean online-status on/off comparison |
| IDN-26 Badges | Blocked: needs 2,000 Pulse points or 10,000 followers, not reachable with 5 test users | Seed data directly in the database |
| DIS-13 Songs in Vibes | Blocked: no test vibe has a real song (needs S3) | After S3 is available |
| ORB-07 Daily icebreaker limit | Say Hi and the counter work | Limit message cannot be reached with verified (unlimited) accounts (ORB-B22) |

---

## 6. Decisions the owner must make

All decisions below were made by the owner on 2026-12-11 and are listed in `DECISIONS.md`. Every fix must follow them.

**CALL-D01 - How should 1:1 calls connect in production?** Decided: option C - direct for 1:1, LiveKit from 3-4 people, TURN server in production later (see DECISIONS.md).
- Option A: keep direct phone-to-phone calls and add a TURN server (VITE_TURN_* settings). Cheapest per call, but you run one more server and users behind strict networks need it.
- Option B: send ALL calls through LiveKit. One system for 1:1, group, live and World voice, end-to-end encryption already works there, but the server cost grows with call minutes.
- Option C (middle): direct calls for 1:1, LiveKit from 3 or 4 people (CALL-I01). Recommended unless cost is the main worry.
- Until you decide, CALL-B02 stays open and some calls will fail on mobile networks.

**GAM-D01 - Coin payouts look random** Decided: option B - fixed reward per level, shown before playing (see DECISIONS.md). (Snake 114 points gives +570 coins, Gilli 653 gives +2,000, Lagori gives +150 on a lost level).
- Option A: one clear formula per game (for example coins = score divided by a number, capped per day).
- Option B: fixed rewards per level, shown before the game starts.
- Option C: leave as is and tell players it is a surprise bonus (not recommended; it looks like a bug).

**ORB-D01, ORB-D02, ORB-D03 - Orbit and Love design problems** (bio box covered by the bottom bar, small tap targets, low contrast). Decision: fix now with the shared components (recommended, batch 7) or later after the Love mode launch decision.

**WLD-D01, WLD-D02, WLD-D03 - Worlds design problems** (tap targets, overlap with the bottom bar, header buttons without labels). Decision: fix now with batch 7 (recommended) or accept for launch.

**Other choices the findings need from the owner (not marked -D, but the fix cannot start without an answer):**
- **Age policy (TRM-B06, ORB-B01):** Decided: 18+ for the whole app - signup, Terms text and DOB checks (see DECISIONS.md). is the whole app 18+, or 13+ with parental consent and 18+ only for Orbit/Love/Vyapora/Promote? Needed before fixing signup and DOB editing.
- **Terms text (TRM-B12):** Decided: needs lawyer approval before launch - owner task (see DECISIONS.md). a lawyer must approve the final text (India DPDP first; US, UK and Japan versions later).
- **Phone and Google login (TRM-B04):** Decided: hide until real (see DECISIONS.md). build real SMS/Google login now, or hide the buttons until later (recommended: hide).
- **Data retention default (SET-B19):** Decided: keep forever until the user chooses (see DECISIONS.md). "keep forever until the user chooses" (recommended) or keep the 365-day default.
- **Disappearing messages (CON-B43):** Decided: hide for now (see DECISIONS.md). build for real or remove the option.
- **Creator tools (CRT-B04):** Decided: hide until a backend exists (see DECISIONS.md). Tips, Premium, Subscriptions and Tickets have no backend. Build them, or hide them.
- **Admin (ADM-B01):** Decided: remove the /admin route for now (see DECISIONS.md). build a real admin area with server checks, or remove the /admin route.

---

## 7. Proposed fix batches (in this order)

**Batch 1 - Stop the data leaks (backend first).** One shared visibility check (private account, blocks) used by feed, search, comments, reposts, sparks, vibes, followers lists, portfolio, stream rooms. Fixes group A in section 3. Why first: it is a privacy and legal risk, and every later screen fix depends on the server telling the truth.

**Batch 2 - Login, logout and device safety.** Real logout (revoke token), real device revoke, clear per-account data, trust-proxy for rate limits, tokens out of plain storage, DOB lock, dev-login guard. Why second: small backend changes with a big safety gain.

**Batch 3 - Money and ads.** PRO-B02 (amount check), PRO-B10 (ad crash), WLD-B38 (double order), CRT-B03/B04 (fake earnings), payments retest with real Razorpay keys. Why: real money and trust.

**Batch 4 - Remove or finish fake features.** Chat: Report, Copy, Forward, Disappearing, group edit/delete/mute; Sparks and Vibes "send in Connect"; Creator screens; Admin. Rule: if it cannot be finished now, hide it. Why: fake success messages damage trust more than a missing button.

**Batch 5 - Calls and live.** Decide CALL-D01 first; then CALL-B01 (sequence counter), group call join (B17/B18), live guests (B19), ring timeout/busy/missed (B05), control bars (B04/B24), TURN. Retest with two real browsers after each step.

**Batch 6 - Loading, error and empty states + duplicate calls.** Skeletons and "Retry" instead of zeros and raw "Failed to fetch"; one shared fetch per screen; batch read receipts; wait for token. Why: makes the app feel fast and honest on slow Indian networks.

**Batch 7 - Shared design components.** One Sheet (dialog role, Escape, focus trap, glass style, max width), one Switch, one Button/IconButton (44 px, aria-label), safe-area padding for the bottom bar, dark QR on white. Then sweep every screen. Covers groups E, F, G, M and most Low rows. Why: one component fixes many rows at once.

**Batch 8 - Timezones, language and polish.** Local dates and IST reset texts, Hindi/Telugu text clipping, time format, DOB date maths.

**Batch 9 - Improvement ideas.** Start with the "Now" and Small ones (show/hide password, one-tap presets for retention, always-visible filter chips, drafts, jump-to-latest, scheduled-send note), then desktop two-pane chat, then the big items (language setting, passwordless login, wellbeing screen).

**Batch 10 - After AWS / outside services are connected.** Retest everything in section 4 and the waiting items in section 5.

---
## 8. Totals

### 8.1 Items per result per module (the 379 items)

| Module | Pass | Fail | Needs AWS / external | Blocked (retest later) | Total |
|---|---|---|---|---|---|
| Terms & Privacy / Login (TRM) | 3 | 6 | 7 | 0 | 16 |
| Identity (IDN) | 20 | 13 | 4 | 1 | 38 |
| Settings (SET) | 8 | 18 | 2 | 0 | 28 |
| Connect (CON) | 25 | 32 | 7 | 0 | 64 |
| Calls & Live (CALL) | 5 | 8 | 0 | 0 | 13 |
| Pulse (PUL) | 8 | 17 | 3 | 0 | 28 |
| Spark (stories) (SPK) | 3 | 10 | 1 | 0 | 14 |
| Vibes (VIB) | 4 | 6 | 1 | 0 | 11 |
| Discover (DIS) | 4 | 11 | 0 | 1 | 16 |
| Orbit (ORB) | 8 | 14 | 2 | 1 | 25 |
| Worlds (WLD) | 6 | 10 | 1 | 0 | 17 |
| Vyapora (VYA) | 0 | 16 | 0 | 0 | 16 |
| Signal (notifications) (SIG) | 2 | 6 | 1 | 0 | 9 |
| Calendar (CAL) | 4 | 3 | 0 | 0 | 7 |
| Veil (private chats) (VEL) | 3 | 9 | 1 | 0 | 13 |
| Games (GAM) | 2 | 20 | 0 | 0 | 22 |
| Coins & Payments (COI) | 1 | 2 | 2 | 0 | 5 |
| Daily Missions (MIS) | 0 | 2 | 0 | 1 | 3 |
| Creator Dashboard & Monetization (CRT) | 2 | 9 | 0 | 0 | 11 |
| Promote (ads) (PRO) | 2 | 4 | 1 | 0 | 7 |
| Books (BOK) | 1 | 1 | 2 | 0 | 4 |
| Admin (ADM) | 0 | 1 | 0 | 0 | 1 |
| Backend & system (SYS) | 2 | 7 | 1 | 1 | 11 |
| **Total** | **113** | **225** | **36** | **5** | **379** |

**Confirmation: the total is exactly 379 items** (113 + 225 + 36 + 5 = 379). The 94 combined-journey items (JRN-01 to JRN-94) are tested extra and are listed in section 1.24 but are NOT part of the 379.

Journeys (extra 94): 65 pass, 20 fail, 3 needs AWS/external, 6 blocked (retest later).

### 8.2 Bugs by severity per module (bug rows in MASTER_TABLE.md; includes Security, Design and Speed rows)

| Module | High | Medium | Low | Other | Total |
|---|---|---|---|---|---|
| ADM | 1 | 0 | 1 | 0 | 2 |
| BOK | 0 | 5 | 3 | 0 | 8 |
| CAL | 0 | 4 | 5 | 0 | 9 |
| CALL | 12 | 13 | 3 | 0 | 28 |
| COI | 0 | 6 | 4 | 0 | 10 |
| CON | 16 | 54 | 49 | 3 | 122 |
| CRT | 5 | 2 | 3 | 0 | 10 |
| DIS | 1 | 8 | 5 | 0 | 14 |
| GAM | 3 | 11 | 12 | 0 | 26 |
| IDN | 7 | 20 | 22 | 0 | 49 |
| JRN | 6 | 37 | 14 | 0 | 57 |
| MIS | 0 | 1 | 2 | 0 | 3 |
| ORB | 4 | 19 | 14 | 0 | 37 |
| PRO | 3 | 7 | 2 | 0 | 12 |
| PUL | 8 | 23 | 12 | 0 | 43 |
| SET | 5 | 19 | 9 | 0 | 33 |
| SIG | 2 | 6 | 8 | 0 | 16 |
| SPK | 4 | 16 | 7 | 0 | 27 |
| SYS | 1 | 9 | 2 | 0 | 12 |
| TRM | 6 | 16 | 28 | 0 | 50 |
| VEL | 4 | 10 | 7 | 0 | 21 |
| VIB | 2 | 6 | 9 | 0 | 17 |
| VIS | 0 | 8 | 9 | 0 | 17 |
| VYA | 0 | 17 | 14 | 0 | 31 |
| WLD | 5 | 22 | 18 | 0 | 45 |
| **Total** | **95** | **339** | **262** | **3** | **699** |

### 8.3 Improvement ideas by effort per module

| Module | Small | Medium | Big | Other | Total |
|---|---|---|---|---|---|
| ADM | 5 | 2 | 1 | 0 | 8 |
| C | 3 | 4 | 1 | 0 | 8 |
| CALL | 6 | 3 | 0 | 0 | 9 |
| COI | 5 | 4 | 1 | 0 | 10 |
| CON | 22 | 14 | 2 | 0 | 38 |
| DIS | 7 | 2 | 1 | 0 | 10 |
| G | 7 | 5 | 0 | 0 | 12 |
| IDN | 9 | 5 | 0 | 1 | 15 |
| ORB | 7 | 4 | 1 | 0 | 12 |
| PUL | 6 | 10 | 0 | 0 | 16 |
| S | 6 | 4 | 1 | 0 | 11 |
| SET | 14 | 9 | 2 | 0 | 25 |
| SIG | 4 | 3 | 1 | 0 | 8 |
| TRM | 7 | 3 | 2 | 0 | 12 |
| V | 6 | 4 | 0 | 0 | 10 |
| VIS | 3 | 2 | 0 | 0 | 5 |
| VYA | 7 | 4 | 1 | 0 | 12 |
| W | 10 | 2 | 0 | 0 | 12 |
| **Total** | **134** | **84** | **14** | **1** | **233** |

Note: "Other" means the effort cell was written in free words (e.g. "Small-Medium") or is empty in MASTER_TABLE.md. A row id that appears twice in MASTER_TABLE.md (some SET rows) is counted once.
