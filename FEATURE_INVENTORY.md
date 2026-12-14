# SkrimChat — Feature Inventory (test checklist)

Built 2026-12-06 by scanning the frontend (`src/App.tsx` routes, every screen,
tab, button, menu, picker, sheet and settings panel) and the signaling backend
(`../skrimchat-signaling-phase6-production-hardening` — ~450 HTTP routes in
70+ registry files, plus all WebSocket message types). No app code was changed.

**How to read this**
- `[ ]` = not tested yet. Tick it `[x]` when it works.
- Items with no tag came from the owner's list.
- **(found in code)** = not on the owner's list; found while scanning.
- **(needs AWS)** = uses Cognito (login/verification), S3 (uploads),
  Rekognition (photo checks) or AWS Location (place names) — can't be fully
  tested on a local machine without real AWS settings. Locally you can sign in
  with the dev test login (`LocalTestLogin`, `/dev-auth/login`).
- **(needs external: X)** = uses a non-AWS outside service (Razorpay for
  payments, Giphy for GIFs, Web Push keys).
- **(LiveKit)** = uses the LiveKit SFU (World voice, big group calls, live).
  Since 2026-12-08 a local LiveKit server runs in Docker and the test browser
  has a fake camera + mic — these are NOT `[A]` any more: test them for real.

---

## 1. Terms & Privacy / Login (TRM)

- [!] TRM-01 Terms & Privacy agreement popup ("Accept & Continue", 13+ age box, DPDP Act text) (found in code) → TRM-B02, B03, B05, B06, B07, B12, B22, B30
- [!] TRM-02 Terms & Privacy link in the sidebar (found in code) — works on desktop (review mode); missing on phones → TRM-B31, B22
- [!] TRM-03 Splash / onboarding slides ("Scroll Down", Pulse / Connect / Rewards) (found in code) — splash + 3 slides, Skip/Next work → TRM-B23
- [A] TRM-04 Sign up with email: full name, username, email, password, confirm password, date of birth, profile photo (camera or gallery), bio (found in code) (needs AWS) — validation tested locally; real account creation needs Cognito → TRM-B06, B10, B19, B20, B21, B32
- [A] TRM-05 Email code screen ("Check Your Email", where-to-find-your-code help, resend code) (found in code) (needs AWS) — screen, help box, 30s resend timer tested with mocked Cognito; real email not sent → TRM-B29
- [A] TRM-06 Log in with email + password (found in code) (needs AWS) — UI tested; real login needs Cognito → TRM-B19
- [!] TRM-07 Log in with phone number + country code picker + SMS code (found in code) (needs AWS) — fake: no SMS is sent, any code fails → TRM-B04
- [A] TRM-08 Wrong password / unverified account messages (found in code) (needs AWS) — unverified → code screen works (mocked); real wrong-password text needs Cognito → TRM-B15
- [A] TRM-09 Forgot password → code → new password (found in code) (needs AWS) — full flow works on mocked Cognito
- [x] TRM-10 Log in with a backup code (found in code) (needs AWS) — real local backend: generic error, rate limit works (see TRM-B10, B26)
- [A] TRM-11 Log in with QR code (show QR on signed-in device, scan on new device, approve/reject) (found in code) — show QR, claim, approve/reject prompt, reject work; approve needs Cognito passkey; camera scan needs a real device → TRM-B25
- [A] TRM-12 Passkey sign-in during QR pairing (found in code) (needs AWS) — needs real Cognito/WebAuthn; error messages checked
- [x] TRM-13 Local dev test login (quick pick of test users) (found in code) — quick pick, separate sessions, persists after reload (dev-only issues TRM-B34)
- [!] TRM-14 Log out (with "Log Out?" confirm) (found in code) — confirm dialog works, local tokens cleared; server login not ended, data left behind → TRM-B01, B08
- [!] TRM-15 Data Retention first-time setup screen after signup (found in code) — saves 7 values to server; per-browser flag overwrites server values on a new device → TRM-B09
- [x] TRM-16 Error screen "Something went wrong" when a screen crashes (found in code) — triggered with a broken saved message; Go Home works (TRM-B24)

## 2. Identity (IDN)

_Cross-cutting checks (2026-12-06): empty state with fresh_idn (no crash, no fake data; Posts tab blank → IDN-B06; stat sheets IDN-B22) · slow network + backend stopped → IDN-B19, B20 · timezone testuser8/9/10 → IDN-B21 · desktop 1440×900: no breakage · speed → IDN-B02 (extended)._

