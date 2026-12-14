# SkrimChat — QA Report

Environment: local Docker (`docker-compose.local.yml`), frontend http://localhost:8080, backend http://localhost:4000, local test login (no AWS).

## Test run 2026-12-05 — 5 users, 5 timezones

Tested 14:42–15:01 UTC with the multi-user tester, one separate browser per user. Screenshots: `.playwright-mcp/qa-<user>-<step>.png`.

| User | Timezone | Language | Location set | Expected law |
|---|---|---|---|---|
| testuser1 | Asia/Kolkata | en-IN | Mumbai | India DPDP |
| testuser2 | Asia/Kolkata | en-IN | Delhi | India DPDP |
| testuser3 | America/New_York | en-US | New York | US CCPA |
| testuser4 | Europe/London | en-GB | London | UK GDPR |
| testuser5 | Asia/Tokyo | ja-JP | Tokyo | Japan APPI |

**Not testable locally (skipped):** photo/video uploads, voice rooms and calls, payments, push notifications, real email/SMS codes (local login has no password or code). Real foreign IP addresses also can't be tested — all browsers share this PC's Indian internet connection.

## Login & Signup

**Result: PASS for all 5 users** (with 3 issues below).

- Login: typing the username logs in. A first-time "Set up Data Retention" screen appears; Continue closes it.
- Refresh after login: all 5 stay logged in.
- Logout: Identity → "Log Out" → confirm → goes to `/login`, all login data removed from the browser. Opening `/connect` while logged out shows the login screen.
- Log back in + refresh again: all 5 stay logged in.
- Follow everyone: all 20 follows worked (`POST /follows` → 200), buttons changed to "Following ✓", every Identity page shows 4 followers / 4 following after reload, and each user got 4 "started following you" notifications.

Issues:

1. **MEDIUM — Logout doesn't end the login on the server.** After testuser2 logged out, their old login token still worked (`GET /users/me` → 200) and stays valid for 30 days. Logout only clears the browser. Seen with the local test login; not checked with real Cognito.
2. **LOW — `/call-bookmarks` asked for before sign-in.** Every page load, for every user (13–22 times each), gives `401 Unauthorized` because the request is sent with no login. Side effect: saved call bookmarks never load from the server when the app starts. Source: `src/store/callBookmarksStore.ts:93` runs `hydrate()` as soon as the file loads.
3. **LOW — Top-bar numbers change after reload.** "BLAZE RUN" showed 0d for some users on first login and 1d after a reload. "RANK #2/#3" is shown to users with 0 Pulse.

## Time Zones

**Result: PARTIAL.** Message and post times are right for every timezone; the chat date label is wrong.

1:1 messages (opened through Connect → New Chat):

| Message (sent UTC) | Sender sees | Receiver sees | Expected | Arrived in |
|---|---|---|---|---|
| testuser1 → testuser3 (14:46:59) | 08:16 pm (India) | 09:46 AM (New York) | 20:16 IST / 09:46 EST ✅ | ~1.1 s |
| testuser3 → testuser1 (14:47:14) | 09:47 AM | 08:17 pm | ✅ | ~0.5 s |
| testuser4 → testuser5 (14:47:46) | 14:47 (London) | 23:47 (Tokyo) | 14:47 GMT / 23:47 JST ✅ | ~0.6 s |
| testuser5 → testuser4 (14:47:49) | 23:47 | 14:47 | ✅ | ~0.5 s |

- Connect chat list times correct for all 4. After midnight in Tokyo (15:00 UTC), testuser5's list correctly changed to "Yesterday" while London still showed 14:47. ✅
- Pulse text post by testuser1: everyone saw "Just now", then "12m ago". No exact date/time is shown on posts. ✅
- Signal (notifications): "4m ago" under TODAY; after Tokyo midnight testuser5 correctly moved them to THIS WEEK. ✅
- Social Calendar: Christmas "in 2 weeks", New Year "in 3 weeks". ✅

Issues:

1. **MEDIUM — Chat screen always says "Today".** After midnight in Tokyo, testuser5's chat still shows "Today" above messages sent the day before; message bubbles show only a time, never a date. Source: `src/components/MessageList.tsx:73` — "Today" is fixed text. Screenshot: `qa-testuser5-04n-chat-after-midnightJST.png`.
2. **LOW (looks) — Time style depends on the browser language.** India shows `08:16 pm` (small letters), US shows `09:46 AM`, Japan/UK 24-hour.

Other issues found during this test (they belong to Connect / Profile):

