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

**Run 2 (reset 2026-12-18)** — every mark was set back to `[ ]` for a full re-test after the High / Medium / Low fix rounds and the 11 improvement rounds were merged. Run 1 (Dec 6–11), with all its marks and notes, is kept in `qa-archive/2026-12-run1/`. Each module section now ends with "Built improvements" items (IDs like `CON-I01`) to test as well; they are not part of the 379.
NOT built, do not test them as features (they wait on the owner): TRM-I01 SET-I12 ORB-I06 VYA-I09 SIG-I08 IDN-I07 PUL-P-I03 (languages); TRM-I03 TRM-I04 TRM-I05 TRM-I06 TRM-I07 TRM-I08 TRM-I11 SET-I06 SET-I15 VEL-I01 VEL-I05 VEL-I07 ADM-I07 (sign-in); SET-I16 ADM-I04 ADM-I01 PUL-I05 TRM-I10 SET-I20 (deleting data); CALL-I01 WLD-I11 COI-I02 COI-I03 COI-I05 (money).

---

## 1. Terms & Privacy / Login (TRM)

- [ ] TRM-01 Terms & Privacy agreement popup ("Accept & Continue", 13+ age box, DPDP Act text) (found in code)
- [ ] TRM-02 Terms & Privacy link in the sidebar (found in code)
- [ ] TRM-03 Splash / onboarding slides ("Scroll Down", Pulse / Connect / Rewards) (found in code)
- [ ] TRM-04 Sign up with email: full name, username, email, password, confirm password, date of birth, profile photo (camera or gallery), bio (found in code) (needs AWS)
- [ ] TRM-05 Email code screen ("Check Your Email", where-to-find-your-code help, resend code) (found in code) (needs AWS)
- [ ] TRM-06 Log in with email + password (found in code) (needs AWS)
- [ ] TRM-07 Log in with phone number + country code picker + SMS code (found in code) (needs AWS)
- [ ] TRM-08 Wrong password / unverified account messages (found in code) (needs AWS)
- [ ] TRM-09 Forgot password → code → new password (found in code) (needs AWS)
- [ ] TRM-10 Log in with a backup code (found in code) (needs AWS)
- [ ] TRM-11 Log in with QR code (show QR on signed-in device, scan on new device, approve/reject) (found in code)
- [ ] TRM-12 Passkey sign-in during QR pairing (found in code) (needs AWS)
- [ ] TRM-13 Local dev test login (quick pick of test users) (found in code)
- [ ] TRM-14 Log out (with "Log Out?" confirm) (found in code)
- [ ] TRM-15 Data Retention first-time setup screen after signup (found in code)
- [ ] TRM-16 Error screen "Something went wrong" when a screen crashes (found in code)

### Built improvements (TRM) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] TRM-I02 Layered Terms — should now: a 5-line plain summary card (what we collect, chats are private, you can delete data, age, what is public), 2 ticks, and "Read full terms" opening a full-height sheet. Fewer ticks, real reading, clearer notice for DPDP (round 2)
- [ ] TRM-I09 Onboarding that tells SkrimChat's real story: private chat (E2E), local market and nearby (Vyapora/Orbit), games. Show Sign up / "I already have an account" from slide 1. Replaces the dollar figures (round 2)
- [ ] TRM-I12 First-load polish. The error screen gets "Try again" (re-render the screen), "Report this" and "Copy details". Built-in English/Hindi Terms open instantly offline and refresh in the background. Neon skeleton instead of a blank card (round 2)

## 2. Identity (IDN)

- [ ] IDN-01 Profile photo shown
- [ ] IDN-02 No photo → first letter of name shown instead
- [ ] IDN-03 Edit cover photo (upload, saved to profile) (needs AWS)
- [ ] IDN-04 Banner theme (choose theme, shown to visitors)
- [ ] IDN-05 Edit profile (name, username, bio, location, links, photo, cover) (needs AWS for photos)
- [ ] IDN-06 Share profile (copy link, WhatsApp, Telegram, X, Facebook, LinkedIn, Email, more options, profile card)
- [ ] IDN-07 QR code of my profile
- [ ] IDN-08 Scan someone's QR / enter username or link (found in code)
- [ ] IDN-09 Pulse Score (stat card + explanation sheet)
- [ ] IDN-10 Blaze Run (daily streak card + explanation)
- [ ] IDN-11 Profile views (real count + explanation)
- [ ] IDN-12 Vibe Rating (1–5 stars, "Not yet rated" when empty)
- [ ] IDN-13 Creator (opens Creator Dashboard)
- [ ] IDN-14 Promote (opens Promote)
- [ ] IDN-15 Books (opens Books)
- [ ] IDN-16 Settings menu (see Settings module)
- [ ] IDN-17 Followers / Following counts and lists (found in code)
- [ ] IDN-18 Complete-your-profile checklist (photo, bio, location, link) (found in code)
- [ ] IDN-19 Status / away message shown on profile (found in code)
- [ ] IDN-20 Profile tabs: Posts, Vibes, Reposts, Saved, Tagged, Portfolio (found in code)
- [ ] IDN-21 Portfolio: add / edit / delete / reorder entries with media (found in code) (needs AWS for media)
- [ ] IDN-22 Spark highlights row: create, rename, delete, open (found in code)
- [ ] IDN-23 "⭐ Highlighted" real highlights section (found in code)
- [ ] IDN-24 My Sparks + Spark Archive (expired Sparks by day) (found in code)
- [ ] IDN-25 People you may know (real suggestions, hide one) (found in code)
- [ ] IDN-26 Badges and avatar frame from real creator badges, badge celebration (found in code)
- [ ] IDN-27 Daily missions panel on profile (found in code)
- [ ] IDN-28 Other person's profile: photo, cover, theme, status, stats, tabs (Posts/Vibes/Tagged/Portfolio) (found in code)
- [ ] IDN-29 Other profile: Follow / Unfollow / "Requested" for private accounts (found in code)
- [ ] IDN-30 Other profile: Message button / "Follow to connect" (found in code)
- [ ] IDN-31 Other profile: Block / Mute / Restrict / Close Friends / Report (found in code)
- [ ] IDN-32 Other profile: Rate this Creator (1–5 stars, remove) (found in code)
- [ ] IDN-33 Other profile: private account notice, "Profile Unavailable" (found in code)
- [ ] IDN-34 Other profile: People also follow (found in code)
- [ ] IDN-35 Other profile: their highlights (found in code)
- [ ] IDN-36 Pinned posts on profile (found in code)
- [ ] IDN-37 Username availability check (found in code)
- [ ] IDN-38 Account verified badge (email/phone verified) (found in code) (needs AWS)

### Built improvements (IDN) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] IDN-I01 IDN-22: renaming or deleting a Highlight is only possible by pressing and holding the ring for 0.6 s (right-click is blocked). Nothing on screen says so, and mouse users get no menu. Add a visible "⋯" on the ring or an Edit button in the highlight viewer (round 2)
- [ ] IDN-I02 IDN-33 / IDN-29: privacy rows are only switched by the small switch (the row text/label does not toggle it), and Follow-request Accept/Decline are two unlabeled icons 32×32 px. Make the whole row tappable and add text labels or 44 px buttons (round 2)
- [ ] IDN-I04 Before: Edit Profile is a plain form; you can't see the result, and profile / banner theme / status are edited in 3… — should now: a small live preview card at the top that updates as you type, plus "Theme" and "Status" shortcut chips in the same sheet (round 2)
- [ ] IDN-I05 Before: the status line can only be changed at the very bottom of Settings (gear → scroll → Status) — should now: tap the status on your profile → small sheet with presets (Busy 🎮, Studying 📚, At work, Travelling, Namaste 🙏, Out of network) and "clear after 1 h / today / never" (round 2)
- [ ] IDN-I06 Before: Share opens a "Slide to share" card, then QR, and other apps only under "More Options" — should now: first row of big buttons — Copy link, WhatsApp, Telegram, Instagram story, Save image — then card and QR below (round 2)
- [ ] IDN-I09 Profile page split into two top segments, Profile and Dashboard — should now: Profile = header, highlights, tabs, posts; Dashboard = stats, missions, Creator/Promote/Books/Log Out, suggestions, so the first posts show near the top on a phone (round 2)
- [ ] IDN-I12 Before: Identity opens with zeros and fills in after ~25–33 requests — should now: show the last saved copy of your profile/stats instantly (marked "updating…") and replace it when the server answers (round 2)
- [ ] IDN-I14 Before: "People you may know" shows the same accounts for everyone with only a follower count — should now: a reason line ("Same city", "Speaks Telugu", "Followed by X"), ordering by reason, and "Follow all" for new accounts (round 2)
- [ ] IDN-I03 Before: you can't see your own profile the way a visitor does — should now: a "View as visitor" button next to Edit Profile that opens your profile in preview mode with a "stranger / follower" switch (round 8)
- [ ] IDN-I08 Before: bio, links, location and name on your own profile are plain text; changing one means opening Edit Profile and scrolling — should now: tap a field to edit just that field in a small sheet, with a subtle pencil hint (round 8)
- [ ] IDN-I10 Before: text-only posts show as identical flat dark-red squares with no type, reactions or pin hint — should now: neon gradient per mood, small type icon (text/poll/capsule), reaction count and a clear pin badge (round 8)
- [ ] IDN-I11 Before: Diwali/Holi/Monsoon banner themes exist but are only found via "Theme" — should now: a one-time "Diwali is in 3 days — try the Diwali banner?" card using plus accent colour and avatar frames in the same sheet (round 8)
- [ ] IDN-I13 Before: a visitor sees name, bio, status, links and "Followed by…", but not when the person joined, their languages or… — should now: an "Intro" strip: Joined Dec 2026 · Hyderabad · Telugu, Hindi · "2 Worlds in common" (round 8)
- [ ] IDN-I15 Before: Profile Views is one number with no time frame — should now: the Views sheet shows a 7-day mini bar chart and "today vs yesterday" (round 8)

