# SkrimChat main-app — project memory

> **Full history is in `docs/CLAUDE_FULL_HISTORY.md` — read it only when
> needed** (e.g. the exact reasoning behind a past fix, a phase's full
> verification notes, or an old known gap). Search it with grep instead of
> reading it whole — it is ~420k characters.

## What this is
React 19 + Vite + Zustand + TypeScript frontend for SkrimChat, an
India-focused social super-app: Pulse (feed), Sparks (stories), Vibes
(reels), Connect (1:1 + group chat, calls), Worlds (communities + voice
rooms), Orbit (nearby discovery, Love mode), Veil (hidden chats), Signal
(notifications), Discover, Games, Vyapora (marketplace), Promote (ads),
Social Calendar, Identity (profile/settings).

Design: dark neon glassmorphism — Neon Purple `#B026FF`, Neon Blue
`#00F0FF`, Dark BG `#0A0A0A`.

It talks to ONE real backend: the sibling repo
`../skrimchat-signaling-phase6-production-hardening` ("signaling") — Node/
TypeScript, Postgres, Redis, Cognito JWT auth, WebSocket + REST. That repo
has its own CLAUDE.md.

## Folder structure
- `src/App.tsx` — routes; most screens are `React.lazy` (Auth, Pulse,
  RetentionSetup stay eager). `vite.config.ts` splits vendor chunks
  (react / livekit / motion / icons, and `data-places` — only Promote).
- `src/screens/` — one file per screen (`ChatThreadScreen.tsx`,
  `ConnectScreen.tsx`, `PulseScreen.tsx`, `VibesScreen.tsx`,
  `OrbitScreen.tsx`, `LoveScreen.tsx`, `WorldDetailScreen.tsx`,
  `VyaporaScreen.tsx`, `SignalScreen.tsx`, `IdentityScreen.tsx`, games…).
- `src/components/` — shared UI; sub-folders per feature
  (`calling/`, `orbit/`, `love/`, `vyapora/`, `promote/`, `location/`, `ui/`).
- `src/store/` — Zustand stores (`callStore.ts`, `signalStore.ts`,
  `savedStore.ts`, `voiceRoomStore.ts`, `settingsStore.ts`,
  `retentionStore.ts`, …).
- `src/lib/*Api.ts` — one real REST client per backend area
  (`conversationsApi`, `userProfileApi`, `pulseContentApi`, `orbitApi`,
  `loveApi`, `vyaporaApi`, `worldsApi`, `worldVoiceApi`, `gamesApi`,
  `multiplayerGamesApi`, `promoteApi`, `notificationsApi`, `inboxApi`,
  `calendarApi`, `privacyApi`, `veilInvitesApi`, `geoApi`, …).