3. **HIGH — Profile "Message" button sends messages that never arrive.** testuser1 → `/profile/testuser3` → Message opens `/chat/testuser3` (header just says "Chat"). The message stays "queued" forever and testuser3 gets nothing (`GET /keys/bundle/testuser3` → 404, console "[E2E] Failed to encrypt/send message"). Connect → New Chat works correctly (`/chat/dm-local-testuser1:local-testuser3`). Source: `src/screens/OtherUserProfileScreen.tsx:347` uses the username instead of the real conversation. Screenshot: `qa-testuser1-04b-legacy-sent.png`.
4. **LOW/MEDIUM — Wrong "1 unread" in Connect.** Shown on chats where the last message is your own, and for replies already read while the chat was open.

## Terms & Conditions

**Result: checkboxes and Accept button PASS for all 5; correct country/law only for the 2 India users (FAIL for USA, UK, Japan).**

What all 5 users saw (the same screen for everyone): `IN (<this PC's full IP>)`, "Detected: Mumbai, India", "Digital Personal Data Protection Act, 2023 (DPDP Act)", India tab selected.

- Checkboxes: Accept stays disabled with 0, 1 or 2 ticked, turns on at 3, turns off again if one is unticked. Accept closes the screen and saves the agreement in the browser. ✅
- When the IP lookup is blocked, the backup guess uses only the browser language: US → CCPA ✅, UK → GDPR ✅, Japan → a general "International" text with the **US tab** highlighted ❌ (there is no Japan option).

Issues (first three found 2026-12-05 on the first screen, screenshot `.playwright-mcp/skrimchat-first-screen.png`):

1. **MEDIUM (privacy) — Full IP address shown on screen.** The visitor's full public IPv6 address appears twice: in the top-right chip and inside the "Dynamic Jurisdictional Binding" box. It is also saved in the browser with the agreement. Suggest showing only the region (e.g. "Mumbai, India").
2. **MEDIUM (legal) — Minimum age says 13, but the app has 18+ features.** The checkbox reads "I am at least 13 years of age". Orbit and Love need 18+, and India's DPDP Act 2023 treats anyone under 18 as a child (parental consent needed). Wording and rules need review.
3. **LOW — Backend request fails before sign-in.** `401` for `http://localhost:4000/call-bookmarks` while this screen loads (see Login & Signup issue 2).
4. **HIGH (legal) — Wrong law for users outside India.** The country comes only from the IP address, so anyone on an Indian connection (travelling, VPN, foreign SIM) gets India's law, and a foreign visitor on a foreign IP is not checked against timezone at all. The backup ignores timezone and has no Japan (APPI) option. Source: `src/lib/services/TermsAgreementService.ts`, `src/components/TermsAgreementModal.tsx:56-67`.
5. **MEDIUM (privacy) — IP sent to an outside service on every page load.** `https://ipapi.co/json/` is called on every load, even after the terms were accepted (13–24 times per user in this test); it started refusing (429, too many requests). The backup `https://ip-api.com/json/` failed with 403 every time — its free version doesn't work over https, so it can never help. Source: `TermsAgreementModal.tsx:75-85`.
6. **MEDIUM — Agreement is saved per browser, not per account.** After testuser1 logged out, the next account on that browser was never shown the legal screen. Nothing seems to be saved on the server (from reading the code; not proven end to end).

## Spark

## Pulse

## Orbit

## Worlds

## Connect

## Veil

## Vyapora

## Games

## Settings

## Identity/Profile

## Cross-module journeys

## Icons & Design

## Improvement Ideas

Not bugs — ideas to make SkrimChat feel more modern, simpler and faster (from the `improvement-advisor` agent). Format per idea: Now → Could be → Why better → Effort (Small / Medium / Big).

### Connect (reviewed 2026-12-05, testuser1 + testuser3, phone 390×844 and desktop 1440×900)

Core chat works well (instant delivery, reply/edit/recall, reactions, polls, mood, streak). It feels phone-only and thin around the edges. Measured: new 1:1 chat = 2 taps; reply = hold + tap; new group = 7 taps, then you land on the Requests tab and need 2 more taps to open it. Opening Connect = ~17 API calls (`/users/me` ×3, `/user-stats/me` ×2, `/daily-missions` ×2); opening a chat = ~6 more. Screenshots: `.playwright-mcp/idea-connect-*.png`.

**Top 3 to do first**
1. Fix early-wrapping bubbles + the "Translate" line (a few CSS lines, every chat looks cleaner).
2. Swipe-to-reply, double-tap to react, desktop hover bar + right-click.
3. Search inside a chat (the Group Info "Search" button already exists but does nothing).

#### Feels old or basic