## 3. Settings (SET)

- [ ] SET-01 Personal details (name, username, email, location, date of birth)
- [ ] SET-02 Change email with code (found in code) (needs AWS)
- [ ] SET-03 Data & storage (Data Saver: videos don't auto-play)
- [ ] SET-04 Feed preferences (Regional content boost)
- [ ] SET-05 Coin wallet (opens wallet)
- [ ] SET-06 Screen time timer (30 min – 12 h; Reminder / Soft Lock / Hard Logout; Off)
- [ ] SET-07 Screen time popup "You've been on Skrim for…" (found in code)
- [ ] SET-08 Data retention (per category: Pulse, Vibes, Saved, Reshares, Tags, Connect messages, Game coins)
- [ ] SET-09 Privacy & safety (menu)
- [ ] SET-10 Private account (found in code)
- [ ] SET-11 Follow requests: approve / decline (found in code)
- [ ] SET-12 Blocked users list + unblock (found in code)
- [ ] SET-13 Muted users list + unmute (found in code)
- [ ] SET-14 Restricted users list (found in code)
- [ ] SET-15 Close friends list: search + add + remove (found in code)
- [ ] SET-16 Keyword filters (hide comments with words) (found in code)
- [ ] SET-17 Hidden words (hide feed posts with words) (found in code)
- [ ] SET-18 Online status on/off (found in code)
- [ ] SET-19 Read receipts on/off (global) (found in code)
- [ ] SET-20 Typing indicators on/off (found in code)
- [ ] SET-21 Camera & microphone / location / gallery permission info (found in code)
- [ ] SET-22 Accessibility (font size Small/Normal/Large, high contrast, reduce motion, theme Dark Space/Midnight)
- [ ] SET-23 Devices & sessions (this device, other devices, revoke)
- [ ] SET-24 Passkeys list + remove (found in code) (needs AWS)
- [ ] SET-25 Backup codes: create, status, save (found in code) (needs AWS)
- [ ] SET-26 New-device sign-in alert in Signal (found in code)
- [ ] SET-27 Status (set away message)
- [ ] SET-28 Log out (found in code)

### Built improvements (SET) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] SET-I01 SET-03: With Data Saver ON a Vibe (and Discover "Hot Vibe") shows a plain black screen — no thumbnail, no play icon, no "Tap to play" hint (the video only starts after a tap) — should now: poster picture + big play button + small "Data Saver on" label (round 2)
- [ ] SET-I04 SET-16/17: the words screens describe the feature wrongly. Keyword Filters says "Comments containing these words will be hidden from your posts. Other users won't see them." Real effect: comments containing the word are hidden FOR YOU on every post (yours and other people's), case-insensitive, and other users still see them… (round 2)
- [ ] SET-I07 SET-27: the Status box saves only when you press Enter. There is no Save button, no "Saved ✓", and tapping away or closing Settings throws the typed text away silently (checked: blur sends no request). On phone keyboards "Enter" is easy to miss — should now: auto-save on blur + a small "Saved" tick, and a counter "12/60" (round 2)
- [ ] SET-I11 Settings home: flat list of 10 rows, entry is an unlabelled gear on Identity, Log Out far away on Identity, no About/Help — should now: search box ("block", "font", "hindi") + 5 glass groups (Account, Privacy & Safety, Notifications & Language, Data & Time, Security & Devices) + Log Out and About/Help/Terms at the bottom +… (round 2)
- [ ] SET-I13 Notification switches live only inside Signal — should now: Settings → Notifications row with the same switches grouped (Messages, Social, Worlds, Reminders) + "Snooze 1 h / until morning" + Quiet hours 10 pm–7 am that also works with Screen Time (round 2)
- [ ] SET-I14 Privacy & Safety is a flat list of 14 rows with no "who can message / comment / tag / see my Sparks / see my follower list / see my city" controls — should now: a "Privacy check-up" card (5 quick questions → one-tap fixes), "Who can…" pickers (Everyone / People I follow / Nobody), rows grouped Visibility / Interactions / Lists (round 2)
- [ ] SET-I17 Data & Storage (titled "Video Playback") has only Auto-play / Data Saver — should now: Auto-play Always / Wi-Fi only / Never, Photo quality Auto/Low, Upload quality, Pre-load next Vibe, "Storage used by Skrim" + Clear cache, "~120 MB saved this month" (round 2)
- [ ] SET-I21 Accessibility has font size, Reduce Motion, High Contrast only — should now: "Lite mode" (no blur/glow, fewer animations, smaller images — faster on cheap Android), Bold text, colour-blind-friendly accents, haptics on/off, live preview with a real post (round 2)
- [ ] SET-I22 Desktop: one centred ~900 px glass window with the menu on the left (~320 px) and the chosen page on the right, no sheet-over-sheet; phone: every page has the same header ← Back · title · Done (the right ✕ currently closes everything and loses your place) (round 2)
- [ ] SET-I23 One shared SettingSwitch row (icon, title, one-line explanation, role="switch") with a short "Saved ✓", revert + red "Couldn't save, retry" on failure, haptic tick; text inputs (Status, Keyword/Hidden words) auto-save with a counter (12/60) (round 2)
- [ ] SET-I02 SET-01: after a username change the OLD profile link/QR (/profile/<old>) says "@old hasn't set up a profile yet" — wrong and confusing; chats, shared links and QR codes silently break — should now: "This username was changed" and a short redirect (or a warning before saving: "your old links will stop working") (round 8)
- [ ] SET-I03 SET-12/14: (1) Block happens at once with no "Are you sure?" and the profile you just blocked still shows an active "Follow" button (no "Blocked / Unblock" state); the Blocked list shows only the display name, no @username. (2) Restrict wording disagrees: the pop-up says "their comments stay visible only to you", the… (round 8)
- [ ] SET-I05 SET-09: on desktop (1440×900) the Privacy & Safety and Data Retention sheets are full-width bottom sheets — rows stretch 1400 px with the switch far from its text, no max width. The "JIT" badge on Privacy Center is unexplained jargon (round 8)
- [ ] SET-I08 SET-21: Privacy Center is plain text. It does not show whether camera/mic/location are currently allowed or blocked and has no "Open browser settings" help or "Stop sharing location" button. The text says location is asked only "when using active localized search (like Orbit)" but Vyapora asks for the location the moment its… (round 8)
- [ ] SET-I09 SET-18/20: privacy switches are not consistent. Online Status OFF hides others from you too (said in the text), Read Receipts OFF is reciprocal, Typing OFF is not (you still see their typing). GET /presence returns status "hidden" for someone who turned Online Status off and "offline" for others, so any client can tell who… (round 8)
- [ ] SET-I18 Feed Preferences has one switch (Regional boost) — should now: "Languages I read/watch" chips (Indian languages first), "Topics I like / see less of" (reuse mood tabs), "Only people I follow in For You", "Reset my For You" (round 8)
- [ ] SET-I19 Screen Time is 4 equal mode cards with a tiny grey dot and no usage number — should now: a "Wellbeing" screen with a neon ring "Today 42 / 60 min", 7-day mini bar chart, time chooser under the chosen mode, Bedtime mode (mute + dim at night) (round 8)
- [ ] SET-I24 Blocked, Muted, Restricted, Close Friends are 4 separate screens; Close Friends says "Search above to add someone" although the app knows your followers/chats — should now: one "People" screen with 4 tabs and one search, suggestions (people you chat with, mutual follows) with one-tap Add, @username and a "Why?" caption per row (round 8)
- [ ] SET-I25 New users see the same flat menu with no guidance — should now: a dismissible glass strip "3 things to finish: Choose privacy · Add city · Save backup codes", each one tap (round 8)
- [ ] SET-I10 Desktop 1440x900: Privacy & Safety and the other settings sheets stretch to the full window width, so each toggle row is ~1400 px wide with the text far left and the switch far right (hard to read across); a centred 480-600 px panel would match phone design. UI review: EVERY settings sheet is full width at 1440 (menu rows… (built before round 1)

## 4. Connect (CON)

### Chat list
- [ ] CON-01 New chat (search anyone, mutual → chat opens, others → message request)
- [ ] CON-02 Group chat (create: name, type, photo, rules, members, quick-add presets)
- [ ] CON-03 Add contact by username
- [ ] CON-04 Connect settings
- [ ] CON-05 Message requests tab: accept / decline, see their hello (found in code)
- [ ] CON-06 Send a message request with an optional hello (found in code)
- [ ] CON-07 Search people (found in code)
- [ ] CON-08 Swipe a chat: mute / pin / delete (found in code)
- [ ] CON-09 Chat folders: move to folder, new folder (found in code)
- [ ] CON-10 Locked chats section (vault PIN) (found in code)
- [ ] CON-11 Unread dots + "🔒 New messages waiting" offline count (found in code)
- [ ] CON-12 Live vibe stories (create: preset vibes, emoji, custom text, chime; view, reply, react, delete)
- [ ] CON-13 "Your People" / "Your Contacts" rows (found in code)
- [ ] CON-14 Chat streak flame (found in code)
- [ ] CON-15 Join group from invite link `/join/:token` (found in code)

### Inside a chat
- [ ] CON-16 Mood (set my mood, see their mood live)
- [ ] CON-17 Chat background (wallpaper, colours, custom hue, glass/tinted, from gallery)
- [ ] CON-18 Chat theme + energy animation (found in code)
- [ ] CON-19 Lock chat / unlock chat
- [ ] CON-20 Read receipts on/off for this chat
- [ ] CON-21 Send text message (end-to-end encrypted) (found in code)
- [ ] CON-22 Emoji picker
- [ ] CON-23 GIFs (search) (found in code) (needs external: Giphy)
- [ ] CON-24 Stickers (Indian sticker packs) (found in code)
- [ ] CON-25 Voice note (record, send, play, transcript copy) (found in code) (needs AWS)
- [ ] CON-26 Location (real GPS, place name, Open Map) (needs AWS for place name)
- [ ] CON-27 Game challenge (pick game, accept / decline, play, result back in chat)
- [ ] CON-28 Contact share (View Profile)
- [ ] CON-29 Poll (create, vote, end; encrypted)
- [ ] CON-30 Song (trending songs, upload audio file, play) (needs AWS)
- [ ] CON-31 Photo (with image editor filters) (needs AWS)
- [ ] CON-32 Video (needs AWS)
- [ ] CON-33 File (needs AWS)
- [ ] CON-34 View-once (found in code)
- [ ] CON-35 Schedule message (found in code)
- [ ] CON-36 Offline queue (messages sent when back online) (found in code)
- [ ] CON-37 Disappearing messages timer (found in code)
- [ ] CON-38 Message actions: reply, react, copy, edit, recall, delete for me, forward, pin, report (found in code)
- [ ] CON-39 Pinned messages bar (found in code)
- [ ] CON-40 Suggested replies (found in code)
- [ ] CON-41 Typing indicator (found in code)
- [ ] CON-42 Online now / real online status (found in code)
- [ ] CON-43 Message ticks: sent / read / failed
- [ ] CON-44 Translate a message (found in code)
- [ ] CON-45 Shared Pulse / Spark / Vibe cards in chat
- [ ] CON-46 Birthday wish pre-filled from Calendar
- [ ] CON-47 Offline delivery (missed messages arrive on open) (found in code)
- [ ] CON-48 History sync to my other devices (found in code)
- [ ] CON-49 Chat bond / streak details sheet (found in code)

### Groups
- [ ] CON-50 Group info
- [ ] CON-51 Members
- [ ] CON-52 News
- [ ] CON-53 Polls tab
- [ ] CON-54 Vibes tab
- [ ] CON-55 Group settings
- [ ] CON-56 Signal / mute
- [ ] CON-57 Exit group
- [ ] CON-58 Delete group
- [ ] CON-59 Invite link
- [ ] CON-60 Media & files count
- [ ] CON-61 Group 'Seen by'
- [ ] CON-62 System notices
- [ ] CON-63 Removed from group banner
- [ ] CON-64 Sender name/photo on group messages

### Built improvements (CON) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] CON-I01 Desktop two-pane layout — should now: list left (~380 px), chat right; clicking another chat swaps only the right side (round 1)
- [ ] CON-I02 Search inside a chat + search message text from the list — should now: "Search in chat" with ↑/↓ and highlighted matches; Connect search also matches message text (messages are on the device) (round 1)
- [ ] CON-I03 Smart replies that understand Hinglish and Indian languages — should now: detect Hinglish/Indian scripts (detectLanguage) and offer "Done 👍", "Chalo 🔥", "Kitne baje?"; plan-aware replies (round 1)
- [ ] CON-I04 One-screen group creation that opens the group — should now: default name from members, only photo + name on step 2, open the new group straight away, chips with first name + @username (round 1)
- [ ] CON-I05 Always-visible filter chips (All / Unread / Groups / folders) with unread counts (round 1)
- [ ] CON-I06 Fuller chat ⋮ menu and tappable header: View profile, Search, Mute (8h / 1 week / always), Media & files, Read receipts, Lock, Disappearing timer, Block / Report (round 1)
- [ ] CON-I08 "Jump to latest" pill, no forced scrolling — should now: scroll only when near the bottom, neon "↓ 2 new" pill, "New messages" line (round 1)
- [ ] CON-I09 Per-chat drafts — should now: save per chat on the device; list shows "✏️ Draft: …" (round 1)
- [ ] CON-I11 Wider bubbles; quieter "Translate" — should now: bubbles up to ~75% width, no Translate on own messages, small 🈯 on others' (round 1)
- [ ] CON-I12 Roomier phone composer, slimmer top — should now: fold view-once and Mood into "+", hide the stats bar in chats (round 1)
- [ ] CON-I13 Slim Vibe Stories ring row; group header shows who is inside — should now: 64 px avatar rings row (hidden when empty), group subtitle "You, A, B" or "A typing…" (round 1)
- [ ] CON-I16 Midnight schedule presets — should now: add "12:00 AM tonight" (birthday wish) and "Tomorrow 7 AM", plus a "Schedule 12 AM" chip when Calendar knows a birthday (round 1)
- [ ] CON-I17 Honest scheduled-send note + "Scheduled (2)" strip — should now: a one-line note, a clock row above the composer to edit/cancel, an overdue badge on Connect (round 1)
- [ ] CON-I18 Streak "about to break" nudge — should now: after ~20 h the chip pulses amber with "6h left", list row gets a 🔥 dot, one tap fills "Keep the streak 🔥" (round 1)
- [ ] CON-I20 Better New Chat sheet — should now: row of recent/followed avatars on top (1 tap), search in the sheet, "Invite a friend" link (round 1)
- [ ] CON-I27 @mentions in group chat — should now: "@" opens member list, chip stored inside the encrypted body, "@" badge on the chat row, "Mentions only" mute (round 1)
- [ ] CON-I28 Group-wide pinned announcement bar — should now: newest News post as a slim bar atop chat; admin pin for everyone via encrypted control message (round 1)
- [ ] CON-I29 Group Info tabs: icon + full word, scrollable pills, glowing underline, counts ("Members 3") (round 1)
- [ ] CON-I33 Member rows: Owner/Admin/Member pills, green dot + last active, tap row for one action sheet. Merge with CON-I26 (round 1)
- [ ] CON-I35 Quick-action row on Group Info: Message / Search / Add / Link / Mute as glass circles (Add/Link admin-only) (round 1)
- [ ] CON-I07 Swipe-to-reply and double-tap-to-react on phone; hover bar + right-click on desktop (round 4)
- [ ] CON-I10 More reactions; keep the held message visible — should now: "+" opens the full emoji picker, recents first, held bubble stays sharp (round 4)
- [ ] CON-I15 Draw only the messages on screen — should now: last ~40, load older on scroll-up, no entry animation for old ones (round 4)
- [ ] CON-I19 Mood and "typing…" on the chat list row — should now: mood emoji on the avatar corner, neon-blue "typing…" in place of the preview (round 4)
- [ ] CON-I21 Game "Rematch" + tally in chat — should now: Rematch on the result card and "You 3 – 2 Ravi" (round 4)
- [ ] CON-I22 Message info (sent / delivered / read times) in the long-press menu; in groups who has read (round 4)
- [ ] CON-I23 Starred messages + a "Starred" list — should now: ⭐ in the menu stored on device, list with jump-to (round 4)
- [ ] CON-I24 Poll templates with Indian examples ("Where to eat? / Movie tonight? / Cricket at 6?") and a "Winner" card when the poll ends (round 4)
- [ ] CON-I25 Chat-list row states in neon style: purple left edge on pinned rows, 🔕 on muted, one swipe tray Pin/Mute/Delete, cap of 3 pins (round 4)
- [ ] CON-I30 "Media, Links, Docs" gallery with Photos/Links/Files/Voice, filled from so new devices get it (round 4)
- [ ] CON-I31 Search inside a group (messages with filters; members search box above 8 members) (round 4)
- [ ] CON-I32 Invite-link controls: admin approval, expiry (1 day/7 days/never), use limit, QR code, "Join requests" strip. Needs backend first (round 4)
- [ ] CON-I34 "Only admins can send" toggle and slow mode for big/announcement groups; mute presets on the Mute button. Needs backend flags (round 4)
- [ ] CON-I37 News/Polls empty states with one-tap starter chips ("Plan a meetup", "Ask a question") and bottom padding (round 4)
- [ ] CON-I38 Desktop: Group Info as a right-hand glass panel beside the chat. Goes with CON-I01 (round 4)
- [ ] CON-I14 Show the chat list instantly; cut duplicate calls — should now: show the last saved list immediately and refresh in the background; share one request/30 s cache for stats, missions, profile (built before round 1)
- [ ] CON-I26 Per-member role badges Owner/Admin/Member with hidden forbidden actions, "last active" instead of "Offline", clear Exit/Delete area for owner. (Small) (built before round 1)

## 5. Calls & Live (CALL) (found in code — whole module)

- [ ] CALL-01 Voice call 1:1 (ring, answer, decline, busy, timeout, hang up) (found in code)
- [ ] CALL-02 Video call 1:1 (found in code)
- [ ] CALL-03 Mute mic / camera off / switch (found in code)
- [ ] CALL-04 Group call from a group chat
- [ ] CALL-05 Screen share
- [ ] CALL-06 Raise hand
- [ ] CALL-07 Emoji reactions
- [ ] CALL-08 Picture-in-picture
- [ ] CALL-09 Call bookmarks
- [ ] CALL-10 Polls and tasks in a group call
- [ ] CALL-11 Call error banner
- [ ] CALL-12 Live streams /live
- [ ] CALL-13 Host controls

### Built improvements (CALL) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] CALL-I02 No ring sound, vibration, tab-title alert or hidden-tab notification for incoming calls (code-only). Add looping ring + vibrate + title flash; Notification with Accept/Decline when hidden (round 5)
- [ ] CALL-I03 Audio output/mic picker (earpiece/speaker/Bluetooth) via enumerateDevices/setSinkId; speaker button is only a visual (code-only) (round 5)
- [ ] CALL-I04 Live: honest wording while viewers can't see video; discovery cards with host avatar, pulsing LIVE chip, category chips, viewer count, scheduled countdown (round 5)
- [ ] CALL-I05 Call-ended summary card (length, Call back, Message, Close) and call entries in chat; 'Decline with message' should really send via sendChatMessageHeadless (see B08) (round 5)
- [ ] CALL-I06 Go-live 'Ready?' preview screen (camera preview, mic/camera toggles, share link) before going live (round 5)
- [ ] CALL-I07 Screen wake lock during calls; low-data mode; replace blur-on-poor-signal with 'Switch to audio only' offer (code-only) (round 5)
- [ ] CALL-I08 Group call panel: keep 4 main buttons, move rest to labelled 'More' sheet; 'People' sheet with muted/hand-up and host Mute all (round 5)
- [ ] CALL-I09 One shared dark neon call look (video screen uses teal gradients); lazy-load call screens (2.5k lines) on first call with preload from chat (code-only) (round 5)

## 6. Pulse (PUL)

- [ ] PUL-01 Mood (pick mood for post, mood tabs on feed)
- [ ] PUL-02 Write a post
- [ ] PUL-03 Emoji
- [ ] PUL-04 Text post (background colour)
- [ ] PUL-05 Photo post (one or many) (needs AWS)
- [ ] PUL-06 Video post (needs AWS)
- [ ] PUL-07 Music on a post
- [ ] PUL-08 Poll post + voting (found in code)
- [ ] PUL-09 Long article post (themes Dawn/Forest/Neon…) (found in code)
- [ ] PUL-10 Pulse Battle post (found in code)
- [ ] PUL-11 Time capsule (opens later) (found in code)
- [ ] PUL-12 Schedule a post + "Scheduled Pulses" list (found in code)
- [ ] PUL-13 Drafts (found in code)
- [ ] PUL-14 Tag people / collab partner (found in code)
- [ ] PUL-15 Comment controls (turn off, filter words) (found in code)
- [ ] PUL-16 Feed tabs: For You / Following / Trending (found in code)
- [ ] PUL-17 Reactions (pick reaction, who reacted) (found in code)
- [ ] PUL-18 Comments + replies, delete comment (found in code)
- [ ] PUL-19 Save / unsave post (found in code)
- [ ] PUL-20 Repost, Quote & Repost, undo (found in code)
- [ ] PUL-21 Share: Send in Connect, Share as Spark, share externally (WhatsApp etc.), copy link (found in code)
- [ ] PUL-22 Post "⋯" menu: edit, delete, copy link, follow, hide, mute, block, report (found in code)
- [ ] PUL-23 Full-screen post viewer (found in code)
- [ ] PUL-24 Hashtag page `/hashtag/:tag` (found in code)
- [ ] PUL-25 Open a shared post link `/post/:id` (found in code)
- [ ] PUL-26 "New posts" button / pull to refresh (found in code)
- [ ] PUL-27 Pinned posts (found in code)
- [ ] PUL-28 Add a post as a chapter to a book (found in code)

### Built improvements (PUL) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] PUL-P-I01 Faster first view: ~40 calls and /presence x11 before the first post. Show last visit's cached posts at once, batch presence in one call after first paint, lazy-load images (round 3)
- [ ] PUL-P-I02 Mute words / "Not interested": only per-person mute/block exists. Add Settings > Hidden words (Hindi/Hinglish/#tags) and a collapsed "Hidden post – Show" strip (round 3)
- [ ] PUL-I01 PUL-02: no character counter in the composer — a post over 4000 characters is only refused by the server after Post ('A post's text can be at most 4000 characters (articles can be longer)'; it is saved to Drafts, which is good). Add '3980/4000' counter that turns red (round 6)
- [ ] PUL-I02 PUL-03: no emoji picker in the composer (emoji only via the phone/PC keyboard); emoji in text work (ZWJ family, flags show as 'IN' text on Windows fonts — environment). Add a small emoji button + recent emoji (round 6)
- [ ] PUL-I03 PUL-12/13: drafts and schedule live only on one device (drafts in browser storage). Sync drafts to the server, show 'scheduled' as its own list with time in the viewer's zone, and add 'Reschedule' (round 6)
- [ ] PUL-I04 PUL-09/07: article cover themes have no names/labels (Dawn/Forest/Neon…) — 6 plain gradient squares; media upload error says only 'Upload failed, please try again' even when the server says uploads are not set up (503 S3_BUCKET_NAME/S3_REGION are not set) and 3 pre-signed calls are made one after another. Give names + a… (round 6)
- [ ] PUL-I06 PUL-22/23: an edited post shows no 'edited' mark (tu9 saw the new text with the same time label); post time labels are only relative ('26m ago') — fine, and capsule/scheduled/chat-card times were right in NY (5:45 PM / 05:07 PM) and IST. Also the Pulse viewer/profile tiles could use real names (the viewer title shows… (round 6)
- [ ] PUL-P-I04 Search inside Pulse: no search for posts/people/tags. Add magnifier with Posts/People/Tags tabs, recent searches and trending tags (round 6)
- [ ] PUL-P-I05 Link preview cards: a pasted URL is plain text. Show a glass card (title, image, domain) with "Remove preview" in the composer (round 6)
- [ ] PUL-P-I06 Alt text for photos: no way to describe an image (screen readers, slow data) (round 6)
- [ ] PUL-P-I07 Own-post insights: no numbers beyond likes/comments. Tap views on own post for a sheet with views, reach, saves, shares (round 6)
- [ ] PUL-P-I08 Save folders: Saved is one flat list. Long-press Save to pick a collection (Read later, Recipes…); tap saves to last used (round 6)
- [ ] PUL-P-I09 Double-tap a photo to react; swipe between posts in the full-screen viewer (respect reduced motion) (round 6)
- [ ] PUL-P-I10 Composer polish: tools in a 2-row grid instead of sideways scroll, cap desktop width ~560px centred, close sheet on Post and show "Posting…" bar with 5 s Undo. Also share one glass style class instead of many bg-black/60 backdrop-blur-xl copies (round 6)

## 7. Spark (stories) (SPK) (found in code — whole module)

- [ ] SPK-01 Create a text Spark (theme, mood) (found in code)
- [ ] SPK-02 Create a photo / video Spark (camera or gallery, filters, trim) (found in code) (needs AWS)
- [ ] SPK-03 Music, mentions, tag people, question, challenge, link on a Spark (found in code)
- [ ] SPK-04 Who can see: Everyone / Followers / Close Friends (found in code)
- [ ] SPK-05 Collab Spark (invite partner, accept) (found in code)
- [ ] SPK-06 Spark row on Pulse, mood filter for Sparks (found in code)
- [ ] SPK-07 Spark viewer: next/prev, pause (found in code)
- [ ] SPK-08 Reply to a Spark (goes to chat) (found in code)
- [ ] SPK-09 "Add Yours" (found in code)
- [ ] SPK-10 Insights: total views + seen by (owner only) (found in code)
- [ ] SPK-11 Add to highlight / create highlight / remove (found in code)
- [ ] SPK-12 Delete, save, copy link, report Spark, block user (found in code)
- [ ] SPK-13 Re-share a post as a Spark (found in code)
- [ ] SPK-14 Open a shared Spark link `/spark/:id` (found in code)

### Built improvements (SPK) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] SPK-I01 Fewer-tap composer: text Spark 4 taps, photo 5-6 -> open creator straight from the + tile, type as a tab, remember last mood/audience (round 6)
- [ ] SPK-I03 Ship stickers one at a time (Question, Poll first) after hiding dead sticker code; server saves sticker JSON (round 6)
- [ ] SPK-I04 Visible viewer controls: 44px pause/play, menu buttons, tappable segmented progress, 13px text, Space key (round 6)
- [ ] SPK-I05 Mood filter carries into the viewer with a mood pill on the top bar (round 6)
- [ ] SPK-I06 Reply drops a message with a Spark thumbnail into the real DM (keep comment as fallback); floating emoji reactions (round 6)
- [ ] SPK-I07 Honest Save (savedStore), re-share confirm sheet with credit + Undo, block confirm (round 6)
- [ ] SPK-I08 Visible highlight management menu (remove/move/delete); long-press stays as shortcut (round 6)
- [ ] SPK-I09 Cleaner Spark row: own tile pinned, unseen first with purple-blue gradient ring, grey seen ring, display name + time (hold shows absolute time) (round 6)
- [ ] SPK-I10 Faster loading: dedupe GET /sparks and /comments, preload next Spark, optimistic post with retry (round 6)
- [ ] SPK-I11 Surface Seen-by as an eye count on own Spark with swipe-up viewer list (round 6)
- [ ] SPK-I02 Audience picker (Everyone / Close friends) on text Sparks too (built before round 1)

## 8. Vibes (VIB) (found in code — whole module)

- [ ] VIB-01 Vibes feed: For You / Fresh / Trending / Orbit (nearby) (found in code)
- [ ] VIB-02 New Vibe: video / photo / text, mood, colour, language, hashtags, music (found in code) (needs AWS)
- [ ] VIB-03 ⚡ react, double-tap, hold for reaction picker (found in code)
- [ ] VIB-04 Comments (found in code)
- [ ] VIB-05 Reshare + undo, "🔁 X reshared" in feed (found in code)
- [ ] VIB-06 Share / send to chat (found in code)
- [ ] VIB-07 Save (found in code)
- [ ] VIB-08 Follow the creator from a Vibe (found in code)
- [ ] VIB-09 Delete my Vibe (found in code)
- [ ] VIB-10 Tappable #tags and @mentions (found in code)
- [ ] VIB-11 Open a shared Vibe link (found in code)

### Built improvements (VIB) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] VIB-I01 Reshare/undo/delete use window.confirm and errors use alert — should now: an instant action with a glass "Reshared - Undo" toast (5 s), delete with Undo, errors as toasts with Retry. Reshare drops to 1 tap (round 3)
- [ ] VIB-I02 Reaction picker not discoverable and too wide. Use a screen-width-capped grid/pill, first-run "Hold to pick a reaction" hint, light haptic and pop animation (round 3)
- [ ] VIB-I03 Cards and comments show no real time ("Just now"/"17m ago" only). Add small relative time (2h, 3d) with full date on tap (round 3)
- [ ] VIB-I04 Share to chat takes 4 taps. Put 5 recent chats as avatars in the share sheet (1 tap each) plus Copy link / More (round 3)
- [ ] VIB-I05 Crowded 6-tab strip, Saved list hidden behind Identity icon tab. Keep 3 main tabs, put Orbit/My Vibes/Saved in a "more" chip or header bookmark; scroll active tab into view (round 3)
- [ ] VIB-I08 Shared link to a removed Vibe: glass card "This Vibe was removed or is private" with "Open Vibes" and "More from this creator" (round 3)
- [ ] VIB-I06 Empty Trending/Orbit are dead ends. Trending falls back to newest of 7 days; Orbit shows "Set your city" card with one-tap "Use my location" (round 7)
- [ ] VIB-I07 Many duplicate calls on load; add in-flight request de-dup and 30-60 s stale-while-revalidate cache so reopen is instant (round 7)
- [ ] VIB-I09 Faster text Vibe: "+" opens composer with keyboard up, neon gradient swatches, draft saved if closed by accident; Post in thumb zone (round 7)
- [ ] VIB-I10 Long-press on a card for menu (Save, Reshare, Copy link, Report, Not interested); swipe between Vibes; neon burst on double-tap. Also hashtag handler is copy-pasted 3 times - move to one shared function (round 7)

## 9. Discover (DIS)

- [ ] DIS-01 All
- [ ] DIS-02 Games
- [ ] DIS-03 Trending
- [ ] DIS-04 Hashtag
- [ ] DIS-05 Rising
- [ ] DIS-06 Language (language rooms)
- [ ] DIS-07 Top creators
- [ ] DIS-08 Surprise me
- [ ] DIS-09 Your people
- [ ] DIS-10 Search (people, posts, Vibes, worlds, recent searches)
- [ ] DIS-11 Suggested creators + follow
- [ ] DIS-12 Hot Vibe / Trending Now
- [ ] DIS-13 Songs in Vibes (found in code)
- [ ] DIS-14 Suggested worlds / "Top community hubs" card
- [ ] DIS-15 Vyapora card (phone entry to Vyapora)
- [ ] DIS-16 Pull to refresh

### Built improvements (DIS) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] DIS-I01 Fast home load: ~25 calls on open (N+1 per creator) — should now: one "discover home" request with creators + latest vibe, cached 60 s (stale-while-revalidate) (round 3)
- [ ] DIS-I03 Trending/Rising never empty: if fewer than 3 reaction-ranked items, fill from newest vibes labelled "Fresh today" (round 3)
- [ ] DIS-I05 Filter pill bar: 44px pills, right-edge fade, active pill scrolls into view (round 3)
- [ ] DIS-I02 Skeleton glass-shimmer cards per bento section so one slow section doesn't block the rest (round 7)
- [ ] DIS-I04 Search polish: "Clear all" for recent searches, result counts on tabs, up to 8 recents (round 7)
- [ ] DIS-I06 One word "Follow" instead of Hype/Follow; after follow show "Following" and an inline row of their 3 latest vibes (4 taps now) (round 7)
- [ ] DIS-I07 Real buttons/links for cards, min 12 px text, focus glow; make "Top community hubs" heading tap to Worlds (round 7)
- [ ] DIS-I08 Smarter Top Creators: chips "Near me / My language / New this week" and a Following row (round 7)
- [ ] DIS-I09 Server-side trending hashtags (last 24 h, cached 5 min) instead of client count of last 100 posts (round 7)
- [ ] DIS-I10 Language rooms: search box, "My languages" pinned first (remembered), recent-vibe count per room (built before round 1)

## 10. Orbit (ORB)

- [ ] ORB-01 Request accept (icebreaker requests inbox: accept / decline)
- [ ] ORB-02 Message (after match, reveal + chat)
- [ ] ORB-03 Match percentage
- [ ] ORB-04 Love (opens Love mode)
- [ ] ORB-05 Orbit profile setup + edit (found in code)
- [ ] ORB-06 Share location / nearby people list (found in code)
- [ ] ORB-07 Send icebreaker ("Say Hi"), daily limit (found in code)
- [ ] ORB-08 "Your matches" list (found in code)
- [ ] ORB-09 Orbit mood (found in code)
- [ ] ORB-10 Settings: distance, age filter, visibility, safety mode (found in code)
- [ ] ORB-11 Date of birth prompt for age filter (found in code)
- [ ] ORB-12 Verified badge (found in code) (needs AWS)
- [ ] ORB-13 Block / unblock, blocked list (found in code)
- [ ] ORB-14 Report user (found in code)
- [ ] ORB-15 Follow a match after reveal (found in code)

### Love mode (inside Orbit)
- [ ] ORB-16 18+ gate and consent screen (found in code)
- [ ] ORB-17 Love profile (found in code) (needs AWS)
- [ ] ORB-18 Compatibility questions + Vibe Check picks (found in code)
- [ ] ORB-19 Discover tab modes (found in code)
- [ ] ORB-20 Like photo/answer/video with note, pass (found in code)
- [ ] ORB-21 Likes tab (found in code)
- [ ] ORB-22 Matches tab → chat (found in code)
- [ ] ORB-23 The Experiment (found in code)
- [ ] ORB-24 Unmatch, report, block (found in code)
- [ ] ORB-25 Who can see me, pause, delete my dating data (found in code)

### Built improvements (ORB) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] ORB-I01 One request inbox: requests show in the inbox sheet AND inline on cards; matched person is in both "Your matches" and "Orbit people" — should now: one Requests chip with count and a single matched entry (round 3)
- [ ] ORB-I04 44-48 px hit areas for chips, icons, tabs, mood pill across Orbit + Love (now 17-34 px) (round 3)
- [ ] ORB-I02 Icebreaker in 1 tap: now 3 taps. Add a "Wave" button with a default line, long-press for quick picks, 5 s Undo toast (round 9)
- [ ] ORB-I03 Swipe actions on requests (right = accept, left = decline/block with undo); accept now 2 taps, block 3 (round 9)
- [ ] ORB-I05 Mood pill doesn't look tappable and shares a sheet with settings; age chip with no DOB needs 8 taps. Give settings its own gear, mood a chevron, ask DOB only when needed with one picker (round 9)
- [ ] ORB-I07 Follow button beside Message on match rows (now only on People card after reveal, 3 taps); poll requests faster (~6 s) while visible with instant refresh after actions (round 9)
- [ ] ORB-I08 Love setup wizard (photo, basics, 3 prompts, who-can-see-me) with progress bar and draft save; now ~12 taps on one long page (round 9)
- [ ] ORB-I09 My Love profile: sub-tabs/sections, Pause pinned at top, "Saved" toast on each change, typed confirm for delete (round 9)
- [ ] ORB-I10 Likes show what was liked (thumbnail/quote); Matches show Love first name until reveal, not real display name/@username (round 9)
- [ ] ORB-I11 Explain "Not enough info" with progress ("2 of 4 answers shared") and an Answer now button; explain each person sees own score; Experiment waiting state + nudge (round 9)
- [ ] ORB-I12 Retention setup screen blocks first Orbit visit; make it a dismissible sheet/Skip (round 9)

## 11. Worlds (WLD) (found in code — whole module)

- [ ] WLD-01 Worlds list, categories, search with filters (found in code)
- [ ] WLD-02 Create a World (free / paid, public / private, category, photo) (found in code)
- [ ] WLD-03 Join / leave / request to join / cancel request (found in code)
- [ ] WLD-04 Approve / deny join requests (found in code)
- [ ] WLD-05 World feed: post text / image / video, tags, announcements, events with RSVP, polls, scheduled posts (found in code) (needs AWS for media)
- [ ] WLD-06 Comments and likes on World posts (found in code)
- [ ] WLD-07 Members tab with roles (Owner / Admin / Mod / Member), change role (found in code)
- [ ] WLD-08 About tab: rules, owner, "You might also like" (found in code)
- [ ] WLD-09 Wiki (found in code)
- [ ] WLD-10 Voice room: start, join, speak/listen, raise hand, host controls, end for everyone (found in code)
- [ ] WLD-11 World activity page (found in code)
- [ ] WLD-12 World notifications settings (found in code)
- [ ] WLD-13 Paid access: set price, disable, pay (UPI / card / coins) (found in code) (needs external: Razorpay)
- [ ] WLD-14 My membership screen (found in code)
- [ ] WLD-15 World earnings screen (found in code)
- [ ] WLD-16 Share World link, report World, delete World (found in code)
- [ ] WLD-17 Private / deleted World screens (found in code)

### Built improvements (WLD) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] WLD-I01 Join-request inbox for owners: "Requests (n)" badge in World header opening an Approve/Deny sheet (+Approve all); notification deep-links to it (now hidden in ABOUT tab, ~4 taps) (round 3)
- [ ] WLD-I09 Activity rows: "..." button (Mark read, Mute World) and "Mark all read" next to swipe (round 3)
- [ ] WLD-I04 Quick post sheet: sticky "Write something..." bar, focused sheet, icons for photo/poll/event, per-World draft (post now 4-5 taps) (round 9)
- [ ] WLD-I05 One-step event date/time sheet with chips (Tonight 8 pm, Tomorrow, Weekend), local time with zone label. Related to WLD-B03 (round 9)
- [ ] WLD-I06 Cover picker with neon gradient/emoji presets and compressed optional photo (round 9)
- [ ] WLD-I07 Voice room: one-tap "Go live" in World header, labelled "Let speak" chip for raised hands, confirm before End, real names in roster (round 9)
- [ ] WLD-I08 Post long-press menu (Report, Share, Save) with reasons on one sheet and a "Link copied" toast (round 9)
- [ ] WLD-I10 Search: hide dead City/Language filters, add working chips (Category, Joined, Public, Voice live) and 5 recent searches (round 9)
- [ ] WLD-I12 New-owner "Get started" checklist (cover, rules, invite 5 friends, first post) with WhatsApp invite via navigator.share / wa.me (round 9)
- [ ] WLD-I02 Dedupe Worlds home lists (joined worlds out of Trending/Explore, "Joined" chip) and fetch membership status once (4-5 /status calls now) (built before round 1)
- [ ] WLD-I03 Request lifecycle: "Requested - tap to cancel" button and a notice when denied. Same root cause as WLD-B06 / WLD-B07 (built before round 1)

## 12. Vyapora (VYA) (found in code — whole module)

- [ ] VYA-01 Category setup (language, buy/sell/both, presets) (found in code)
- [ ] VYA-02 My categories (show/hide, pin, reorder, reset) (found in code)
- [ ] VYA-03 Browse: search, categories, nearby / newest / lowest price, sub-categories, listing types (found in code)
- [ ] VYA-04 Your area (auto-detect, PIN code, state/district) (found in code) (needs AWS for place name)
- [ ] VYA-05 Open / edit my shop (found in code)
- [ ] VYA-06 Add / edit / pause / sold-out / delete listing with photos (found in code) (needs AWS)
- [ ] VYA-07 Listing page: enquire ("Get best price") → chat, call, save, share (found in code)
- [ ] VYA-08 Folders for saved listings (found in code)
- [ ] VYA-09 Shop page + reviews (found in code)
- [ ] VYA-10 Buyer requests: post a need, quotes, accept / decline, close (found in code)
- [ ] VYA-11 Seller quotes: send, withdraw (found in code)
- [ ] VYA-12 Group buys: start, join, leave, target reached / cancelled (found in code)
- [ ] VYA-13 Seller dashboard: stats, leads, enquiry status (found in code)
- [ ] VYA-14 Suggest a category (found in code)
- [ ] VYA-15 Report / block, safety tips (found in code)
- [ ] VYA-16 Category names in 13 languages (found in code)

### Built improvements (VYA) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] VYA-I01 Enquiry text + listing card posted into the chat, editable pre-filled text (round 10)
- [ ] VYA-I02 Quick-reply chips ('Is it available?', 'Last price?') send an enquiry in 1 tap (now 3) (round 10)
- [ ] VYA-I04 Group buys: 'Near me' filter default and short start form (3 fields, rest under More options) (round 10)
- [ ] VYA-I06 44px tab pills, scroll 'My shop' into view, new-leads dot (round 10)
- [ ] VYA-I08 Search understands Roman/transliterated words and nukta (tamatar, kapde) (round 10)
- [ ] VYA-I10 Share via navigator.share + 'Share to a chat' (round 10)
- [ ] VYA-I11 Cache tab lists 60 s, lazy-load images with shimmer placeholders (round 10)
- [ ] VYA-I12 Autosave sell/need form drafts with Resume banner (round 10)
- [ ] VYA-I03 Post-a-need: pick state/district from list / saved area instead of typing (~7 taps) (built before round 1)
- [ ] VYA-I05 Rename folder in a glass sheet instead of native prompt (built before round 1)
- [ ] VYA-I07 Lead status chips (New/Replied/Closed) with Undo and relative dates; dates on reviews (built before round 1)

## 13. Signal (notifications) (SIG) (found in code — whole module)

- [ ] SIG-01 Notification list grouped Today / This week / Earlier (found in code)
- [ ] SIG-02 Bell with unread count (phone top bar + sidebar) (found in code)
- [ ] SIG-03 Live new notifications (no refresh needed) (found in code)
- [ ] SIG-04 Pull to refresh, load older (found in code)
- [ ] SIG-05 Delete one / clear all (found in code)
- [ ] SIG-06 Approve / decline follow requests inline (found in code)
- [ ] SIG-07 Tap a notification opens the right place (post, chat, world, orbit, calendar, Vyapora…) (found in code)
- [ ] SIG-08 Settings: likes, comments, replies, milestones only, new vibes, Blaze reminder + time, sound (found in code)
- [ ] SIG-09 Phone push notifications + list of devices with push on (found in code) (needs external: Web Push keys)

### Built improvements (SIG) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] SIG-I01 Group repeated alerts into one row ('Aarav, Priya and 13 others followed you'), mark group read together (round 10)
- [ ] SIG-I02 Post/comment alerts land on the post: scroll + glow highlight, comment alerts open comments sheet (round 10)
- [ ] SIG-I03 44px tap targets, swipe left delete / right mark-read, Undo toast on delete/clear (round 10)
- [ ] SIG-I04 Settings as proper bottom sheet (dvh max height, scroll, safe-area, grouped toggles) (round 10)
- [ ] SIG-I05 Filter chips by type + mute this type/person (round 10)
- [ ] SIG-I06 Sticky Today/Yesterday/Earlier headers; Clear all with Undo (round 10)
- [ ] SIG-I07 'X accepted your follow request' notification with Say hi action (round 10)

## 14. Calendar (CAL) (found in code — whole module)

- [ ] CAL-01 Upcoming / Today / All tabs (found in code)
- [ ] CAL-02 Add / edit / delete reminder (birthday, anniversary, other) (found in code)
- [ ] CAL-03 Link a SkrimChat account to a reminder (found in code)
- [ ] CAL-04 Reminder on/off (bell), phone alert on/off (found in code)
- [ ] CAL-05 Wish button → chat with message ready (or message request) (found in code)
- [ ] CAL-06 Festivals & national days, Today's special days banner (found in code)
- [ ] CAL-07 Reminder notification in Signal on the day (found in code)

### Built improvements (CAL) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] CAL-I01 Undo toast on delete and "Saved" toasts: now confirm dialog, no feedback on save/edit (round 3)
- [ ] CAL-I02 Faster add sheet (4-6 taps → ~2): type chips on top, date picker first, link/note under "More", default reminder 1 day before + on the day (round 3)
- [ ] CAL-I08 Bigger tap targets (44 px), text ≥12 px, Wish as primary glowing button, swipe to edit/delete (round 3)
- [ ] CAL-I04 Festival data from a yearly JSON/backend with region filter and a "Remind me" button per festival (round 10)
- [ ] CAL-I05 More reminder options: several offsets (e.g. 7 d + 1 d + on the day), time picker, user's timezone (round 10)
- [ ] CAL-I06 Search/filter on All tab, small month grid with dots, empty state with "Add first reminder" button regardless of festivals (round 10)
- [ ] CAL-I07 Auto-import birthdays of people you chat with (needs birthday-visibility privacy setting) (round 10)
- [ ] CAL-I03 Yearly repeat for birthdays/anniversaries (now one-off date, no repeat field) (built before round 1)

## 15. Veil (private chats) (VEL) (found in code — whole module)

- [ ] VEL-01 Set Veil PIN, unlock, lock (found in code)
- [ ] VEL-02 Decoy PIN (shows empty inbox) (found in code)
- [ ] VEL-03 Fingerprint / face unlock (passkey) (found in code)
- [ ] VEL-04 Invite someone, accept / decline invites, pending / sent lists (found in code)
- [ ] VEL-05 Veil chat: send, self-destruct timer, "after read" messages (found in code)
- [ ] VEL-06 Cloak mode (auto-cloak, cloak new messages, auto-recloak) (found in code)
- [ ] VEL-07 Destroy messages / remove from Veil (found in code)
- [ ] VEL-08 Search, pin, mute Veil chats (found in code)
- [ ] VEL-09 Settings: auto-lock on background, inactivity timer, signal banners, privacy shield (found in code)
- [ ] VEL-10 Panic lock (found in code)
- [ ] VEL-11 Stealth mode (found in code)
- [ ] VEL-12 Clear all Veil data (found in code)
- [ ] VEL-13 Missed Veil messages arrive on open, unread dots (found in code)

### Built improvements (VEL) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] VEL-I04 Visible row menu ("..." + long-press/right-click) for pin/mute/destroy/remove with 5 s Undo on destroy (round 3)
- [ ] VEL-I02 Quick entry: "New secret chat" on locked screen opens invite sheet after unlock; invite link/QR so recipient skips Reveal (round 11)
- [ ] VEL-I03 Visible chat controls: one chip above composer "Disappears: 1h / Cloak on" opening a big sheet; per-chat default timer (round 11)
- [ ] VEL-I06 Smoother invites: close sheet and open the chat on accept; lazy-load pending/sent (4 calls per load today) (round 11)

## 16. Games (GAM) (found in code — whole module)

### Level games (solo, thousands of levels, progress saved)
- [ ] GAM-01 Snake (snake picker, power-ups, mongooses) (found in code)
- [ ] GAM-02 Bubble Shooter (found in code)
- [ ] GAM-03 Lagori (2D / 3D view, keyboard) (found in code)
- [ ] GAM-04 Kancha Strike (found in code)
- [ ] GAM-05 Gilli Danda (found in code)
- [ ] GAM-06 Emoji Guess (found in code)
- [ ] GAM-07 Quiz Battle (found in code)
- [ ] GAM-08 Bluff Quiz (found in code)
- [ ] GAM-09 Truth or Dare (found in code)
- [ ] GAM-10 Word Chain (found in code)
- [ ] GAM-11 Tic Tac Toe (found in code)
- [ ] GAM-12 Snakes & Ladders (found in code)
- [ ] GAM-13 Ludo (found in code)
- [ ] GAM-14 Level map: pages, go-to level, stars, pause, replay, coins earned (found in code)
- [ ] GAM-15 Save and continue a level later (found in code)

### Play with friends (room code)
- [ ] GAM-16 Party rooms (found in code)
- [ ] GAM-17 Same-phone mode (found in code)
- [ ] GAM-18 Online 1v1 matchmaking (found in code)
- [ ] GAM-19 Classic modes (found in code)
- [ ] GAM-20 Leaderboard + my best scores (found in code)
- [ ] GAM-21 Invite friends to a game (found in code)
- [ ] GAM-22 Kabaddi / Mafia (found in code)

### Built improvements (GAM) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] GAM-I03 Honest rewards: result screens show only the server-credited coins with a short rule line and "daily limit reached" (round 3)
- [ ] GAM-I04 One shared pause/leave sheet (Resume, Restart, Quit) for all games incl. Bubble Shooter, plus "Leave match? You will forfeit" confirm in multiplayer (round 3)
- [ ] GAM-I01 Play-now shelf: first game takes ~6 taps and the hub needs scrolling — should now: a "Continue / Quick play / Play with friend" strip, card PLAY skipping intro screens (round 11)
- [ ] GAM-I02 Level map: named cells with star/lock, glowing current level, auto-scroll to it, bottom padding for nav, "Next level" button after a win (round 11)
- [ ] GAM-I05 One-tap online match: "Random online match" asks for Online 1v1 twice; make it one "Find opponent" with Cancel (round 11)
- [ ] GAM-I06 Faster party rooms: start with last settings, big code + WhatsApp share link, one-tap link join, "Ravi left" reason in the room feed (round 11)
- [ ] GAM-I07 Rematch button and live invite states (Sending/Delivered/Accepted/Declined/Expired) (round 11)
- [ ] GAM-I08 Leaderboard: load only the visible tab, Friends / Weekly / All-time chips, pinned "your rank" bar, "Be the first - challenge a friend" empty state (round 11)
- [ ] GAM-I09 Cloud-synced classic best scores with a "New best" glow, merge by max on load (round 11)
- [ ] GAM-I10 Round pauses (Bluff/ToD 3-6 s) become a skippable countdown; memory dare stays until "Got it" (round 11)
- [ ] GAM-I11 Accessible TTT board (real button overlay, 44px, bigger 3D hit radius) (round 11)

## 17. Coins & Payments (COI) (found in code — whole module)

- [ ] COI-01 Coin wallet: balance, earned / spent totals, history (found in code)
- [ ] COI-02 Ways to earn coins (found in code)
- [ ] COI-03 Buy coins (UPI / card) (found in code)
- [ ] COI-04 Pay with coins (worlds, ads) (found in code)
- [ ] COI-05 Payment sheet: success / failed screens (found in code)

### Built improvements (COI) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] COI-I04 Real analytics tiles + 7-day sparkline on dashboard (backend /ad-campaigns/:id/dashboard exists) (round 11)
- [ ] COI-I06 One-tap pause/resume toggle with 5 s Undo toast (round 11)
- [ ] COI-I07 Native 'Sponsored' card in Pulse/Vibes feeds with Hide this ad (round 11)
- [ ] COI-I08 Book writing: 'Next chapter' button, live 312/500 counter, draft autosave (round 11)
- [ ] COI-I09 Reader: loading skeleton, bookmark + resume position, font/sepia switch (round 11)
- [ ] COI-I10 PDF upload: real progress, editable title/author/cover form; show written books on others' pages (round 11)
- [ ] COI-I01 Sticky Back/Continue footer above the bottom nav + step progress line (built before round 1)

## 18. Daily Missions (MIS) (found in code — whole module)

- [ ] MIS-01 Today's missions list (sidebar + profile) (found in code)
- [ ] MIS-02 Claim reward (found in code)
- [ ] MIS-03 Resets daily (found in code)

## 19. Creator Dashboard & Monetization (CRT) (found in code — whole module)

- [ ] CRT-01 Overview tab (views, reach, followers, top content) (found in code)
- [ ] CRT-02 Content tab (post insights, reactions breakdown) (found in code)
- [ ] CRT-03 Audience tab (top fans, top locations) (found in code)
- [ ] CRT-04 Earnings tab (by source, payout history) (found in code)
- [ ] CRT-05 Payout method (UPI) (found in code)
- [ ] CRT-06 Live tab (schedule a live stream) (found in code)
- [ ] CRT-07 Monetization hub (found in code)
- [ ] CRT-08 Tips settings (found in code)
- [ ] CRT-09 Premium content (found in code)
- [ ] CRT-10 Creator subscriptions (found in code)
- [ ] CRT-11 Ticketed events (found in code)

## 20. Promote (ads) (PRO) (found in code — whole module)

- [ ] PRO-01 Eligibility check ("Not eligible yet") (found in code)
- [ ] PRO-02 Create ad: format, creative (my posts or upload), goal (found in code) (needs AWS for upload)
- [ ] PRO-03 Targeting + estimated reach (found in code)
- [ ] PRO-04 Duration, dates, cost with GST (found in code)
- [ ] PRO-05 Pay (UPI / card / coins) → campaign live (found in code) (needs external: Razorpay)
- [ ] PRO-06 Campaign dashboard: pause / resume (found in code)
- [ ] PRO-07 "Sponsored" ads in feeds, ad clicks (found in code)

## 21. Books (BOK) (found in code — whole module)

- [ ] BOK-01 Upload a PDF publication (found in code) (needs AWS)
- [ ] BOK-02 Read a book, bookmark a page (found in code)
- [ ] BOK-03 Write a book on SkrimChat (chapters from posts) (found in code)
- [ ] BOK-04 Someone else's books `/books/:username` (found in code)

## 22. Admin (ADM) (found in code — whole module)

- [ ] ADM-01 Admin dashboard: active users, content flags, reports queue, access denied for non-admins (found in code)

### Built improvements (ADM) — test these too

_Added for run 2: improvement ideas from run 1 that were built in the 11 improvement rounds (Dec 16–18). Test each one like the items above and mark it the same way (`[x]`, `[!]` → finding ID, `[A]`, `[B]` with a reason). The runner does not count these (the 379 total stays the same), so the module and its reviewer must make sure none is left `[ ]`. Full idea text: `qa-archive/2026-12-run1/MASTER_TABLE.md` (grep the ID)._

- [ ] ADM-I02 Report dedupe: second report of same item shows 'You already reported this' (round 11)
- [ ] ADM-I03 Retry-After header and a calm 'retrying in 3s' chip on 429 (round 11)
- [ ] ADM-I05 Lock /metrics with a token; admin 'System health' card from metrics (round 11)
- [ ] ADM-I06 Honest connection state: 'Reconnecting...' banner, grey presence, 8s timeout on chat open with Back/Retry (round 11)
- [ ] ADM-I08 Regional geo names: API returns name_en + name_local, picker searches both (round 11)

## 23. Backend & system (SYS) (found in code — no screen of its own)

- [ ] SYS-01 Health / ready / live / metrics endpoints (found in code)
- [ ] SYS-02 End-to-end encryption keys: device register, key bundles, rotate / replenish, group sender keys (found in code)
- [ ] SYS-03 Offline inbox (store, fetch, acknowledge) (found in code)
- [ ] SYS-04 Media upload links (found in code) (needs AWS)
- [ ] SYS-05 Location lookup: PIN code, states, reverse place name (found in code) (needs AWS for reverse)
- [ ] SYS-06 Content view counting (found in code)
- [ ] SYS-07 Content reports (found in code)
- [ ] SYS-08 Rate limits on every route (found in code)
- [ ] SYS-09 WebSocket: join room, presence, typing, heartbeat, reconnect (found in code)
- [ ] SYS-10 Daily jobs: data retention cleanup, calendar reminders, Blaze reminders (found in code)
- [ ] SYS-11 LiveKit webhook (found in code)

## 24. Combined journeys (JRN)

_Extra combined journeys (from USER_JOURNEYS.md): tracked here as plain bullets with the result in brackets, e.g. `- JRN-03 [!] … → JRN-B02`. They are NOT part of the 379 checklist items._

- JRN-01 [ ] Login screen → accept Terms & Conditions → Pulse home (first screen after sign-in)
- JRN-02 [ ] Profile (`/profile/:username`) → Follow → Message → Connect chat (`/chat/dm-…`)
- JRN-03 [ ] Profile → Follow a private account → Follow request → owner approves in Settings → Privacy → Follow Requests → follower sees their content
- JRN-04 [ ] Profile → Message (not mutual followers) → Message request → recipient accepts in Connect → Requests → chat opens
- JRN-05 [ ] Profile → Call (voice/video) → call screen → hang up → back to chat
- JRN-06 [ ] Profile → Block / Mute / Restrict / Close Friends → effect shows in Pulse, Sparks, Connect
- JRN-07 [ ] Profile → Rate creator (stars) → rating shows on their profile and in their Identity stats
- JRN-08 [ ] Discover → search person → Profile → Follow → their posts appear in Pulse "Following" tab
- JRN-09 [ ] Discover → Suggested creators → Follow → Profile
- JRN-10 [ ] Discover → Vibe (Trending / Rising / From Your People) → Vibes screen (`/vibes?id=`)
- JRN-11 [ ] Discover → Worlds card → Worlds → World page (`/world/:id`)
- JRN-12 [ ] Discover → Vyapora card (phone) → Vyapora (`/vyapora`)
- JRN-13 [ ] Discover → Games → play a game → Leaderboard (`/games/leaderboard`)
- JRN-14 [ ] Pulse post → Share → Send in Connect → pick contact → post card arrives in recipient's chat → tap card → post (`/post/:postId`)
- JRN-15 [ ] Pulse post → Reshare (instant / quote) → appears in Identity → Reposts tab and in followers' feeds
- JRN-16 [ ] Pulse post → Share as Spark → new Spark in Sparks tray
- JRN-17 [ ] Pulse post → Save → Identity → Saved tab
- JRN-18 [ ] Pulse post → Copy link → open link (`/post/:id`) → post pinned at top of Pulse
- JRN-19 [ ] Pulse post → author name → Profile
- JRN-20 [ ] Pulse post → #hashtag → Hashtag screen (`/hashtag/:tag`) → another post
- JRN-21 [ ] Pulse post → tag @person → tagged person gets Signal notification → tap → post; post shows in their Identity → Tagged tab
- JRN-22 [ ] Pulse post → "⋯" menu → Follow / Mute / Block / Report
- JRN-23 [ ] Pulse → Promote post → Promote screen (`/promote`) → pay (Coins / UPI / card) → campaign in Creator dashboard
- JRN-24 [ ] Spark (tray) → viewer → Reply → reply reaches creator → creator's Signal "replied to your Spark" → tap → Spark insights (`/spark/:id?insights=1`)
- JRN-25 [ ] Spark viewer → Send in Connect → contact → Spark card in chat → tap → Spark (`/spark/:sparkId`)
- JRN-26 [ ] Spark viewer → Add to Highlight → shows on Identity highlights and on Profile for visitors
- JRN-27 [ ] Spark viewer → Report → report sheet
- JRN-28 [ ] Spark → Close Friends only → only close friends (set in Profile / Settings) can see it
- JRN-29 [ ] Vibes → Share → Send in Connect → contact → Vibe card in chat
- JRN-30 [ ] Vibes → Reshare → followers' Vibes feed shows "🔁 X reshared"
- JRN-31 [ ] Vibes → creator name → Profile → Follow
- JRN-32 [ ] Vibes → comment / react → creator gets Signal notification → tap → the Vibe
- JRN-33 [ ] Orbit → set up Orbit profile → nearby people → Say Hi (icebreaker) → other person's Signal → tap → Orbit requests (`/orbit?inbox=1`)
- JRN-34 [ ] Orbit → icebreaker accepted → "Your matches" (`/orbit?matches=1`) → Message → reveal → 1:1 chat in Connect
- JRN-35 [ ] Orbit → matched person → Follow (after reveal)
- JRN-36 [ ] Orbit → Report / Block a nearby person → they disappear from both sides
- JRN-37 [ ] Orbit → Love (`/orbit/love`) → date-of-birth check → Identity (if missing) → back to Love
- JRN-38 [ ] Love → like → match → Signal notification → Matches → Chat (`/chat/dm-…`)
- JRN-39 [ ] Love → match → The Experiment → reveal
- JRN-40 [ ] Worlds (`/worlds`) → World page → Join (free) or Request to Join (private) → owner approves → member
- JRN-41 [ ] Worlds → paid World → pay (Coins / UPI / card) → My Membership
- JRN-42 [ ] World → Members tab → member → Profile → Message → Connect chat (DM)
- JRN-43 [ ] World → Members tab → member → Follow
- JRN-44 [ ] World → join request list → requester → Follow
- JRN-45 [ ] World → announcement / event post → members get Signal notification → tap → World page
- JRN-46 [ ] World → Voice room → Start / Join → speakers, raise hand → host ends room for everyone
- JRN-47 [ ] World → Report World
- JRN-48 [ ] Connect → New Chat → search anyone → mutual → chat opens / not mutual → message request
- JRN-49 [ ] Connect → Add contact by username → chat → voice/video call
- JRN-50 [ ] Connect → New group → group chat → group call (collab panel: polls, tasks, reactions)
- JRN-51 [ ] Connect → group → Group Info (`/group/info`) → invite link → other person opens `/join/:token` → joins group
- JRN-52 [ ] Connect → group → Group Info → Announcement / Poll → appears in group chat
- JRN-53 [ ] Connect chat → Game Challenge → opponent accepts → game screen (Tic Tac Toe / Snakes & Ladders / Quiz Battle online, or Snake / Emoji Guess) → result posted back in chat
- JRN-54 [ ] Connect chat → share contact card → recipient taps "View Profile" → Profile
- JRN-55 [ ] Connect chat → share location → recipient taps "Open Map"
- JRN-56 [ ] Connect chat → Vibe Story reply / reaction → arrives as chat message
- JRN-57 [ ] Connect chat → header → peer Profile
- JRN-58 [ ] Connect → Requests tab → accept → chat
- JRN-59 [ ] Veil (`/veil`) → PIN → Invite contact → other person accepts invite → Veil chat on both sides
- JRN-60 [ ] Veil → new message while Veil closed → Veil signal banner → open Veil
- JRN-61 [ ] Veil → Remove from Veil → chat removed on both sides
- JRN-62 [ ] Vyapora listing → Get best price (enquiry) → chat with seller in Connect
- JRN-63 [ ] Vyapora listing → Call seller / Share listing link (`/vyapora?listing=<id>`) → open link → listing
- JRN-64 [ ] Vyapora listing → seller name → Shop (`/vyapora?shop=<userId>`) → reviews
- JRN-65 [ ] Vyapora → post a buyer request → seller sends quote → chat → accept quote
- JRN-66 [ ] Vyapora → group buy → others join → reaches target → Signal notification
- JRN-67 [ ] Vyapora → new enquiry → seller's Signal notification → tap → the chat
- JRN-68 [ ] Signal (notifications) → new follower → Profile
- JRN-69 [ ] Signal → new message → chat (`/chat/:id`)
- JRN-70 [ ] Signal → follow request → approve / decline inline
- JRN-71 [ ] Signal → message request → Connect → Requests tab
- JRN-72 [ ] Signal → game challenge → chat
- JRN-73 [ ] Signal → reaction / comment / mention → the post, Spark or Vibe
- JRN-74 [ ] Signal → World announcement / event / join approved → World page
- JRN-75 [ ] Signal → Orbit icebreaker / match → Orbit requests / matches
- JRN-76 [ ] Signal → Love like / match / experiment → Love screen
- JRN-77 [ ] Signal → Vyapora enquiry / quote / group buy → chat or Vyapora tab
- JRN-78 [ ] Signal → calendar reminder → Social Calendar (`/calendar`)
- JRN-79 [ ] Social Calendar → birthday → Spark Wish → chat opens with wish typed in (or message request)
- JRN-80 [ ] Social Calendar → link a SkrimChat account → their Profile data shows on the reminder
- JRN-81 [ ] Games → finish a game → coins → Coin Wallet (`/wallet`)
- JRN-82 [ ] Games (Snake / Emoji Guess) → score → Leaderboard → player → Profile
- JRN-83 [ ] Coin Wallet → buy coins (UPI / card) → spend in Promote / paid World / Vyapora
- JRN-84 [ ] Identity (`/identity`) → Edit profile → visitor sees the change on Profile
- JRN-85 [ ] Identity → Books (`/books`) → visitor opens `/books/:username`
- JRN-86 [ ] Identity → Share profile / QR → other person scans → Profile
- JRN-87 [ ] Identity → Creator dashboard (`/creator`) → Promote / Monetization (tips, subscriptions, tickets, premium)
- JRN-88 [ ] Identity → Settings → Privacy (Close Friends, Blocked, Keyword filters, Hidden words) → effect in Pulse comments, feeds, Sparks
- JRN-89 [ ] Identity → Settings → Devices & Sessions → remove a device → device stops receiving messages
- JRN-90 [ ] Identity → Settings → Data retention → old content removed later
- JRN-91 [ ] Identity → Settings → Personal details (date of birth) → Orbit age filter and Love unlock
- JRN-92 [ ] Identity → Settings → Online status / Typing indicators off → others stop seeing them in Connect
- JRN-93 [ ] Live stream (`/live`) → viewer requests to join → host approves → guest on stream; chat, polls, reactions
- JRN-94 [ ] Shared link opened while logged out → login → lands on the shared item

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