- `src/lib/e2e/` — the real end-to-end encryption + calling code (see below).
- `src/lib/streaming/` — live streams, stream chat/polls/tasks (ride
  `callEngine`'s connection via `createCallEngineStreamTransport()`).
- `src/lib/mock/` — leftover mock data/helpers. Many are now thin wrappers
  around real APIs; anything still mock is a known gap, not a source of truth.
- Game engines (pure TS, seeded, testable): `src/lib/bubbleShooter/`,
  `snake/`, `lagori/`, plus per-game folders (`ludo/`, `snl/`, `ttt/`,
  `quiz/`, `bluff/`, `truthdare/`, …).
- Project docs at repo root: `HOW_TO_RUN.md` (automated testing runner),
  `TESTING_RULES.md`, `FEATURE_INVENTORY.md`, `MASTER_TABLE.md`,
  `TEST_QUEUE.md`, `USER_JOURNEYS.md`.

## Architecture — READ BEFORE TOUCHING CALLING / CRYPTO / CHAT CODE

### Talking to the backend
- WS URL: `getSignalingUrl(token)`; HTTP base: `getSignalingHttpUrl()`
  (`src/lib/getSignalingUrl.ts`). Never hardcode or bypass these.
- Auth: send the Cognito **access token** (`useAuthStore.getState().accessToken`)
  as `Authorization: Bearer …` (HTTP) or `?token=` (WS). The backend's
  `requireJwtAuth` checks the access token's `client_id`; the ID token
  fails. This was a repeated bug — don't reintroduce it.
- **Do NOT use `apiClient` / `config.apiBaseUrl`** for new work — that is
  an old, unverified third backend. Every real client in `src/lib/*Api.ts`
  uses `getSignalingHttpUrl()` + access token + a typed `XxxApiError`, and
  has NO silent localStorage fallback. Copy that pattern.
- Expected rejections are returned as discriminated results
  (`{ok:true,…} | {ok:false, reason, message}`). Narrow with
  `if (result.ok === false)` — `!result.ok` does not narrow reliably in
  this codebase.
- Live server pushes (notifications, mood, Veil invites, game challenges,
  multiplayer state, group events) ride `callEngine`'s app-lifetime WS via
  `callEngine.on('unhandledMessage', …)` filtered by `data.type`. Things
  with no push are polled (~20s), "diff-on-fetch".

### Calling (`src/lib/e2e/calling/`)
- `callEngine.ts` / `webrtc.ts` / `groupCall.ts` / `sfuCall.ts` — the real
  call engine: 1:1, mesh group calls, LiveKit SFU (mandatory E2EE via
  LiveKit's KeyProvider fed by our Sender Keys), screen share, raise hand,
  reactions, world voice rooms.
- **`callEngine.ts`'s public API must never change** — `callStore.ts`
  depends on it and `ChatThreadScreen.tsx` depends on `callStore.ts`.
  Adding methods/events is fine; renaming/removing breaks chat.
- `src/store/callStore.ts` — extend additively only; never remove/rename
  fields or actions.
- 1:1 calls use a deterministic per-pair room (`derivePairRoomId`, sorted
  `dm_<a>_<b>`); idle/ringing happens in `GLOBAL_SIGNALING_ROOM`.
  Group calls use `roomId = chatId`. Ad hoc rooms need `inviteeIds`
  (server invite boundary) — group calls pass the real roster.
- Group calls inside a chat render inline via
  `components/calling/GroupCollabCallPanel.tsx` (`collabRoomActive`).
  In group calls use `callEngine.groupMuteMic`/`groupToggleCamera`, not
  `callStore.toggleMute` (that only drives the 1:1 manager).

### Encryption — three implementations, know which is which
1. **`src/lib/e2e/*.ts` (not `crypto/`)** — the REAL one. WebCrypto
   Signal-protocol (X3DH, Double Ratchet, Sender Keys) + media frame
   encryption. Extend this one.
   - `session.ts`: `initiateSession`/`encryptMessage`/`decryptMessage`;
     self-healing (AD + pending X3DH header persisted in IndexedDB, up to
     4 ratchet states per logical session).
   - `chatSend.ts`: `sendEncryptedEnvelopeToPeer` (per-device fan-out),
     `sendEncryptedToGroup` (`group-envelopes`, ≤64 copies),
     `sendChatMessageHeadless` (send without a mounted chat screen).
   - Sends are serialized per session via `sessionSendLock.ts`.
   - Device directory: `deviceDirectory.ts` (`/devices`, `/devices/lookup`).
2. `src/lib/e2e/crypto/*` — older libsodium port, unwired. Leave alone
   (the 32 legacy vitest tests cover it).
3. `src/lib/encryption.ts` — local-AES scheme used only by
   `VeilChatThread.tsx`. Leave alone.

### Chat (`ChatThreadScreen.tsx`)
- `chatId` (route param `/chat/:id`) is the LOCAL identity: message
  history (`skrimchat_messages_<chatId>`), locks, folders, outbox,
  read-receipt overrides. The WS room id is separate:
  - 1:1: `deriveChatPairRoomId(me, peer)` (`src/lib/chatRoomId.ts`,
    `chat_<a>_<b>`), joined with `inviteeIds: [peer]`.
  - Groups: real groups are `gconv-…` (from `/conversations`); room id = chatId.
- Real conversation ids: `dm-<a>:<b>` / `gconv-…`, resolved by
  `lib/mock/mockChatDirectory.ts`'s `getChatById` + `conversationDirectory.ts`
  cache. `peerUserId` must be the real Cognito sub (`signalingUserId`),
  never a username.
- 1:1 messages are E2E encrypted, one copy per device (peer's devices +
  my other devices). **Real groups (`gconv-`) are E2E too**: every group
  send goes through `broadcastEncryptedEnvelope` → `sendGroupInner` →
  `sendEncryptedToGroup`; the message KIND is inside the ciphertext. The
  server refuses plaintext chat types in `gconv-` rooms.
- Offline delivery: encrypted server inbox. On `joined` → `drainInbox`
  (`inboxApi.ts`), ack only copies addressed to THIS device.
- Polls in chat are E2E (`src/lib/e2ePolls.ts`); attachments are
  AES-256-GCM-encrypted per file before S3 upload (`fileEncryption.ts`,
  50MB cap); history sync to own new devices via `historySync.ts`.
- Notices (`type: 'system'`) come from `GET /groups/:id/events` + live
  `group-member-event`.

### Other notable boundaries
- **Orbit** speaks only opaque `publicId`s; a real user id is disclosed
  ONLY by `POST /orbit/requests/:id/reveal` after an accepted request,
  triggered by an explicit user tap (`useOrbit.revealMatch`). Never
  navigate or display a real id before that.
- **Love mode** (`/orbit/love`): 18+ gate, anonymous ids; uploads go to
  `love-media/{public_id}/…`, never the account id.
- **Vyapora** never handles money.
- Media uploads: `src/lib/services/s3Upload.ts` (`uploadToS3`, presigned
  URL from signaling). A failed upload must show an error — never send a
  local `blob:`/`data:` URL to someone else.
- Payments: `SharedPaymentModal.tsx` → `signalingPayments.ts`
  (`/payments/create-order` + `/payments/verify`). Known gap: the generic
  "Pay with Skrim Coins" branch still hits the old third backend unless a
  caller passes `payWithCoins`.
- Location: `src/lib/geoApi.ts` + `components/location/LocationFields.tsx`
  (backend `/geo/*`; coordinates never go to third-party services).
- Game engines are pure TS and fully tested by bot players; tough-level
  budgets (`toughBudgets.ts`) are GENERATED — re-generate them whenever
  engine rules/level design change. **Never show the total number of
  levels to players.**

### Known open gaps (details in the full history)
- Group calls started outside a real group, "Add to Call" mid-call UI, and
  Phase 8 (Passkeys/WebAuthn login, backup codes, QR login — client side)
  are not done.
- No `userId -> display name` endpoint: unknown real users render as a
  placeholder (`Member #<last 6>` + dicebear avatar) — keep that convention.
- Revoking a device is not an instant remote logout.
- True push to closed apps (FCM/APNs) is deferred.

## Conventions and rules (every task)
- **No hardcoded values** — URLs, keys, ids, secrets come from env
  (`VITE_*`, see `.env.example`) / runtime config. No fake numbers, fake
  people, or fake "success" in UI: show an honest empty/error state instead.
- **Preserve existing functionality** — this app is real and in use.
- **Signaling first**: if a feature needs a backend change, build and test
  it in the signaling repo FIRST (route + zod schema + `requireJwtAuth` +
  rate limit + `logAudit` + migration + test), then wire the client.
  Confirm exact request/response shapes by reading the signaling source —
  never assume.
- Before modifying `calling/`, `store/callStore.ts` or any `e2e/` file,
  re-read the Architecture section above.
- New REST client → new `src/lib/xxxApi.ts` following the existing pattern.
- Plain, simple words in UI copy and labels; icon buttons need aria-labels.
- Don't rebuild what exists — grep for an existing component/helper first.
- **Two-account verification**: any cross-user feature (chat, follow,
  requests, calls, games, invites) must be verified with two separate real
  test accounts in separate browser contexts — not one account, not a
  same-connection simulation. If a live check is impossible, say exactly
  what was and wasn't verified.
- Temporary verification tests in the signaling repo: write, run, delete,
  and confirm the permanent suite still passes afterwards.
- Before finishing: `npx tsc --noEmit`, `npm run build`, `npx vitest run`
  all pass. Commit with a clear message after each completed task.
- Testing-only sessions follow `TESTING_RULES.md` (never change app code).

## How to run locally (Docker, no AWS)
From the signaling repo folder:
```
docker compose -f docker-compose.local.yml up --build
```
- App: http://localhost:8080 — Backend: http://localhost:4000.
- Starts Postgres + Redis, migrations, backend (with `LOCAL_TEST_LOGIN=true`)
  and this frontend (built from the folder next to it; override with
  `FRONTEND_DIR=…`). Phone on same Wi-Fi: set
  `SIGNALING_URL=http://<your-ip>:4000`.
- **Test login**: the sign-in screen shows a local test login
  (`src/components/LocalTestLogin.tsx` → backend `POST /dev-auth/login
  {username}`, no password; quick-pick Rajani / Ravi / Priya or any
  username). Test-runner lanes use `testuser1`–`testuser15` (see
  `TESTING_RULES.md`).
- Not available locally: S3 uploads, real Razorpay, push to closed apps.
- LiveKit (World voice, big group calls) runs locally in dev mode (`livekit`
  service in the backend's `docker-compose.local.yml`, key/secret in its
  `.env.livekit.local`). Playwright browsers get a fake camera + mic via
  `playwright-mcp.config.json`.
- Reset all local data: `docker compose -f docker-compose.local.yml down -v`.
- Signaling's test suite uses separate containers:
  `POSTGRES_PORT=5442 REDIS_PORT=6390 docker compose up -d postgres redis`.

## Commands
- `npm install`
- `npm run dev` — dev server (`tsx server.ts`)
- `npx tsc --noEmit` — typecheck
- `npm run build` — full build
- `npx vitest run` — tests (crypto, e2e session/group/inbox, polls,
  history sync, game engines…)

### Skrim Rail live map (rounds 1-8)
- `/rail/map` all trains, `/rail/train/:n/ride` 3D ride, `/rail/station/:c/3d`, `/rail/passing`, `/rail/log`, `/rail/khoj`.
  Pure rules in `src/lib/rail/*`, 3D in `src/lib/rail3d/*` (all shapes built in code; never copy another app's artwork or models).
- Demo trains (SKR01-12, SKD01-20) only exist with `RAIL_DEMO_DATA=true`; anything with `demo: true` must show `RailDemoBadge`.
- Rounds 9-11: `/rail/between`, old-timetable note + "This time is wrong" (`RailOldData.tsx`), web wake-me alarm
  `/rail/train/:n/alarm` (rings only while the page is open with the screen on; screen-off needs the Android app, round 4 of this plan).

## Couples games (rounds 1-3)
- Round 1: Games → "💞 Couples" chip shows `components/couplesGames/CouplesGamesPanel.tsx` (18+ only via
  `amAdult()`): Skrim's own Couples games (`lib/couplesGames/skrimCouplesGames.ts`) and creator games with
  category `couples`. Creators pick Couples and "Players" (`twoPlayer`) in Creator → Games; the rules are
  `COUPLES_CREATOR_RULES`, reviewers must tick `COUPLES_REVIEW_CHECKLIST` before Approve. Same-phone games call
  `SkrimGames.passPhone()`; the player covers the game until the partner taps "I'm ready" (then posts `passed`).
  After `ready` the player posts `start {mode, seat}` (see `public/skrim-games-sdk.js`).
- Round 2: online play (`lib/couplesGames/couplesApi.ts`, `useCouplesSession.ts`, pure `sessionHelpers.ts`). Invite
  from the player's partner button (`PartnerPickerSheet`, 1:1 chats only); invites show at the top of the Couples tab
  and open from Signal at `/games/couples/s/:sessionId`. The player relays the game's `move` messages to the server and
  posts the partner's moves back in seq order (push `couples-move` + polling `?after=`); `start {mode: online, seat}`
  goes only once both are in, then `partner joined/left`.
- Round 3: Skrim's own Couples games at `/games/couples/knowme` and `/games/couples/drawguess`
  (`screens/couples/`), framed by `components/couplesGames/CouplesGameShell.tsx` (18+ gate, one phone or invite,
  online session via `useCouplesSession`, gameRef `skrim:<id>`). Pure rules in `lib/couplesGames/knowme.ts` and
  `drawguess.ts` (tests in `lib/__tests__/couplesStarterGames.test.ts`). Online Draw and Guess: the drawer's phone
  holds the word and decides guesses; strokes are points from 0 to 1, split to fit one move.
- Round 4 (Jan 2027): `/games/couples/truthdare` (the Couples tab's Truth or Dare card; before, it opened Solo
  levels against bots) and `/games/couples/memory` (Memory Match), one phone or online (`skrim:truthdare`,
  `skrim:memory`). Pure rules with both phones' moves in `lib/couplesGames/truthdare.ts` (spinner's phone picks
  the landing and sends it; moves checked) and `memory.ts`. Spicy deck (`SPICY_DECK`) is 60 truths and 60 dares.
- Truth or Dare (Jan 2027): 16 cards from Classic's Spicy deck are in the Couples pack (both bank copies, fingerprint
  -752361474 in engine.test.ts and the server's part50). Classic's Spicy deck now needs an 18+ account (`amAdult`).
  Classic mode has "Your own questions" (`lib/truthdare/ownPrompts.ts`), saved on the phone only under
  `perUserKey('truthdare_own')`, checked for length, links and adult words.
- Truth or Dare levels: the "Tap fast" dare is gone; **Spot the odd one** (`spot`, look-alike pairs in
  `challenges.ts` SPOT_PAIRS) takes its place in both engine copies. Saved levels with an old `taps` dare go
  through `upgradeOldDare` on load. The fingerprint counts dare types, not names, so it stayed -752361474.
- Truth or Dare is one page (Jan 2027): pick a pack once (`truthdare_pack`), then Solo (the level map),
  Together (`TruthOrDareTogetherScreen`, was Classic; `?together=1`, and `?classic=1` / chat challenges still
  open it) or Online (`TodFriends`, `?friends=1`). Together draws from the prompt bank by pack
  (`lib/truthdare/together.ts`), plus the Spicy deck (18+, Together only, `SPICY_DECK`). The Friendly,
  Bollywood and Cricket decks are gone. Own questions and the party best are unchanged.
- Truth or Dare levels per pack (Jan 2027): each solo pack has its own levels, stars and saved game
  (`truthdare/progress.ts` packStore; server ids `truthdare` = Fun + Family, then `truthdare_fun` / `_friends` /
  `_family` / `_couples`). Same difficulty curve, own goals and bots (engine `PACK_SALT`, both copies). Eased
  levels are per pack (`levelFixes.ts` EASED_BY_PACK), from a full 10,000-level sweep of every pack. Score
  submits send `pack`; coins are paid in every pack. Spot: a wrong tap costs 1 s (`SPOT_MISS_COST`), not the dare.
- Truth or Dare Together, 3D wheel (Jan 2027): `components/truthdare/TodWheel.tsx` (3D `lib/truthdare/wheel3d.ts`,
  2D fallback; flick to spin, peg ticks with sound and buzz). The caller picks the landing slice (`wheelSpin.ts`
  spinTarget/sliceAt) so two phones can land together. Scores in `partyScore.ts`: truth +1, dare +2, chicken −1,
  3 dares in a row = Double Dare, first to 10 wins.
- The question pack is picked once on the Truth or Dare page (`truthdare_pack`, now including `spicy` for 18+,
  marked Together only; `together.ts` soloPackOf/packsFor). Together shows it as one line with Change, no grid.
- Truth or Dare rooms (Jan 2027): lobby has `components/truthdare/RoomQuestions.tsx` (write your own for the room,
  `roomQuestions` in partyApi); a dealt written prompt (`game.promptWritten`) shows "Written by a player · Report".

## Sanatana Dharma world (Jan 2027)
- The official World `skrim-sanatana-dharma` comes with `experience: 'dharma'` from the server. Only then does
  `WorldLobby3D` draw the Yuga Yatra temple gate (`onYatra`), and `WorldDetailScreen` opens
  `components/dharma/YugaYatra.tsx` as a full-page layer on `?yatra=1` (back button closes it). No new route or screen.
- Content lives in `src/lib/dharma/` (yugas, stories, Gita verses), written in our own words with the source text named.
  Progress: `lib/dharma/api.ts` (`/dharma/progress`, item ids `story:`, `quiz:`, `gita:`), kept on the phone when offline.
- Category `spirituality` (🪔) added to the category list, the create flow and the interest picker.
- Round 2: `lib/dharma/stories/satya.ts` and `treta.ts` (7 + 11 chapters, three-question quiz each),
  `components/dharma/ChapterReader.tsx` and `StoryScene.tsx` (signs, never faces of deities). Two right answers pass.
- Round 3: `lib/dharma/stories/dvapara.ts` (Krishna and the Mahabharata, 10 chapters, the war told gently) and
  `kali.ts` (Parikshit, the divine name, saints from several traditions, Kalki; 9 chapters).
- Round 4: the Bhagavad Gita. `lib/dharma/gita/data/chNN.ts` (701 verses: Sanskrit from the Unlicense gita/gita data set,
  meanings written for Skrim; chapter 13 counts Arjuna's opening question as verse 1), loaded per chapter.
  `lib/dharma/script.ts` turns Devanagari into IAST by rule. `components/dharma/GitaReader.tsx` + `GitaChariot3D.tsx`
  (scene built in code in `lib/dharma/chariot3d.ts`, no models) with `GitaChariot25D.tsx` as the flat fallback
  (`skrim_gita_3d` remembers the choice). Moving past a verse saves `gita:<ch>.<verse>`.
- Round 5: `lib/dharma/daily.ts` (verse of the day from the IST date, verse card text) and
  `components/dharma/DailyPanel.tsx` (verse of the day, kind streak line from `/dharma/progress` `streak`, satsang card
  that opens the voice room). Members can share a verse as a text post (tag `Gita`) in the World. No coins, no pushes.
- Round 6: `lib/dharma/script.ts` `toScript` shows the Sanskrit in Devanagari, Telugu, Kannada, Tamil (superscript
  numbers) or Roman, by rule; the choice is kept in `skrim_dharma_script` and defaults from the Jyotish language.
  `lib/dharma/i18n.ts` has hi/te/ta/kn drafts of the Yatra's labels, hidden until a code is added to
  `DHARMA_LIVE_LANGUAGES` (reviewers: localStorage `skrim_dharma_preview=1`). Stories and meanings are English only.
- Speaking Krishna round 1 (voice): `lib/dharma/voice.ts` plays a verse with the phone's voices (Hindi voice reads the
  Devanagari, Indian English the meaning), reporting each word (phone word events, or syllable-timed estimate) and
  mouth openness. `voicePrefs.ts` (`skrim_gita_voice`: sanskrit/meaning/rate/lips, defaults all on, 1×).
  `recitation.ts` + `public/dharma/recitation/` is the slot for a real reciter (manifest, `C/V.mp3` + `C/V.json`
  word timings); empty today. `components/dharma/VerseVoice.tsx`: karaoke words in any script, Play verse/chapter
  (screen stays on), speed, switches. `speakingBus.ts` tells the 3D scene who speaks and how open the mouth is.
- Speaking Krishna round 2 (light): `lib/dharma/kuru/` — `sky.ts` (three's Sky shader, low sun behind the chariot,
  turned into the environment map; no HDRI download), `textures.ts` (earth/wood/gold/silk colour, normal and
  roughness maps painted in code), `post.ts` (Best: god rays, bloom, depth of field ready for round 4, grade with
  vignette and grain; Normal: grade only; AgX tone mapping; MSAA target, SMAA on WebGL1). `chariot3d.ts` now takes
  the renderer and tier, with soft sun shadows, armies with elephants, chariots and wind-blown banners, dust.
  `GitaChariot3D.tsx`: tier from screen and `tierFor('gita')`, speed check steps Best→Normal→flat, 30 fps on
  Normal, stops drawing off screen.
- Speaking Krishna round 3 (cast): `public/dharma/models/gita-cast.glb` (~0.5 MB, meshopt) = Krishna, Arjuna and a
  horse, made from nothing by `tools/gita-models/build_cast.py` in Blender (see `public/dharma/models/CREDITS.md`;
  rebuild steps there, then bump `CAST_VERSION`). The file has shapes, bones, pose clips (`krishna_*`, `arjuna_*`,
  `horse_*`) and face shapes (aa, oo, ee, mm, smile, blink), no textures. `kuru/loader.ts` loads it once, keeps it
  in Cache Storage; `kuru/cast.ts` paints materials by name (silk, gold, skin shader with light wrap), places a
  copy on the chariot (stand-ins hidden), `posesFor()` picks poses per verse, `boneOf()` finds bones (three drops
  dots: hand.L → handL, Arjuna's handL_1). `chariot3d.ts` `setCast()`: Krishna turns to Arjuna to teach, reins,
  Gandiva at his feet/in hand/raised, horses snort now and then. WebGL 2 only (three r160 skins only there).
- Speaking Krishna round 4 (performance): `kuru/face.ts` (lips from the voice's mouth value via aa/oo/ee/mm, blinks,
  Krishna's calm smile and a glance at the camera now and then; head starts each frame from rest), `kuru/shots.ts`
  (shot list: wide, over-the-shoulder onto Krishna/Arjuna with depth of field, push-in on 2.47, 4.7, 9.26, 18.66…,
  low hero shot in ch 11, the armies for the conches 1.12–1.19), `kuru/ambience.ts` (wind, far armies, tanpura,
  horse, conches; all synthesised with Web Audio, no files; dips while a verse is read; `ambience` in voice prefs,
  "Sound of the field" chip). `GitaChariot3D.tsx` follows the shot list until dragged, back after 15 s; cuts instead
  of glides with reduced motion. Halo is a camera-facing sprite that grows into the ch 11 radiance.
- Speaking Krishna round 5 (keepsakes): `lib/dharma/mine.ts` (server `/dharma/mine`, `/dharma/verses/:c/:v`,
  `/dharma/reflections/:c`; cached in `skrim_gita_mine`; listening place `skrim_gita_listen`), `lib/dharma/verseCard.ts`
  (4:5 verse picture drawn on a canvas, share sheet or download; no deity image). Gita list: "Listen to a chapter /
  Carry on listening", My verses chips, your line under each chapter. Reader: Keep in My verses, Verse picture,
  your private line on the last verse, `listen` starts chapter play on open. Satsang play is not built yet.
- Gyana Kosha (the World's library, from the owner's "Hindu Knowledge Universe" blueprint): a pillared hall in
  `WorldLobby3D` (`onKosha`, spot `kosha`), opened over the World page as `?kosha=1` (`components/dharma/kosha/
  GyanaKosha.tsx`, lazy). Links into the Yatra use `?yatra=1&at=story:<yuga>.<id> | gita:<c>.<v> | yuga:<id>`
  (`viewFromAt` in YugaYatra); the Yatra home has a library card. Data: `lib/dharma/kosha/data/*.ts`, one file
  per group of volumes, loaded on demand (`index.ts` FILES/VOLUME_FILES); every record is a `KoshaEntry` (id
  `kind.slug`, vol 1–17, short line, body, lenses = scripture/tradition/history/academic/disputed/devotional with
  sources, rel/list links, place at town level only, links to stories/Gita/Jyotish/yuga). `kosha.test.ts` checks
  every id, link, story, verse and map point, so add records and run it. Rules: own words, sources named,
  lists that vary shown as varying, no temple timings/fees, no guru mantras, history kept apart from tradition,
  everything shown as a draft until a scholar reviews it. `time.ts` + `KoshaTimeScale.tsx` draw the kalpa-to-yuga
  explorer (entry `time.scale`). Round 5: `marks.ts` (server `/dharma/kosha`, saved entries and visited temples,
  cached in `skrim_kosha_marks`), `near.ts` (temples near me; location stays on the phone). Divya Desams: the
  Chola country list is partial (23 of 40), still to be checked and completed.