**1. Desktop two-pane layout** — Effort: **Medium**
- Now: at 1440px the chat list stretches across ~1,180px of empty space; opening a chat replaces the list, so you go back to switch chats. (`idea-connect-desktop-01-list.png`, `-02-thread.png`)
- Could be: chat list on the left (~380px), open chat on the right; clicking another chat only swaps the right side, with a glass divider.
- Why better: one click to switch chats; the empty half of the screen becomes useful.
- Where: `ConnectScreen.tsx`, `ChatThreadScreen.tsx` (embedded mode), `App.tsx` routes.

**2. Search inside a chat + search message text from the list** — Effort: **Medium**
- Now: 1:1 "⋮" menu has only Chat Background, Lock Chat, Read Receipts; Group Info's "Search" button has no action; Connect search only matches chat names.
- Could be: "Search in chat" bar with ↑/↓ through neon-highlighted matches; Connect search also matches message text (messages are already saved on the phone, no server work), showing "Test User 3 · …tickets main book…".
- Why better: finding "that address / UPI id / time" is one of the most common chat jobs — today you scroll.
- Where: `ChatHeader.tsx`, `MessageList.tsx`, `ChatThreadScreen.tsx`, `GroupInfoScreen.tsx`, `ConnectScreen.tsx`.

**3. Smart replies that understand Hinglish and Indian languages** — Effort: **Small**
- Now: to "Haan chalo! 7 baje PVR" the suggestions were "Haha same! 😂 / So good! 💯 / I know right! 😭" — English-only and off-topic.
- Could be: detect Hinglish/Indian scripts (existing `detectLanguage`) and offer "Done 👍", "Chalo 🔥", "Kitne baje?"; plan-aware replies when a message has a time or place ("👍 7 baje pakka").
- Why better: most users chat in Hinglish or their own language; fitting replies save typing on cheap keyboards.
- Where: `lib/smartRepliesEngine.ts`, `components/SuggestedReplies.tsx`.

#### Fewer steps

**4. One-screen group creation that opens the group** — Effort: **Small**
- Now: step 2 is a long form (photo, name, description, roles, Private/Public, rules, presets); Create stays off until you type a name; afterwards you land on the Connect list's Requests tab; picked-people chips all say "Test".
- Could be: default name from members ("Test User 3, Test User 4 & you") so Create works at once; only photo + name on step 2 (rest moves to Group Info); open the new group straight away with a small glow intro; chips show first name + start of @username.
- Why better: ~9 taps → 4, and you land where you want to be — talking.
- Where: `GroupCreateFlow.tsx`, `ConnectScreen.tsx` (`onGroupCreated`).

**5. Always-visible filter chips (All / Unread / Groups / folders)** — Effort: **Small**
- Now: chips only appear while the search box is focused, so most people never find folders; "Archived" does nothing.
- Could be: a slim always-visible chip row (All · Unread · Groups · each folder) with unread counts; drop "Archived" or add a real Archive swipe.
- Why better: folders and Unread become one tap instead of a hidden trick.
- Where: `ConnectScreen.tsx`.

**6. Fuller chat "⋮" menu and tappable header** — Effort: **Medium**
- Now: 1:1 menu has 3 items; no View profile, Mute, Shared media, Block or Report inside the chat (Mute/Delete only as list swipes).
- Could be: View profile, Search, Mute (8h / 1 week / always), Media & files, Read receipts, Lock, Block/Report — or tapping the header opens a "Contact info" sheet like Group Info.
- Why better: no leaving the chat for basic actions; 1:1 and groups behave the same.
- Where: `ChatHeader.tsx`, `ChatThreadScreen.tsx`.

#### Missing small features

**7. Swipe-to-reply, double-tap to react (phone); hover bar + right-click (desktop)** — Effort: **Medium**
- Now: reply/react only by holding a message ~0.5 s; on desktop hover and right-click do nothing — you must press-and-hold the mouse.
- Could be: phone — swipe a bubble right, a neon ↩ appears, let go to reply (light vibration); double-tap sends ⚡ or ❤️. Desktop — hover shows a small glass bar (😂 ❤️ ⚡ ↩ ⋯); right-click opens the same menu.
- Why better: reply in one gesture, one-handed; desktop no longer needs guessing.
- Where: `MessageBubble.tsx`, `MessageList.tsx`.

**8. "Jump to latest" pill, no forced scrolling** — Effort: **Small**
- Now: the chat scrolls to the bottom on every change (reactions, edits, poll votes), even while you read older messages; after sending a reply the new bubble was half hidden behind the composer.
- Could be: auto-scroll only when you're already near the bottom, otherwise a neon "↓ 2 new" pill; a "New messages" line above the first unread when opening a chat.
- Why better: reading older messages isn't interrupted, and nothing new is missed.
- Where: `MessageList.tsx` (lines 57–64).