- [A] IDN-01 Profile photo shown — needs S3 to upload a real photo; avatar upload tested → 503, nothing fake saved
- [!] IDN-02 No photo → first letter of name shown instead — shows a grey silhouette, not the first letter → IDN-B01
- [A] IDN-03 Edit cover photo (upload, saved to profile) (needs AWS) — file → crop editor → upload 503 (no S3) → clear "Couldn't save your cover", nothing saved; real upload needs S3 — re-checked 2026-12-06: still true (file → crop → Save Photo → POST /media/presigned-url 503 → "Couldn't save your cover. Please try again."; with backend stopped nothing is saved either)
- [x] IDN-04 Banner theme (choose theme, shown to visitors) — 12 themes; Diwali saved to server, shown to visitor (u7), survives reload — design (2026-12-06): Apply button plain white, sheet bluish, ✕ 20 px, Esc does not close → IDN-B23, B28, B29
- [!] IDN-05 Edit profile (name, username, bio, location, links, photo, cover) (needs AWS for photos) — name/bio/location/links save + reload OK (Hindi/Telugu OK, HTML shown as text); javascript: link accepted, non-image file accepted; photo upload needs S3 → IDN-B03, B08 — re-checked 2026-12-06: bio (Telugu) saved + survives reload; `javascript:alert(1)` link still stored and shown (IDN-B03); with backend stopped Save shows "Failed to save profile. Please try again." and keeps the form open (good) · code audit: → IDN-B46
- [x] IDN-06 Share profile (copy link, WhatsApp, Telegram, X, Facebook, LinkedIn, Email, more options, profile card) — share sheet, More Options links (WhatsApp/X/FB/LinkedIn/Telegram), Copy Link all work (external iconify 404 → IDN-B09) — re-checked 2026-12-06: Share sheet + More Options (WhatsApp, Twitter/X, Facebook, LinkedIn, Telegram, Email, Arattai = copies link, Copy Link = http://localhost:8080/profile/testuser6) all work — design: pastel profile card hard to read, "slide to share" low contrast → IDN-B27
- [x] IDN-07 QR code of my profile — My QR shows; same low-contrast purple QR as TRM-B36 — design: QR sheet layout clear; purple QR contrast → TRM-B36, IDN-B27, B38
- [!] IDN-08 Scan someone's QR / enter username or link (found in code) — username/link/@ work, camera-denied message OK; junk like "javascript:x" opens /profile/javascript:x → IDN-B07; real camera scan needs a device · code audit: → IDN-B39
- [x] IDN-09 Pulse Score (stat card + explanation sheet) — sheet + levels OK; score 10 after 1 Spark post, rank/#3 updates — design: stat sheets flat grey, inconsistent heights, no Esc/dialog role → IDN-B23, B29
- [x] IDN-10 Blaze Run (daily streak card + explanation) — sheet OK; text says days count in India time (Tokyo/New York not separately checkable, same date now)
- [x] IDN-11 Profile views (real count + explanation) — real count: 1 after testuser7 viewed; own visits not counted; same viewer once/day · code audit: → IDN-B43
- [x] IDN-12 Vibe Rating (1–5 stars, "Not yet rated" when empty) — "Not yet rated" empty → 4.0 after testuser7 rated 4 stars; sheet matches (see IDN-B10 for visitor tile)
- [x] IDN-13 Creator (opens Creator Dashboard) — opens /creator dashboard (real zeros, no fake data)
- [x] IDN-14 Promote (opens Promote) — opens /promote; "Not eligible yet" for account with no post — clear message
- [x] IDN-15 Books (opens Books) — opens /books
- [x] IDN-16 Settings menu (see Settings module) — gear opens Settings menu (see SET module); gear icon has no label → TRM-B33
- [!] IDN-17 Followers / Following counts and lists (found in code) — Followers/Following counts are not tappable — no lists anywhere → IDN-B04 — re-checked 2026-12-06: tapping Followers / Following still does nothing (IDN-B04) · code audit: → IDN-B40
- [x] IDN-18 Complete-your-profile checklist (photo, bio, location, link) (found in code) — 0% → 75% as bio/location/link added; shows next missing step only — design: checklist buried ~1500 px down on phone for a new account → IDN-B32
- [x] IDN-19 Status / away message shown on profile (found in code) — Hindi+Telugu status saved, shown on own and testuser7's view after reload; 60 char limit
- [!] IDN-20 Profile tabs: Posts, Vibes, Reposts, Saved, Tagged, Portfolio (found in code) — all tabs open, empty states OK except Posts → IDN-B06 — re-checked with new account fresh_idn: Vibes/Saved/Reposts/Tagged/Portfolio show friendly empty messages, Posts tab still blank (IDN-B06)
- [A] IDN-21 Portfolio: add / edit / delete / reorder entries with media (found in code) (needs AWS for media) — add/edit/reorder(drag)/visitor view with Hindi+Telugu OK; media upload needs S3 · code audit: → IDN-B41, B48
- [x] IDN-22 Spark highlights row: create, rename, delete, open (found in code) — text Spark → Add to Highlights → Create (Hindi name) → ring on profile + visitor; rename works after reload; press-and-hold only → IDN-I01 · code audit: → IDN-B45
- [x] IDN-23 "⭐ Highlighted" real highlights section (found in code) — old separate "⭐ Highlighted" block no longer exists; real server highlights are the ring row (verified via /users/<id>/highlights)
- [x] IDN-24 My Sparks + Spark Archive (expired Sparks by day) (found in code) — My Sparks opens own Spark viewer (testuser8, testuser10, testuser6); "New" opens the day-tile sheet (titled "Create Highlight", no "Archive" word): tile "Dec 6" (en-US), "6 Dec" (en-IN), "12月6日" (ja-JP), localised OK. No Spark is older than 24 h, so truly EXPIRED Sparks by day could not be seen (cannot age data without DB edits) — only today's tile checked; at this clock time all 3 zones share the same date, so a UTC-vs-local day mix-up could not show
- [!] IDN-25 People you may know (real suggestions, hide one) (found in code) — real suggestions, hide remembered after reload; hide buttons 14x14 px → IDN-B16 · code audit: → IDN-B42
- [B] IDN-26 Badges and avatar frame from real creator badges, badge celebration (found in code) — blocked: real badges need Pulse ≥2,000 (≈200 posts), 7-day Blaze Run, 10 ratings avg ≥4.5 (only 5 test users) or 10,000 followers — unreachable without DB edits. Checked: accounts with 0 badges (testuser6/8/10, fresh_idn) show NO badge row, frame or celebration (no fake badges)
- [x] IDN-27 Daily missions panel on profile (found in code) — 4 real missions; "Post content" became claimable after a Spark, claim gave +50 coins; no "Claimed" mark after claim (looks same as unclaimed) — design: bars without numbers, finished mission struck through → IDN-B37
- [!] IDN-28 Other person's profile: photo, cover, theme, status, stats, tabs (Posts/Vibes/Tagged/Portfolio) (found in code) — photo/cover/theme/status/stats/tabs visible to testuser7; see IDN-B10 — design: phone action row clipped (Send Request cut off), tab icons differ from own view → IDN-B24, B33 · code audit: → IDN-B47
- [!] IDN-29 Other profile: Follow / Unfollow / "Requested" for private accounts (found in code) — Follow → "Following ✓", count updates after reload (IDN-B05); private account: Follow from Discover shows "Requested" (kept after reload), owner approves in Privacy → Follow Requests, then visitor sees profile; the profile page itself crashes for private accounts → IDN-B15
- [!] IDN-30 Other profile: Message button / "Follow to connect" (found in code) — stranger "Send Request", mutual → "Message" opens chat; works. Raw ids in chat URL → IDN-B14
- [!] IDN-31 Other profile: Block / Mute / Restrict / Close Friends / Report (found in code) — Mute/Restrict/Close Friends/Block toggle, saved after reload; blocked user can't follow/message. Report fails; blocked user still sees profile → IDN-B11, B12, B13
- [x] IDN-32 Other profile: Rate this Creator (1–5 stars, remove) (found in code) — rate 1-5 shows avg+count, "Remove" works, own profile hides widget · code audit: → IDN-B44
- [!] IDN-33 Other profile: private account notice, "Profile Unavailable" (found in code) — private visitor view crashes "Something went wrong" → IDN-B15; unknown username → "Profile Unavailable" OK
- [!] IDN-34 Other profile: People also follow (found in code) — with real follows among testuser6–10 (7→6,8,9,10; 8→6,7,9; 9→6,7,8; 10→6,7) the section never appears on any profile; code returns an empty list on purpose ("No server suggestions yet"). Only the real "Followed by Test User 7 and N others" line shows → IDN-B17
- [x] IDN-35 Other profile: their highlights (found in code) — visitor (testuser7) sees the highlight ring
- [!] IDN-36 Pinned posts on profile (found in code) — pin is NOT in the Pulse post menu (Edit/Comment settings/Delete only); it is a pin icon on own Identity → Posts grid. Pin works: pinned post first on own profile, pin icon + first for visitor testuser7, survives reload; unpin works. But the icon is invisible until hover (opacity 0, 24×24 px) so phone users can't find it → IDN-B18
- [x] IDN-37 Username availability check (found in code) — API: own/free name available, taken name "That username is taken"
- [A] IDN-38 Account verified badge (email/phone verified) (found in code) (needs AWS) — verification-status API returns real isVerified/emailVerified; badge on profile needs Cognito

## 3. Settings (SET)

- [!] SET-01 Personal details (name, username, email, location, date of birth) — name, username (taken / too short / bad characters messages), DOB (year→month→day picker, 13+ only), location (country + city, Telugu city OK) save; visitor testuser7 sees new name/@username/location; DOB 2012 makes /orbit/love say "Love mode is for 18+", 1995 opens Love; empty name blocked ("at least 2 characters"); email box see SET-02 → SET-B01, B03, I02
- [A] SET-02 Change email with code (found in code) (needs AWS) — email box + "Send code" appear; Cognito unreachable locally → red raw "Failed to fetch"; invalid email saved as "updated ✓" → SET-B03; real code/OTP flow needs Cognito
- [x] SET-03 Data & storage (Data Saver: videos don't auto-play) — Data Saver saved (this browser only), Vibes and Discover video: preload none, no autoplay, plays on tap; Auto-play = autoplay on (headless Chrome blocks real autoplay); black placeholder → SET-I01; browser-only → SET-B06
- [!] SET-04 Feed preferences (Regional content boost) — default ON; request has `regionalBoost=1`, toggle saved (browser only); server puts same-city post first but feed order does not change → SET-B02, SET-B06
- [x] SET-05 Coin wallet (opens wallet) — opens /wallet: balance 50, earned/spent, History/How to earn/Buy coins; history shows raw code "daily_mission_post_content" (COI module)
- [!] SET-06 Screen time timer (30 min – 12 h; Reminder / Soft Lock / Hard Logout; Off) — modes Off/Reminder/Soft Lock/Hard Logout and 10 durations 30 min–12 h save and survive reload (browser only) → SET-B06; timer only works on Identity → SET-B04
- [!] SET-07 Screen time popup "You've been on Skrim for…" (found in code) — Reminder, Soft Lock and Hard Logout (30 s countdown, then logout to /login) all appear on Identity after the limit (tested with page.clock + stored start time); reload does not reset; Dismiss nags, Snooze restarts full limit, never on other screens → SET-B04, B05, B07
- [!] SET-08 Data retention (per category: Pulse, Vibes, Saved, Reshares, Tags, Connect messages, Game coins) — 7 categories show server values; each tap saves (`PATCH /data-retention-settings`), survives reload (7/28/14/84 kept, others 1 year); new-device setup screen overwrites them → TRM-B09; backend down → fake success → SET-B11; real deletion CONFIRMED: after the daily job ran (backend restart) the 10-day-old post (Pulse 7 days) and 40-day-old Vibe (28 days) were deleted, today's post stayed · code audit: → SET-B19
- [!] SET-09 Privacy & safety (menu) — menu opens: Private Account, Online Status, Typing, Read Receipts, Privacy Center, Follow Requests, Blocked, Muted, Restricted, Keyword Filters, Hidden Words, Close Friends; backend down shows private user as public → SET-B11 · code audit: → SET-B22
- [!] SET-10 Private account (found in code) — switch saves (`PATCH /users/me/privacy`), non-follower Follow → "Requested", profile endpoints locked, Private OFF → Follow instant; but feeds/search/direct post still leak → SET-B08 (also IDN-B15, B40, B41, B42); "Requested" browser-only → SET-B09 · code audit: → SET-B08 (extended)
- [!] SET-11 Follow requests: approve / decline (found in code) — Follow Requests lists requester names; approve (✓) gives isFollowing true; decline (✕) leaves not-following and removes the row; stale request after Private OFF → SET-B10; requester not told → SET-B09
- [!] SET-12 Blocked users list + unblock (found in code) — block (profile menu) puts the person in Blocked Users; Unblock removes them; blocked user can't follow / message request / start chat and posts vanish from each other's feeds, BUT blocked user still reads profile, posts, search and can comment → IDN-B12, SET-B12; wording/confirm → SET-I03 · code audit: → SET-B12 (extended)
- [x] SET-13 Muted users list + unmute (found in code) — Mute from profile menu → posts vanish from the muter's For You and Vibes only (testuser8 still sees them); Muted Users list + Unmute restore the feed; muted posts still appear in Discover search → IDN-B42
- [x] SET-14 Restricted users list (found in code) — Restrict: restricted person's comments on your posts are hidden from everyone else (testuser8 sees none), visible to you and to them; they can still follow/message/see posts; Unrestrict restores; wording inconsistent → SET-I03
- [!] SET-15 Close friends list: search + add + remove (found in code) — search by name → Add → listed; close-friends-only Spark readable by close friend testuser8 only (testuser9/7 get 404), Remove revokes at once; but search returns the Spark text to non-close-friends → IDN-B42
- [x] SET-16 Keyword filters (hide comments with words) (found in code) — add by typing + Enter (English, Hindi "बकवास", Telugu "చెత్త" saved and shown); comments with the word (any case) vanish for the filterer on every post, other users still see them; delete one by one restores; wording wrong → SET-I04
- [!] SET-17 Hidden words (hide feed posts with words) (found in code) — add English/Hindi/Telugu words; matching Pulse posts, Spark, Vibe disappear from For You, hashtag page and profile lists for the filterer only (others unaffected); removal restores; Discover search ignores hidden words → IDN-B42; wording → SET-I04 · code audit: → SET-B21
- [!] SET-18 Online status on/off (found in code) — testuser6 OFF: testuser7 sees no "Online now" in the chat header, no green dot on the profile; server answers hidden/null; ON again → "Online now" and dot return; reciprocal (6 can't see 7 either, as the text says); Orbit shows no online dots at all; BUT a 2nd browser/device of the same user pushes "visible" at start-up so the person shows online again until the Privacy sheet is opened there → SET-B13
- [!] SET-19 Read receipts on/off (global) (found in code) — ON: sender gets blue double tick; OFF: reader sends no "message-read" frame, sender keeps one grey tick; reciprocal (OFF user sees no ticks on own messages); per-chat override in the chat ⋮ menu works (turns receipts on for that chat, old messages get ticks too); but setting is per browser → SET-B06, and every chat open re-sends a receipt for every old message (26 frames) → SET-B16
- [!] SET-20 Typing indicators on/off (found in code) — ON: WS frames typing:true / typing:false and peer sees "Typing…"; OFF: no typing frame at all, peer sees nothing; NOT reciprocal (OFF user still sees the other's typing); setting is per browser, a 2nd device still sends → SET-B06 · code audit: → SET-B20
- [x] SET-21 Camera & microphone / location / gallery permission info (found in code) — Privacy Center is a text-only info page (4 cards) with no live permission status or buttons; checked that Pulse, Discover, Vibes, Connect, Identity, Calendar, Wallet, Orbit, Love and chat ask for NO camera/mic/location on open (spy on getUserMedia/geolocation); Vyapora asks for location the moment it opens → SET-I08
- [!] SET-22 Accessibility (font size Small/Normal/Large, high contrast, reduce motion, theme Dark Space/Midnight) — font Small/Normal/Large/XL (14/16/18/20 px root) and High Contrast (dim text 51→3) work and survive reload; Reduce Motion sets the class but sheets still spring-animate and the OS reduced-motion setting is ignored → SET-B14; fixed-px text and top bar don't scale (cut off at XL) → SET-B15; all settings per browser → SET-B06; "themes" are only the per-chat Dark Space/Midnight backgrounds (work, saved on this phone only)
- [!] SET-23 Devices & sessions (this device, other devices, revoke) — 3 contexts of fresh_set (Android Chrome IST, iPhone Safari New York, Windows Chrome Tokyo) show friendly names ("Chrome on Android", "Safari on iOS", "Chrome on Windows"), "This device" badge, lists agree; old entries show a locale date (28/8/2026, 8/28/2026, 2026/8/28), recent ones only "Just now/2m ago" (no clock time); revoke (confirm step) marks Revoked on all lists; BUT the revoked device keeps full access (HTTP 200 on every call, WS join works, last-seen keeps updating) → TRM-B01; ghost duplicates → TRM-B43; /devices fetched 3× per open → SET-B17
- [A] SET-24 Passkeys list + remove (found in code) (needs AWS) — Passkeys block shows "Add Passkey" and raw red "Failed to fetch" because the Cognito WebAuthn list call can't reach AWS (TRM-B19); list/remove/add need Cognito
- [x] SET-25 Backup codes: create, status, save (found in code) (needs AWS) — Generate gives 10 codes (real backend, no AWS needed), "Copy all codes" puts all 10 on the clipboard, "I've saved" hides them, status "10 of 10 codes remaining · Generated Just now" survives reload, Regenerate asks "replaces ALL existing codes — Continue?" and gives a new set; using a code to sign in needs Cognito (TRM-10)
- [!] SET-26 New-device sign-in alert in Signal (found in code) — fresh_set logging in on a new context gave "New device signed in: Safari on iOS (iOS). Not you? Revoke it…" in the Signal of its OTHER open devices (only after they reload/open the sheet), none on the new device itself, none for other users (testuser6 only got its own second-device alert); alert has no time/place and is saved only in that browser → SET-B18, SET-I06
- [x] SET-27 Status (set away message) — Settings → Status text box (60 chars, Hindi/Telugu/emoji OK) saves with Enter (`PATCH /users/me statusMessage`), shows on the profile for testuser7 (Kolkata) and testuser8 (New York), survives reload, HTML text shown as plain text; no Save button/feedback, blur loses the text → SET-I07
- [!] SET-28 Log out (found in code) — confirm box → /login; protected pages (/identity, /chat/…) show the login screen; re-login works and reuses the same device entry; BUT no server call is made: the old access token still returns 200 on /users/me and /devices, and the device stays "active" in the list → TRM-B01, TRM-B08

## 4. Connect (CON)

### Chat list
- [x] CON-01 New chat (search anyone, mutual → chat opens, others → message request) — tested 2026-12-07: mutual → chat opens, non-mutual → request composer; Hindi search works; fresh_con empty state OK
- [!] CON-02 Group chat (create: name, type, photo, rules, members, quick-add presets) — group created, all members see it, times right; description/rules/type not saved → CON-B02; Delete Group dead → CON-B03; creator sees phantom unread 1 → CON-B05; photo needs AWS (not tested)
- [!] CON-03 Add contact by username — opens duplicate `custom_` thread, no request gate, unreliable delivery, contact shown twice → CON-B01
- [!] CON-04 Connect settings — CLICKED: the gear opens `/identity?openSettings=1` = the app-wide Identity screen (profile, Pulse Score, Missions, Settings list); no Connect-specific settings → CON-B10
- [!] CON-05 Message requests tab: accept / decline, see their hello (found in code) — accept/decline/hello (Hindi+Telugu) work; hello missing from thread + phantom unread after accept → CON-B04; decline→resend loop → CON-B09
- [x] CON-06 Send a message request with an optional hello (found in code) — composer, 200-char hello, receiver sees it; error toast raw "Failed to fetch" → CON-B11; decline loop → CON-B09
- [x] CON-07 Search people (found in code) — name/@username/Hindi search, 1 call per query; failure shows "No one found." (code-only → CON-B11)
- [!] CON-08 Swipe a chat: mute / pin / delete (found in code) — mute/pin work and persist; delete not exercised (kept seeded chats); desktop has no non-swipe way → CON-B16; 36 px buttons → CON-B13
- [!] CON-09 Chat folders: move to folder, new folder (found in code) — move/new folder (Hindi name) work; chips hidden until search focus and filter stays invisible → CON-B08
- [x] CON-10 Locked chats section (vault PIN) (found in code) — vault PIN create/mismatch/wrong/correct, re-locks after reload, device-local only
- [!] CON-11 Unread dots + "🔒 New messages waiting" offline count (found in code) — "New messages waiting" count works; phantom/boolean unread → CON-B05; midnight Today/Yesterday → retest later
- [!] CON-12 Live vibe stories (create: preset vibes, emoji, custom text, chime; view, reply, react, delete) — create (preset/custom/chime), view by chat partners only, reply, react, delete work; viewer UX → CON-B14; mic-note upload/audio playback needs AWS (not tested)
- [!] CON-13 "Your People" / "Your Contacts" rows (found in code) — People = mutual follows; duplicate with Contacts → CON-B01
- [!] CON-14 Chat streak flame (found in code) — in-chat flame + sheet work; Started date wrong timezone → CON-B06; no flame on list row → CON-B07; multi-day streak → retest later
- [x] CON-15 Join group from invite link `/join/:token` (found in code) — valid/garbage/reset/already-member all correct; minor: "You added you", no reset confirm → CON-B15

### Inside a chat
- [x] CON-16 Mood (set my mood, see their mood live) — tu1 set Chill, tu2 saw "Feeling Chill" live; 8 moods + No Mood; privacy → CON-B19; header/sheet overlap → CON-B36
- [!] CON-17 Chat background (wallpaper, colours, custom hue, glass/tinted, from gallery) — only 12 themes; wallpaper/hue/glass/gallery unreachable (dead sheet); theme saved on this device only → CON-B28
- [x] CON-18 Chat theme + energy animation (found in code) — toggle + embers work after Diwali; speed-up with activity not checked
- [x] CON-19 Lock chat / unlock chat — PIN mismatch/wrong-PIN messages, locks after reload, list preview hidden, unlock works; lockout/rate-limit and Signal leak not tested
- [x] CON-20 Read receipts on/off for this chat — Off: one tick; On: blue double ticks (only last message shows ticks) → see CON-B33
- [!] CON-21 Send text message (end-to-end encrypted) (found in code) — English + Hindi arrive live both ways and survive reload; failed send invisible, no retry → CON-B31; new chat not live on list → CON-B35; Add Contact thread → CON-B01
- [!] CON-22 Emoji picker — grid + tabs OK; search box does nothing → CON-B29
- [A] CON-23 GIFs (search) (found in code) (needs external: Giphy) — /media/gif-search 503, app copes (tab silently disappears → CON-B29)
- [!] CON-24 Stickers (Indian sticker packs) (found in code) — Desi Vibes pack sends and arrives; clipped for receiver → CON-B30
- [A] CON-25 Voice note (record, send, play, transcript copy) (found in code) (needs AWS) — no mic in test browser: clear "Mic Permission Denied" toast; record/send/play not tested (blocked: no media device)
- [!] CON-26 Location (real GPS, place name, Open Map) (needs AWS for place name) — works, but offline geocoder gives wrong place (Mumbai → Vidisha MP); Open Map sends coordinates to Google → CON-B32
- [!] CON-27 Game challenge (pick game, accept / decline, play, result back in chat) — Tic Tac Toe + Quiz tu1↔tu2: send, live receive, Accept/Decline work and survive reload; challenger never enters the match; forfeit result card wrong and local-only; challenge sent while receiver not in chat is lost; "Challenge Test" title/fake "Beat my 580"; backend abort → "Not delivered". Snake/Emoji Guess not played → CON-B37, B38, B39, B40
- [x] CON-28 Contact share (View Profile) — tu1 shares tu4; tu2 sees it live and after reload; View Profile opens /profile/testuser4; blocked sender can't deliver it; real account id in payload (code-only) → CON-B55
- [x] CON-29 Poll (create, vote, end; encrypted) — Hindi/Telugu/emoji options; votes sync both ways and survive reload; only creator can End; "Poll ended" both sides; encryption confirmed from code (code-only); offline/queued poll → CON-B57
- [A] CON-30 Song (trending songs, upload audio file, play) (needs AWS) — Share a Song works, card arrives live; every song "No preview", receiver 0:00; audio upload fails cleanly (503, nothing sent); real upload/playback left → CON-B41
- [A] CON-31 Photo (with image editor filters) (needs AWS) — sheet + editor open, Vivid applies; filter chips untappable on phone; send fails cleanly "Upload failed"; send/receive/view left → CON-B42
- [A] CON-32 Video (needs AWS) — sheet opens; file pick → "Upload failed", nothing sent; record/send/play left
- [A] CON-33 File (needs AWS) — sheet opens ("up to 50 MB"); Hindi-named PDF → "Upload failed", nothing sent; real send/download and 50 MB limit left → CON-B52, B56, B63 (code-only)
- [x] CON-34 View-once (found in code) — text: "Tap to view" → full-screen viewer → "Opened · expired" both sides, gone after reload; photo/video needs S3 (not tested); sync/leak issues (code-only) → CON-B61
- [x] CON-35 Schedule message (found in code) — clock button, In 1 hour / Tonight 8 PM / Tomorrow 9 AM / custom; Hindi text shows with time and survives reload; with stored time moved +15 s it sent and tu2 got it; unencrypted storage, fires only from open app → CON-B59, B60; other timezones → Retest later
- [!] CON-36 Offline queue (messages sent when back online) (found in code) — offline send stays "queued" forever, outbox empty, never sent after reconnect/reload, header still "Online now" → CON-B31 (extended), B52
- [!] CON-37 Disappearing messages timer (found in code) — no timer in 1:1; only Group Settings, not saved, no expiry on messages → CON-B43; real expiry → Retest later
- [!] CON-38 Message actions: reply, react, copy, edit, recall, delete for me, forward, pin, report (found in code) — react, edit (history), recall, delete-for-me (own only) work; reply quote never reaches peer; Copy dead; Forward fake; Report dead; no delete on received → CON-B44, B45, B46, B18 (confirmed), B51, B54, B65
- [!] CON-39 Pinned messages bar (found in code) — pin/2 pins/cycle/unpin work; lost on reload, not shared, recalled text stays → CON-B47
- [!] CON-40 Suggested replies (found in code) — chips invisible/untappable at 390 and 1440, fixed English → CON-B48 (see CON-I03)
- [x] CON-41 Typing indicator (found in code) — tu2 sees "Typing…" live, clears by itself; emptying the box shows it briefly (minor); relay ignores settings → SET-B20
- [x] CON-42 Online now / real online status (found in code) — shows while the other is in app, gone ~30–40 s after leaving, returns; no "last seen" text so timezone n/a
- [!] CON-43 Message ticks: sent / read / failed — one tick on send, blue double on read when live; after rapid reloads the server drops receipts (rate limit) and messages stay on one tick forever; failed = tiny icon → CON-B33 (extended), B31, B53
- [x] CON-44 Translate a message (found in code) — Hindi/Telugu translate on device, "Only understood part of this", Hide works; poor quality; own messages also get Translate → CON-I11
- [!] CON-45 Shared Pulse / Spark / Vibe cards in chat — Pulse + Spark cards arrive live, survive reload, open the item; deleted Spark → "isn't available" + Back; Send-to button half under bottom bar; Vibe card untestable (no Vibes, needs S3) → CON-B49, B58 (code-only)
- [x] CON-46 Birthday wish pre-filled from Calendar — reminder today for tu2: "🎂 Wish" opens chat with wish typed, nothing sent until Send, tu2 receives; date right; draft returns after reload → CON-B50
- [x] CON-47 Offline delivery (missed messages arrive on open) (found in code) — tu2 away, tu1 sent Hindi + Telugu; list showed "🔒 New messages waiting" 2; both arrived correctly on open
- [x] CON-48 History sync to my other devices (found in code) — tu1 on a second context/new device got the whole thread in ~7 s (polls, cards, scheduled, queued); that device shows the CON-B33 red banner; retention setup re-appears on each new device → CON-B61 (code-only)
- [x] CON-49 Chat bond / streak details sheet (found in code) — flame opens sheet (1 Day, Started 8 Dec 2026, Best ever, Today ✓), phone + desktop, Escape closes; wrong date in other timezone is CON-B06

### Groups
- [x] CON-50 Group info — opens from chat header; name/count/tabs OK phone+desktop; non-member 403, removed user sees 'Group not found'; owner labelled just Admin → CON-B84, tab labels cut → CON-B88, avatar differs → CON-B85, backend-down wrongly 'Group not found' → CON-B89; description/rules → CON-B02
- [!] CON-51 Members — list/add/make admin/remove work across users and are role-checked by server; admin sees forbidden actions, no feedback (toast has no listener) → CON-B80, B82; first-name-only confirms → CON-B83; all 'Offline' → CON-B90; picker only follow/followers → CON-B91; removed member's name lost → CON-B87; fake Mute member, dead Message/Profile/Block (code-only) → CON-B99, B100
- [!] CON-52 News — admin posts, members see it with correct timezone, Hindi OK; list is device-local so empty until chat opened → CON-B86
- [x] CON-53 Polls tab — create, vote, shows for all, Hindi/Telugu OK; device-local list → CON-B86
- [!] CON-54 Vibes tab — empty state OK; Send-to picker has no groups so tab can't be filled → CON-B92; device-local → CON-B86
- [!] CON-55 Group settings — Edit Group Info only changes local state (not saved, others never see) → CON-B81; 'Group Settings' row dead → CON-B03; rules → CON-B02; slow mode/disappearing not saved → CON-B43
- [!] CON-56 Signal / mute — Mute sheet label lost on reload, muted member still gets Signal notification, no group name in it → CON-B93
- [x] CON-57 Exit group — confirm, notice for others, group leaves list; lands on Pulse not Connect → CON-B94; last leaver deletes group on server
- [!] CON-58 Delete group — button does nothing (re-confirmed) → CON-B03
- [!] CON-59 Invite link — copy/share/reset (with native confirm) work, old link 404 after reset, join page shows only name+count; 'X added X' → CON-B15; fake 'Copied!' (code-only) → CON-B95; write-on-read → CON-B96; always on, removed members can rejoin (code-only) → CON-B103
- [A] CON-60 Media & files count — needs S3: group upload shows clear 'Upload failed'; count could not be tested (device-local count → CON-B86)
- [x] CON-61 Group 'Seen by' — names shown after all open it, survives reload; unbounded timestamp trust (code-only) → CON-B105
- [!] CON-62 System notices — created/added/admin/removed/left/joined correct per viewer with 'You'; late-opened order and old history for re-joiner → CON-B97; 'X added X' → CON-B15
- [!] CON-63 Removed from group banner — no banner; raw 'Not authorized to join room gconv-…' with RETRY, composer stays open, sends fail with raw text → CON-B98
- [x] CON-64 Sender name/photo on group messages — coloured name + avatar + admin crown correct in all 5 contexts, times right per timezone; 'Test:' first-name preview → CON-B83; dicebear seeded by real user id (code-only) → CON-B104

## 5. Calls & Live (CALL) (found in code — whole module)

- [!] CALL-01 Voice call 1:1 (ring, answer, decline, busy, timeout, hang up) (found in code) — ring/answer/decline/hang-up PASS; busy, ring timeout, missed-call log, quick replies FAIL → CALL-B03, B05, B06, B08
- [!] CALL-02 Video call 1:1 (found in code) — ring/answer/two-way video PASS; phone layout broken, caller ringing screen bare → CALL-B04, B10
- [!] CALL-03 Mute mic / camera off / switch (found in code) — mute/camera/flip/speaker work; no remote mute/camera-off indicator, phone control bar cut off → CALL-B09, B04
- [!] CALL-04 Group call from a group chat — panel opens, controls have aria-labels; remote media never connects, ring-answer opens 1:1 screen instead of group, peers named 'Guest local-…' → CALL-B17, B18
- [x] CALL-05 Screen share — PASS in 1:1 (remote sees stream + banner); group remote receipt not verifiable because group media fails (CALL-B17)
- [!] CALL-06 Raise hand — callee's hand not shown to caller in 1:1; group remote not verifiable → CALL-B21
- [x] CALL-07 Emoji reactions — PASS in 1:1 and live stream; group: u2's reaction reached u1 but not u4 (partial, see CALL-B17)
- [x] CALL-08 Picture-in-picture — PASS in 1:1 video (enter/exit); no PiP in group panel (improvement)
- [x] CALL-09 Call bookmarks — save works (POST 201, DB row); no screen lists bookmarks, callee row stores name 'Chat' → CALL-B22, B03, B15
- [!] CALL-10 Polls and tasks in a group call — sync works; panels unclickable (hidden behind chat background) → CALL-B20
- [x] CALL-11 Call error banner — PASS (mic blocked shows message, auto-dismiss ~7s); generic title → CALL-B15
- [!] CALL-12 Live streams /live — go live, discover, chat, reactions, polls, guest request work; first-load discover fails, approved guest never connects, no co-host UI, stream end not shown to viewers, viewers see no video → CALL-B16, B19, B14
- [!] CALL-13 Host controls — none reachable in group calls or live streams (no mute/remove/lock/slow mode UI) → CALL-B14; world voice room host controls not tested (needs Worlds setup, run in WLD module)

## 6. Pulse (PUL)

- [x] PUL-01 Mood (pick mood for post, mood tabs on feed) — PASS: 6 mood cards in composer, label on post, mood tabs filter (tu8 saw Funny post; empty Chill tab is friendly), 'Today feels 100% Funny' bar; backend-down loop → PUL-B01, B02
- [!] PUL-02 Write a post — works + persists + tu8/tu9 see it (Hindi/Telugu/emoji/HTML text safe), 4000-char limit refused with clear text and saved to Drafts; but wrong 'now' label on author's own older posts, runaway requests and raw 'Failed to fetch' when backend is down, duplicate calls → PUL-B01, B02, B03, B04, B16, I01
- [x] PUL-03 Emoji — PASS: emoji (incl. ZWJ family, 🙏🎵📝) typed, saved and shown the same to tu8/tu9; no emoji picker in composer → PUL-I02; (flag shows 'IN' on Windows fonts = environment)
- [x] PUL-04 Text post (background colour) — PASS: 10 colours, yellow post (dark text) saved as bgColor #FFD166, seen by tu8, persists after reload; low contrast action icons on light colours → PUL-B15
- [A] PUL-05 Photo post (one or many) (needs AWS) — picker + previews (many tiles, X to remove) work; Post → 3x `/media/presigned-url` 503 → in-composer 'Upload failed, please try again.', no post created, no blob: URL sent (good). Real upload not tested; message is generic → PUL-I04
- [A] PUL-06 Video post (needs AWS) — video picker + preview work; Post → 503 → 'Upload failed, please try again.', nothing posted (good). Real upload / playback not tested (S3 off)
- [x] PUL-07 Music on a post — PASS: Library + Picks tabs (Picks = same tracks with rank numbers 1-7, no real ranking), My Audio upload screen (needs S3, not tried), pick 'Sunny', pill 'PLAYING' on post, tu8/tu9 see it ('TAP TO PLAY'); small design bug (genre chips squashed) → PUL-B11
- [x] PUL-08 Poll post + voting (found in code) — PASS: 3-option Hindi/Telugu poll, tu8 voted + changed vote, tu6 voted; 2 votes / % correct for both after reload
- [!] PUL-09 Long article post (themes Dawn/Forest/Neon…) (found in code) — article with forest cover posts, reader view fine (Hindi+Telugu, 500-char counter); a failed cover PHOTO upload is silent (dead toast) → PUL-B08; theme names missing → PUL-I04
- [!] PUL-10 Pulse Battle post (found in code) — not available: no way to create or see a battle, only dead mock code with fake votes → PUL-B12 (code-only)
- [!] PUL-11 Time capsule (opens later) (found in code) — create via UI works, sealed card with live countdown for others (times right in NY 4:44 PM / London 9:44 PM / Tokyo 7:45 AM), server hides text, opened by itself at unlock (API capsule, tu8). But tu8 can comment/react on a sealed capsule → PUL-B05; default time invalid + card overflow → PUL-B10. Retest later: UI capsule + midnight wording
- [!] PUL-12 Schedule a post + "Scheduled Pulses" list (found in code) — scheduling works (UI 'Tomorrow 9AM' = 09:00 IST; API +100 s post went live on time, tu8 saw it, server hides it before); 'Scheduled Pulses' list is dead, label 'Just now', no cancel/reschedule → PUL-B09; scheduled post shown to another account in same browser → PUL-B06; react/comment allowed → PUL-B05. Retest later: UI schedule + midnight
- [!] PUL-13 Drafts (found in code) — Cancel saves ('Saved to Drafts'), badge, resume after reload (text, mood, photos), delete, post removes draft; BUT drafts leak to another account on the same browser → PUL-B06, large draft lost with success toast → PUL-B07, collab not kept → PUL-B13
- [A] PUL-14 Tag people / collab partner (found in code) — Tag works (tu8+tu9 tagged, 'with @…' line, mention notification to tu9 and tu8); collab needs 2 photos = S3, so the real collab post could not be sent; no photo-count check → PUL-B13, B14
- [!] PUL-15 Comment controls (turn off, filter words) (found in code) — server side works (comments off → 403 COMMENTS_OFF, filtered word → 403, only author can change, words not leaked; tu8 saw 'Comments are turned off'); BUT the author's 'Comment settings' sheet never opens (⋯ → Comment settings does nothing) → PUL-B32; filtered comment gives no message → PUL-B25; comment box under the nav → PUL-B33
- [!] PUL-16 Feed tabs: For You / Following / Trending (found in code) — For You, Following (only followed people, friendly empty state for fresh_pul 'Your Following feed is empty') and Trending (only posts with reactions/comments, 'Nothing is rising yet' otherwise) work, desktop 1440 + phone fine, mood tabs persist; BUT Following refresh loads non-followed authors → PUL-B24; backend down: Following says 'empty' (a lie) → PUL-B29, For You/Trending raw 'Failed to fetch' + endless request loop → PUL-B01/B02 (165 console errors in ~40 s); private accounts appear in For You/Trending → PUL-B18; duplicate calls → PUL-B03
- [x] PUL-17 Reactions (pick reaction, who reacted) (found in code) — PASS: long-press picker (9 reactions), tu8 Giggles + tu9 Blaze (API), counters/chips right after reload for tu6/tu9, 'who reacted' sheet lists Test User 9 / 8 with tabs per reaction; Hindi/Telugu fine. Blocked-user reaction check → see PUL-B20 (later in this run)
- [!] PUL-18 Comments + replies, delete comment (found in code) — comment + reply (Hindi/Telugu/emoji) work, tu6 sees them with names, replies nest, reload keeps them; BUT no way to delete a comment in the app (server delete works) → PUL-B27; box under nav → PUL-B33; filtered comment silent → PUL-B25; backend down: '(0)' with no error → PUL-B26; no owner delete → PUL-I05
- [x] PUL-19 Save / unsave post (found in code) — PASS: save from feed (toast, bookmark fills), appears in Identity → Saved, unsave from feed + from Saved viewer, server list matches after reload; viewer wording/placeholder problems → PUL-B34 (backend-down case tested separately)
- [!] PUL-20 Repost, Quote & Repost, undo (found in code) — Instant Repost + Quote & Repost (Hindi/Telugu quote) work, followers (tu9, tu8) see them with 'X reposted', 409 'already reposted' handled; BUT no undo in the app → PUL-B35, counter only on device → PUL-B36; private/blocked post can be reposted (API) → PUL-B19
- [!] PUL-21 Share: Send in Connect, Share as Spark, share externally (WhatsApp etc.), copy link (found in code) — Copy link (right /post/<id> URL, 'Copied!'), WhatsApp/X/Facebook links, native 'See all', Share as Spark and Send in Connect all work (card arrives for tu8 with right text and local time 05:07 PM); BUT Send button/Telegram/See all sit under the nav → PUL-B33, no sign in the recipient's Connect list + 'View Post' lands on the feed → PUL-B37, Spark has no credit → PUL-B38
- [!] PUL-22 Post "⋯" menu: edit, delete, copy link, follow, hide, mute, block, report (found in code) — Edit text (25/4000 counter, tu9 sees it), Delete (confirm, server 404 after, gone for others), Copy link, Follow/Unfollow, Report (reason list → 201 → 'Thanks — we'll review this post', stored in `content_reports`), Mute (server-side: posts/hashtag/trending/reposts hide tu6, persists, unmute via API ok), Block (removes follows, feeds hide both ways, persists) all work and non-owners get 403 on edit/delete; BUT Hide comes back as a repost card after reload, device-only → PUL-B31; blocked/private users can still read/comment/react/repost by id and notify → PUL-B17/B19/B20/B21; comment settings dead → PUL-B32
- [!] PUL-23 Full-screen post viewer (found in code) — opens from Identity tiles (own, Saved, Reposts, other's profile): author, reactions chips, like/comment/share/save, quick comments, X; BUT red 'Delete' on Saved only unsaves, placeholder '@member_tuser6', 'Just now' on old posts, 'Original Audio' on text posts → PUL-B34; share/comment sheets under the nav → PUL-B33
- [!] PUL-24 Hashtag page `/hashtag/:tag` (found in code) — works for English tags (count, posts, tap → feed, friendly empty state '0 posts • No posts with #x yet' also for fresh_pul); BUT Hindi/Telugu tags (#पोस्ट, #తెలుగు) → 'That isn't a valid hashtag' and server 400 → PUL-B40; private-account posts listed to non-followers → PUL-B18
- [!] PUL-25 Open a shared post link `/post/:id` (found in code) — other user's post and own post open (feed with the post first, URL → `/?id=`); BUT a deleted post and a garbage id show the normal feed with no message → PUL-B30; a blocked/private author's post opens by link → PUL-B17
- [!] PUL-26 "New posts" button / pull to refresh (found in code) — pull-to-refresh refreshes the list, but on Following it loads posts from people you do not follow → PUL-B24; the 'new posts' pill never appears (counter is never raised) → PUL-B24
- [!] PUL-27 Pinned posts (found in code) — pin up to 3 on Identity (server enforces: 4th → 400, others' posts → 403), pinned first + pin icon, tu9 sees them first on tu6's profile, kept after reload; BUT pin button invisible on phone and no error for the 4th pin → PUL-B41; any user can read pins of private/blocked users → PUL-B22; broken image tile for sealed capsule → PUL-B42
- [x] PUL-28 Add a post as a chapter to a book (found in code) — PASS: article → ⋯ → 'Add to a book' → picker (+New or pick book) → 'Chapter 1 · PUL28 test book' label on the card, server book has the chapter (673 chars), menu then offers 'Remove from "…"', tu9 (London) sees the article with the book label; Hindi/Telugu article text fine. (Remove from book not clicked; book reader/Publications screen belong to BOK)

## 7. Spark (stories) (SPK) (found in code — whole module)

- [x] SPK-01 Create a text Spark (theme, mood) (found in code) — PASS: Hindi/Telugu text, mood saved, 1 POST /sparks 201, other users see it after reload; offline backend shows clear toast. Design: SPK-B11
- [A] SPK-02 Create a photo / video Spark (camera or gallery, filters, trim) (found in code) (needs AWS) — needs S3: /media/presigned-url returns 503 locally; honest alert shown, no POST /sparks, no blob: URL sent. Camera/filters/trim not exercised. Filters/trim not saved to server → SPK-B01; alert() → SPK-B12
- [!] SPK-03 Music, mentions, tag people, question, challenge, link on a Spark (found in code) → SPK-B01, SPK-B02, SPK-B04, SPK-B05 — music + @mention notification work, <script> text escaped; challenge/Q&A/quiz/slider/link/countdown/tags not sent to server; sticker panels have no entry point
- [!] SPK-04 Who can see: Everyone / Followers / Close Friends (found in code) → SPK-B03 — server rules PASS (author, follower, close friend, non-follower checked via API); text Sparks have no audience picker (only photo/video, which need S3)
- [!] SPK-05 Collab Spark (invite partner, accept) (found in code) → SPK-B06, SPK-B07, SPK-B08, SPK-B10 — invite/accept/notification work across users; decline and third-user view not tested; partner/expiry validation gaps, duplicate rings
- [!] SPK-06 Spark row on Pulse, mood filter for Sparks (found in code) → SPK-B09, SPK-B17, SPK-B18 — row + mood filter work, Hindi text OK, empty mood message shown; filter not applied inside viewer; row shows raw username
- [x] SPK-07 Spark viewer: next/prev, pause (found in code) — PASS: 5.0s per Spark, progress bars, tap 30%/70%, swipe, arrows, Esc, hold-to-pause. Minor: Space doesn't pause, meter covers tap zone, no labels → SPK-B18, SPK-B11
- [!] SPK-08 Reply to a Spark (goes to chat) (found in code) → SPK-B13 — reply is a private server comment (POST /comments/spark/:id), author gets Signal notification + Insights entry; NOT a 1:1 E2E chat message. Error path shows honest message
- [!] SPK-09 "Add Yours" (found in code) → SPK-B01 — creator entry point unreachable and no backend field; chain count is local-only (live test blocked; code confirmed)
- [!] SPK-10 Insights: total views + seen by (owner only) (found in code) → SPK-B15, SPK-B16 — owner-only works (non-owner 403), one view per user, count correct; view endpoint skips visibility, seen-by order reversed
- [!] SPK-11 Add to highlight / create highlight / remove (found in code) → SPK-B25 — create/add/remove work, others see highlights (Hindi/Telugu titles), error message honest; 24h expiry of a NEW highlighted Spark → Retest later
- [!] SPK-12 Delete, save, copy link, report Spark, block user (found in code) → SPK-B19, SPK-B20, SPK-B21, SPK-B22 — delete and copy link PASS; fake delete success, fake local-only Save, report goes to wrong Spark when story auto-advances, block not enforced on GET /sparks/:id
- [!] SPK-13 Re-share a post as a Spark (found in code) → SPK-B23, SPK-B24 — reshare works in 1 tap + notification; no source validation, no "reshared from" credit
- [x] SPK-14 Open a shared Spark link `/spark/:id` (found in code) — PASS: owner/other user open it, deleted/unknown/non-visible show friendly "isn't available", logged-out → login → back to Spark, no raw ids. Minor: malformed id shows connection error → SPK-B26

## 8. Vibes (VIB) (found in code — whole module)

- [!] VIB-01 Vibes feed: For You / Fresh / Trending / Orbit (nearby) (found in code) → VIB-B08, VIB-B10, VIB-B11 (works; Orbit with a city not tested)
- [A] VIB-02 New Vibe: video / photo / text, mood, colour, language, hashtags, music (found in code) (needs AWS) — text path PASS; image/video/music need S3 → VIB-B05, B06, B09
- [!] VIB-03 ⚡ react, double-tap, hold for reaction picker (found in code) → VIB-B01
- [x] VIB-04 Comments (found in code) (cross-user OK, Hindi/Telugu OK, script text escaped; comment-load error hidden: VIB-B09)
- [!] VIB-05 Reshare + undo, "🔁 X reshared" in feed (found in code) → VIB-B03, VIB-B04
- [!] VIB-06 Share / send to chat (found in code) → VIB-B02, VIB-B07
- [x] VIB-07 Save (found in code) (minor: VIB-B16, B17)
- [x] VIB-08 Follow the creator from a Vibe (found in code)
- [x] VIB-09 Delete my Vibe (found in code) (stale notification: VIB-B15)
- [!] VIB-10 Tappable #tags and @mentions (found in code) → VIB-B13, VIB-B14
- [!] VIB-11 Open a shared Vibe link (found in code) → VIB-B15

## 9. Discover (DIS)

- [!] DIS-01 All — content/cross-user/reload OK; slow/duplicate calls, design → DIS-B07, DIS-B09, DIS-B02
- [!] DIS-02 Games — works, empty state OK; unnamed 16x16 button → DIS-B09
- [!] DIS-03 Trending — ranks by reactions, cross-user OK; errors shown as empty → DIS-B02, DIS-B07
- [!] DIS-04 Hashtag — Hindi/Telugu tags missing → DIS-B01, DIS-B02
- [!] DIS-05 Rising — works, relative times OK; errors shown as empty, design → DIS-B02, DIS-B09
- [!] DIS-06 Language (language rooms) — 50 rooms, Hindi/Telugu search OK; div-as-button, small text → DIS-B09
- [!] DIS-07 Top creators — list/profile open OK; blocked/private can appear, followed excluded → DIS-B03, DIS-B09
- [x] DIS-08 Surprise me — opens a real vibe in 2 taps (backend-down: no message → DIS-B13)
- [!] DIS-09 Your people — follow → vibes appear, cross-user OK; wrong empty text when backend down → DIS-B13
- [!] DIS-10 Search (people, posts, Vibes, worlds, recent searches) — works, no crash on ( c++; blocks ignored → DIS-B03, B04(code), B05, B10, B11, B13
- [!] DIS-11 Suggested creators + follow — follow/unfollow OK; Hype issues → DIS-B06, DIS-B12 (private-account follow not tested: no private test user)
- [x] DIS-12 Hot Vibe / Trending Now — card opens vibe, Trending Now lists #1
- [B] DIS-13 Songs in Vibes (found in code) (blocked: card only shows when a vibe has a real song track; no test vibe has one and S3 uploads are unavailable locally)
- [x] DIS-14 Suggested worlds / "Top community hubs" card — world card opens /world/lk-voice-test (heading itself does not navigate)
- [x] DIS-15 Vyapora card (phone entry to Vyapora) — opens /vyapora at 390
- [!] DIS-16 Pull to refresh — one refresh per pull, but ~10 repeat calls → DIS-B07 (real-device double fire untested)

## 10. Orbit (ORB)

- [!] ORB-01 Request accept (icebreaker requests inbox: accept / decline) → ORB-B12 (accept/decline/reload/cross-user OK; copy says identity hidden but nickname visible)
- [x] ORB-02 Message (after match, reveal + chat) - reveal only on explicit tap, no real id before; NY time correct
- [!] ORB-03 Match percentage → ORB-B16 (works, asymmetric)
- [x] ORB-04 Love (opens Love mode) - opens /orbit/love, DOB gate shown
- [x] ORB-05 Orbit profile setup + edit (found in code) - validates, persists, HTML escaped (design → ORB-D01)
- [!] ORB-06 Share location / nearby people list (found in code) → ORB-B02, ORB-B15, ORB-B16, ORB-S01
- [B] ORB-07 Send icebreaker ("Say Hi"), daily limit (found in code) (blocked: Say Hi + counter 9/10 work; limit message unreachable locally - verified accounts are unlimited, see ORB-B22)
- [x] ORB-08 "Your matches" list (found in code) - works, hidden for new user (matched person also repeats in People list)
- [!] ORB-09 Orbit mood (found in code) → ORB-B19
- [!] ORB-10 Settings: distance, age filter, visibility, safety mode (found in code) → ORB-B18, ORB-B19, ORB-B21 (radius/visible-for/safety modes pass)
- [!] ORB-11 Date of birth prompt for age filter (found in code) → ORB-B20, ORB-B01, ORB-B11
- [A] ORB-12 Verified badge (found in code) (needs AWS: real Cognito verification; badge + verified-only mode work locally)
- [!] ORB-13 Block / unblock, blocked list (found in code) → ORB-B03, ORB-B04, ORB-B06, ORB-B24 (block/unblock/vanish both ways OK)
- [x] ORB-14 Report user (found in code) - 8 reasons, validation 400s OK (raw error text → ORB-B28)
- [x] ORB-15 Follow a match after reveal (found in code) - works, Signal notification shown (only on People card, after reveal)

### Love mode (inside Orbit)
- [!] ORB-16 18+ gate and consent screen (found in code) → ORB-B01 (confirmed at runtime: DOB 2012 -> 1999 via PATCH bypasses gate), ORB-B28
- [A] ORB-17 Love profile (found in code) (needs AWS: S3 photo/video upload "not configured"; basics/prompts/Hindi saved OK; see ORB-B25)
- [!] ORB-18 Compatibility questions + Vibe Check picks (found in code) → ORB-B26, ORB-B27 (persist + cross-user score OK)
- [!] ORB-19 Discover tab modes (found in code) → ORB-B29, ORB-S02 (ordering correct)
- [!] ORB-20 Like photo/answer/video with note, pass (found in code) → ORB-B29 (pass error swallowed; like video needs AWS upload)
- [x] ORB-21 Likes tab (found in code) - incoming/outgoing, notes, like back, persists
- [x] ORB-22 Matches tab → chat (found in code) - mutual like, chat both ways, Tokyo 18:02 = NY 04:02 AM correct (WS limit → ORB-B32)
- [!] ORB-23 The Experiment (found in code) → ORB-B31 (full flow works; label cut off, sheet a11y)
- [!] ORB-24 Unmatch, report, block (found in code) → ORB-B29, ORB-B08 (all work; unmatch error = fake success)
- [!] ORB-25 Who can see me, pause, delete my dating data (found in code) → ORB-B10, ORB-B30 (visibility, pause, delete verified in DB)

## 11. Worlds (WLD) (found in code — whole module)

- [!] WLD-01 Worlds list, categories, search with filters (found in code) → WLD-B12, WLD-B13, WLD-B10
- [!] WLD-02 Create a World (free / paid, public / private, category, photo) (found in code) → WLD-B01, WLD-B15, WLD-B16 (photo upload needs S3 [A])
- [!] WLD-03 Join / leave / request to join / cancel request (found in code) → WLD-B06, WLD-B08
- [!] WLD-04 Approve / deny join requests (found in code) → WLD-B07, WLD-B20
- [!] WLD-05 World feed: post text / image / video, tags, announcements, events with RSVP, polls, scheduled posts (found in code) (needs AWS for media) → WLD-B02, WLD-B03, WLD-B04 (image/video need AWS [A]; tags not tested)
- [x] WLD-06 Comments and likes on World posts (found in code) (note: WLD-B29, WLD-B30)
- [!] WLD-07 Members tab with roles (Owner / Admin / Mod / Member), change role (found in code) → WLD-B24, WLD-B31
- [x] WLD-08 About tab: rules, owner, "You might also like" (found in code) (note: WLD-B03, WLD-B32 code-only)
- [x] WLD-09 Wiki (found in code) (HTML shown as plain text, member has no Edit, non-member 403)
- [!] WLD-10 Voice room: start, join, speak/listen, raise hand, host controls, end for everyone (found in code) (LiveKit — runs locally) → WLD-B25, WLD-B26, WLD-B27, WLD-B28 (audible playback not directly verifiable; LiveKit shows both in room and RTP audio both ways)
- [!] WLD-11 World activity page (found in code) → WLD-B35, WLD-B36
- [x] WLD-12 World notifications settings (found in code) (toggle persists; Comments off created no notification for other user; non-member 403)
- [A] WLD-13 Paid access: set price, disable, pay (UPI / card / coins) (found in code) (needs external: Razorpay; fails honestly locally, error text bug PRO-B04; payment bypass PRO-B02 code-only) (needs Razorpay for real UPI/card payment; set price/disable/403s/coins 402 tested live; findings WLD-B37, WLD-B38, WLD-B39)
- [x] WLD-14 My membership screen (found in code) (member/non-member views OK)
- [!] WLD-15 World earnings screen (found in code) → WLD-B40
- [!] WLD-16 Share World link, report World, delete World (found in code) → WLD-B41, WLD-B42 (copy link, report, owner-only delete with type-name confirm work)
- [x] WLD-17 Private / deleted World screens (found in code) (private shows only Request-to-Join card; deleted/fake id show "This World doesn't exist")

## 12. Vyapora (VYA) (found in code — whole module)

- [!] VYA-01 Category setup (language, buy/sell/both, presets) (found in code) → VYA-B09, VYA-B11
- [!] VYA-02 My categories (show/hide, pin, reorder, reset) (found in code) → VYA-B08, VYA-B09
- [!] VYA-03 Browse: search, categories, nearby / newest / lowest price, sub-categories, listing types (found in code) → VYA-B01, VYA-B12
- [!] VYA-04 Your area (auto-detect, PIN code, state/district) (found in code) (needs AWS for place name) → VYA-B05
- [!] VYA-05 Open / edit my shop (found in code) → VYA-B03, VYA-B07
- [!] VYA-06 Add / edit / pause / sold-out / delete listing with photos (found in code) (needs AWS for photo upload; all else tested OK) → VYA-B02, VYA-B06, VYA-B23
- [!] VYA-07 Listing page: enquire ("Get best price") → chat, call, save, share (found in code) → VYA-B16, VYA-B06, VYA-B15
- [!] VYA-08 Folders for saved listings (found in code) (works; only design/code notes) → VYA-B23, VYA-B24
- [!] VYA-09 Shop page + reviews (found in code) → VYA-B19, VYA-B21
- [!] VYA-10 Buyer requests: post a need, quotes, accept / decline, close (found in code) → VYA-B20, VYA-B22, VYA-B18
- [!] VYA-11 Seller quotes: send, withdraw (found in code) → VYA-B02, VYA-B17, VYA-B22
- [!] VYA-12 Group buys: start, join, leave, target reached / cancelled (found in code) → VYA-B25, VYA-B26
- [!] VYA-13 Seller dashboard: stats, leads, enquiry status (found in code) → VYA-B28
- [!] VYA-14 Suggest a category (found in code) → VYA-B29
- [!] VYA-15 Report / block, safety tips (found in code) → VYA-B27, VYA-B30
- [!] VYA-16 Category names in 13 languages (found in code) (all 61 categories + 59 sub-categories translated in 12 languages, PASS; UI text English-only, Urdu not RTL) → VYA-B11, VYA-B31

## 13. Signal (notifications) (SIG) (found in code — whole module)

- [x] SIG-01 Notification list grouped Today / This week / Earlier (found in code) — Today/This week pass; 'Earlier' only code-read (no >7d data, retest later); Hindi UI stays English → SIG-B06
- [!] SIG-02 Bell with unread count (phone top bar + sidebar) (found in code) → SIG-B01 (bell counts loaded page only)
- [!] SIG-03 Live new notifications (no refresh needed) (found in code) → SIG-B02 (live push works <4s; follow spam not deduped)
- [!] SIG-04 Pull to refresh, load older (found in code) → SIG-B03, SIG-B04 (Refresh button tested; touch pull not simulated)
- [x] SIG-05 Delete one / clear all (found in code) — passes; design notes SIG-B07, Blaze Run row has no delete SIG-B08
- [!] SIG-06 Approve / decline follow requests inline (found in code) → SIG-B10
- [!] SIG-07 Tap a notification opens the right place (post, chat, world, orbit, calendar, Vyapora…) (found in code) → SIG-B13, SIG-B14 (9 types tapped OK; vibe/spark/orbit/love/Vyapora/calendar/game/world-event types not generated locally)
- [!] SIG-08 Settings: likes, comments, replies, milestones only, new vibes, Blaze reminder + time, sound (found in code) → SIG-B11 (sheet unusable at 390), SIG-B12 (sound does nothing); like/comment/reply/milestone gating + persistence pass; new-vibes gating not verified
- [A] SIG-09 Phone push notifications + list of devices with push on (found in code) (needs external: Web Push keys) — needs VAPID keys; local: denied/not-configured messages OK, no endless spinner, Enable stays retryable → SIG-B15

## 14. Calendar (CAL) (found in code — whole module)

- [x] CAL-01 Upcoming / Today / All tabs (found in code) — counts match, hold after reload; fresh user 0/0/0
- [!] CAL-02 Add / edit / delete reminder (birthday, anniversary, other) (found in code) → CAL-B01, CAL-B04, CAL-B06 (works; no length limit, timezone, no "on the day" chip)
- [!] CAL-03 Link a SkrimChat account to a reminder (found in code) → CAL-B02 (UI link works; code-only: any user id can be linked and profile read)
- [x] CAL-04 Reminder on/off (bell), phone alert on/off (found in code) — persists after reload
- [x] CAL-05 Wish button → chat with message ready (or message request) (found in code) — existing-chat path passed; message-request path (non-connected) NOT tested
- [!] CAL-06 Festivals & national days, Today's special days banner (found in code) → CAL-B01, CAL-B05 (no festival today so festival banner not seen; data ends 2027)
- [x] CAL-07 Reminder notification in Signal on the day (found in code) — PASS on retest 2026-12-10: hourly job fired 1 reminder, one notification in Signal, tap opens /calendar (see MASTER_TABLE "Retest later"). Code-only finding CAL-B03

## 15. Veil (private chats) (VEL) (found in code — whole module)

- [!] VEL-01 Set Veil PIN, unlock, lock (found in code) — works; PIN attempt limit bypassable, no audit, toggles unlabeled → VEL-B01, VEL-B06, VEL-B09
- [!] VEL-02 Decoy PIN (shows empty inbox) (found in code) — empty inbox works; Settings reachable in decoy, locked screen says '1 secure conversation' → VEL-B02, VEL-B08
- [A] VEL-03 Fingerprint / face unlock (passkey) (found in code) — needs WebAuthn config on backend (local says 'not configured'); honest message, no fake success; code notes VEL-B10
- [!] VEL-04 Invite someone, accept / decline invites, pending / sent lists (found in code) — flow works cross-user; FAB/sheet covered by nav at 390, decline hides on failure → VEL-B03, VEL-B05, VEL-B11
- [!] VEL-05 Veil chat: send, self-destruct timer, "after read" messages (found in code) — works, but composer under bottom nav at 390, timed msg not live, sender not told live → VEL-B03, VEL-B04, VEL-B07
- [!] VEL-06 Cloak mode (auto-cloak, cloak new messages, auto-recloak) (found in code) — works; in-thread cloak settings not saved (code-only) → VEL-B12
- [!] VEL-07 Destroy messages / remove from Veil (found in code) — Remove works for both; per-message Destroy never fires; Destroy chat local only → VEL-B13, VEL-B14
- [!] VEL-08 Search, pin, mute Veil chats (found in code) — search/pin/mute work; muted chat still shows banner → VEL-B15
- [x] VEL-09 Settings: auto-lock on background, inactivity timer, signal banners, privacy shield (found in code) — passes; minor label issues VEL-B19
- [!] VEL-10 Panic lock (found in code) — locks tab; other tabs stay open, toggle does nothing → VEL-B16, VEL-B17
- [!] VEL-11 Stealth mode (found in code) — does not hide Veil tab, no way back in → VEL-B18
- [x] VEL-12 Clear all Veil data (found in code) — passes (raw 'Failed to fetch' on error: VEL-B11; leftovers code-only: VEL-B20)
- [x] VEL-13 Missed Veil messages arrive on open, unread dots (found in code) — passes; stale row time VEL-B19

## 16. Games (GAM) (found in code — whole module)

### Level games (solo, thousands of levels, progress saved)
- [!] GAM-01 Snake (snake picker, power-ups, mongooses) (found in code) → GAM-B01, GAM-B02, GAM-B04 (win/pause/reload OK; lose, power-ups, mongooses not reached)
- [!] GAM-02 Bubble Shooter (found in code) → GAM-B01, GAM-B05 (win, lock, touch+keyboard OK; no pause button; lose path not reached)
- [!] GAM-03 Lagori (2D / 3D view, keyboard) (found in code) → GAM-B01, GAM-B02 (win/lose/3D-2D/pause/reload OK)
- [!] GAM-04 Kancha Strike (found in code) → GAM-B01, GAM-B03 (win/lose/pause/reload OK; offline gives no warning)
- [!] GAM-05 Gilli Danda (found in code) → GAM-B01, GAM-D01 (win/lose/pause/reload OK)
- [!] GAM-06 Emoji Guess (found in code) → GAM-B12, GAM-B13 (win/lose/pause/resume OK; duplicate fetch+save calls)
- [!] GAM-07 Quiz Battle (found in code) → GAM-B12 (lose/pause/keyboard OK; win not reached)
- [!] GAM-08 Bluff Quiz (found in code) → GAM-B12, GAM-B14 (win, resume, Hindi text OK)
- [!] GAM-09 Truth or Dare (found in code) → GAM-B12, GAM-B02 (truth/dare lost OK; dare win not reached; memory dare flashes too fast)
- [!] GAM-10 Word Chain (found in code) → GAM-B12, GAM-B15 (win/timeout/bad word/pause OK)
- [!] GAM-11 Tic Tac Toe (found in code) → GAM-B12, GAM-B16 (win/loss/draw/stars saved OK)
- [!] GAM-12 Snakes & Ladders (found in code) → GAM-B12, GAM-B17 (levels 1-2, replay, pause OK)
- [!] GAM-13 Ludo (found in code) → GAM-B12, GAM-B17 (level 1 only played)
- [!] GAM-14 Level map: pages, go-to level, stars, pause, replay, coins earned (found in code) → GAM-B18, GAM-B06 (stars/replay/pause OK; page 2 + go-to far levels not reached, only 2 levels unlocked)
- [!] GAM-15 Save and continue a level later (found in code) → GAM-B19, GAM-B04 (reload + relogin resume OK on picker)

### Play with friends (room code)
- [!] GAM-16 Party rooms (found in code) → GAM-B20 (create/join/start/leave OK with testuser1-3 in 3 contexts for TTT, SnL, Ludo, Quiz; ToD/WordChain/Emoji/Bluff only to first game screen)
- [x] GAM-17 Same-phone mode (found in code) — TTT same-phone win + score OK
- [!] GAM-18 Online 1v1 matchmaking (found in code) → GAM-B21, GAM-B08 (match/sync/forfeit OK for TTT, SnL, Quiz with testuser1+2; leaving the queue without Cancel leaves a ghost)
- [!] GAM-19 Classic modes (found in code) → GAM-B24, GAM-B09 (vs AI, best of 5, pass & play OK)
- [!] GAM-20 Leaderboard + my best scores (found in code) → GAM-B22, GAM-B07, GAM-B25
- [!] GAM-21 Invite friends to a game (found in code) → GAM-B23 (invite shows Sent but never arrives; room-link join OK; expired invite not testable)
- [x] GAM-22 Kabaddi / Mafia (found in code) — both redirect to /discover

## 17. Coins & Payments (COI) (found in code — whole module)

- [!] COI-01 Coin wallet: balance, earned / spent totals, history (found in code) → COI-B02, COI-B04, COI-B03 (numbers/history correct, per-user, empty state ok)
- [x] COI-02 Ways to earn coins (found in code) (4 ways listed; 140/day matches mission rewards; copy issues COI-B04/B05)
- [A] COI-03 Buy coins (UPI / card) (found in code) (needs external: Razorpay — packs and UPI/card choice work; create-order 500 "Razorpay 401 Authentication failed", needs real Razorpay test keys; verify/credit untested) → COI-B06, COI-B07
- [A] COI-04 Pay with coins (worlds, ads) (found in code) (Promote path: server returns clear 402 INSUFFICIENT_COINS; a successful coin pay needs ~17.6M coins, can't seed/earn locally; no World screen offers pay-with-coins) → COI-B03, COI-B08
- [!] COI-05 Payment sheet: success / failed screens (found in code) → COI-B01 (failed screen "[object Object]"; success screen needs Razorpay [A])

## 18. Daily Missions (MIS) (found in code — whole module)

- [!] MIS-01 Today's missions list (sidebar + profile) (found in code) → MIS-B02, MIS-B03
- [!] MIS-02 Claim reward (found in code) → MIS-B01 (claim +50 works, server refuses double claim)
- [B] MIS-03 Resets daily (found in code) (retest later: needs a day rollover; server resets at midnight IST, UI shows no reset time → MIS-B02)

## 19. Creator Dashboard & Monetization (CRT) (found in code — whole module)

- [!] CRT-01 Overview tab (views, reach, followers, top content) (found in code) → CRT-B01
- [x] CRT-02 Content tab (post insights, reactions breakdown) (found in code) (reactions breakdown right; HTML in caption shown as plain text)
- [!] CRT-03 Audience tab (top fans, top locations) (found in code) → CRT-B06 (works; raw user_id returned in API)
- [!] CRT-04 Earnings tab (by source, payout history) (found in code) → CRT-B07 (honest zeros, developer text shown)
- [x] CRT-05 Payout method (UPI) (found in code) (invalid ids rejected, valid saved, masked after reload; audit log gap CRT-B08)
- [!] CRT-06 Live tab (schedule a live stream) (found in code) → CRT-B02
- [!] CRT-07 Monetization hub (found in code) → CRT-B03
- [!] CRT-08 Tips settings (found in code) → CRT-B04 (no backend; Razorpay parts [A] n/a until built)
- [!] CRT-09 Premium content (found in code) → CRT-B04
- [!] CRT-10 Creator subscriptions (found in code) → CRT-B04
- [!] CRT-11 Ticketed events (found in code) → CRT-B04

## 20. Promote (ads) (PRO) (found in code — whole module)

- [x] PRO-01 Eligibility check ("Not eligible yet") (found in code)
- [!] PRO-02 Create ad: format, creative (my posts or upload), goal (found in code) (needs AWS for upload) → PRO-B01, PRO-B03, PRO-B04, PRO-B05
- [x] PRO-03 Targeting + estimated reach (found in code)
- [!] PRO-04 Duration, dates, cost with GST (found in code) → PRO-B06 (dates/UTC default, "Runs:" line ignores start date, GST shown in whole rupees, "1 days")
- [A] PRO-05 Pay (UPI / card / coins) → campaign live (found in code) (needs external: Razorpay)
- [!] PRO-06 Campaign dashboard: pause / resume (found in code) → PRO-B08, PRO-B09 (pause/resume itself PASS)
- [!] PRO-07 "Sponsored" ads in feeds, ad clicks (found in code) → PRO-B10, PRO-B11

## 21. Books (BOK) (found in code — whole module)

- [A] BOK-01 Upload a PDF publication (found in code) (needs AWS S3; validation + honest error PASS; BOK-B05, BOK-B06)
- [A] BOK-02 Read a book, bookmark a page (found in code) (Skrim-book reading PASS; PDF reader + bookmarks need S3; BOK-B04)
- [x] BOK-03 Write a book on SkrimChat (chapters from posts) (found in code) (BOK-B07 note)
- [!] BOK-04 Someone else's books `/books/:username` (found in code) → BOK-B01

## 22. Admin (ADM) (found in code — whole module)

- [!] ADM-01 Admin dashboard: active users, content flags, reports queue, access denied for non-admins (found in code) → ADM-B01, ADM-B02 (non-admin denied OK; no real admin backend, mock data)

## 23. Backend & system (SYS) (found in code — no screen of its own)

- [!] SYS-01 Health / ready / live / metrics endpoints (found in code) → SYS-B02 (endpoints work; /metrics public)
- [!] SYS-02 End-to-end encryption keys: device register, key bundles, rotate / replenish, group sender keys (found in code) → SYS-B01, SYS-B03 (1:1 + API checks OK; group sender keys not exercised live, code-audited only)
- [!] SYS-03 Offline inbox (store, fetch, acknowledge) (found in code) → SYS-B01, SYS-B04 (offline delivery, ack, no duplicate OK)
- [A] SYS-04 Media upload links (found in code) (needs AWS) → SYS-B05 (auth/invalid input OK; real presign/S3 PUT/size needs AWS)
- [!] SYS-05 Location lookup: PIN code, states, reverse place name (found in code) (needs AWS for reverse) → SYS-B06 (PIN/states/reverse all work offline; 429 after 10/min OK; English-only states)
- [x] SYS-06 Content view counting (found in code) (once per viewer, author excluded, 401/400/404 OK)
- [!] SYS-07 Content reports (found in code) → SYS-B07, SYS-B08
- [!] SYS-08 Rate limits on every route (found in code) → SYS-B09
- [!] SYS-09 WebSocket: join room, presence, typing, heartbeat, reconnect (found in code) → SYS-B10, SYS-B11, SYS-B12
- [B] SYS-10 Daily jobs: data retention cleanup, calendar reminders, Blaze reminders (found in code) (retest later: job scheduled and ran with 0 due; reminder firing needs next daily run)
- [x] SYS-11 LiveKit webhook (found in code) (401 on no/bad signature/garbage, no data leak; valid-signature event not triggered) (LiveKit — runs locally; webhook goes to the backend)

## 24. Combined journeys (JRN)

_Extra combined journeys: tracked here as plain bullets with the result in brackets. They are NOT part of the 379 checklist items._

- JRN-01 [x] Login screen → accept Terms & Conditions → Pulse home (first screen after sign-in)
- JRN-02 [x] Profile (`/profile/:username`) → Follow → Message → Connect chat (`/chat/dm-…`)
- JRN-03 [!] → IDN-B15 (private profile crash; Follow via Discover works) Profile → Follow a private account → Follow request → owner approves in Settings → Privacy → Follow Requests → follower sees their content
- JRN-04 [!] → CON-B04, JRN-B03 Profile → Message (not mutual followers) → Message request → recipient accepts in Connect → Requests → chat opens
- JRN-05 [x] Profile → Call (voice/video) → call screen → hang up → back to chat
- JRN-06 [!] → JRN-B01, JRN-B02 Profile → Block / Mute / Restrict / Close Friends → effect shows in Pulse, Sparks, Connect
- JRN-07 [x] Profile → Rate creator (stars) → rating shows on their profile and in their Identity stats
- JRN-08 [x] Discover → search person → Profile → Follow → their posts appear in Pulse "Following" tab
- JRN-09 [x] Discover → Suggested creators → Follow → Profile
- JRN-10 [x] Discover → Vibe (Trending / Rising / From Your People) → Vibes screen (`/vibes?id=`)
- JRN-11 [x] Discover → Worlds card → Worlds → World page (`/world/:id`)
- JRN-12 [x] Discover → Vyapora card (phone) → Vyapora (`/vyapora`)
- JRN-13 [x] Discover → Games → play a game → Leaderboard (`/games/leaderboard`)
- JRN-14 [x] Pulse post → Share → Send in Connect → pick contact → post card arrives in recipient's chat → tap card → post (`/post/:postId`)
- JRN-15 [x] Pulse post → Reshare (instant / quote) → appears in Identity → Reposts tab and in followers' feeds
- JRN-16 [x] Pulse post → Share as Spark → new Spark in Sparks tray
- JRN-17 [x] Pulse post → Save → Identity → Saved tab
- JRN-18 [x] Pulse post → Copy link → open link (`/post/:id`) → post pinned at top of Pulse
- JRN-19 [x] Pulse post → author name → Profile
- JRN-20 [x] Pulse post → #hashtag → Hashtag screen (`/hashtag/:tag`) → another post
- JRN-21 [x] Pulse post → tag @person → tagged person gets Signal notification → tap → post; post shows in their Identity → Tagged tab
- JRN-22 [x] Pulse post → "⋯" menu → Follow / Mute / Block / Report
- JRN-23 [A] Pulse → Promote post → Promote screen (`/promote`) → pay (Coins / UPI / card) → campaign in Creator dashboard (needs Razorpay for pay step; wizard tested up to payment; see JRN-B19, JRN-B18)
- JRN-24 [x] Spark (tray) → viewer → Reply → reply reaches creator → creator's Signal "replied to your Spark" → tap → Spark insights (`/spark/:id?insights=1`)
- JRN-25 [B] Spark viewer → Send in Connect → contact → Spark card in chat → tap → Spark (`/spark/:sparkId`) (blocked: WebSocket connect rate limit hit by shared IP; retest later - see JRN-B24)
- JRN-26 [x] Spark viewer → Add to Highlight → shows on Identity highlights and on Profile for visitors
- JRN-27 [x] Spark viewer → Report → report sheet
- JRN-28 [!] Spark → Close Friends only → only close friends (set in Profile / Settings) can see it → JRN-B21
- JRN-29 [B] Vibes → Share → Send in Connect → contact → Vibe card in chat (blocked: WebSocket connect rate limit hit by shared IP; retest later - see JRN-B24)
- JRN-30 [x] Vibes → Reshare → followers' Vibes feed shows "🔁 X reshared"
- JRN-31 [x] Vibes → creator name → Profile → Follow
- JRN-32 [x] Vibes → comment / react → creator gets Signal notification → tap → the Vibe
- JRN-33 [x] Orbit → set up Orbit profile → nearby people → Say Hi (icebreaker) → other person's Signal → tap → Orbit requests (`/orbit?inbox=1`)
- JRN-34 [B] Orbit → icebreaker accepted → "Your matches" (`/orbit?matches=1`) → Message → reveal → 1:1 chat in Connect (blocked: WebSocket connect rate limit hit by shared IP; retest later - see JRN-B24)
- JRN-35 [!] Orbit → matched person → Follow (after reveal) → JRN-B25
- JRN-36 [x] Orbit → Report / Block a nearby person → they disappear from both sides
- JRN-37 [x] Orbit → Love (`/orbit/love`) → date-of-birth check → Identity (if missing) → back to Love
- JRN-38 [x] Love → like → match → Signal notification → Matches → Chat (`/chat/dm-…`)
- JRN-39 [x] Love → match → The Experiment → reveal
- JRN-40 [x] Worlds (`/worlds`) → World page → Join (free) or Request to Join (private) → owner approves → member
- JRN-41 [A] Worlds → paid World → pay (Coins / UPI / card) → My Membership (needs Razorpay for UPI/card; failure shown: JRN-B27)
- JRN-42 [x] World → Members tab → member → Profile → Message → Connect chat (DM)
- JRN-43 [x] World → Members tab → member → Follow
- JRN-44 [x] World → join request list → requester → Follow
- JRN-45 [x] World → announcement / event post → members get Signal notification → tap → World page
- JRN-46 [x] World → Voice room → Start / Join → speakers, raise hand → host ends room for everyone
- JRN-47 [x] World → Report World
- JRN-48 [x] Connect → New Chat → search anyone → mutual → chat opens / not mutual → message request
- JRN-49 [x] Connect → Add contact by username → chat → voice/video call
- JRN-50 [x] Connect → New group → group chat → group call (collab panel: polls, tasks, reactions)
- JRN-51 [x] Connect → group → Group Info (`/group/info`) → invite link → other person opens `/join/:token` → joins group
- JRN-52 [x] Connect → group → Group Info → Announcement / Poll → appears in group chat
- JRN-53 [!] Connect chat → Game Challenge → opponent accepts → game screen (Tic Tac Toe / Snakes & Ladders / Quiz Battle online, or Snake / Emoji Guess) → result posted back in chat → JRN-B31
- JRN-54 [x] Connect chat → share contact card → recipient taps "View Profile" → Profile
- JRN-55 [x] Connect chat → share location → recipient taps "Open Map"
- JRN-56 [!] Connect chat → Vibe Story reply / reaction → arrives as chat message → JRN-B37
- JRN-57 [x] Connect chat → header → peer Profile
- JRN-58 [!] Connect → Requests tab → accept → chat → JRN-B06, CON-B04
- JRN-59 [x] Veil (`/veil`) → PIN → Invite contact → other person accepts invite → Veil chat on both sides
- JRN-60 [!] Veil → new message while Veil closed → Veil signal banner → open Veil → JRN-B32
- JRN-61 [x] Veil → Remove from Veil → chat removed on both sides
- JRN-62 [!] Vyapora listing → Get best price (enquiry) → chat with seller in Connect → JRN-B35
- JRN-63 [x] Vyapora listing → Call seller / Share listing link (`/vyapora?listing=<id>`) → open link → listing
- JRN-64 [x] Vyapora listing → seller name → Shop (`/vyapora?shop=<userId>`) → reviews
- JRN-65 [!] Vyapora → post a buyer request → seller sends quote → chat → accept quote → JRN-B35
- JRN-66 [x] Vyapora → group buy → others join → reaches target → Signal notification
- JRN-67 [x] Vyapora → new enquiry → seller's Signal notification → tap → the chat
- JRN-68 [x] Signal (notifications) → new follower → Profile
- JRN-69 [x] Signal → new message → chat (`/chat/:id`)
- JRN-70 [!] Signal → follow request → approve / decline inline → JRN-B36
- JRN-71 [x] Signal → message request → Connect → Requests tab
- JRN-72 [x] Signal → game challenge → chat
- JRN-73 [x] Signal → reaction / comment / mention → the post, Spark or Vibe
- JRN-74 [x] Signal → World announcement / event / join approved → World page
- JRN-75 [x] Signal → Orbit icebreaker / match → Orbit requests / matches
- JRN-76 [x] Signal → Love like / match / experiment → Love screen
- JRN-77 [x] Signal → Vyapora enquiry / quote / group buy → chat or Vyapora tab
- JRN-78 [B] Signal → calendar reminder → Social Calendar (`/calendar`) (blocked: reminder job runs hourly/daily, no manual trigger; retest later)
- JRN-79 [x] Social Calendar → birthday → Spark Wish → chat opens with wish typed in (or message request) (wish typed in chat OK; delivery rate-limited → JRN-B45)
- JRN-80 [!] Social Calendar → link a SkrimChat account → their Profile data shows on the reminder → JRN-B42
- JRN-81 [x] Games → finish a game → coins → Coin Wallet (`/wallet`)
- JRN-82 [!] Games (Snake / Emoji Guess) → score → Leaderboard → player → Profile → JRN-B39
- JRN-83 [A] Coin Wallet → buy coins (UPI / card) → spend in Promote / paid World / Vyapora (needs Razorpay keys; create-order 500 locally; coins spend only in Promote) → JRN-B40
- JRN-84 [x] Identity (`/identity`) → Edit profile → visitor sees the change on Profile
- JRN-85 [!] Identity → Books (`/books`) → visitor opens `/books/:username` → JRN-B43
- JRN-86 [x] Identity → Share profile / QR → other person scans → Profile (camera scan not testable; link paste OK; Message btn off-screen → JRN-B44)
- JRN-87 [!] Identity → Creator dashboard (`/creator`) → Promote / Monetization (tips, subscriptions, tickets, premium) → JRN-B47, JRN-B52
- JRN-88 [!] Identity → Settings → Privacy (Close Friends, Blocked, Keyword filters, Hidden words) → effect in Pulse comments, feeds, Sparks → JRN-B51 (Close Friends/Blocked/Sparks effects not run)
- JRN-89 [x] Identity → Settings → Devices & Sessions → remove a device → device stops receiving messages (revoked device stopped receiving; un-revoke/inbox gaps → JRN-B50; socket flood → JRN-B56)
- JRN-90 [B] Identity → Settings → Data retention → old content removed later (retest later: old-content removal needs 24h+; setup overwrite → JRN-B54)
- JRN-91 [!] Identity → Settings → Personal details (date of birth) → Orbit age filter and Love unlock → JRN-B48 (Love 18+ gate works; Orbit age filter not tested: needs location + 2nd nearby user)
- JRN-92 [B] Identity → Settings → Online status / Typing indicators off → others stop seeing them in Connect (typing off verified; online-status clean off/on comparison not done: retest later)
- JRN-93 [!] Live stream (`/live`) → viewer requests to join → host approves → guest on stream; chat, polls, reactions → JRN-B53, JRN-B49
- JRN-94 [!] Shared link opened while logged out → login → lands on the shared item → JRN-B55

---

## Totals

| # | Module | Items | From your list | Found in code |
|---|---|---|---|---|
| 1 | Terms & Privacy / Login (TRM) | 16 | 0 | 16 |
| 2 | Identity (IDN) | 38 | 15 | 23 |
| 3 | Settings (SET) | 28 | 10 | 18 |
| 4 | Connect (CON) | 64 | 27 | 37 |
| 5 | Calls & Live (CALL) | 13 | 0 | 13 |
| 6 | Pulse (PUL) | 28 | 7 | 21 |
| 7 | Spark (SPK) | 14 | 0 | 14 |
| 8 | Vibes (VIB) | 11 | 0 | 11 |
| 9 | Discover (DIS) | 16 | 9 | 7 |
| 10 | Orbit + Love (ORB) | 25 | 4 | 21 |
| 11 | Worlds (WLD) | 17 | 0 | 17 |
| 12 | Vyapora (VYA) | 16 | 0 | 16 |
| 13 | Signal (SIG) | 9 | 0 | 9 |
| 14 | Calendar (CAL) | 7 | 0 | 7 |
| 15 | Veil (VEL) | 13 | 0 | 13 |
| 16 | Games (GAM) | 22 | 0 | 22 |
| 17 | Coins & Payments (COI) | 5 | 0 | 5 |
| 18 | Daily Missions (MIS) | 3 | 0 | 3 |
| 19 | Creator & Monetization (CRT) | 11 | 0 | 11 |
| 20 | Promote (PRO) | 7 | 0 | 7 |
| 21 | Books (BOK) | 4 | 0 | 4 |
| 22 | Admin (ADM) | 1 | 0 | 1 |
| 23 | Backend & system (SYS) | 11 | 0 | 11 |
| | **Total** | **379** | **72** | **307** |