**9. Per-chat drafts** — Effort: **Small**
- Now: half-typed text is lost when you leave a chat.
- Could be: save unsent text per chat on the phone and restore it; the Connect list shows "✏️ Draft: Movie at…" in neon purple.
- Why better: popping out to copy a number no longer wipes your message — matters on slow phones that reload often.
- Where: `ChatInput.tsx`, `ConnectScreen.tsx`.

**10. More reactions; the held message stays visible** — Effort: **Small**
- Now: 7 fixed emoji, no "+"; the whole screen blurs, including the message you're reacting to.
- Could be: keep the held bubble sharp and lifted above the blur; "+" opens the full emoji picker; your last 3 reactions come first.
- Why better: react with any emoji and always see what you're reacting to.
- Where: `ChatThreadScreen.tsx` (action sheet), `EmojiPicker.tsx`.

#### Design

**11. Wider bubbles; quieter "Translate"** — Effort: **Small**
- Now: short messages wrap after 2–3 words even on desktop ("Movie at / 7:30?"); every Hinglish message, even your own, gets an underlined "Translate from Hindi" line that makes bubbles taller.
- Could be: text bubbles up to ~75% of the chat width; never show Translate on your own messages; for others, a small 🈯 next to the time (or in the long-press menu), only when the language differs from yours.
- Why better: cleaner, shorter bubbles — more messages per screen on small phones.
- Where: `MessageBubble.tsx`, `TranslatableText.tsx`.

**12. Roomier phone composer, slimmer top** — Effort: **Small**
- Now: at 390px the composer has 4 round buttons (+, view-once 👁, emoji, mic) plus a floating Mood chip, so the text box wraps after ~3 words; the Mood chip even sits between the "Editing message" banner and the input; the app-wide stats bar stays above every chat; attach-sheet icons mix 3D emoji and line styles.
- Could be: move view-once into "+" (or long-press Send); fold Mood into "+" or a small ring on your avatar; hide the stats bar inside chats; one icon style in the attach sheet.
- Why better: ~40% more typing width and ~40px more message space on small phones.
- Where: `ChatInput.tsx`, `MoodBar.tsx`, `AttachmentPicker.tsx`, `ChatThreadScreen.tsx`.

**13. Slim Vibe Stories ring row; group header shows who's inside** — Effort: **Small**
- Now: the "Live Vibe Stories" area is one tall "Create Your Story" card using ~175px even when nobody has a story; group headers show only the name.
- Could be: a 64px row of round avatars with purple→blue gradient rings (dimmed when seen), your "+" first, hidden when empty; group subtitle "You, Test User 3, Test User 4" or "Test User 3 typing…".
- Why better: 2–3 more chats visible without scrolling; you see who's in a group at a glance.
- Where: `ConnectScreen.tsx` (stories row), `ChatHeader.tsx`.

#### Speed

**14. Show the chat list instantly; cut duplicate calls** — Effort: **Small**
- Now: every visit shows "Loading chats..." until the server answers; ~17 requests on open, several repeated.
- Could be: show the last saved list immediately and refresh in the background; share one request / 30 s cache for stats, missions and profile; start loading the chat screen as soon as a row is pressed.
- Why better: no blank moment, fewer requests on slow or costly mobile data.
- Where: `ConnectScreen.tsx`, `lib/userStatsApi.ts`, `lib/userProfileApi.ts`, `App.tsx`.

**15. Draw only the messages on screen** — Effort: **Medium**
- Now: every message is drawn at once, each with its own animation wrapper (up to 100+ in long chats).
- Could be: draw the last ~40, load older ones on scroll-up; no entry animation for old messages.
- Why better: long chats open and scroll smoothly on cheap Android phones.
- Where: `MessageList.tsx`, `ChatThreadScreen.tsx`.

#### Noticed in passing (possible bugs — not checked in depth)
- After creating a group, the 1:1 "Test User 3" chat disappeared from the Messages list until a page reload (`idea-connect-phone-32-list-with-group.png` vs `-32b-list-reload.png`).
- Group Info "Search" button does nothing; "Archived" filter shows all chats.
- Streak popup: "Started:" blank, "1 days", says "Send today to keep the flow alive" when today is already done, Escape doesn't close it.
- Opening Attach while the emoji/sticker picker is open stacks both sheets.
- On desktop, clicking a chat row's name opens the profile instead of the chat.
- GIF tab says "GIF search isn't available right now" locally (no Giphy key) — consider hiding it when not set up.

## Summary
