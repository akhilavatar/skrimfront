# SkrimChat main-app — project memory

## What this is
React 19 + Vite + Zustand frontend for SkrimChat, an India-focused social
super-app (Pulse/feed, Sparks/stories, Vibes/reels, Connect/messaging,
Worlds/communities, Orbit/nearby, Signal/notifications). Dark neon
glassmorphism design (Neon Purple #B026FF, Neon Blue #00F0FF, Dark BG
#0A0A0A). All env values via environment variables — never hardcode.

This repo talks to a SEPARATE backend service, "skrimchat-signaling"
(Node/TypeScript, Postgres, Redis, Cognito JWT auth) — not in this
folder. Some phases below require coordinated changes in both repos;
this file only tracks main-app's side.

## Architecture — READ THIS BEFORE TOUCHING CALLING/CRYPTO CODE

### Calling (`src/lib/e2e/calling/`)
- `callEngine.ts` / `webrtc.ts` / `groupCall.ts` — the REAL, working call
  engine. Already reconciled (see "Completed work" below) to support both
  1:1 calls AND group/mesh calls, host actions (mute/remove/lock), active
  speaker detection, and media frame encryption hooks.
- **`callEngine.ts`'s public API must never change** —
  `src/store/callStore.ts` depends on it, and `ChatThreadScreen.tsx`
  depends on `callStore.ts`. Adding new methods/events is fine; renaming
  or removing existing ones breaks the chat screen.
- `getSignalingUrl()` (`src/lib/getSignalingUrl.ts`) is how the WS URL is
  determined — never bypass it or hardcode a URL.
- `src/store/callStore.ts` — the Zustand store `ChatThreadScreen.tsx`,
  `AudioCallScreen.tsx`, `VideoCallScreen.tsx` all consume. Extend
  additively; never remove/rename existing fields or actions.

### Encryption — THREE separate implementations exist, know which is which
1. `src/lib/e2e/*.ts` (NOT `crypto/` subfolder) — the REAL, current one.
   WebCrypto-based Signal-protocol (X3DH, Double Ratchet, Sender Keys) +
   media frame encryption. **This is what future phases should extend.**
   Wired into 1:1 chat messaging since Phase 3 (`encryptMessage`/
   `decryptMessage` via `session.ts`, real send/receive path in
   `ChatThreadScreen.tsx`) — see that roadmap entry below. Group TEXT
   messages are still plaintext: Sender Keys exist in this library and are
   used for group CALL media (Phase 10) but were never wired to group
   chat TEXT (confirmed at `ChatThreadScreen.tsx`'s own "group E2E still
   out of scope" comment on its send path) — that remains open scope for
   a future phase, not done by anything currently checked off below.
2. `src/lib/e2e/crypto/*` — an OLDER, libsodium-based port from an
   earlier merge. Also unwired. Leave alone unless a phase explicitly
   says to touch it or retire it.
3. `src/lib/encryption.ts` — a simple local-AES-key scheme used only by
   `VeilChatThread.tsx`. Not real E2E key exchange. Leave alone unless a
   phase explicitly says to touch it.

### Streaming (`src/lib/streaming/`)
Stream discovery, chat, reactions, guest-request/co-host UI. Talks to
the signaling repo's stream endpoints/WS messages.

### Known gap — FIXED in Phase 11 (kept here as a record of the original finding)
`streamSignaling.ts`'s `"guest-approved"` handler used to only update
local UI state without calling into `callEngine`'s group-call join
logic, so a promoted guest's media never actually connected. Fixed in
Phase 11 — see that roadmap entry's "1. Guest-approved -> callEngine
fix."

### Known gap — PENDING — "Pay with Skrim Coins" still hits the unverified third backend
`SharedPaymentModal.tsx`'s three real-money methods (UPI/card) were
fixed to go through skrimchat-signaling's real, server-persisted
`POST /payments/create-order` + `POST /payments/verify` pair
(`src/lib/signalingPayments.ts`). The `coins` method (`handlePay`'s
`method === 'coins'` branch) was deliberately left untouched by that
fix and still calls `apiClient.post('/payments/pay-with-coins', ...)`
— the same unverified third backend (`config.apiBaseUrl`) every other
payment path used to hit before the create-order/verify rewiring.
Lower severity than the coin-purchase exploit this backend originally
had (this path SPENDS coins the user already owns rather than
fabricating new real-money credit), but it's still an unverified
dependency sitting in the payment path: no order-scoped, idempotent,
signature-verified confirmation exists for a coin spend the way it now
does for UPI/card. Pending follow-up: build a signaling-side coin-
spend/debit endpoint (same order-scoped, idempotent verification
pattern as the new `/payments/create-order`+`/payments/verify` pair)
before this flow can be trusted in production.

### Known gap — Orbit v1 Phase 1 (fuzzed presence/discovery, server-enforced
### safety mode, real report/block) — FIXED. Anonymous icebreaker chat,
### identity reveal, and Orbit rooms remain fully mock (unchanged, see below)
**UPDATE (Orbit v1 Phase 1 wiring pass, 2026-07-17):** skrimchat-signaling
shipped a real Orbit backend (`src/orbitRegistry.ts`/`orbitService.ts`,
5 tables: `orbit_profiles`/`orbit_presence`/`orbit_safety_flags`/
`orbit_blocks`/`orbit_reports`) and this pass wired main-app's discovery,
safety-mode, report, and block flows to it for real — confirmed by reading
that repo's route/schema/service source directly, not assumed, and verified
against the real running server (see below). Anonymous icebreaker chat,
identity reveal, and Orbit rooms are untouched by this pass and remain
exactly as mock as the original finding below describes (kept verbatim
underneath for history) — this was explicit, instructed scope, not an
oversight.

New `src/lib/orbitApi.ts` (real REST calls, `getSignalingHttpUrl()` +
Cognito ACCESS token — NOT `apiClient`/`config.apiBaseUrl`, the unverified
third backend the original finding below correctly flagged `getOrbitUsersAsync`
as using). `src/hooks/useOrbit.ts` rewritten around it:
- **Profile is now a real prerequisite, not assumed.** `POST`/`GET
  /presence/orbit/profile` 404s "no profile yet" for presence-update/nearby-
  matching otherwise — main-app had no prior concept of "my own Orbit
  profile" (nickname/age/gender never existed anywhere in this app's user
  model). New `OrbitProfileSetupSheet.tsx` (nickname/age/gender/interests/
  bio) gates the rest of `OrbitScreen.tsx` behind `profileStatus === 'missing'`
  the first time `GET /presence/orbit/profile` 404s.
- **Discovery**: `getOrbitUsersAsync`'s mock-fallback try/catch is gone —
  `getOrbitCandidates()` throws on any failure, surfaced via the existing
  `error`/`isLoading` UI states, no more silent fallback to `mockOrbitUsers`
  (that array, and the now-dead `orbitCompat.ts` client-side scorer, were
  deleted — the server's own `compatibilityScore`/`sharedInterests` per
  candidate are consumed directly instead, since real profiles have no
  `reputation` field `orbitCompat.ts`'s formula required, and using the
  server's authoritative score keeps card-order consistent with the
  server's own `ORDER BY compatibilityScore DESC` sort).
- **Distance was never real and still isn't** — the mock's `distanceKm`/
  `bearingDeg` haversine simulation is gone; the server only ever exposes a
  coarse `proximity: "same_area"|"nearby"` (geohash-cell adjacency), by
  design, so no precise distance is fabricated. The pre-existing 1/5/10/25/
  50km radius pills now map onto that coarse signal (`<=5` → same-cell-only,
  larger → the server's full range) rather than a fake precise cutoff.
- **Location handling untouched, as instructed**: `locationPermission.ts`'s
  one-shot `requestCurrentPosition` (no background tracking) is unmodified;
  the only change is that its resulting `coords` are now actually sent to
  `POST /presence/orbit/update` (previously computed then discarded into
  local mock math only). Coordinates live only in-memory (`coords` React
  state) for the current session — never logged, never written to
  localStorage, never sent to any endpoint besides this one.
- **Safety mode**: the client-side `femaleSafetyMode` filter (`useOrbit.ts`'s
  old `visibleUsers` check against the mock array) is gone. Real
  `GET`/`POST /presence/orbit/safety-mode` — the server's own `findNearby`
  SQL WHERE clause enforces it (`$3 != 'women_only' OR gender = 'female'`,
  etc.), confirmed by reading `orbitService.ts` directly and by a live test
  (below) proving an excluded candidate is absent from the response array
  entirely, not just flagged. `OrbitSettingsSheet.tsx`'s "Not functional
  yet... do not rely on it for actual safety decisions" disclaimer is
  removed — confirmed true before removing it, not assumed.
- **Verified badge — real, read-only, confirmed no write path added.**
  `OrbitSettings.isVerified` (the old "Mock verify"/"Unverify (test)"
  toggle) is deleted entirely; `OrbitSettingsSheet.tsx` now shows
  `profile.verified` (server/admin-set, silently stripped by zod if a
  client ever sends it — confirmed in `orbitSchemas.ts`) as plain read-only
  text. `canSendRequest`'s verified-bypass now reads the same real field.
- **Report — real, id-mismatch resolved.** `ReportUserSheet.tsx` (previously
  localStorage-only, keyed by a `username` field Orbit profiles don't have)
  now calls `POST /presence/orbit/report` for real, keyed by `reportedUserId`
  (the real Cognito-`sub`-based Orbit userId) instead of `username`/
  `displayName`. Client reason ids are mapped onto the server's
  `KNOWN_REPORT_REASONS` set for better categorization (the server's
  `reason` field is actually open-format, so this is a quality improvement,
  not a requirement). This same shared sheet's one other, pre-existing
  call site (`OtherUserProfileScreen.tsx`'s general, non-Orbit profile
  report — confirmed to be 100% mock user data, `id: u_${username}`, no
  real backend account) was mechanically updated to pass `user.id` as
  `reportedUserId` so it keeps compiling; that screen's report target was
  never a real account before this pass and still isn't — this pass did
  not change or fix that screen's own mock-data limitation, only kept it
  compiling against the shared component's new, correct-for-Orbit contract.
- **Block — real, Orbit-scoped, confirmed NOT the general social-graph
  list.** New block/unblock UI (a kebab menu on `OrbitUserCard.tsx`, plus a
  "Blocked users" list in `OrbitSettingsSheet.tsx`) calls `POST`/`DELETE
  /presence/orbit/block` — a dedicated `orbit_blocks` table, confirmed
  separate from `mockSocialGraph.ts`'s general, username-keyed block list
  (not reused, per instruction). The server has no `GET` list endpoint for
  blocks (only `POST`/`DELETE`), so `useOrbit.ts` keeps a local
  `orbit_blocked_cache` (nickname/avatar snapshot at block-time) purely so
  the settings sheet can render an unblock list — the actual block
  relationship is 100% server-enforced (`findNearby`'s `NOT EXISTS` clause,
  either direction), confirmed live (below), not this local cache.

**Live-verified against the real running signaling server** (this repo's
own `docker compose up -d postgres redis` with `POSTGRES_PORT=5442
REDIS_PORT=6390`, confirmed the 5 `orbit_*` tables already existed from a
prior migration run), not just schema reading: baseline 260/260 permanent
signaling tests passed first, then a TEMPORARY test file
(`test/tmp-orbit-verification.test.ts`, written, run, deleted — not part of
the permanent suite; confirmed the sibling repo's test directory is back to
its original 11 files and 260/260 afterward) covering, end-to-end against
the real server: profile creation with an attempted `verified: true`
override confirmed silently stripped (`false` in the response); a real
lat/lon presence update confirmed to produce NO raw coordinate anywhere in
the response body or in the persisted `orbit_presence` row (only a derived
geohash cell — two users at the identical real coordinates land in the
same cell, confirming the geohash round-trip is real, not a no-op); real
nearby matching returning a real `compatibilityScore`/`sharedInterests`
pair per candidate with no distance/coordinate field of any kind; a real
`women_only` safety-mode set via `POST`, read back via `GET`, and PROVEN to
remove a male candidate from the results array entirely (not a flag) while
leaving a female candidate visible; a real block confirmed to exclude the
blocked user from BOTH the blocker's AND the blocked user's own results
(mutual, either direction), confirmed reappearance after `DELETE`-unblock,
and confirmed a repeat unblock 404s; and a real, server-persisted report
row (reason-mapped, self-report rejected with 400) confirmed present in
`orbit_reports` by direct SQL read. `npx tsc --noEmit`, `npm run build`,
`npx vitest run` (32/32) all pass in main-app throughout.

Files changed: `src/lib/orbitApi.ts` (new), `src/hooks/useOrbit.ts`
(rewritten), `src/lib/mock/mockOrbit.ts` (trimmed — `getOrbitUsersAsync`/
`updatePresenceAsync`/`OrbitUser`/`mockOrbitUsers` removed; rooms/events/
mood/presence/icebreaker meta untouched, still mock, out of scope),
`src/lib/orbitCompat.ts` (deleted — dead code once real candidates carry
their own server-computed score, see above), `src/components/orbit/
OrbitProfileSetupSheet.tsx` (new), `src/components/orbit/OrbitUserCard.tsx`,
`src/components/orbit/OrbitSettingsSheet.tsx`, `src/components/orbit/
IcebreakerSheet.tsx` (type-import path only, no behavior change — its own
"demo profile, won't reach a real person yet" disclaimer correctly stays,
since icebreaker delivery itself is still mock, unchanged by this pass),
`src/screens/OrbitScreen.tsx`, `src/components/ReportUserSheet.tsx`,
`src/screens/OtherUserProfileScreen.tsx` (one prop rename at its
`ReportUserSheet` call site, described above). No signaling-repo files
changed (temporary test only, deleted).

**Original finding, kept verbatim for history — everything below this line
describes what was true before this pass and remains true for the parts
this pass didn't touch (icebreaker chat/reveal/rooms):**

Confirmed entirely mock end-to-end, both client and signaling side, by
tracing the actual code rather than trusting prior notes (`OrbitScreen.tsx`,
`useOrbit.ts`, `lib/mock/mockOrbit.ts`, `orbitCompat.ts`,
`voiceRoomStore.ts`):
- **Discovery/matching**: real `navigator.geolocation` gets your actual
  device coordinates, and real haversine math is applied — but only to
  project distance from a 100% hardcoded, deterministic mock user pool
  (`mockOrbitUsers`). `getOrbitUsersAsync()` attempts a real backend call
  first but silently falls back to the mock array on failure (`apiClient`
  → `config.apiBaseUrl`, the same unverified third backend flagged
  elsewhere in this file). Female-safety-mode/age/verified filters are
  real client-side filtering logic — applied to a fake pool, so they
  filter nobody real. "Verify" is a button that flips a localStorage flag
  after a fake timeout; no identity check of any kind.
- **Anonymous icebreaker chat**: no messaging channel exists at all.
  "Sending" an icebreaker writes a local request record; "acceptance" is
  a client-side `Math.random() > 0.25` coin flip on a `setTimeout`, never
  reaching another device because there is no other device.
- **Identity reveal**: a real local state transition (`orbit_accepted` in
  localStorage), but it reveals a fake identity and navigates to
  `/chat/<mockUserId>`. That id resolves to no real signaling account
  (`getChatById()` falls through to a generic placeholder, no
  `signalingUserId`), so while the chat screen does open a real WS room
  join, the room has no real peer who can ever join the other side.
- **Orbit rooms** ("Activity Rooms"): fully mock, and NOT the same
  room-join gap other rooms have — they bypass all real room
  infrastructure entirely. `handleJoinRoom` builds a fabricated
  `VoiceRoomData` object and hands it to `voiceRoomStore.ts`, a plain
  Zustand store with zero WebSocket/signaling/`callEngine` reference
  (confirmed by grep). None of the `canJoinRoom`/ad hoc auto-provisioning/
  `call_invites` room-join fixes documented elsewhere in this file apply
  here — Orbit rooms never touch that code path, working or broken.

A UI-honesty stopgap has been applied (persistent "preview/demo mode"
labeling on `OrbitScreen.tsx`/`OrbitUserCard.tsx`/`IcebreakerSheet.tsx`,
plus explicit non-functional disclaimers on the fake verified badge and
safety-mode toggle in `OrbitSettingsSheet.tsx`) so the feature no longer
presents itself as live in the interim — no backend, geolocation, or
messaging logic was touched by that pass.

**Flagged as a larger, safety-sensitive rebuild requiring deliberate
scoping before implementation** — unlike other deferred gaps in this
file, Orbit involves real user location data and stranger-to-stranger
contact with an explicit safety-mode feature, so getting the real backend
design right (location privacy, genuine anonymity until reveal, safety
filtering that actually works) matters more than usual speed. Recommend a
dedicated scoping session before any build work begins, covering: real
location storage with privacy controls, a genuine anonymous-messaging
mechanism with a real reveal event, and real Orbit-specific room
infrastructure (or reuse of the existing room system with an
Orbit-specific room type).

### Known gap — PENDING — Worlds (public/private worlds, voice rooms,
### announcement channels, roles/permissions, wiki, events/RSVP) has
### ZERO real backend anywhere
Confirmed entirely mock end-to-end, both client and signaling side. This
is more foundational than a missing feature: no `worlds`/`world_members`
table (or equivalent) exists in skrimchat-signaling at all, so there is
no persistent "World" entity anywhere in the stack — every World a user
sees, joins, creates, or deletes exists only as local browser state.
- **World creation** never attempts a backend call at all — a "new
  world" is pure local mock state from the moment it's created.
- **Voice rooms** are confirmed identical to Orbit's fully-disconnected
  mock system — same `voiceRoomStore.ts` Zustand store with zero
  WebSocket/signaling/`callEngine` reference, not the real room
  infrastructure `canJoinRoom`/ad hoc auto-provisioning/`call_invites`
  fixes elsewhere in this file apply to.
- **Roles/permissions** can only ever show "admin" on the creator's own
  device, since there's no shared backend to agree on membership or role
  across devices — every other device has no way to learn who created a
  world or what role anyone holds.
- **World wiki** and **events/RSVP** are unwired local/mock state — no
  persistence beyond the creating device, no real attendee list.

(The `deleteWorld()` fix earlier in this file — clearing
`world_posts_<id>` and world-tagged voice-room state on delete — closed a
local-mock-model correctness gap, i.e. made the app internally consistent
with itself. It does not change any of the above: it operated entirely
within the same zero-backend mock model this section describes.)

**Largest deferred gap found this session.** Building it for real needs,
at minimum: a real `worlds`/`world_members` schema (owner, members,
roles) in skrimchat-signaling; real public/private access control
enforced server-side, not just client-side filtering; a real
world-scoped room type wired to the EXISTING `canJoinRoom`/room
infrastructure (this part can reuse what's already built and tested
elsewhere in this file, unlike Orbit, which may need separate room
infra of its own); and real persistence for wiki/events/RSVP. Recommend
a dedicated scoping session before any build work begins, same posture
as Orbit and group calling above, given the size of this gap.

## ⚠️ PRE-DEPLOY VERIFICATION REQUIRED — Group/ad hoc call room joins

**UPDATE (call_invites / inviteeIds wiring pass, this section's original
concern is now partially addressed, not still fully open as written
below):** the signaling repo (confirmed by reading
`../skrimchat-signaling-phase6-production-hardening/src/services/
authorizationService.ts` directly, sibling dir readable from this
sandbox) has since shipped exactly the auto-provisioning fix this
section originally suggested (`options.allowAdHocProvision`,
`provisionAdHocCallRoom`) — a missing `rooms` row for an ad hoc call
join is now auto-created rather than unconditionally rejected. A LATER
fix (P1.1e) on top of that then added a real membership boundary: any
non-creator joiner to that auto-provisioned room now needs an active
`call_invites` row, created only via the join message's optional
`inviteeIds` field, consumed only on the room's creator's own
provisioning join. main-app's `callEngine.ts`/`callStore.ts` now send
`inviteeIds`:
  - **Group calls** (`joinGroupCall`, roomId = chatId, per Phase 11.5):
    wired end-to-end — `startGroupCall`'s new optional 5th param flows
    through to the join message. BUT no call site in this app today
    (`ChatThreadScreen.tsx`'s onVoiceCall/onVideoCall) has a real member
    roster with real signaling userIds to pass — `resolvedChat`
    (mockChatDirectory) only carries displayName/avatar/isGroup/username,
    and `GroupInfoScreen.tsx`'s member list is separate, differently-keyed
    mock data this screen never reads. Left as `[]`, flagged rather than
    invented. **Practical effect: a group call started from this screen
    today only admits whichever member's tap wins the room's
    auto-provisioning race — every other member's join is still
    rejected**, same failure mode this section originally described, just
    now for a different underlying reason (missing invite, not missing
    room).
    **UPDATE — FIXED (real group-membership backend).** Superseded by a
    real backend: skrimchat-signaling shipped `group_chats`/
    `group_chat_members` (`src/groupChatRegistry.ts`,
    `src/services/groupChatService.ts` — `POST /group-chats`, `GET`/
    `POST`/`DELETE /group-chats/:chatId/members`, confirmed by reading
    both directly, plus that repo's own `test/part11-group-chats.test.ts`
    and `test/part10-group-chat-delivery.test.ts`). main-app now consumes
    it via new `src/lib/groupChatMembership.ts`: `ChatThreadScreen.tsx`'s
    `startGroupCallWithRealInvitees` (used by `onVoiceCall`/`onVideoCall`
    for a group chat) fetches the real roster with `fetchGroupMembers(
    chatId)` and passes `inviteeIds` = every roster `userId` except the
    caller — the real member roster this section always said was missing.
    A `not_found` roster fetch (an old, pre-this-feature mock-only group —
    see `mockChatDirectory.ts`'s `group_<timestamp>` local-only groups)
    now fails CLEARLY via `callStore.ts`'s new `setCallError` +
    the existing `CallErrorBanner`, instead of silently starting a call
    only the local tapper could join; any other roster-fetch failure
    (network/rate-limit/transient) still degrades to the pre-existing
    best-effort `inviteeIds: []` behavior rather than blocking the call
    outright. Verified end-to-end against the real running server (this
    repo's own docker-compose postgres/redis) with a temporary test
    (created, run, deleted — permanent suite unaffected, 260/260 before
    and after): 3 real accounts (creator + 2 added via `POST
    /group-chats/:chatId/members`), roster-derived `inviteeIds` used on a
    real ad hoc call room join, both invited members joined successfully,
    and a real account never added to the group was still correctly
    rejected `UNAUTHORIZED` — confirming the roster is what's actually
    gating access, not a coincidentally-open room.

    Same fix also closes the message-ATTRIBUTION gap group chat always
    had (a bare `data.userId`, no name/avatar/role — `MessageBubble.tsx`
    rendered every group message with the generic `sender: 'them'`
    placeholder, no avatar/name block at all, since that block is gated
    on `message.senderAvatar`/`senderName` being present, which nothing
    ever set for group messages). `ChatThreadScreen.tsx`'s
    `live-chat-message`/`live-chat-attachment` group-plaintext receive
    branches now call `groupChatMembership.ts`'s
    `resolveGroupSenderDisplay(chatId, userId)` and attach a new
    `senderId` field plus `senderName`/`senderAvatar`/`senderColor`/
    `senderIsAdmin` to each incoming message. `senderIsAdmin` is always
    real once the chat's roster has loaded (a background, non-blocking
    prefetch on chat open — `fetchGroupMembers` is never awaited before
    rendering). **HONEST GAP, investigated not assumed**: there is no
    `userId -> display name` endpoint anywhere in skrimchat-signaling —
    confirmed by re-reading `userResolveRegistry.ts` directly: `GET
    /users/resolve` is username->sub ONLY, and its own doc comment states
    the response deliberately never carries anything else back. So
    `resolveGroupSenderDisplay` can only produce a REAL name for a member
    this device has separately resolved via "Add Contact by Username"
    (`contactResolution.ts`'s forward map, inverted locally) — every other
    real member renders with a deterministic placeholder (`Member
    #<last 6 chars of userId>` + a dicebear avatar seeded by their real
    userId, never an invented name) and `resolved: false`. Both the
    roster prefetch resolving and a later contact resolution (this
    device adding that member by username afterwards) fire
    `GROUP_ROSTER_CHANGED_EVENT`/`contactResolution.ts`'s existing
    `RESOLVED_CONTACTS_CHANGED_EVENT`, which `ChatThreadScreen.tsx`
    subscribes to and uses to upgrade any already-rendered placeholder in
    place — never blocks rendering on a slow lookup (an explicit
    requirement for this fix), and updates instead of staying stuck once
    better data exists. Also fixed a real, previously-undocumented bug
    found while wiring this in: `MessageList.tsx`'s consecutive-message
    grouping (`isConsecutiveTop`/`isConsecutiveBottom`) compared only
    `message.sender` (`'me'|'them'`) — two DIFFERENT real group members
    sending back-to-back messages were visually merged as if from one
    sender (second message's avatar/name hidden). Now also compares the
    new `senderId` field; 1:1 messages never set it, so this is a no-op
    there.

    **Group creation** (`GroupCreateFlow.tsx`) now calls
    `createGroupChatOnBackend` (`POST /group-chats`) BEFORE handing off
    to `onGroupCreated`, using the exact `group_<timestamp>` id shape
    `ConnectScreen.tsx` used to generate AFTER the fact — generated
    up-front here instead and threaded through `onGroupCreated`'s `id`
    field so the SAME id is the real backend group, the `/chat/:id` route
    id, and the group-call room id, all at once. A failed create (no
    signaling config, network down, rate-limited) shows a clear inline
    error and stays on step 2 — it does NOT silently fall back to a
    mock-only group the way every group created before this fix is.
    **HONEST GAP**: `GroupCreateFlow.tsx`'s step-1 contact picker
    (`MOCK_CONTACTS`) has no real `signalingUserId` for any entry at all
    — unlike "Add Contact by Username," it was never wired to
    `contactResolution.ts`. So a newly-created real backend group ends up
    with ONLY the creator as a real member; the selected contacts shown
    in the success screen remain local `membersWithRoles` display
    metadata only, same as before this fix. Old groups created before
    this fix (no real backend counterpart at all) are NOT migrated or
    backfilled — per this fix's own scope, they now fail clearly (the
    `not_found` case above) the next time group calling or attribution
    touches them, rather than being silently patched into looking real.
    `DELETE /group-chats/:chatId/members/:userId` (leave/remove) is NOT
    wired to any UI in this pass — `GroupInfoScreen.tsx`'s member list is
    still separate, differently-keyed mock data this fix did not touch;
    out of scope (this fix's brief was group calling + message
    attribution + group creation, not membership management UI).

    Files changed: `src/lib/groupChatMembership.ts` (new), `src/types.ts`,
    `src/components/MessageList.tsx`, `src/store/callStore.ts`,
    `src/screens/ChatThreadScreen.tsx`, `src/components/GroupCreateFlow.tsx`.
    `npx tsc --noEmit`, `npm run build`, `npx vitest run` (32/32) all pass.
  - **1:1 calls** (`call`) — **FIXED (GAP1)**, superseding the original
    finding below. `callEngine.ts` now derives a deterministic, symmetric
    per-pair room id (`derivePairRoomId`, sorted `dm_<a>_<b>` from the two
    real signaling userIds — NOT chatId, which was investigated and found
    unsafe to reuse: it's a per-account/mock convention in
    `mockChatDirectory.ts` with no guarantee both sides resolve the same
    string for the same conversation). `call()` still sends the INITIAL
    offer over whatever room is already joined (GLOBAL_SIGNALING_ROOM,
    ensured first) — unavoidable, since relayToRoomMember (confirmed
    directly in skrimchat-signaling's `roomState.ts`) requires the target
    to already be a member of the exact room a message relays through, no
    exception — then immediately switches to the private pair room with
    `inviteeIds: [targetUserId]` for everything after. The callee performs
    the matching switch the moment its `handleSignal`'s `"offer"` case
    fires (before the user even taps accept/decline), deriving the
    identical room id itself from the server-attached `senderId` — no
    roomId needs to travel over the wire at all. Both sides rejoin
    `GLOBAL_SIGNALING_ROOM` once the call ends, centralized on
    `CallManager`'s `onCallStateChange('idle')` (fires from every teardown
    path — local hangup/decline, remote hangup/decline, an ICE failure, or
    a getUserMedia failure — not just the two public `hangup()`/`decline()`
    methods) so no path can strand the connection in the private room and
    make it unreachable for the next incoming call.
    **Honest, flagged residual risk, not fully eliminated**: because a
    connection can only have ONE "current room" for outbound relay at a
    time (joining a new room overwrites, doesn't stack — confirmed against
    signaling's `clients` map), there's a narrow window right at the
    caller's handoff from global to the pair room where an ICE candidate
    fired before the callee's own join has landed server-side would be
    silently dropped (no retry/queue exists server-side). Bounded by
    ordinary signaling round-trip time and self-healing in practice
    (trickle-ICE tolerates losing a few candidates as long as one usable
    pair still gets through) — the same class of small, accepted timing
    window this file already documents elsewhere (e.g. this same engine's
    150ms join-then-proceed pattern, Phase 6's deliberately uncached device
    lookups) — but genuinely untestable without a live signaling deployment
    and real network conditions (none reachable from this sandbox); verify
    before fully trusting it. `npx tsc --noEmit`, `npm run build`, and
    `npx vitest run` (32/32) all pass. GLOBAL_SIGNALING_ROOM was NOT
    removed — confirmed (grepped every call site) it's used for nothing
    else in this app besides call routing/reachability (chat messaging is
    a separate per-chatId WS connection; presence is a separate REST-based
    system per Phase 9's own finding), so keeping it as the idle/ring room
    doesn't conflict with anything.

    Original finding, left for history — the mismatch it describes is what
    the fix above addresses:
    passes `inviteeIds: [targetUserId]`, but this
    is honestly close to a no-op in a real deployment — 1:1 calls share
    ONE global room ("skrimchat-app") joined by EVERY user at
    `connect()`/login time, before any call target is known; `call()`'s
    own (conditional, rarely-taken) joinRoom call is essentially never
    the room's actual creator join in practice. The `connect()`-time join
    that actually matters has no invitee to attach. **This is a genuine
    unresolved architecture mismatch** between main-app's shared-global-
    room 1:1 design and signaling's new per-room invite boundary — fixing
    it for real needs either a signaling-side exemption for this
    well-known shared room id, or moving 1:1 calls to per-pair ad hoc
    rooms the way group calls already use per-chatId rooms. Not built —
    flagged per this file's own "stop and report a mismatch" convention.
  - **Guest-approved / LiveStreamScreen** (`joinGroupCall` calls in
    `streamSignaling.ts`/`LiveStreamScreen.tsx`): unaffected — these join
    real `POST /streams` rooms, which the P1.1e fix explicitly does NOT
    touch (scoped to `room_type === AD_HOC_CALL_ROOM_TYPE` only).
  - **"Add to Call" mid-call UI** (`VideoCallScreen.tsx`/
    `AudioCallScreen.tsx`): confirmed still purely cosmetic —
    `store.addContact()` only appends to local `addedContacts` state, no
    `callEngine`/signaling call at all. Unrelated to and unaffected by
    this fix; flagged as its own separate pre-existing gap (a real
    mid-call invite feature does not exist anywhere in this app).

Verified: `npx tsc --noEmit`, `npm run build`, `npx vitest run` (32/32)
all pass. **Genuinely untestable without a live signaling deployment**
(none reachable from this sandbox) — same honest split as every other
networked phase in this file: wire shape (`inviteeIds`, matching the
server's exact field name/regex/size cap) verified structurally against
the signaling repo's actual schema, never round-tripped live.

**UPDATE (add-contact-by-username fix)**: GAP1's fix above gave 1:1 calls
a working per-pair room mechanism, but every mock contact in this app
still had no real signaling `sub` to put in that room with — `contact.id`
at the `callEngine.call()` call site was always a mock chatId/username
string, never a real account. Closed via a new, minimal flow: signaling's
existing `GET /users/resolve?username=...` (`requireJwtAuth`, confirmed
by reading `userResolveRegistry.ts`/`userResolveSchemas.ts` directly —
same access-token convention as every other HTTP call in this app) is now
called from a new "Add Contact by Username" entry point
(`ConnectScreen.tsx`'s create-menu sheet ->
`AddContactByUsernameSheet.tsx`). The resolved `username -> sub` mapping
persists in localStorage (`src/lib/contactResolution.ts`, mirrors
`chatFolders.ts`'s storage-plus-window-event pattern) and is merged into
`mockChatDirectory.ts`'s `getChatById()`/`getChatByIdAsync()` by username,
via a new, additive `signalingUserId?: string` field on `MockChatEntry`
and on `callStore.ts`'s `CallContact`. `ChatThreadScreen.tsx`'s
`onVoiceCall`/`onVideoCall` now pass `resolvedChat.signalingUserId`
through instead of `chatId`; `startCall` (`callStore.ts`) now requires it
for any non-incoming 1:1 call — a contact with no resolved
`signalingUserId` (i.e. every pre-existing mock contact that was never
added this way) fails immediately with a clear `callError` instead of
silently dialing a meaningless mock id. Deliberately does NOT touch group
calling — `startGroupCall`'s own missing-real-roster gap (documented
above, under "Group calls") is unrelated, separately-scoped work, per
this fix's own instructions. Deliberately did not lowercase the typed
username before sending it to the server or using it as the storage key —
Cognito usernames may be case-sensitive depending on pool config, and the
UI asks for the "exact username".
Files changed: `src/lib/contactResolution.ts` (new),
`src/components/AddContactByUsernameSheet.tsx` (new),
`src/lib/mock/mockChatDirectory.ts`, `src/store/callStore.ts`,
`src/screens/ChatThreadScreen.tsx`, `src/screens/ConnectScreen.tsx`.
Verified: `npx tsc --noEmit`, `npm run build`, `npx vitest run` (32/32)
all pass. **Untested against a live signaling deployment** (none
reachable from this sandbox) — the endpoint's request/response shape
(`GET /users/resolve?username=`, `{ success, sub }` / `{ success: false,
error }`) was verified structurally against the signaling repo's actual
route/schema source, not round-tripped live; the per-pair room connect
itself relies entirely on GAP1's already-shipped, still-unverified-live
fix above.

Original finding below, left for history — its core question (does an ad
hoc room join succeed at all) is superseded by the above, but the
underlying "verify against a real deployment before trusting this in
production" advice still stands, now scoped to the invite boundary
instead of basic room existence:

canJoinRoom (signaling repo) unconditionally requires a pre-existing
"rooms" database row, created ONLY via POST /streams. main-app's
callEngine.ts joins ad hoc rooms (the global 1:1/group room, and any
GroupCallGrid/GroupCollabCallPanel room keyed by chatId) WITHOUT ever
calling POST /streams first. As checked out in source, this join
should be rejected.

An earlier live smoke test (Phase 6) appeared to show cross-device
message fan-out working, which would require a successful join — but
this could not be reconciled with the source code by a fresh
investigation (no seed/init mechanism creates a "rooms" row anywhere
in this repo). Possible explanations: a manually-inserted DB row in
that deployment, different/older code running at the time, or an
uncaptured POST /streams step in the test itself. Unresolved.

## Completed work
- [x] App reconciliation — merged E1-E4 crypto, streaming module, and
      calling folder (group calls, host actions, active speaker, media
      encryption hooks) into this real repo. Verified: `getSignalingUrl()`
      intact, `ChatThreadScreen.tsx` unchanged, `npm run build` and
      `npx vitest run` both pass.

## Roadmap — main-app phases (check off as completed)
- [x] Phase 3 — Chat E2EE wiring. **Retroactively marked done**: this
      checkbox was left unchecked even though every later phase (4e, 5,
      6, 7, 9, 10, 11) already built on top of this working session —
      confirmed directly against the code during Phase 12 research rather
      than assumed. `initiateSession()`/`encryptMessage()`/
      `decryptMessage()` (`src/lib/e2e/session.ts`) are wired into
      `ChatThreadScreen.tsx`'s real 1:1 send/receive path; sends are
      serialized per-session via `withSessionLock` (`sessionSendLock.ts`);
      every incoming `live-chat-message`/`message-recall`/`message-edit`/
      `view-once-opened` envelope is decrypted with `decryptMessage`
      before being applied to local state. Group chat TEXT is NOT part of
      this — still plaintext, see the Encryption architecture section
      above. The guest-approved → callEngine gap originally scoped to
      this phase was fixed later, as part of Phase 11 instead (see that
      entry) — not duplicated here.
- [x] Phase 4a — Message recall & edit history. Retroactively marked
      done, same basis as Phase 3. Recall sends a `message-recall`
      envelope over the same encrypted per-room relay as text, clearing
      `text` (and, since Phase 5/6, attachment fields). Edit sends a
      `message-edit` envelope AND appends the message's prior text +
      timestamp to a real `editHistory` array on the message before
      applying the new text (not a silent overwrite) — both directions
      verified directly in `ChatThreadScreen.tsx`.
- [x] Phase 4b — One-time messages, secret vault, lock individual chats.
      Retroactively marked done. View-once: `viewOnce`/`viewOnceOpened`
      fields flow through the same encrypted envelope as regular text;
      opening one sends `view-once-opened`, which (since Phase 6)
      distinguishes the peer opening it from one of this account's own
      other devices opening it. Secret vault + per-chat lock:
      `src/lib/chatLock.ts` (single PBKDF2-hashed vault PIN gates every
      chat listed in `LOCKED_CHATS_KEY`; unlock state is deliberately
      session-only, never persisted — reloading re-locks everything) +
      `VaultPinGate.tsx` (shared setup/verify UI for both the vault and
      per-chat lock). Explicitly a UI-level access control layered on top
      of Phase 3's already-decrypted message state — `chatLock.ts` never
      imports from `e2e/*` and never touches real key material in
      `keyStorage.ts`, by design (see that file's own doc comment).
- [x] Phase 4c — Folder chats. Retroactively marked done.
      `src/lib/chatFolders.ts` (localStorage-backed folder list +
      chatId→folder assignment, mirrors `chatLock.ts`'s storage pattern)
      + `FolderPickerSheet.tsx`. Pure client-side organizational
      metadata — never sent over the signaling WS (`ChatThreadScreen`
      only ever sends `join`/`live-chat-message`/`message-recall`/
      `message-edit`/`view-once-opened`, none of which carry folder
      data), no `e2e/*` dependency.
- [x] Phase 4d — Scheduled/delayed send, offline queue. Retroactively
      marked done. `src/lib/messageOutbox.ts` persists two queue kinds as
      plain localStorage records — `offline` (composed while
      disconnected, flushed in original order on reconnect) and
      `scheduled` (composed now, fires at a future time) — deliberately
      unencrypted at rest, since the actual `encryptMessage`/`ws.send()`
      only happens in `ChatThreadScreen.tsx` at real flush/fire time,
      against whatever the Double Ratchet state is THEN, serialized via
      `sessionSendLock.ts`.
- [x] Phase 4e — Read-receipt controls: a real "message-read" signal
      (`src/lib/e2e/session.ts` encryptMessage, same per-room WS relay as
      view-once-opened/message-recall/message-edit), global default
      (`settingsStore.ts`) + per-chat override (`readReceiptSettings.ts`),
      reciprocal privacy (off = neither send nor apply received receipts).
      **CORRECTION (found by the signaling repo, 2026-07-15): "no signaling
      repo change needed" was WRONG — "message-read" was never added to
      that server's `messageSchemas.ts`/`KNOWN_MESSAGE_TYPES`, so every
      read receipt this app ever sent was rejected outright
      (`VALIDATION_ERROR`/unsupported type), confirmed live-broken before
      the fix. Now fixed signaling-side (see that repo's CLAUDE.md, "Fix:
      live-chat-attachment + message-read..." section) — no change needed
      HERE in main-app, since this app's wire format was already exactly
      what the fixed schema now accepts; the gap was entirely on the
      receiving end. The reciprocal-privacy toggle above was never affected
      by this — it's fully client-side by design (the server never sees
      the decrypted payload to gate anything itself).**
      Screenshot detection: NOT implemented — not achievable in this plain
      web app (no Capacitor/Electron/native wrapper, no manifest; iOS/
      Android never expose OS screenshot events to web content). The two
      pre-existing UI references (`OrbitScreen.tsx`, `VeilChatThread.tsx`)
      are self-labeled mocks, not real detection. Skipped rather than
      faked — only revisit if a native wrapper is added to this app.
- [x] Phase 5 — Secure file sharing: attachments (photo/video/file/voice)
      previously uploaded to S3 as PLAINTEXT via `uploadToS3` and were
      never actually transmitted to the peer at all (no WS send existed).
      Now: each file gets a fresh random AES-256-GCM key
      (`src/lib/e2e/fileEncryption.ts`), encrypted client-side BEFORE
      `uploadToS3` (so S3/CDN only ever stores ciphertext, generic
      `application/octet-stream` content-type — real mimeType travels
      encrypted), then that key+IV+CDN-pointer+metadata is wrapped through
      the SAME 1:1 Double Ratchet session as text (`encryptMessage`,
      `withSessionLock`-serialized) and sent as a new `"live-chat-attachment"`
      WS type over the existing per-room relay.
      **CORRECTION (found by the signaling repo, 2026-07-15): "no signaling
      repo change (same proven pattern as message-recall/edit/view-once-
      opened/read)" was WRONG.** "live-chat-attachment" was never added to
      that server's `messageSchemas.ts`/`KNOWN_MESSAGE_TYPES` either
      (exactly the same gap as Phase 4e's "message-read" above) — every
      attachment (voice note, image, video, file) this app ever sent over
      the signaling WS was rejected outright, confirmed live-broken before
      the fix. The "proven pattern" claim was itself never actually
      verified against the signaling repo's real source at the time this
      phase was written — an assumption stated as a fact. Now fixed
      signaling-side (see that repo's CLAUDE.md); this app's wire format
      (both the 1:1 `envelope` shape and the group `payload` shape) was
      already exactly what the fixed schema now accepts, so no change was
      needed HERE.
      Group chats get the same metadata UNENCRYPTED (matches group TEXT's
      own current plaintext boundary — Sender Keys still unwired here) but
      the FILE ITSELF is still ciphertext-only on S3 either way. Recipient
      fetches ciphertext + decrypts client-side only; the plaintext Blob
      only ever becomes a local `URL.createObjectURL` reference, never
      written anywhere server-reachable. Recall/view-once now also purge
      attachment fields + revoke the local blob: URL (recall previously
      only cleared `text`, silently leaving attachments untouched — fixed
      as part of this phase); recall does NOT retroactively revoke a key
      already delivered to the legitimate recipient (same trust model
      text recall already had — the encryption's real guarantee is against
      third parties who obtain the ciphertext URL, a strict improvement
      over the prior fully-public-plaintext-URL status quo). Edit history
      stays text-only, unchanged by design. 50MB per-file cap enforced
      (`MAX_ENCRYPTABLE_FILE_BYTES`) — WebCrypto AES-GCM has no
      streaming mode, so the whole file must fit in memory for both
      encrypt and decrypt.
- [x] Phase 6 — Cross-device message sync (main-app fan-out logic).
      Unblocked once `GET /devices` (self, JWT-scoped, paginated) and
      `GET /devices/:userId` (peer, active-only) were confirmed real —
      see `src/lib/e2e/deviceDirectory.ts`. Every encrypted 1:1 send
      (text, recall, edit, view-once-opened, read-receipt, file
      attachment key, offline-queue flush, scheduled-send fire) now
      routes through ONE shared function, `broadcastEncryptedEnvelope`
      (`ChatThreadScreen.tsx`), which sends ONE WS message PER TARGET
      DEVICE — every one of the peer's active devices AND this account's
      own OTHER active devices (self-sync) — each individually encrypted
      via its own `initiateSession(userId, deviceId)` session and
      `withSessionLock`-locked by that SPECIFIC session id (not a single
      peerUserId-wide lock — independent Double Ratchet chains are safe
      to encrypt concurrently; only repeat calls to the SAME session
      still serialize). Exactly the Sender-Key-style "encrypt once per
      recipient device" model `senderKeys.ts::distributeSenderKey`
      already uses for groups, just applied to a real 1:1 device roster.
      Device lists are fetched FRESH on every send (deliberately no
      time-based cache — see deviceDirectory.ts) to minimize the window
      before a newly-registered device starts receiving messages. Wire
      format: two new cleartext fields, `senderDeviceId`/`targetDeviceId`
      (metadata only, same category as the pre-existing cleartext
      `id`/`viewOnce`) — receiving side's `resolveIncomingEnvelope`
      filters to copies addressed to this device and resolves whether an
      envelope is from the peer or a self-sync copy from one of this
      account's own other devices. Recall/attachment-purge on receipt
      was ALSO fixed while touching this code — it previously only
      cleared `text`, silently leaving attachments intact even though
      the sender's own local clearing (Phase 5) already purged them.
      View-once-opened now distinguishes the two real cases: peer opened
      OUR sent copy (flag-only, unchanged) vs. one of OUR OWN other
      devices already opened ITS copy of a message we received (full
      purge + blob: URL revoke, closing a real multi-device race). If a
      peer has no discoverable active device (never registered, or the
      lookup fails), falls back to the legacy no-deviceId session so
      delivery still works exactly as pre-Phase-6 rather than silently
      dropping the message.
      Known, honest gaps (none required a NEW signaling change beyond
      the two endpoints above, but are real limits worth knowing):
      (1) No message history/replay exists anywhere in this repo or is
      claimed by signaling — delivery is live-broadcast-only. A device
      not currently connected+joined to that specific chat's room at
      send time never receives that message, with no catch-up mechanism
      once it reconnects — this is a pre-existing property of the whole
      WS-relay architecture (not introduced by Phase 6) that this phase
      does not and cannot fix client-side.
      (2) The scheduled-send/offline outbox (Phase 4d, `messageOutbox.ts`)
      is per-device localStorage, NOT synced — a different device has no
      visibility into a pending scheduled item until the device that
      created it actually fires it (per Phase 4d's existing chat-scoped
      catch-up design), at which point normal Phase 6 fan-out delivers
      it everywhere correctly. Eventually consistent, never immediately.
      (3) The read-receipt toggle (global default + per-chat override,
      Phase 4e) is also per-device localStorage, not synced — one device
      can have receipts on while another has them off for the same chat.
      **CORRECTION (found by the signaling repo, 2026-07-15): the
      `senderDeviceId`/`targetDeviceId` wire fields described above as
      working were NOT actually relayed by the signaling server at all**
      — that server silently stripped both fields on every relay for
      live-chat-message/message-recall/message-edit/view-once-opened
      (Zod's default object parsing drops undeclared keys, and the
      handlers never re-added them to the broadcast). This was never
      verified end-to-end against the real signaling server when this
      phase was written — confirmed live-broken by the signaling repo's
      own investigation while adding message-read/live-chat-attachment
      support. Practical effect: every multi-device recipient received
      every envelope meant for every OTHER target (other devices of the
      same peer, and the sender's own self-sync copies) with no field to
      distinguish them by — `resolveIncomingEnvelope`'s filtering logic
      itself was always correct, it simply never had the fields it needed.
      Now fixed signaling-side (see that repo's CLAUDE.md's "Fix:
      live-chat-attachment + message-read, and the multi-device
      envelope-routing gap" section) — no change needed HERE, since this
      app already sent both fields correctly the whole time; the gap was
      entirely the receiving server dropping them. Re-verify multi-device
      delivery end-to-end against a real deployment now that this is
      fixed, same "not yet proven against a live backend" caveat Phase 7's
      item (3) below already flags for a different reason.
- [x] Phase 7 — Session/device security UI: new "Devices & Sessions"
      settings sheet (`src/components/DeviceSessionsSettingsSheet.tsx`),
      wired into `IdentityScreen.tsx`'s settings menu next to
      Accessibility, following that same isOpen/onClose/onBack sheet
      pattern. Lists this account's own devices via a new additive
      `listMyDevices()` (`src/lib/e2e/deviceDirectory.ts`) — same
      confirmed-real `GET /devices` Phase 6 already used, just surfacing
      the `deviceName`/`deviceType`/`platform`/`registeredAt`/
      `lastSeenAt` fields Phase 6 never needed. "This device" (via the
      existing `getMyDeviceId()`) is called out with a badge and has no
      revoke action; every other device gets a two-tap (request →
      confirm) revoke wired to a new `revokeDevice()` calling the
      confirmed-real `POST /devices/revoke` (verified directly against
      `keyRegistry.ts` in the signaling repo, not assumed).
      Login/new-device notifications: routed through the existing Signal
      store (`useSignalStore.getState().addSignal`), reusing the
      pre-existing `'alert'` type since it's the one Signal type not
      gated behind a content-preference toggle (likes/comments/etc.) —
      appropriate for a security notice. New file
      `src/lib/e2e/deviceSessionWatcher.ts`'s `checkForNewDevices()`
      diffs the current device list against a locally-cached known-id
      set and fires a Signal for anything new; called once per app load
      from `App.tsx` (same `currentUser?.id`-gated effect pattern as the
      existing `initCallEngine` call) and again whenever the new sheet
      opens.
      Verified: `npx tsc --noEmit`, `npm run build`, and `npx vitest run`
      (32/32) all pass.

      Honest gaps, verified by reading the signaling repo's source
      directly rather than assumed (per this file's ground rules — do
      not guess at server behavior):
      (1) **Revoke is not an instant remote logout.** The WS/relay layer
      never checks a device's `status` — only client-side fan-out
      lookups (Phase 6) do, at send time. Revoking a device only stops
      *future* sends from targeting it; if it's still connected, its
      socket stays open, its JWT remains valid until natural expiry
      (`auth/revocation.ts`'s `TokenRevocationChecker` is still a Phase-1
      no-op there), and its Double Ratchet/prekey material is untouched.
      The UI's copy is written to reflect this honestly rather than imply
      an instant kill. Fixing this for real needs signaling-repo changes
      (a WS-layer status check, and/or actual JWT revocation) — out of
      this phase's scope.
      (2) **No server-pushed "new device" event exists.** `POST
      /devices/register` only writes to Postgres + an audit log, no WS
      emit — and there's no app-lifetime WS connection to listen on even
      if one existed (every WebSocket in this app is scoped to one call
      or one chat room). `checkForNewDevices()` is therefore diff-on-fetch,
      not realtime — it only catches a new device between two checks, and
      misses one that registered and was revoked again before either
      check ran. No push/email infra exists to fall back on either: the
      one `public/sw.js` push handler has zero `pushManager.subscribe()`
      call sites anywhere in the app (dead code), and there's no
      email-sending capability in this frontend repo at all.
      (3) **UPDATE — fixed as a follow-up.** Originally: while verifying
      the revoke endpoint against the signaling repo's actual
      `deviceRegisterSchema`, discovered that main-app's own device
      registration call (`deviceRegistration.ts` →
      `keyStorage.ts`'s `buildDeviceRegistrationPayload`) never sent the
      `userId`/`deviceName`/`deviceType`/`platform` fields that schema
      requires (no defaults, all required), so `POST /devices/register`
      likely 400'd on every call. Initially left untouched at the user's
      request to review first; then fixed on explicit follow-up request.
      The fix (both `e2e/` files, additive):
        - `keyStorage.ts`: added a new `DeviceRegistrationMetadata`
          interface (`userId`/`deviceName`/`deviceType`/`platform`) that
          `DeviceRegistrationPayload` now extends; `buildDeviceRegistrationPayload`
          takes it as a new required first parameter and merges it into the
          returned payload verbatim. The cryptographic fields
          (`signingIdentityPublicKey`/`identityPublicKey`/`signedPrekey`/
          `oneTimePrekeys`) and how they're generated are completely
          unchanged. `keyStorage.ts` still has zero dependency on
          `authStore` or `navigator` — it stays pure key material, per its
          own scope doc comment; the caller supplies the metadata.
        - `deviceRegistration.ts`: new exported `detectDeviceMetadata()`
          derives `userId` from the EXACT same fallback chain
          ChatThreadScreen.tsx's Phase 6 self-sync code already
          established (`user?.id || user?.username || "me"` — the
          signaling-scoped user identity this app already uses elsewhere,
          not the separate main-backend database id some other screens
          read from `/skrimchat-users`), and derives
          `deviceName`/`deviceType`/`platform` from `navigator.userAgent`.
          Confirmed by reading `keySchemas.ts` directly: these three
          fields have NO enum/fixed-format requirement server-side, just
          non-empty + a max length (`device_type`/`platform` are plain
          `text` columns, no CHECK constraint either) — so `deviceType` is
          one of "mobile"/"tablet"/"desktop" (matching this same phase's
          `DeviceSessionsSettingsSheet.tsx` icon-selection convention) and
          `platform` one of "Windows"/"macOS"/"Android"/"iOS"/"Linux"/"Web".
        - `deviceDirectory.ts`'s `revokeDevice()` also got its `userId`
          fallback aligned to the same `"me"` pattern (was previously
          falling back to `""`, which would fail the schema's non-empty
          regex in the edge case where both `user.id` and `user.username`
          are unset).
      Verified field-for-field against `deviceRegisterSchema` by direct
      comparison (not a live HTTP round trip — no live signaling instance
      reachable from this sandbox): every required field is now present,
      non-empty, and within its length limit. Since a failed registration
      never sets the local "registered" flag, this heals automatically —
      the next `ensureDeviceRegistered()` call (next chat-thread mount)
      retries with the corrected payload, no manual migration needed.
      **Re-verification still needed once fixed against a real deployment**:
      this bug means Phase 6's cross-device fan-out was, in all likelihood,
      only ever exercised via its documented no-deviceId legacy fallback
      path (real peer/self device lists would have come back empty), and
      this phase's device list was never seen with real rows. Both should
      be re-tested end-to-end against a live signaling backend before
      being considered proven, not just newly build/typecheck/test-clean.
- [ ] Phase 8 — Passkeys/WebAuthn login (Cognito-backed), backup codes,
      QR login.
- [x] Phase 9 — Privacy toggles: two new global toggles,
      `onlineStatusVisible` and `typingIndicatorsEnabled`
      (`src/store/settingsStore.ts`, same localStorage-backed pattern as
      Phase 4e's `readReceiptsEnabled`), surfaced in
      `PrivacySettingsSheet.tsx` under a new "Presence & Activity" label
      grouped with the pre-existing Read Receipts toggle for a unified
      UX (Read Receipts logic itself untouched, just visually regrouped).

      **Investigation first, per this phase's own instructions — found the
      premise didn't fully hold, and built accordingly rather than
      guessing:**

      `PrivacySettingsSheet.tsx` audit confirmed accurate for online/typing
      (neither existed) but NOT fully accurate for read receipts — that
      toggle was already live in this same sheet's main view since Phase
      4e, not missing.

      **Online status — real signal, but not the one the phase's own
      framing assumed.** main-app has TWO entirely disconnected presence
      systems:
        1. `src/hooks/useOnlineStatus.ts`'s `initOnlineTracking()` — the
           ONLY presence signal main-app actually transmits. Talks to
           `apiClient`/`config.apiBaseUrl`, a THIRD backend (not
           skrimchat-signaling, source unavailable to verify). Confirmed
           ALWAYS-sent, unconditionally, on every click/scroll/keypress/
           visibilitychange (`POST /skrimchat-presence/active`) — exactly
           the "always sent" case this phase's instructions warned about.
           Fixed: gated behind `onlineStatusVisible`, checked fresh via
           `useSettingsStore.getState()` inside each event handler (module
           runs once at boot, before any toggle interaction) — when off,
           the network call itself is skipped, not just hidden in some
           UI. The read side (`useIsOnline`, used by `AvatarWithRing` in
           `ui.tsx` and `DashboardSidebar.tsx`) is deliberately left
           untouched — your own toggle should stop broadcasting yourself,
           not blind you to others.
        2. skrimchat-signaling's OWN real, Redis-backed presence system
           (`src/redis/presence.ts`, Phase 2) — genuinely live
           server-side, sets "online" UNCONDITIONALLY the instant any WS
           connects (call engine or chat thread), with NO client-settable
           "invisible" status (`CLIENT_SETTABLE_PRESENCE_STATUSES` only
           ever allows "busy"/"away", confirmed by reading that exact Set
           literal). main-app currently reads from and writes to this
           system NOWHERE — `ChatHeader`'s peer online dot is a hardcoded
           `isOnline={true}` literal in `ChatThreadScreen.tsx`, and
           `GroupInfoScreen.tsx`'s member online dots are hardcoded mock
           data — so this system's lack of a suppress option doesn't leak
           through any current main-app UI. But it's a real, confirmed
           gap: this toggle cannot make presence truly invisible against
           anything that DOES query signaling's presence directly, and
           doing so would need a signaling-repo change (e.g. a real
           "invisible" status the server treats as offline-to-others,
           or letting a connection opt out of the automatic online-on-connect
           write). Flagged, not built — matches this phase's own "STOP
           and tell me" instruction for the one part that genuinely needs
           a signaling-side change.

      **Typing indicators — confirmed there is no real signal anywhere to
      suppress, in either repo.** `ChatThreadScreen.tsx`'s `handleUserTyping`
      only ever sets 2-seconds-of local `isMeTyping` state and never sends
      anything. `isOtherTyping` is set exclusively by a hardcoded demo
      simulation (`messages.length % 2 === 0` fake partner reply) — not
      real peer data. Grepped the entire signaling repo for "typing":
      zero matches — no message type, no schema, no relay; this feature
      has never been wired end-to-end anywhere. Building a toggle that
      implied it controlled a transmitted signal would be dishonest, so
      instead: `typingIndicatorsEnabled` gates the one real thing that
      exists — `handleUserTyping` no longer sets local composing state at
      all when off (a genuine, verifiable behavior change, not cosmetic).
      If a future phase adds a REAL typing-indicator WS message (a new
      signaling schema/type, not something this phase should quietly
      build), it must check this same toggle before ever sending.

      **Interaction check with other presence-dependent UI, as required**:
      Orbit/nearby (`useOrbit.ts`) uses its own separate mock data source,
      not `useIsOnline` — unaffected. Voice room (`VoiceRoom.tsx`) has no
      online-status dependency at all — unaffected. Group member online
      indicators (`GroupInfoScreen.tsx`) are hardcoded mock data, not
      wired to `useIsOnline` — unaffected. The chat-thread header's peer
      dot is hardcoded `true` — unaffected (and already inaccurate before
      this phase, unrelated to it). The only real consumers of the
      write-side signal this phase gates are `AvatarWithRing` (`ui.tsx`)
      and `DashboardSidebar.tsx`'s self-status dot, both fed by the same
      `useIsOnline` read path this phase deliberately did not touch.

      Verified: `npx tsc --noEmit`, `npm run build`, and `npx vitest run`
      (32/32) all pass.
- [x] Phase 10 (main-app side) — Real SFU integration (LiveKit).
      Prerequisite fix, not really "Phase 10" but blocking it: found
      `callEngine.ts` (and `ChatThreadScreen.tsx`'s WS connection) opened
      the signaling WebSocket with NO `?token=` query param at all —
      `authenticateUpgrade.ts` reads the JWT exclusively from that param
      and 401s the upgrade before any message can ever be sent otherwise.
      Fixed: `getSignalingUrl(token?)` now takes an optional token and
      appends `?token=`; both call sites pass
      `useAuthStore.getState().accessToken` (access token, not ID token —
      confirmed by re-reading `authenticateUpgrade.ts`/`jwtVerifier.ts`
      directly: same `client_id`-only check as every other signaling
      auth path in this app, zero fallback to `aud`). Separately
      confirmed (not yet fixed, flagged only): `deviceDirectory.ts`/
      `deviceRegistration.ts` still send `idToken` in their
      `Authorization` header for the same reason — a different mechanism
      (HTTP header vs. WS query param) hitting the identical underlying
      requirement, left alone since it's outside this phase's own scope.

      New file `src/lib/e2e/calling/sfuCall.ts` — `SfuCallManager`,
      mirroring `groupCall.ts`'s `GroupCallManager` shape deliberately
      (same callback names: `onLocalStream`/`onRemoteStreamsChange`/
      `onParticipantLeft`/`onCallStateChange`, plus two SFU-only
      additions: `onParticipantJoined` and `onJoinBlocked`) so
      `callEngine.ts` can wire it into the EXACT SAME events
      `callStore.ts` and the existing call screens already consume for
      mesh — topology is purely an implementation detail of "how media
      gets there," never visible to the store/UI layer. Zero changes to
      `AudioCallScreen.tsx`/`VideoCallScreen.tsx`.

      **E2EE**: mandatory, no DTLS-SRTP-only fallback for SFU (unlike
      mesh's `mediaEncryption.ts`, which always has one). Frame
      encryption goes through LiveKit's OWN E2EE system (`BaseKeyProvider`
      + a dedicated Worker via the `livekit-client/e2ee-worker` package
      export, `room.setE2EEEnabled(true)`) — NOT this app's
      `attachSenderEncryption`/`attachReceiverEncryption`. Verified
      directly against livekit-client@2.20.1's shipped `.d.ts` files
      before choosing this: `RemoteTrack.receiver` DOES expose the raw
      `RTCRtpReceiver` (attaching this app's own transform there was
      technically possible), but LiveKit's own FrameCryptor already
      claims that receiver's transform slot once E2EE is enabled, and
      only one transform can occupy it — fighting LiveKit for that slot
      would be fragile, so its own KeyProvider hook is the integration
      point instead. The KEY MATERIAL itself still comes entirely from
      this app's EXISTING Sender Key infrastructure —
      `deriveMediaKeyForContext` (`mediaEncryption.ts`, already existed,
      already delegated to `senderKeys.ts`'s `deriveOwnGroupMediaKey`/
      `deriveRemoteGroupMediaKey` for `"group-own"`/`"group-remote"`
      contexts) supplies the `CryptoKey`, fed into a new
      `SkrimSenderKeyProvider` (thin `BaseKeyProvider` subclass exposing
      its `protected onSetEncryptionKey(key, participantIdentity)` — also
      verified directly against the shipped types — as a public
      `setParticipantKey`) — one call per participant identity, matching
      Sender Keys' actual per-sender-key model, not
      `ExternalE2EEKeyProvider`'s single-shared-passphrase convenience
      API (which doc-comments its own limitation here: "if your
      application requires... unique keys per participant... you'll need
      to implement your own key provider").

      **Found while wiring this in, fixed as part of this phase since
      nothing else in the app calls these functions yet (Phase 3's chat
      E2EE wiring is still unchecked)**: `senderKeys.ts`'s
      `configureGroupApiBaseUrl`/`configureGroupApiHeaders`/
      `configureLocalUserId` were defined but called nowhere in the app —
      calling `distributeSenderKey`/`receiveSenderKeys` as-is would have
      thrown immediately. `sfuCall.ts`'s `ensureGroupKeyApiConfigured`
      wires these once, mirroring `deviceRegistration.ts`'s exact pattern
      for `session.ts`'s equivalent one-time configuration — access
      token again, confirmed via `groupKeyRegistry.ts`'s own doc comment
      ("every route here requires a REAL verified Cognito JWT").

      **Capability gating (this phase's requirement 3)**: reuses
      `mediaEncryption.ts`'s existing `detectInsertableStreamsCapability()`
      unchanged — checked BEFORE ever calling `room.connect()`. Unsupported
      → `onJoinBlocked` fires and no LiveKit connection is attempted at
      all; wired to `callStore.ts` via a new `"sfuJoinBlocked"` engine
      event that reuses the EXISTING `callError`/`CallErrorBanner`
      mechanism (the same "couldn't connect, here's why" banner
      `startCall`/`startGroupCall` already use for permission-denied/
      no-device errors) — no new blocked-join UI component, this is
      genuinely just another reason a call couldn't proceed.

      **`joinGroupCall` restructured** (was: send "join", then
      unconditionally mesh-connect immediately — never looked at any
      server response). Now: send "join", then `awaitMediaRoutingPlan`
      (3s timeout) for the server's answering `"media-routing-plan"`
      message; `topology: "sfu"` → `startSfuCall`, `"mesh"` OR no plan
      arrived in time → `startMeshCall` (today's exact pre-Phase-10
      behavior) — so this is backward compatible with a signaling
      deployment that hasn't shipped Phase 10 yet, not just one that has.

      **Mid-call mesh->SFU migration — confirmed REQUIRED, not
      hypothetical**, per `mediaServerAdapter.ts`'s own doc comment: when
      a room crosses the participant threshold mid-call, EVERY
      already-connected mesh participant gets pushed a fresh unsolicited
      `media-routing-plan` (`topology: "sfu"`), and "main-app is
      responsible for having each already-connected client react... by
      re-checking its own capability and leaving gracefully if
      unsupported." `handleMediaRoutingPlan` distinguishes this
      (`roomId === currentGroupId`, no pending resolver waiting) from the
      normal join-response case; `migrateToSfu` tears down the mesh
      transport (without ending overall call state) and reconnects via
      SFU, or leaves gracefully via the same `onJoinBlocked` path if this
      device turns out to be incapable. This is the LEAST verifiable part
      of this phase (see below) — no way to force a live room across the
      threshold without real infrastructure and multiple real
      participants.

      **`in_call` presence — confirmed topology-agnostic, verified not
      assumed**: re-read `server.ts`'s `handleJoin` directly —
      `setPresence(userId, "in_call")` fires unconditionally on EVERY
      room join, BEFORE the topology/media-routing-plan logic even runs.
      SFU-routed rooms are still joined via the identical `"join"` WS
      message (that's how a client learns the topology in the first
      place) — signaling remains the path for room membership/presence
      regardless of which media path is chosen. No main-app changes were
      needed or made for this.

      **`watchForActiveSpeaker` refactored** (necessary, not optional,
      to support both paths): previously monkey-patched
      `groupManager.callbacks.onRemoteStreamsChange` directly, which
      only existed for mesh. Now subscribes to this engine's own
      `"groupRemoteStreamsChanged"` event instead — both
      `startMeshCall`/`startSfuCall` emit that same event regardless of
      topology, so one subscription covers either path with no
      topology-specific code. Side effect: also fixes a pre-existing
      minor inefficiency where repeat `joinGroupCall` calls in the same
      session re-wrapped the callback each time; now attached once per
      app session.

      Other interaction checks: read-receipts, message recall/history,
      and edit history have no coupling to calling at all (different WS
      message types, different code paths) — nothing to check there.

      Files changed: `src/lib/getSignalingUrl.ts`, `src/lib/e2e/calling/
      callEngine.ts`, `src/lib/e2e/calling/sfuCall.ts` (new),
      `src/store/callStore.ts`, `src/screens/ChatThreadScreen.tsx`,
      `package.json`/`package-lock.json` (added `livekit-client`).
      Verified: `npx tsc --noEmit`, `npm run build` (confirms the
      `livekit-client/e2ee-worker` Vite worker import resolves and
      bundles into its own chunk), and `npx vitest run` (32/32) all pass.

      **Honest untestable-vs-verified split — no live LiveKit/AWS
      infrastructure exists anywhere yet**:
        - Verified structurally (types match the real, currently-
          installed livekit-client@2.20.1 API exactly — every method/
          event/field used here was individually confirmed against its
          shipped `.d.ts`, not assumed from memory or docs summaries):
          the whole SFU connect/publish/subscribe/E2EE-keying flow
          compiles and matches LiveKit's real API surface; the
          media-routing-plan message shape matches
          `mediaServerAdapter.ts`'s `MediaRoutingPlan` field-for-field;
          the Sender Key distribution/consumption calls match
          `senderKeys.ts`'s real signatures; the worker import resolves
          and bundles at build time.
        - Genuinely UNTESTABLE until real infrastructure exists: whether
          `BaseKeyProvider`'s per-participant `onSetEncryptionKey` +
          LiveKit's internal FrameCryptor actually decrypt correctly
          end-to-end with THIS app's specific AES-256-GCM `CryptoKey`
          material (never run against a live LiveKit server); the
          `receiveSenderKeys` polling/retry timing actually being
          sufficient in practice (the 1.5s one-shot retry in
          `handleParticipantConnected` is a reasonable guess, not a
          measured value); the mid-call mesh->SFU migration path
          entirely (needs a real room, real participants, and enough of
          them to actually cross `MESH_RECOMMENDED_MAX_PARTICIPANTS`);
          and the `?token=` WS-auth fix itself under real Cognito tokens
          against a real deployment (structurally correct per source
          review, never round-tripped).
- [x] Phase 11 — Remaining call/stream extras. Signaling side already
      shipped: `poll-started`/`poll-vote-update`/`poll-ended`,
      `raise-hand-update`; reactions/screen-share confirmed to need NO
      new message types (reused the existing plain `"reaction"` and
      `"renegotiate-offer"`/`"renegotiate-answer"` schemas). Verified
      every wire shape directly against skrimchat-signaling's
      `messageSchemas.ts`/`server.ts` before writing any client code —
      quoted below where main-app's premise turned out incomplete.

      **1. Guest-approved -> callEngine fix.** `streamSignaling.ts`'s
      `"guest-approved"` handler now calls `callEngine.joinGroupCall(roomId,
      [], "video")` when `msg.targetId` is this client's own userId
      (the broadcast goes to the whole room, so this check matters).
      `existingParticipantIds` is deliberately `[]` — streamStore never
      tracked a participant roster (only a raw `viewerCount`), and this
      is provably safe for mesh: every ALREADY-connected client reacts to
      the server's own `"user-joined"` broadcast by meshing out TO the
      new guest itself (existing `callEngine.ts` behavior, unchanged) —
      the new guest doesn't need to also initiate those connections.
      Fixed as a genuinely NEW coupling: `StreamSignaling`'s constructor
      now takes `localUserId` (widened freely — nothing anywhere in the
      running app constructs a `StreamSignaling` yet, confirmed by
      grepping all of `src/` for `StreamSignaling`/`GuestRequestPanel`/
      `StreamChat`/etc. before touching this file: every match was
      self-referential within `src/lib/streaming/` itself). This
      streaming -> calling import is new but necessary: no screen exists
      anywhere that combines both modules the way `ChatThreadScreen.tsx`
      combines chat + calling, so the fix has to live in the library
      itself rather than at a screen level that doesn't exist.

      **2. Live stream polls** — a genuinely separate, new, real
      networked implementation, NOT touching the three existing
      non-networked poll UIs (confirmed all three are local-state/
      localStorage-only, zero transport, before building this): chat's
      `PollMessage`/`handleSendPoll` (`ChatThreadScreen.tsx`), the
      group-info tab's localStorage polls (`GroupInfoScreen.tsx`), and
      Pulse feed post polls (`PulseScreen.tsx`). New
      `src/lib/streaming/StreamPoll.tsx` — host create-form + everyone's
      live vote/results UI, `isLocalHost`-switched same as
      `GuestRequestPanel.tsx`, visual style (📊 header, purple percentage
      bars, checkmark on your own vote) deliberately matches
      `MessageBubble.tsx`'s existing chat poll rendering for a familiar
      feel even though only the DATA SHAPE is actually shared (real
      userIds from a real broadcast here, not a local array). Wired
      through `streamSignaling.ts`'s established action-method +
      `on()`-subscription pattern (`startPoll`/`votePoll`/`endPoll`);
      `streamStore.ts` gained `activePoll` (one at a time, matching
      skrimchat-signaling's own singular-per-room Redis poll state).
      Option ids are generated client-side to satisfy signaling's
      `POLL_OPTION_ID_RE`. Like the guest-approved fix, this component is
      real and functional but — same as the REST of the streaming module
      — nothing in `src/screens/` currently mounts ANY of it; see the
      honest note below.

      **3. Raise-hand for calls.** `callEngine.raiseHand(raised)` sends
      the existing-as-of-this-phase `"raise-hand"` message; incoming
      `"raise-hand-update"` is emitted as a new `raiseHandUpdate` engine
      event, wired into `callStore.ts`'s new `raisedHandUserIds`/
      `myHandRaised`. Confirmed topology-agnostic by reading
      skrimchat-signaling's own doc comment directly: raise-hand/reaction
      "are room-scoped broadcasts on the existing relay, no topology
      dependency at all... Phase 10's topology split only affects the
      MEDIA path, never this signaling connection" — so zero SfuCallManager
      changes were needed for this or reactions below; both are handled
      entirely at the `callEngine.ts` level, one code path for mesh AND
      SFU alike.

      **4. Reactions in 1:1/group calls.** Confirmed (re-grepped
      `VideoCallScreen.tsx`/`AudioCallScreen.tsx`/`callStore.ts`) there
      was truly zero reaction-sending code in calls before this — only
      streams had real ones (`reaction-burst`). `VideoCallScreen.tsx`
      already had a tap-anywhere emoji-burst GESTURE, but it was 100%
      local/decorative (a random emoji shown only to the tapper) —
      that gesture now ALSO calls `store.sendCallReaction(emoji)`, using
      the plain `"reaction"` message, confirmed via `server.ts`'s
      `handleReaction` to have zero stream-only gating — already worked
      unmodified in call rooms, no signaling change needed, exactly as
      you said. `AudioCallScreen.tsx` had NO reaction code at all (no
      gesture to reuse) — added a small emoji-picker button + the same
      floating-burst rendering. Both screens render incoming reactions
      from others via a new `reactionReceived` engine event ->
      `callStore.reactionEvents` (pruned by age, same lifetime convention
      as streaming's `reactionBursts`).

      **5. Picture-in-Picture** — real browser API now, not the
      mislabeled CSS corner layout. `StreamVideo` (VideoCallScreen.tsx)
      now forwards a ref to its underlying `<video>`; a new control button
      calls `remoteVideoRef.current.requestPictureInPicture()`/
      `document.exitPictureInPicture()`. The PRE-EXISTING corner
      self-view box (genuinely useful, unrelated CSS layout) was left
      alone — it was never actually "PiP" in the browser-API sense, just
      mislabeled in a comment; this phase adds the real thing alongside
      it rather than replacing working UI.

      **6. Call bookmarks.** Checked existing patterns first, per this
      phase's own instruction: `src/store/savedStore.ts` (post
      bookmarking) is the established convention — `apiClient`
      (`config.apiBaseUrl`, the same general backend Phase 9 identified
      for presence/notifications) with a REST namespace, localStorage
      fallback on failure, a `window.dispatchEvent` custom event for
      cross-component sync. New `src/store/callBookmarksStore.ts` mirrors
      this exactly (`/skrimchat-saved-items/call-bookmarks/{save,unsave}`),
      not a new pattern. Purely REST/client-side metadata — no signaling
      involvement, no mesh/SFU distinction (a bookmark describes a call,
      it isn't part of the call itself).

      **7. Spatial audio.** New `src/lib/e2e/calling/spatialAudio.ts` —
      Web Audio `StereoPannerNode` + `MediaStreamAudioDestinationNode`
      (routes the PANNED output back into a real MediaStream for the
      existing `<video>`/`<audio>` elements, rather than playing the
      original AND the Web Audio graph simultaneously, which would double
      the audio). Pure client-side, operates on already-decrypted
      streams — confirmed topology-agnostic by construction, not by
      reading signaling source (there's nothing signaling-side to read;
      this never touches the network at all). `computeStereoPositions`
      exists for group calls (deterministic left-to-right spread by
      sorted userId) but is NOT currently exercised by either call
      screen — see the honest note below on why.

      **8. Screen sharing** — the one item where your stated premise
      ("mesh already works via existing renegotiate-offer/
      renegotiate-answer") turned out incomplete, discovered by grepping
      `src/` for "renegotiate" before writing code: **zero matches
      anywhere in main-app.** skrimchat-signaling's relay support for
      `renegotiate-offer`/`renegotiate-answer` is real (confirmed in
      `server.ts`'s `RELAY_TYPES`), but main-app's `webrtc.ts`/
      `callEngine.ts` never had ANY client-side renegotiation code to use
      it with — built from scratch as part of this item, not a separate
      phase, since screen share cannot work without it either way.
      `CallManager.startScreenShare()`/`stopScreenShare()`
      (`webrtc.ts`) add/remove tracks on the EXISTING peer connection and
      renegotiate; `handleRenegotiateOffer`/`handleRenegotiateAnswer`
      apply the other side's. Screen-share track disambiguation: verified
      `relayEnvelopeSchema` (the outer envelope) has no `.passthrough()`
      so an extra top-level field would be silently stripped by the
      server, but confirmed the INNER `sdp` object's own schema IS
      `.passthrough()` — so an `isScreenShare: true` flag rides inside
      `sdp` itself and survives the relay untouched; the receiving side
      sets a one-shot `expectingRemoteScreenShareTrack` flag from it right
      before applying the offer, so the next `ontrack` can tell a screen
      share apart from the peer's camera. `GroupCallManager` captures
      ONE shared `getDisplayMedia()` stream and fans it out to every
      peer's `CallManager` (one `getDisplayMedia()` prompt, N
      renegotiations — one per mesh peer connection). SFU is genuinely
      simpler: LiveKit's native `localParticipant.setScreenShareEnabled()`
      handles capture+publish end to end (verified against
      livekit-client's shipped types, same rigor as Phase 10's E2EE
      work); incoming screen-share tracks are told apart from camera via
      LiveKit's own `Track.Source.ScreenShare`, not a custom flag — a
      real, necessary difference between the two topologies, called out
      per this phase's own requirement to flag topology-dependent
      behavior. `callEngine.startScreenShare()`/`stopScreenShare()`
      dispatch to whichever manager (1:1/mesh/SFU) is currently active;
      `callStore.ts` gained `isScreenSharing`/`remoteScreenShareStream`.

      **Honest note: most of this phase's UI has nowhere to actually run
      yet, for a pre-existing reason unrelated to this phase.** Grepped
      `src/screens/` and then all of `src/` for every streaming-module
      export (`StreamSignaling`, `GuestRequestPanel`, `StreamChat`,
      `ReactionBurst`, `StreamDiscovery`, `CoHostInvitePrompt`) BEFORE
      touching anything: every match was self-referential within
      `src/lib/streaming/` — **no screen anywhere in this app mounts any
      of the streaming module**, guest-approved fix and StreamPoll.tsx
      included. This isn't something this phase introduced or was asked
      to fix (no live-stream screen was in scope) — it's the same
      pre-existing condition `GuestRequestPanel.tsx`/`ReactionBurst.tsx`
      were already in. Similarly, `VideoCallScreen.tsx`/
      `AudioCallScreen.tsx` only ever render `store.contact`/
      `store.remoteStream` — a single 1:1 participant — never
      `store.groupRemoteStreams`/`store.participants`, even though
      `callStore.ts` has carried real group-call state since Phase 3e.
      **There is no multi-participant call UI anywhere in this app today**,
      a gap this phase found but was not asked to fix. Practical
      consequence: raise-hand/reactions/screen-share/spatial-audio are
      all real and wired correctly for whichever ONE remote participant
      IS rendered (1:1 calls, or — structurally, unverified — the first/
      only tile of a mesh or SFU group call), but a group call with 3+
      people has no UI today showing more than one of them regardless of
      this phase's changes.

      Files changed: `src/lib/streaming/types.ts`,
      `src/lib/streaming/streamStore.ts`,
      `src/lib/streaming/streamSignaling.ts`,
      `src/lib/streaming/StreamPoll.tsx` (new), `src/store/callStore.ts`,
      `src/lib/e2e/calling/callEngine.ts`,
      `src/lib/e2e/calling/webrtc.ts`,
      `src/lib/e2e/calling/groupCall.ts`,
      `src/lib/e2e/calling/sfuCall.ts`,
      `src/lib/e2e/calling/spatialAudio.ts` (new),
      `src/store/callBookmarksStore.ts` (new),
      `src/components/VideoCallScreen.tsx`,
      `src/components/AudioCallScreen.tsx`.
      Verified: `npx tsc --noEmit`, `npm run build`, `npx vitest run`
      (32/32) all pass.

      **Honest untestable-vs-verified split**:
        - Verified structurally: every wire message shape matches
          skrimchat-signaling's actual schemas field-for-field (not
          assumed); the `sdp`-object passthrough mechanism for screen-share
          tagging was confirmed by reading `relayEnvelopeSchema` directly,
          not guessed; LiveKit's `setScreenShareEnabled`/`Track.Source.
          ScreenShare` were confirmed against the installed package's
          shipped types, same as Phase 10; the whole app builds/
          typechecks/tests clean.
        - Genuinely UNTESTABLE without live infrastructure AND without a
          multi-participant call UI to exercise it in: mesh screen-share
          renegotiation end-to-end between two real browsers (never run);
          whether the `expectingRemoteScreenShareTrack` one-shot-flag
          heuristic correctly correlates with `ontrack`'s actual firing
          order in a real browser (WebRTC spec says it should, never
          observed); SFU screen-share via LiveKit's native path against a
          live LiveKit server; spatial audio's actual perceptual
          left-right effect (the Web Audio graph construction is
          straightforward and typechecks, but "does it sound right" needs
          real ears and a real multi-party call); polls and raise-hand
          against a live signaling deployment; and, as noted above, ANY
          of this against a real 3+-person group call, since no UI
          renders one today.
- [x] Phase 11.5 (retroactively documented — found already implemented
      in code during Phase 12 research, was never tracked as its own
      roadmap entry). Two pieces, both already present before Phase 12
      started:

      **1. `src/components/calling/GroupCallGrid.tsx`** — the
      multi-participant rendering `VideoCallScreen.tsx`/
      `AudioCallScreen.tsx` never had, despite `callStore.ts` carrying
      real group-call state since Phase 3e/11 (Phase 11's own write-up
      above says as much: "there is no multi-participant call UI
      anywhere in this app today" — no longer true). Renders a
      responsive video tile grid (`mode="video"`) or an avatar/
      speaking-ring list (`mode="audio"`) from plain `callStore.ts`
      state, topology-agnostic (mesh/SFU) by construction. Both call
      screens now render it for `store.isGroupCall` instead of nothing.
      Also: `ChatThreadScreen.tsx`'s `onVoiceCall`/`onVideoCall` now
      actually call `startGroupCall(chatId, ...)` for a group chat
      (`roomId = chatId`, the convention Phase 12 below relies on) —
      before this fix `startGroupCall` was never called ANYWHERE in the
      app (confirmed by grepping `src/`), so a group chat's call button
      silently started a fake single-person "1:1 call" instead of
      reaching the real group/mesh engine. No formal host concept exists
      for an ad hoc group chat call, so `isLocalHost` is always `false`
      for this path.

      **2. `src/screens/LiveStreamScreen.tsx`** (routed at `/live` in
      `App.tsx`) — a new, real container screen mounting the FULL
      streaming module together for the first time: `StreamDiscovery`/
      `StreamChat`/`GuestRequestPanel`/`StreamPoll`/`ReactionBurst`/
      `StreamSignaling`, using `streamTransport.ts`'s
      `createCallEngineStreamTransport()` to ride streaming messages over
      `callEngine`'s existing connection/room (Phase 11's guest-approved
      fix already assumed this worked). This also directly contradicts
      Phase 11's write-up above ("no screen anywhere in this app mounts
      any of the streaming module") — true when written, not true
      anymore. Deliberately does NOT go through `callStore.ts`/
      `startGroupCall` (would also pop open `VideoCallScreen`'s
      full-call-control overlay on top of the stream) — drives
      `callEngine` directly with its own local component state instead.
      `StreamChat.tsx` (this screen's live chat) has NO encryption —
      confirmed by grep, zero E2E references — architecturally distinct
      from `ChatThreadScreen.tsx`'s real Double Ratchet messaging; do not
      conflate the two in a future phase. Known limitation, per the
      file's own doc comment: passive (non-approved) viewers get chat/
      reactions/polls/guest-request fully, but no live video —
      `joinGroupCall` always acquires real local camera/mic
      unconditionally and no receive-only media mode exists anywhere in
      this app's call engine.

      Left Phase 11's text above unchanged (an honest record of what was
      true when it was written) rather than editing it retroactively —
      this entry is the correction.
- [ ] Phase 12 — Universal Collaboration Room: whiteboard, shared notes,
      polls (reuse Phase 11's), tasks, alongside a call. Build LAST —
      needs chat, calls, and polls already working.

      **Research phase completed first** (see conversation/commit
      history) before any code — found no prior spec/mockup for this
      anywhere in the repo, and found Phase 11.5 above (undocumented
      until this research pass). Confirmed no architectural conflict:
      `callEngine.ts` holds one persistent WS connection joined to one
      room at a time, and group calls, reactions, raise-hand, and
      (Phase 11.5) the whole streaming relay all already ride that same
      connection/room. `ChatThreadScreen.tsx`'s E2E text chat is a
      SEPARATE WS connection, already scoped to `roomId: chatId` — and
      `startGroupCall(chatId, ...)` (Phase 11.5) already uses that same
      chatId as the group call's room id, so chat + group call were
      already the same logical room over two parallel connections before
      this phase touched anything.

      **Step 2 (layout/composition) — DONE.** New
      `src/components/calling/GroupCollabCallPanel.tsx`: renders an
      active group call inline inside `ChatThreadScreen.tsx` — video/
      audio grid (`GroupCallGrid`, reused as-is) + mute/camera/raise-hand/
      screen-share/reaction controls + a collapsible polls panel — instead
      of `VideoCallScreen`/`AudioCallScreen` popping open full-screen.
      Chat itself is NOT a new component: `ChatThreadScreen.tsx`'s own
      existing `MessageList`/`ChatInput` (its real E2E-path messaging —
      note the Phase 3 caveat above: E2E for 1:1, plaintext for group
      TEXT, an existing boundary this phase does not change) render
      unchanged in their normal position; the panel is inserted as a new
      sibling block between `ChatHeader` and `MessageList`, so it's
      chat + call visible simultaneously rather than a rebuild of either.
      `StreamChat.tsx` (unencrypted) was deliberately NOT used for the
      chat portion, per instruction.

      New `collabRoomActive` field on `callStore.ts` (additive) is the
      presentation-layer switch: `VideoCallScreen.tsx`/
      `AudioCallScreen.tsx` now bail out (`return null`) when
      `isGroupCall && collabRoomActive`, exactly mirroring their existing
      early-return pattern — 1:1 calls are completely unaffected, since
      nothing ever sets this flag true outside the new group-chat-call
      entry point. `ChatThreadScreen.tsx`'s `onVoiceCall`/`onVideoCall`
      set it true right before calling `startGroupCall` for a group chat;
      `endGroupCall()` and the `sfuJoinBlocked` handler both reset it to
      `false` as part of their existing full state-teardown. Leaving the
      chat screen while collab mode is active (component unmount) resets
      the flag so the call falls back to the existing full-screen UI
      rather than having no visible call UI anywhere — it does not end
      the call itself.

      **Bug found and deliberately NOT copied into the new panel**: found
      by reading `callEngine.ts` directly while wiring mute/camera
      controls — `VideoCallScreen.tsx`'s existing group-call control bar
      calls `store.toggleMute()`/`store.toggleCamera()`, which call
      `callEngine.setMuted`/`setCameraOff` — those only drive
      `callEngine`'s 1:1 `CallManager` (`this.manager`), which is
      unused/null during a group call (group calls use `groupManager`/
      `sfuManager`). So those buttons only toggle `callStore`'s cosmetic
      `isMuted`/`isCameraOff` fields (which DO feed `GroupCallGrid`'s
      "muted" tile icon) without ever muting the real mic/camera track
      in a group call — a real, pre-existing bug in `VideoCallScreen.tsx`,
      left unfixed there since only the new panel was in scope for this
      step. `GroupCollabCallPanel.tsx` avoids it the same way
      `LiveStreamScreen.tsx` already does: calls
      `callEngine.groupMuteMic`/`groupToggleCamera` directly and tracks
      mute/camera-off in local component state instead of `callStore`'s
      fields.

      **Polls**: reuses Phase 11's `StreamPoll`/`StreamSignaling` exactly
      as `LiveStreamScreen.tsx` does — riding `callEngine`'s existing
      room connection via `createCallEngineStreamTransport()`, no new
      transport. Same ad hoc "no formal host" convention as
      `startGroupCall`'s `isLocalHost: false` above, but extended the
      opposite way for polls specifically: every participant is passed
      to `streamStore` as `isLocalHost: true` so everyone can start/end a
      poll, matching `votePoll`'s own pre-existing "any room member may
      vote, no host check" posture. **Explicitly unverified**: whether
      skrimchat-signaling's server-side `canManageStreamChat` check
      (which gates `StreamPoll`'s start/end actions) actually authorizes
      this for a room that was never registered as a real "stream" via
      `POST /streams` — an ad hoc group-chat-call room never makes that
      call, and the signaling repo's source isn't available from this
      sandbox to confirm either way. If the server rejects it, voting
      itself is unaffected (no host check there) — only starting/ending
      a poll would silently no-op. Flagged, not resolved — would need
      either confirming this against a live signaling deployment or
      reading that repo's source directly.

      Files changed: `src/store/callStore.ts` (added `collabRoomActive` +
      `setCollabRoomActive`, additive), `src/components/VideoCallScreen.tsx`,
      `src/components/AudioCallScreen.tsx` (both: one added condition in
      their existing early-return, nothing else touched),
      `src/components/calling/GroupCollabCallPanel.tsx` (new),
      `src/screens/ChatThreadScreen.tsx` (import + two call sites in
      `onVoiceCall`/`onVideoCall` + one new render block + one new cleanup
      effect).
      Verified: `npx tsc --noEmit`, `npm run build`, `npx vitest run`
      (32/32) all pass.

      **Untestable without a live signaling deployment and multiple real
      browsers**: the panel has never been exercised against a real group
      call with 2+ genuine participants (no such environment reachable
      from this sandbox) — the wiring is structurally correct against
      `callStore.ts`/`callEngine.ts`/`GroupCallGrid`'s real, existing
      signatures (not guessed), matching the same rigor as Phase 10/11's
      own "verified structurally, untestable live" splits, but real
      end-to-end behavior (mute/camera actually muting, polls actually
      authorizing, reactions/raise-hand actually round-tripping in this
      exact new panel) is unconfirmed.

      **STOPPED here per instruction** — whiteboard, shared notes/tasks,
      and Worlds integration are explicitly NOT started. Need scope
      confirmation before any of those three begin.

      **Tasks — DONE as a follow-up.** Research-first, per instruction:
      grepped both this repo AND skrimchat-signaling for
      `task|todo|checklist` before writing anything — no existing feature,
      confirmed net-new, no prior art to stay consistent with beyond the
      poll precedent.

      Genuinely required a signaling-repo change, unlike everything else
      in this Phase 12 entry — confirmed directly by reading
      `messageSchemas.ts`/`server.ts`, not guessed: `validateMessage()`
      rejects any `type` outside its fixed `KNOWN_MESSAGE_TYPES` set
      *before* dispatch, so a client-only "task-*" message would always
      bounce with `VALIDATION_ERROR`. Per this file's ground rules
      (main-app-only scope) this should have meant stopping at a written
      spec — but the user explicitly authorized implementing both sides
      after being shown that spec, since skrimchat-signaling's source
      happened to be readable/writable from this sandbox
      (`../skrimchat-signaling-phase6-production-hardening`, a sibling
      directory, NOT part of this repo). That authorization is
      conversation-scoped, not a standing grant — a future phase touching
      that sibling repo again should still confirm first, not assume this
      precedent carries forward silently.

      **Signaling side** (`messageSchemas.ts`, `server.ts`): three new
      client→server types — `task-create` (text, optional assigneeId),
      `task-toggle` (taskId, completed), `task-delete` (taskId) — and
      three broadcasts — `task-created`/`task-updated`/`task-deleted`.
      Storage is a Redis HASH per room (`task:{roomId}:list`, TTL-refreshed
      on every mutation, 24h ceiling), mirroring the poll section's Redis
      pattern immediately above it but WITHOUT the "one active poll" shape
      (a room can have any number of tasks) and WITHOUT `canManageStreamChat`
      gating — deliberately: a checklist isn't a moderation action, and
      gating it on stream-host status would inherit the exact "is this
      even a registered stream?" unresolved risk this file already flags
      for polls in an ad hoc room. Authorization is just "already joined"
      (`getClientInfo(socket)` succeeding) — same posture as
      `reaction`/`raise-hand`/`poll-vote`. One deliberate improvement over
      the poll pattern: unlike polls (which have no sync-on-join),
      `handleJoin` now also sends a `task-list-sync` message (the room's
      full current task list, possibly empty) right after `joined` — a
      checklist a mid-session joiner can't see would defeat its own
      purpose, and this was cheap to add alongside the rest.

      **main-app side**: extends the SAME `streamSignaling.ts`/
      `streamStore.ts`/`types.ts` files polls already use — not a new
      module — since Tasks rides the identical `createCallEngineStreamTransport()`
      relay. New `src/lib/streaming/StreamTasks.tsx` (mirrors
      `StreamPoll.tsx`'s structure, no host-gated view split since there's
      no host concept here): add-task form with an optional assignee
      picker sourced from `callStore.participants` (passed down from
      `GroupCollabCallPanel`, since `streamStore` itself still tracks no
      participant roster — same gap Phase 11 already documented for guest-
      approved), checkbox list toggling completion, per-task delete.
      `GroupCollabCallPanel.tsx` gained a second collapsible toggle
      (checklist icon) alongside the existing Polls toggle — made
      **mutually exclusive** with Polls (opening one closes the other)
      rather than letting both stack in the same `max-h-[240px]`
      scrollable area, a crowding concern flagged during this feature's
      own design pass before writing UI code.

      **Known, honestly-flagged gap**: `task-list-sync` is sent
      synchronously right after `joined`, but `StreamSignaling` (and thus
      its `unhandledMessage` subscription) is only constructed once
      `GroupCollabCallPanel` mounts — which happens strictly AFTER
      `ChatThreadScreen.tsx`'s `onVoiceCall`/`onVideoCall` already called
      `startGroupCall`/`joinGroupCall`. If the join response round-trips
      before that mount completes, the sync (and any task broadcasts
      racing it) is missed with no retry. This is the same general race
      every other `unhandledMessage`-riding stream feature already has,
      just more likely to bite here because, unlike poll/reaction
      broadcasts (which only ever fire later, from another user's
      explicit action), this one fires immediately and unconditionally on
      every join. Not fixed — would need a callEngine-level buffered relay
      (generalizing Phase 10's `awaitMediaRoutingPlan` beyond just
      `media-routing-plan`), out of this feature's scope.

      Files changed: `../skrimchat-signaling-phase6-production-hardening/
      src/validators/messageSchemas.ts`, `.../src/server.ts` (sibling
      repo); `src/lib/streaming/types.ts`, `src/lib/streaming/streamStore.ts`,
      `src/lib/streaming/streamSignaling.ts`,
      `src/lib/streaming/StreamTasks.tsx` (new),
      `src/components/calling/GroupCollabCallPanel.tsx`.
      Verified: `npx tsc --noEmit` clean in BOTH repos, `npm run build`
      and `npx vitest run` (32/32) clean in main-app. Genuinely untestable
      without a live deployment of both repos together (no such
      environment reachable from this sandbox) — same honest split as
      every other Phase 10/11/12 networked feature: wire shapes verified
      structurally field-for-field between the two repos' source, but
      never round-tripped against a real server.

      Whiteboard and Worlds integration remain explicitly deferred —
      unaffected by this follow-up.
- [ ] Phase 13 — Content/community/profile features: long-form posts,
      time-capsule posts, portfolio, badges, custom themes, community/
      study/coding rooms. Mostly independent of everything above.
- [x] Phase 16 (main-app side) — Worlds voice rooms wired to the real
      signaling backend (deterministic `world-voice:{worldId}` room id,
      `world_members`-based authorization, host claim/transfer, Redis
      speaker/raised-hand/lock state, per-role SFU tokens — all already
      shipped signaling-side per that repo's own Phase 16). `voiceRoomStore.ts`
      and `VoiceRoom.tsx` were 100% client-mocked before this
      (`MOCK_VOICE_ROOM`, no WS/apiClient calls anywhere) — now real for
      Worlds specifically, while **OrbitScreen.tsx's voice rooms are
      deliberately left untouched and fully mock**, per this file's own
      Orbit section (a separate, safety-sensitive rebuild, explicitly out
      of scope here). The two are distinguished by `VoiceRoomData.worldId`
      being present — every action in `voiceRoomStore.ts`/`VoiceRoom.tsx`
      branches on it, so Orbit's existing mock flow (still calls the
      original `setActiveRoom`/`approveHand`/`demoteSpeaker`/etc. actions,
      all left byte-for-byte unchanged) is unaffected.

      **Infra fix required first, not just wiring**: `callEngine.ts`'s
      `joinGroupCall`/`startSfuCall` mandate a truthy `encryptionGroupId`
      before ever choosing the SFU path (calls' mandatory Insertable
      Streams E2EE, Phase 10) — a world-voice room's `media-routing-plan`
      always carries `encryptionGroupId: null` (decision #2, deliberately
      unencrypted audio), so reusing `joinGroupCall` as-is would have
      silently misrouted every world-voice join to the mesh fallback with
      an empty participant list, connecting no audio at all. Fixed by
      making `SfuCallManager` (`sfuCall.ts`) accept a nullable
      `encryptionGroupId` and skip the Insertable-Streams capability gate
      + Sender Key distribution/E2EE setup whenever it's null — every
      branch touched is gated on `!== null`, so calls (which always pass a
      real string) are completely unaffected. New `callEngine.joinWorldVoiceRoom`/
      `leaveWorldVoiceRoom`/`reconnectWorldVoiceRoom`/
      `voiceRoomApproveSpeaker`/`voiceRoomDemoteSpeaker`/`voiceRoomTransferHost`
      (all additive — callEngine's existing public API is unchanged, per
      this file's own rule) reuse the SAME group-call state machine
      (`currentGroupId`/`sfuManager`/`groupManager`, `groupRemoteStreamsChanged`/
      `groupParticipantJoined`/`groupParticipantLeft`/`activeSpeakerChanged`
      events) a world voice room already qualifies as in every way that
      matters — it just has its own roomId convention, its own host-claim
      wire field (`asHost` — `joinRoom`'s private signature gained this as
      a new optional 3rd param), and no mandatory encryption. A listener's
      join passes `{audio:false,video:false}` to `startSfuCall` so this
      device never attempts `setMicrophoneEnabled(true)` at all (their
      LiveKit grant also carries `canPublish:false` server-side, so
      publishing would be rejected either way — not attempting it avoids a
      pointless mic-permission prompt for a role that will never use it).

      **Real per-participant role signal, not invented**: a freshly-joined
      client has no message that echoes back a whole room's speaker/host
      roster — the only way to learn which of a room's PRE-EXISTING
      participants can currently publish is LiveKit's own real,
      server-granted `participant.permissions.canPublish` (new
      `SfuCallManager` callback `onParticipantPermissionsChanged`, fired
      for every already-present participant right after connect, every
      newly-connected one, and on any live permission change). This is
      genuinely necessary, not a nice-to-have — without it, `voiceRoomStore.ts`
      would have no way to render a pre-existing room's speakers correctly
      for a new joiner.

      **Known limitation preserved, not silently fixed (per explicit
      instruction)**: a promoted listener's already-open LiveKit connection
      doesn't retroactively gain publish permission (tokens are immutable
      once minted — mediaServerAdapter.ts's mintToken doc comment). Handled
      by auto-triggering `reconnectWorldVoiceRoom` (re-sends "join" on the
      SAME room, no explicit "leave" first — deliberately, since leaving
      would risk a full session teardown if this device were currently the
      room's only member) the instant this device's own
      "voice-room-speaker-approved"/"-demoted" arrives — verified live (see
      below) that a reconnect after approval actually receives a fresh
      `canPublish:true` token, and after demotion a fresh `canPublish:false`
      one. The underlying token-permission-update mechanism itself was NOT
      touched, per instruction.

      **Real, live-verified finding, not assumed**: a temporary test
      against the real running signaling server (docker-compose Postgres/
      Redis, that repo's own `getTestServer()` in-process harness) found
      `host-remove-participant`'s handler force-disconnects the target's
      socket BEFORE broadcasting `"participant-removed"` — the removed
      participant's own client never receives that message about itself,
      only OTHER remaining room members do. `callEngine.ts`'s pre-existing
      `"participant-removed"` handling assumed the opposite (relied on
      receiving it targeting `myUserId` to clean up). Fixed in
      `voiceRoomStore.ts`: a new `"disconnectedFromSignaling"` handler
      treats ANY unexpected WS close during a real Phase 16 session (a
      kick, or an ordinary network blip — callEngine's auto-reconnect
      always rejoins the plain global room regardless of cause, never
      resuming a specific call/world-voice room, an existing, unrelated
      characteristic this fix does not change) as a real teardown: tears
      down the local SFU/mesh connection (`leaveWorldVoiceRoom()`, whose
      explicit "leave" send is itself a safe no-op against an
      already-closed socket) and shows the real summary screen, instead of
      leaving a stale LiveKit connection dangling while a fresh socket
      silently reconnects underneath it. The pre-existing
      `targetId === myUserId` branch in the `"participant-removed"`
      handler was kept as a defensive fallback only, with its doc comment
      corrected to state what was actually verified.

      **Item 2 (isLive) — honest, documented scope boundary, not a
      fabricated signal**: skrimchat-signaling has no REST/WS mechanism
      for querying a world-voice room's live membership without actually
      joining it (which would itself create a real `room_members` row —
      not appropriate just to render a status badge). `isLive` therefore
      reflects THIS device's own real connection state
      (`activeRoom.worldId === world.id && activeRoom.isLive`), not
      "is anyone, anywhere, currently in this room" — a world whose voice
      room is live for OTHER members who haven't joined from this device
      shows as "no active room" until this device joins. Flagged rather
      than invented; a real fix would need a new signaling-side discovery
      endpoint, out of this pass's scope (backend declared complete for
      Phase 16).

      **Item 6 (owner/admin override) — real UI change, not just backend
      capability**: `userState.isWorldAdmin` (new field, set via
      `WorldTab`'s effect reading `useWorldMembership().level === "admin"`)
      makes `VoiceRoomControls`' `canModerate` true even when
      `userState.role !== "host"` — mirrors authorizationService.ts's
      `isHostOrModerator` owner/admin override (decision #1) exactly. The
      Manage sheet, its speaker-row mute/demote/kick buttons, and the
      Transfer-Host flow are now shown to (and actually usable by) such a
      user; a plain member or a listener who isn't a world owner/admin
      still sees none of it, same as before.

      **Item 7 (teardown) — real, not cosmetic**: `leaveRoom()`/
      `MinimizedRoomBar`'s leave button/VoiceRoomControls' "Leave Quietly"
      now call the real `leaveWorldVoiceRoom()` path (previously all three
      only ever flipped local `status`, leaving any real connection
      dangling — confirmed by grep before this fix, not assumed). "End
      Room" fires the real teardown immediately in the background via a
      new `beginRealTeardown()` store action while keeping the existing
      2s fire-dying cosmetic animation on top, rather than either blocking
      the animation on the network round trip or leaving the connection
      open for its duration. Honest limitation: there is no real
      "force-end for everyone" server message — "End Room" only really
      ends the session for real if this participant happens to be the
      room's last member; every other remaining participant just sees
      this account leave, identically to an ordinary "Leave Quietly".
      `RoomSummary` shows real `sessionStats` (peak listeners/speakers,
      reaction count, all tracked locally from real events during the
      session) for a World room, falling back to the exact original
      hardcoded numbers for an Orbit room.

      **Verified against the real running signaling server** (this repo's
      own docker-compose Postgres/Redis, `POSTGRES_PORT=5442
      REDIS_PORT=6390`), not just schema reading: confirmed clean baseline
      first (260/260 permanent signaling tests), then a TEMPORARY test file
      (`test/tmp-worlds-voice-verification.test.ts`, written, run, deleted
      — not part of the permanent suite; confirmed the sibling repo's test
      directory is back to its original 11 files and 260/260 afterward)
      covering, end-to-end against the real server: `world_members`-gated
      join acceptance/rejection; first-claim-wins host race
      (`room_members.role` verified directly via SQL); real per-role SFU
      `media-routing-plan` with `encryptionGroupId: null` and a decoded
      LiveKit JWT grant (`canPublish: true` for host, `false` for a
      never-approved listener); raise-hand -> approve-speaker ->
      reconnect actually receiving `canPublish:true`, and
      demote-speaker -> reconnect actually receiving `canPublish:false`
      again (the exact live round-trip `reconnectWorldVoiceRoom` depends
      on); `host-lock-room` blocking a brand-new member's first join while
      NOT blocking an existing member's rejoin (documented "rejoin
      bypasses lock"); `host-mute-participant`/`host-remove-participant`
      broadcasting for real with the room_members row actually deleted
      (this is where the participant-removed-ordering finding above was
      made); `voice-room-transfer-host` rejecting a non-host/non-admin and
      succeeding for a real world ADMIN who is NOT the session's host
      (decision #1, item 6's own core requirement); and session teardown
      actually wiping `room_members` on last-member-leave, proven by a
      fresh session afterward re-winning the host claim. `npx tsc --noEmit`,
      `npm run build`, and `npx vitest run` (32/32) all pass in main-app
      throughout.

      Files changed: `src/lib/e2e/calling/sfuCall.ts`,
      `src/lib/e2e/calling/callEngine.ts`,
      `src/lib/worldVoice/worldVoiceRoomId.ts` (new),
      `src/store/voiceRoomStore.ts` (rewritten — Orbit's original actions
      kept byte-for-byte, real actions added additively),
      `src/screens/WorldDetailScreen.tsx`, `src/components/VoiceRoom.tsx`,
      `src/components/MinimizedRoomBar.tsx`. No signaling-repo files
      changed (temporary test only, deleted). Wiki and monetization
      backend (Phase 17) were not touched.

## Scoping note (2026-07-15, no code changes) — wiring location/contact/
## reactions/polls off local-only state onto the real signaling connection
Scoping-only pass (per instruction) tracing four `ChatThreadScreen.tsx`
handlers that currently only touch local `messages` state and never call
`sendAttachmentEnvelope`/`broadcastEncryptedEnvelope`/`socket.send`. Traced
against both this repo and `../skrimchat-signaling-phase6-production-
hardening`'s actual current source (post the live-chat-attachment/
message-read/multi-device-routing fixes and the poll-vote race fix
recorded above), not assumed from the earlier phase write-ups.

**1. Location sharing (`handleSendAttachment`'s `'location'` branch,
ChatThreadScreen.tsx:1652) — quick wiring, main-app-only.**
`AttachmentPicker.tsx`'s location step (around line 431) has no real
geolocation at all — no `navigator.geolocation` call anywhere, just a
hardcoded mock map and a hardcoded `{ name: 'Nellore, Andhra Pradesh',
country: 'India' }` passed to `onSendLocation`. `LocationMessage`
(types.ts:155) is `{ name, country }` — two short strings, one-shot, no
lat/lng, no "share live location for N minutes" concept anywhere in the
UI. Confirmed `liveChatAttachmentMessageSchema` (messageSchemas.ts:352) is
a generic `z.record(string, unknown)` payload/envelope capped at 16,000
bytes — NOT tied to `cdnUrl`/`fileKeyB64`/`fileIvB64` — so the server
already accepts arbitrary small JSON like `{name, country}` under the
existing `"live-chat-attachment"` type with zero schema change. The only
real obstacle is main-app's own `sendAttachmentEnvelope` helper
(ChatThreadScreen.tsx:1717): it hard-gates on
`if (!meta.cdnUrl || !meta.fileKeyB64 || !meta.fileIvB64) return;`, which
would silently no-op for a location payload as-is. Wiring is: either loosen
that gate for a `'location'` attachmentType (skip the file-key checks,
still branch group-plaintext vs 1:1-`broadcastEncryptedEnvelope` exactly
like photo/video/file already do) or add a tiny sibling send call. Either
way, zero signaling-repo change. If a FUTURE phase wants real GPS
coordinates and/or continuously-updating live location, that's new scope
(different payload shape, a repeating-send mechanism, explicit stop/expiry)
— not needed for what the UI currently produces.

**2. Contact sharing (`handleSendContact`, ChatThreadScreen.tsx:1752) —
quick wiring, main-app-only, same mechanism as #1.** `ContactShareMessage`
(types.ts:181) is `{ userId, displayName, handle, avatar, mutualFriends? }`
— plain display metadata, well under the same 16,000-byte generic
`live-chat-attachment` payload cap, no cdnUrl/file-key fields needed either.
`MessageBubble.tsx`'s `contact_share` case (line 783) only renders this
data (avatar/name/handle/mutual-friends count) plus a "View Profile" button
with no wired `onClick` — nothing downstream depends on `contact.userId`
resolving to a real signaling `sub`, so this is purely a display-card send,
not a live-identity handoff. Same fix shape as #1: reuse
`broadcastEncryptedEnvelope("live-chat-attachment", ...)` for 1:1 /
plaintext `socket.send` for group, bypassing `sendAttachmentEnvelope`'s
file-key gate. No signaling change needed.

**3. Per-message reactions (`handleReact`, ChatThreadScreen.tsx:1784) —
needs new signaling-side work first. Confirmed, not just re-assumed.**
Read `reactionMessageSchema` directly (messageSchemas.ts:386):
`{ type: "reaction", emoji }` — no `messageId`, and `handleReaction`
(server.ts:1021) broadcasts `{ type, userId: info.userId, emoji,
timestamp }` to the whole room. This is the same room-scoped
floating-emoji-burst mechanism Phase 11 wired up for calls/streams — it
has no concept of "which message" and can't be repurposed for per-message
reactions without a schema change, confirmed by reading the current
source rather than trusting the earlier note. A real implementation needs,
signaling-side:
  - A new message type (e.g. `"message-reaction"`) with `messageId` +
    `emoji` + an add/remove action, shaped as a dual `envelope`/`payload`
    schema exactly like `liveChatAttachmentMessageSchema` (1:1 goes through
    `encryptedEnvelopeSchema`, group chat gets a plaintext `payload`),
    plus `...deviceRoutingFieldsSchema` (`senderDeviceId`/`targetDeviceId`)
    so Phase 6's per-device multi-device fan-out/self-sync-exclusion logic
    works for reactions the same way it now correctly does (post the
    2026-07-15 routing-fields fix) for live-chat-message/message-recall/
    message-edit/view-once-opened/live-chat-attachment/message-read.
  - A handler that relays only (this server doesn't need to interpret a
    reaction's content, same "opaque blob" treatment as recall/edit).
  - A rate-limit bucket entry in `wsRateLimiter.ts`'s per-(userId,type)
    map — most naturally the existing `"chat"` bucket (`message-recall`/
    `message-edit`/`live-chat-attachment`/`message-read` all already share
    it), not the `"reaction"` bucket (that one's sized for the
    high-frequency call/stream emoji-burst case, a different traffic
    shape).
  main-app's `handleReact` already computes the right toggle-add/remove
  logic locally (`reactions?: Record<emoji, string[]>`, types.ts:11) — once
  the schema/handler exist, main-app's wiring is a straightforward
  broadcastEncryptedEnvelope/socket.send call mirroring recall/edit. But
  the signaling-side piece must come first; this is not a main-app-only
  task as written today.

**4. Polls (`handleSendPoll`/`handleVotePoll`, ChatThreadScreen.tsx:1766,
1433) — partially wiring, but with a real, confirmed authorization
mismatch, not pure wiring.** `pollStartMessageSchema`/`pollVoteMessageSchema`/
`pollEndMessageSchema` (messageSchemas.ts:567-589) match main-app's
`PollMessage` shape (types.ts:192) closely — `question`, `options: {id,
text}` (server adds `votes: []`/tallies via `getPollOptionsWithVotes`,
matching `votes: string[]`), `multiSelect` — the one mismatch is `endsAt`:
main-app's is `number`, the server's is `z.string().optional()`
(client-advisory only either way), a trivial `.toString()`/ISO-string fix.
Voting (`handleVotePoll` -> `poll-vote`) has NO host/moderator check
(`pollVoteMessageSchema` doc comment: "Any room member may vote") — that
part is genuinely pure wiring.
  **Starting/ending a poll is not pure wiring.** `pollStartMessageSchema`'s
  doc comment says host/co-host/moderator-only via `canManageStreamChat`
  (streamAuthorizationService.ts:54), which is `isAcceptedStreamHost` OR
  `isRoomMemberHostOrModerator` — the latter requires a `room_members` row
  with `role IN ('host','moderator')`. Traced how that row gets created for
  an ad hoc (non-`POST /streams`) room: `authorizationService.ts`'s
  `provisionAdHocCallRoom`/`ensureRoomMembership` (lines ~304-378) give
  `role='host'` ONLY to whoever's `"join"` call wins the race to
  auto-provision the room (enforced by the `room_members_one_host_per_room_idx`
  partial unique index) — every subsequent joiner gets `role='member'`.
  Confirmed `ChatThreadScreen.tsx`'s own chat-room join (line ~365-370)
  sends `{ type: "join", roomId: chatId, ... }` through this EXACT same
  path — the same ad hoc room mechanism Phase 11.5/12 already established
  for group calls, now confirmed to apply to plain text-chat rooms too.
  **Net effect: whichever participant's chat screen happens to connect to
  a given chatId room FIRST becomes its permanent `role='host'`; every
  other participant in that same chat (1:1 or group) is `role='member'`
  forever after, and would get silently rejected (or an explicit
  authorization error, depending on how `poll-start`'s handler surfaces
  a failed `canManageStreamChat` check) if they tried to start or end a
  poll.** This is a confirmed answer to the "unverified" flag Phase 12's
  own collab-room poll section left open (CLAUDE.md, Phase 12 entry) —
  same underlying `canManageStreamChat` mechanism, now traced end-to-end
  against the authorization source rather than left as a guess. Any real
  in-chat poll feature needs one of: a signaling-side authorization
  change (e.g. let any `room_members` row, not just host/moderator, start
  a poll in a non-stream ad hoc room — mirroring `poll-vote`'s and the new
  `task-*` actions' "any joined member" posture, which `canManageStreamChat`
  currently does NOT offer as an option), or a main-app-side acceptance
  that only the room's accidental first-joiner can ever start/end a poll
  in a given chat — the latter is a bad user experience for a chat feature
  where any participant should reasonably expect to start a poll.

**Bottom line**: #1 and #2 are quick, main-app-only wiring (reuse the
already-fixed, already-generic `live-chat-attachment` type). #3 needs new
signaling-side schema/handler/rate-limit work before any main-app wiring
is useful. #4's voting path is pure wiring; its start/end path has a real,
now-confirmed authorization gap that needs a signaling-side decision
before it can work correctly for a normal (non-first-joiner) chat
participant.

**Follow-up (2026-07-15) — #1 and #2 implemented.** Both now send for
real, main-app-only, no signaling-repo change (as scoped above).

`sendAttachmentEnvelope`'s type union widened to include `'location' |
'contact'`, and its hard gate (`if (!meta.cdnUrl || !meta.fileKeyB64 ||
!meta.fileIvB64) return;`) now only applies to the four file-based types
(`isFileBased` check) — location/contact carry their data inline and skip
it entirely. `handleSendAttachment`'s `'location'` branch now calls
`sendAttachmentEnvelope('location', newMessageId, false, { name:
data.name, country: data.country })` instead of only faking a local
'sent' status. `handleSendContact` now calls `sendAttachmentEnvelope(
'contact', contactMsg.id, false, { userId, displayName, handle, avatar,
mutualFriends })` the same way. Both ride the exact same dual-shape path
photo/video/file already use: 1:1 via `broadcastEncryptedEnvelope`
(per-device fan-out, real Double Ratchet `encryptMessage` over the whole
JSON payload — no separate encryption scheme needed, since there's no
file/CDN component to protect with `fileEncryption.ts`'s per-file
AES-256-GCM key the way photo/video/file/voice need), group chats via a
plaintext `payload` (matching group TEXT's existing boundary). Receive
side: `ChatThreadScreen.tsx`'s incoming `live-chat-attachment` handler
gained `payload.attachmentType === 'location'` /`'contact'` branches
reconstructing a `LocationMessage`/`ContactShareMessage` from the
decrypted (or, for group, plaintext) payload — same pattern as the
existing photo/video/file/voice branches, no `uploadProgress` field
(neither type declares one).

Verified: `npx tsc --noEmit`, `npm run build`, `npx vitest run` (32/32)
all pass in main-app.

**Also verified against the real signaling server, not just schema
reading** — brought up this repo's own `docker-compose.yml` Postgres/Redis
(`POSTGRES_PORT=5442 REDIS_PORT=6390 docker compose up -d postgres
redis`, matching `test/helpers/testEnv.ts`'s expected ports exactly) and
ran `../skrimchat-signaling-phase6-production-hardening`'s own real test
suite (`npm test`, which boots the REAL `src/server.ts` in-process per
`test/helpers/testServer.ts`, JWT-verified via a real locally-generated
RSA keypair + `nock`-intercepted JWKS endpoint — not a stub of the
business logic) against that live infrastructure: **203/203 pass**,
including the pre-existing `live-chat-attachment` relay/self-sync/
device-routing/rate-limit tests and the pre-existing location/contact-
shaped content tests in `part9-chat-content-delivery.test.ts`.

On top of that, added a TEMPORARY test file
(`test/tmp-location-contact-verification.test.ts`, deleted immediately
after this verification run — not part of the permanent suite) that sent
the EXACT payload shapes this fix's code now constructs (flat
`{kind:'attachment', attachmentType:'location', name, country}` and
`{kind:'attachment', attachmentType:'contact', userId, displayName,
handle, avatar, mutualFriends}`) through the real running server: group
chat's plaintext-`payload` shape confirmed byte-for-byte relay of these
exact field names/values (5/5 assertions passed, including an
`mutualFriends: undefined` case), and 1:1's encrypted-`envelope` shape
confirmed delivery to the intended peer only with zero leakage to an
outsider in a different room (matching Part 9's own isolation-test
convention). Each test also ran this fix's exact receive-side
reconstruction expression against the relayed payload and asserted it
produces the correct `LocationMessage`/`ContactShareMessage` shape.
Confirmed afterward that the sibling repo's test directory is back to its
original 9 files and its full suite still passes at 203/203 — no
permanent change was made there.

**Honest residual gap, not covered by any of the above**: this verifies
the wire relay (real server, real Postgres/Redis) and the payload-shape
construction/reconstruction logic (this fix's actual new code) in
isolation. It does NOT exercise main-app's real X3DH/Double Ratchet
session establishment end-to-end (`src/lib/e2e/session.ts` +
`keyStorage.ts`'s IndexedDB-backed identity/prekey storage) against the
live server's real `/keys/bundle/:userId` route, nor two real logged-in
browser sessions — that would need a from-scratch dual-process test
harness this project has never built for the real (non-`crypto/`) e2e
library, and the actual encrypt/decrypt step itself is unchanged,
pre-existing code already relied on by every other attachment type since
Phase 5/6. Same class of "structurally verified, not live-round-tripped
under a real Cognito login" caveat every other networked phase in this
file already carries.

**Follow-up (2026-07-15) — #4 (chat polls) wired for real, both send AND
receive.** `handleSendPoll`/`handleVotePoll` (ChatThreadScreen.tsx) no
longer simulate poll state locally — they send real `poll-start`/
`poll-vote` (pollStartMessageSchema/pollVoteMessageSchema) directly over
the chat room's existing WS connection (the same one `join`/
`live-chat-message`/etc. already use — no new connection). A new
`handleEndPoll` sends real `poll-end`; MessageBubble.tsx's poll bubble
gained an "End Poll" button (previously no explicit end action existed
anywhere in this UI) shown only to the poll's own sender — a client-side
simplification for "who owns ending it" in a plain chat thread, not a
server requirement (the server itself allows any joined member to end
any poll, same posture as starting/voting).

Unlike text/attachments, poll-start/poll-vote/poll-end are **plaintext,
room-scoped broadcasts** — same wire category as raise-hand/reaction, no
`envelope`/per-device encryption at all (confirmed by reading
`pollStartMessageSchema`/`pollVoteMessageSchema`/`pollEndMessageSchema`
directly: flat top-level fields, no envelope wrapper). This means poll
question/options/votes are visible to the signaling server in the clear,
even inside an otherwise E2E-encrypted 1:1 chat — an inherent limitation
of this schema as already designed for Phase 11/12's call/collab-room
polls, not something introduced or fixable by this wiring pass. Flagged
here rather than silently left implicit.

Since the server allows only ONE active poll per room at a time (Redis
`poll:{roomId}:...`, `POLL_ALREADY_ACTIVE` otherwise) but this chat UI
lets poll messages accumulate in history like any other message, a new
`pollId?: string`/`ended?: boolean` pair was added to `PollMessage.poll`
(types.ts, additive) so later `poll-vote`/`poll-end` sends and incoming
`poll-vote-update`/`poll-ended` broadcasts can be correlated to the right
message by the SERVER's real pollId — never by the message's own local
`id` (the two only match for the sender's own device, and even then only
after confirmation; a fresh incoming `poll-started` from a peer or from
one of this account's own other devices gets a new `poll_${pollId}`-keyed
message instead). The sender's own poll message is appended optimistically
as `status: 'sending'` and only flips to `'sent'` (with `pollId` attached)
once the server's own `poll-started` echo comes back — matching this
file's Phase 6 convention of never assuming a send succeeded before the
server confirms it. If `poll-start` is rejected (most likely
`POLL_ALREADY_ACTIVE` if another poll is already running in that room),
the optimistic placeholder is removed rather than left stuck in
`'sending'` forever. Votes are NOT applied optimistically at all — the
UI waits for the real `poll-vote-update` (which the voter itself also
receives, no `excludeUserId`) as the single source of truth, avoiding any
local/server double-count risk.

**multiSelect**: confirmed the composer (`ChatThreadScreen.tsx`'s poll-
creator sheet) has no multiSelect toggle at all — it always sends
`multiSelect: false`, matching this UI's pre-existing single-select-only
behavior exactly (unlike `StreamPoll.tsx`'s call/collab-room polls, which
do expose the checkbox). The schema/server fully support `multiSelect` as
optional either way, so this is a deliberate UI scope choice carried
forward unchanged, not a wire-format gap — verified via a real
single-select vote SWITCH round-trip (see below) rather than assumed.

**Verified against the real running signaling server**, not just schema
reading — same `docker compose up -d postgres redis` setup as the
location/contact fix above, then `npm test` (207/207, up from 203/203 —
this repo gained a `part2-message-coverage.test.ts` poll lifecycle test
since that entry was written) as a clean baseline. Confirmed the
permanent suite's own poll test uses the room's HOST to start/end and
only a non-host to vote — it does not exercise the specific scenario this
fix's client code depends on. Added a TEMPORARY test file
(`test/tmp-poll-nonhost-verification.test.ts`, deleted immediately after
this verification run — not part of the permanent suite) that has a
NON-host, ordinary joined member — exactly what any real main-app chat
participant is, per this file's own "Fix: poll-authorization gap" finding
above — start a poll, both members vote, the host switches its vote
(single-select swap, exercising the real atomic `CAST_VOTE_SCRIPT` Lua
path), the non-host starter ends it, and a vote sent after end is
confirmed rejected with `POLL_NOT_FOUND` rather than silently accepted.
All assertions passed. Confirmed afterward that the sibling repo's test
directory is back to its original 9 files and its full suite still passes
at 207/207 — no permanent change was made there.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app. Files changed: `src/types.ts`, `src/screens/
ChatThreadScreen.tsx`, `src/components/MessageList.tsx`,
`src/components/MessageBubble.tsx`. No signaling-repo changes needed —
the schema/handler/authorization fix this wiring depends on already
shipped (see the "Fix: poll-authorization gap" finding above).

## Fix: 1:1 chat asymmetric room id (confirmed by the signaling repo's
## room-join investigation, 2026-07-16)
**Root cause, confirmed by reading the code rather than assumed**: 1:1
chat had no `derivePairRoomId`-equivalent the way calling has had since
GAP1. `ChatThreadScreen.tsx`'s WS `"join"` message sent `roomId: chatId`
directly, and `chatId` (e.g. `"custom_<username>"`, from
`mockChatDirectory.ts`) is a per-account, often-mock local identity —
Account A's chat with B navigates to `custom_B` (keyed off A's own view
of "the other person's" username, `ConnectScreen.tsx`'s
`AddContactByUsernameSheet` `onResolved` callback), while Account B's
chat with the SAME conversation navigates to `custom_A`. Joining a room
keyed by that string means each real account joins a DIFFERENT,
uniquely-named room for the same conversation — real-time text messages
were broadcast to a room the other party was never actually in, a
room-address-mismatch bug independent of any signaling-side authorization
fix.

**Fix**: new `src/lib/chatRoomId.ts` — `deriveChatPairRoomId(userIdA,
userIdB)`, deterministic and symmetric (sorted, `chat_`-prefixed, same
128-char truncation as `callEngine.ts`'s `derivePairRoomId`), mirroring
that GAP1 fix's algorithm exactly but kept as its own function/namespace
rather than imported from the calling module — a chat room and a call
room for the same real user pair must never collide into the same
server-side room, even though chat and calls run on separate WebSocket
connections that can both be open at once.

`ChatThreadScreen.tsx`'s new `wsRoomId` (computed alongside the existing
`myUserId`/`peerUserId`) is `deriveChatPairRoomId(myUserId,
resolvedChat.signalingUserId)` for a 1:1 chat whose contact was resolved
via "Add Contact by Username" (the same precondition 1:1 **calls**
already require post-GAP1 — `resolvedChat.signalingUserId` is the exact
same field `onVoiceCall`/`onVideoCall` already read). The `"join"`
message now sends `roomId: wsRoomId` instead of `roomId: chatId`; the
join effect's dependency array gained `resolvedChat.signalingUserId` so
a contact resolved while the chat is already open reconnects to the
correct room rather than waiting for a remount. **Group chats are
unaffected** — `wsRoomId` falls back to `chatId` whenever `isGroupChat`,
preserving `startGroupCall(chatId, ...)`'s existing `roomId === chatId`
convention exactly (Phase 11.5/12 both depend on this).

**Deliberately does NOT touch `chatId` itself, `ConnectScreen.tsx`'s
`custom_<username>` navigation, or `mockChatDirectory.ts`.** Investigated
first, per this fix's own instructions: `chatId` is the route param
(`/chat/:id`) AND the local storage key for message history
(`skrimchat_messages_<chatId>`), theme, chat locks (`chatLock.ts`'s
`LOCKED_CHATS_KEY` array of chatIds), folders (`chatFolders.ts`), the
offline/scheduled outbox (`messageOutbox.ts`'s `getOutboxForChat`), and
read-receipt overrides (`readReceiptSettings.ts`) — none of that is or
was ever keyed by a WS room id, only by `chatId`, so there is nothing to
migrate or reconcile. This is the same `chatId`-vs-real-time-room-id
separation GAP1 already established for calls (`chatId` stays the local/
routing identity; a freshly derived id addresses the real-time relay
only) — confirmed no other code path anywhere in `src/` sends a `"join"`
message besides these same two files (`ChatThreadScreen.tsx` and
`callEngine.ts`), so there was no third call site needing the same fix.

A contact never resolved via "Add Contact by Username" (every
`MOCK_CHATS` entry, and any `custom_<username>` chat opened without that
flow) has no real `signalingUserId` to derive from — `wsRoomId` falls
back to the legacy `chatId`-keyed room, i.e. the same
non-functional-for-real-delivery status quo that contact already had,
not a new regression or a new error state (unlike 1:1 calls, which do
hard-fail with a clear `callError` for the same unresolved case — chat
was deliberately left soft-failing here to avoid turning every
pre-existing mock chat thread into a visible error on load).

**Verified with a throwaway test** (`src/lib/tmp-chatRoomId-
verification.test.ts`, written, run, then deleted — not part of the
permanent suite): confirmed `deriveChatPairRoomId(userA, userB) ===
deriveChatPairRoomId(userB, userA)` (symmetric regardless of which
account's `myUserId`/`peer` order it's called with — the actual
Account-A-computes vs Account-B-computes scenario), confirmed the
derived id differs from both legacy per-account asymmetric strings, and
confirmed the 128-char truncation stays symmetric for long real userIds.
**Not verified as a live WS round-trip** — no live signaling deployment
reachable from this sandbox, same honest split every other networked fix
in this file already carries; the wire shape (`type: "join"`, `roomId`,
`userId`, `token`) is unchanged from before this fix, only the `roomId`
value itself changed, so this carries the same "structurally correct,
untested live" status the original `roomId: chatId` code already had.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all
pass. Files changed: `src/lib/chatRoomId.ts` (new),
`src/screens/ChatThreadScreen.tsx` (import, `wsRoomId` computation, one
join-message field, one effect dependency array). No other files
touched — `ConnectScreen.tsx`/`mockChatDirectory.ts`/`callEngine.ts` were
read for investigation but not modified, per the "nothing outside
`chatId`'s local-identity role needed to change" conclusion above.

## Fix: Orbit v1 Phase 2 — real icebreaker requests (2026-07-17)
Wired main-app's icebreaker request flow to the real
`POST/GET /orbit/requests` + `POST /orbit/requests/:id/accept|decline`
backend (skrimchat-signaling's `orbitRegistry.ts`/`orbitService.ts`,
already shipped ahead of this client wiring). Replaces `useOrbit.ts`'s old
`sendRequest()` mock (localStorage `PendingRequest` list + a
`setTimeout`/`Math.random() > 0.25` coin-flip "acceptance," no sender
identity ever recorded, no transport, no second device could ever see
it) with real, server-persisted per-pair request records.

**1. Mock flow removed.** `sendRequest()` (`useOrbit.ts`) now calls
`createOrbitRequest()` (new, `orbitApi.ts`) — real `POST /orbit/requests`.
The coin-flip/`setTimeout` is gone entirely; real acceptance only ever
arrives via the actual recipient's own real accept action, surfaced back
to this device through polling (see #2).

**2. Real request listing.** New `listOrbitRequests()` (`orbitApi.ts`) —
`GET /orbit/requests`, returning the server's own `{incoming, outgoing}`
split (never derived client-side). `useOrbit.ts` holds these as
`incomingRequests`/`outgoingRequests` state, refetched once when the
profile becomes ready and then polled every 20s — there is no push/WS
channel for icebreaker requests (same honest "diff-on-fetch, not
realtime" limitation this app already documented for new-device detection
in Phase 7's `deviceSessionWatcher.ts`). `requestStatusFor(userId)` derives
a real `RequestStatus` from these two arrays (`'accepted'` wins outright,
then a real pending `'received'`, then a real pending `'sent'`, then a
reactive `'nobody_first_blocked'` — see #5 — then `'declined'`, else
`'none'`) — `OrbitUserCard.tsx`/`OrbitScreen.tsx` now correctly distinguish
"you sent this" from "you received this," which the mock never did (mock
`accepted`/`requests` state had no directional concept at all beyond a
single flat list keyed by the other user's id).

**3. Real accept/decline UI added — did not previously exist.** Confirmed
by grep before building: `acceptRequest`/`declineRequest` existed in the
old `useOrbit.ts` but were never called from `OrbitScreen.tsx` or any
other component — the coin-flip meant no real user-facing accept/decline
affordance was ever wired up. Now real, in two places: (a)
`OrbitUserCard.tsx` shows inline Accept/Decline buttons directly on a
candidate's card when `status === 'received'` and that candidate is still
in the current nearby-candidates list; (b) new
`IcebreakerRequestsSheet.tsx`, opened from a new inbox/bell button in
`OrbitScreen.tsx`'s header (badge = real pending-incoming count), lists
every real pending incoming request regardless of whether the sender is
still in `visibleUsers` — necessary because a real request can persist
after the sender's presence expires or leaves the current radius/filter,
at which point their card would otherwise never show the request at all.
Sender display for an incoming request not in the current candidate list
falls back to a deterministic placeholder (`Orbit user #<last 6 chars>` +
a dicebear avatar seeded by the real userId) — mirrors
`groupChatMembership.ts`'s `resolveGroupSenderDisplay` placeholder
convention exactly, since there is no `GET` endpoint to fetch another
user's Orbit profile by id (only `GET /presence/orbit/profile` for the
caller's own profile). Both accept/decline paths call the real
`acceptOrbitRequest()`/`declineOrbitRequest()` (`orbitApi.ts`) —
recipient-only and race-safe server-side, not re-checked client-side.

**4. Real rejection reasons surfaced distinctly.** `orbitApi.ts` throws a
distinct typed error per server rejection class — `OrbitRequestBlockedError`
(403, blocked pair, generic non-revealing message per the server's own
design), `OrbitNobodyFirstError` (403 with the server's `NOBODY_FIRST`
code), `OrbitRequestRateLimitedError` (429), `OrbitRequestConflictError`
(409, already responded to) — and `sendRequest()`/`acceptIncomingRequest()`/
`declineIncomingRequest()` return a discriminated result object
(`{ok:true,...} | {ok:false, reason, message}`) instead of throwing past
the hook boundary. `IcebreakerSheet.tsx`, `OrbitUserCard.tsx`, and
`IcebreakerRequestsSheet.tsx` all render the real `message` inline (a
persistent banner/line, not a raw status code or a silent no-op) instead
of a generic failure.

**5. `nobody_first` UI consistency — honest, reactive-only, not
proactive.** Confirmed by reading `findNearby` in orbitService.ts
directly: `OrbitCandidate` (the real nearby-matching response) has no
`safetyMode` field at all — the server never tells a client which
candidates have `nobody_first` enabled. There is therefore no way to
proactively hide the "Say Hi" button for a candidate who would reject an
unsolicited first request; the send button stays visible until a real
attempt is actually rejected. When that happens (`OrbitNobodyFirstError`),
`useOrbit.ts` remembers that userId in a session-only `nobodyFirstBlockedIds`
set and `requestStatusFor` returns a new `'nobody_first_blocked'` status,
which `OrbitUserCard.tsx` renders as a disabled "They must message you
first" pill in place of the button — so a second attempt against the same
known-blocked candidate doesn't silently fail again, even though the
first attempt against any given candidate necessarily can. This is the
most honest behavior achievable given the real API shape — flagged here
rather than fabricating a client-side guess about a candidate's safety
mode. `OrbitSettingsSheet.tsx`'s own copy ("Nobody can message first" /
"You must send the first icebreaker," describing the toggle's effect on
the ENABLING user's own inbox) was re-confirmed accurate against the
real, now-live `createRequest` enforcement — no change needed there.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, confirmed the `orbit_requests`
table already existed from the Phase 1 migration run). Baseline 260/260
permanent signaling tests passed first (11 files), then a TEMPORARY test
file (`test/tmp-orbit-requests-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 11 files and 260/260 afterward)
covering, end-to-end against the real server: real request creation with
`GET /orbit/requests` correctly splitting incoming vs outgoing for each
side of the pair; real accept by the actual recipient succeeding, then a
repeat accept/decline correctly 409-conflicting; real decline by the
actual recipient succeeding; the sender attempting to respond to their
own sent request correctly 403-forbidden (recipient-only enforced); a
nonexistent request id correctly 404ing; a blocked pair correctly
403-rejected with a generic message and no `code` field; `nobody_first`
correctly 403-rejecting an unsolicited stranger with `code: "NOBODY_FIRST"`,
then correctly ALLOWING the protected user to message first, then
correctly allowing a reply back once that pair has real prior contact;
self-request correctly 400-rejected; and the per-pair rate limit
(3 requests/15min) correctly producing a 429 distinct from every other
rejection class. All 9 assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app. Files changed: `src/lib/orbitApi.ts`, `src/hooks/useOrbit.ts`,
`src/components/orbit/IcebreakerSheet.tsx`,
`src/components/orbit/OrbitUserCard.tsx`,
`src/components/orbit/IcebreakerRequestsSheet.tsx` (new),
`src/screens/OrbitScreen.tsx`. No signaling-repo files changed (temporary
test only, deleted). `OrbitSettingsSheet.tsx`/`OrbitProfileSetupSheet.tsx`
were read for investigation but not modified.

**Out of scope, per instruction — untouched by this pass**: free-text
chat, the reveal→handoff mechanism (the existing `/chat/<userId>`
navigation on `'accepted'` status is unchanged, still the same
pre-existing mock-adjacent handoff this file's earlier Orbit finding
describes), Orbit rooms, and reputation scoring.

**UPDATE — the `/chat/<userId>` navigation described above was itself the
identity-exposure gap fixed by the very next pass below.** That direct
`navigate(/chat/${user.id})` on `'accepted'` status was, at the time this
paragraph was written, navigating with the candidate's REAL user_id (the
publicId boundary didn't exist yet). The next Orbit pass introduces a
dedicated publicId/reveal contract server-side and closes this exact gap
client-side — see "Fix: Orbit opaque-identifier contract" below.

## Fix: Orbit opaque-identifier contract (publicId everywhere except a
## dedicated reveal endpoint, 2026-07-17)
Signaling-side (already shipped ahead of this client wiring, confirmed by
reading `src/orbitRegistry.ts`/`orbitSchemas.ts`/`services/orbitService.ts`
directly, not assumed) closed a real identity-exposure gap: `GET
/presence/orbit/users`, `POST /orbit/requests`, `GET /orbit/requests`, and
the block/report routes used to disclose/require a candidate's REAL
Cognito `sub` directly — meaning `OrbitScreen.tsx`'s `handleOpenProfile`
(documented in the "UPDATE" note just above) was navigating to
`/chat/<realUserId>` using an identity that had been exposed at MATCH
time, before any icebreaker was ever sent, let alone accepted. Every
Orbit-facing route now speaks a per-profile opaque `publicId`
(`orbit_profiles.public_id`) instead. The ONE deliberate exception is a
new `POST /orbit/requests/:id/reveal` — gated on the request being
`'accepted'` AND the caller being one of its two real parties — the sole
place a real user_id is ever disclosed.

**1. `src/lib/orbitApi.ts` rewritten to the new contract.**
`OrbitCandidate.userId` → `publicId`; `blockOrbitUser`/`unblockOrbitUser`/
`reportOrbitUser` now take `blockedPublicId`/`reportedPublicId`;
`OrbitReportRow.reportedUserId` → `reportedPublicId` (the server
deliberately does NOT echo back the resolved real id here); `OrbitRequestRow`
rewritten to match the server's `PublicOrbitRequestView` exactly —
`counterpartPublicId` + `direction: 'incoming'|'outgoing'` replacing
`fromUserId`/`toUserId` (this shape never requires the client to compare
against its own identity to figure out who's who, and never has to echo
the caller's own id back either); `createOrbitRequest` now takes
`toPublicId`. New `revealOrbitRequest(requestId)` calls the reveal
endpoint and a new `OrbitRevealForbiddenError` distinguishes its 403 from
every other rejection class already defined there.

**2. New `src/lib/orbitReveal.ts`** — a small localStorage cache, keyed by
a REAL signalingUserId, storing only a nickname/avatar snapshot for
display. Written to ONLY from a successful reveal response (never from a
publicId alone), and exposes `chatIdForRevealedOrbitUser(userId)` →
`orbit_<userId>` — a stable, deterministic chatId so revealing the same
underlying account again lands on the same thread rather than
fragmenting history.

**3. `src/lib/mock/mockChatDirectory.ts` gained an `orbit_` chatId
branch**, parallel to the existing `custom_<username>` one but simpler:
since the real userId is already encoded in the chatId itself (only ever
constructed after a real reveal succeeded), `getChatById` doesn't need any
resolution step to populate `signalingUserId` — it just slices it back out
of the route. The display-metadata cache from `orbitReveal.ts` only
supplies a nicer nickname/avatar than a bare placeholder; it's not on the
critical path for the chat to actually connect. This is what lets
`ChatThreadScreen.tsx`'s EXISTING `wsRoomId`/`startCall` machinery (GAP1,
the "Add Contact by Username" fix, etc. — all documented above) pick up a
revealed Orbit match with zero changes to that code — the whole handoff is
just "produce a chatId whose `signalingUserId` resolves to a real user_id,"
exactly what every other 1:1 contact path in this app already needs.

**4. `src/hooks/useOrbit.ts` rewritten around `publicId`.**
`OrbitUser.id` → `publicId` (renamed rather than left ambiguous, so no
future code can mistake it for a real id); `BlockedOrbitUser.userId` →
`publicId`; `requestStatusFor`/`incomingRequestFor` now match on
`counterpartPublicId`. New `acceptedRequestFor(publicId)` finds the real
accepted request (either direction) for a candidate. New `revealMatch
(publicId)`: looks up that accepted request, calls `revealOrbitRequest`,
saves the disclosed id + a display snapshot via `orbitReveal.ts`, and
returns `{ok:true, chatId}` ready to hand to `navigate()` — or a typed
failure reason (`no_accepted_request`/`forbidden`/`rate_limited`/`error`).
**Client-side enforcement, not just server-trust**: `revealMatch` can only
ever act on a request this hook has itself observed as `'accepted'` from a
real `GET /orbit/requests` response (`acceptedRequestFor`'s own lookup) —
there is no code path in this hook that stores or exposes a request id any
other way, so nothing here can call reveal against a pending/declined
request even by accident.

**5. Reveal is user-action-gated, not automatic on accept — traced
explicitly, not assumed.** Grepped every Orbit UI file for where a real
identity could be displayed, logged, or navigated with BEFORE this pass:
the only such path was `OrbitScreen.tsx`'s old `handleOpenProfile`
(described above). That function no longer navigates at all for an
accepted candidate — `OrbitUserCard.tsx`'s avatar tap and its new
"Message" button (replacing the old static "Connected" pill) both now
call a new `onStartChat` prop, wired to `OrbitScreen.tsx`'s
`handleStartChat`, which calls `revealMatch` and only then
`navigate('/chat/' + chatId)`. This is the ONLY call site of `revealMatch`
anywhere in the app. `revealMatch` is never called from any accept/decline
handler, any polling effect, or any render path — only from these two
explicit taps.

**6. Reveal failure handled inline, not silently.** `OrbitUserCard.tsx`'s
`handleStartChat` wraps `onStartChat` in try/catch (mirroring its
pre-existing `handleBlock`/`handleAccept`/`handleDecline` pattern) and
shows the thrown message inline (`startChatError`) rather than crashing or
failing silently — covers the `no_accepted_request`/`forbidden`/
`rate_limited` cases `revealMatch` can return, plus a network error.

**7. Every other Orbit consumer updated for the field renames**:
`IcebreakerRequestsSheet.tsx`'s `resolveSender` now matches
`counterpartPublicId`/`u.publicId` (only ever called with an `incoming`
row, whose counterpart is always the sender); `OrbitSettingsSheet.tsx`'s
blocked-users list and unblock action now use `publicId`;
`ReportUserSheet.tsx`'s `reportedUserId` prop doc comment was updated to
state it's now an opaque publicId when called from Orbit
(`OrbitUserCard.tsx` passes `user.publicId`) — its OTHER, pre-existing,
unrelated call site (`OtherUserProfileScreen.tsx`'s general/non-Orbit
report, already documented above as 100% mock data) is unaffected and was
not touched, per this pass's own scope.

**Honest quirk found while wiring, not a logic bug**: TypeScript's control-
flow narrowing on `RevealMatchResult`'s `ok: true | false` discriminant
failed to narrow via `if (!result.ok)` at the `OrbitScreen.tsx` call site
(reported the pre-narrowed union type) but succeeded via
`if (result.ok === false)` — the exact style already used by
`OrbitUserCard.tsx`/`IcebreakerSheet.tsx` for the pre-existing
`SendIcebreakerResult`/`RespondToIcebreakerResult` unions. Matched that
existing convention rather than chasing the narrowing discrepancy further.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (260/260 permanent signaling
tests, 11 files), then a TEMPORARY test file
(`test/tmp-orbit-publicid-reveal-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 11 files and 260/260 afterward)
covering, end-to-end against the real server with three real accounts:
nearby-matching candidates carrying `publicId` and NOT `userId`, with a
deep JSON string scan confirming the counterpart's real sub appears
nowhere in the response body; request creation via `toPublicId` returning
`counterpartPublicId`/`direction` with no `fromUserId`/`toUserId` and no
real sub anywhere in the response; `GET /orbit/requests` for both sides
correctly split by direction, same no-real-id scan; reveal correctly
rejected (403) while the request is still `'sent'`; reveal correctly
rejected for an unrelated third account even after acceptance; reveal
from EITHER real party after acceptance correctly returning exactly the
OTHER party's real sub (byte-for-byte match against the token each
account was actually signed with, not just "some string"); and block/
report correctly accepting `blockedPublicId`/`reportedPublicId` with the
report response's `reportedPublicId` echoed back and no real
`reportedUserId` field present. All assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/orbitApi.ts`,
`src/lib/orbitReveal.ts` (new), `src/lib/mock/mockChatDirectory.ts`,
`src/hooks/useOrbit.ts`, `src/components/orbit/OrbitUserCard.tsx`,
`src/components/orbit/IcebreakerRequestsSheet.tsx`,
`src/components/orbit/OrbitSettingsSheet.tsx`,
`src/components/ReportUserSheet.tsx` (doc comment only),
`src/screens/OrbitScreen.tsx`. No signaling-repo files changed (temporary
test only, deleted). `IcebreakerSheet.tsx`/`OrbitProfileSetupSheet.tsx`
were checked and confirmed to need no changes (neither references a
candidate id in a way this contract change touches).

**Untouched, per instruction, same as the prior Orbit pass**: free-text
anonymous chat, Orbit rooms, and reputation scoring. The reveal→handoff
itself now hands off to the EXISTING 1:1 chat/call system (unchanged) —
no new messaging infrastructure was built.

## Fix: Phase 3, Part 2 — reshare wiring (main-app side)
Wires main-app to skrimchat-signaling's real Phase 3 reshare backend:
`POST/GET /reposts/me`/`DELETE /reposts/:id` (mechanism #1, a pure
pointer — `src/repostsRegistry.ts`) and `POST /sparks`/`POST /vibes`'s
optional `resharedFromContentType`/`resharedFromContentId` (mechanism
#2, real content duplication — `src/contentRegistry.ts`), both already
shipped signaling-side ahead of this pass, confirmed by reading that
repo's source directly rather than assumed.

**Investigated first, per this pass's own instructions — found the
premise didn't fully hold.** The task described `PulseSheets.tsx`'s
`buildRepost`/`handleShareAsSpark` and `VibesScreen.tsx`'s reshare
handler as already calling `createSpark()`/`createVibe()` locally;
tracing the actual code found NONE of them called the real backend at
all before this pass — `buildRepost` only ever wrote a local
`skrimchat_reposts` wrapper, and both `handleShareAsSpark`/
`VibesScreen`'s `handleReshare` only ever called `saveRecord()`
(IndexedDB). Built accordingly: added the real calls (best-effort,
matching `PulseScreen.tsx`'s `SparkCreator`/composer "never block the
local publish" convention) rather than just adding fields to calls that
didn't exist.

**1. New `src/lib/repostsApi.ts`** — `createRepost`/`listReposts`/
`deleteRepost`, same conventions as `pulseContentApi.ts` (`accessToken`
auth, no localStorage fallback). Real route is `GET /reposts/me`, not
`GET /reposts` as initially described — confirmed by reading
`repostsRegistry.ts` directly. A new `RepostsApiError` (not
`PulseContentApiError` — kept separate rather than widening that file's
closed error-code union) maps the 409-duplicate-repost case to
`code: "already_reposted"` distinctly from every other failure.

**2. `PulseSheets.tsx`'s `buildRepost`** (`PulseReshareSheet` — "Reshare
Pulse" sheet's Instant Repost / Quote & Repost) now calls real
`createRepost('pulse_post', post.serverPostId, quoteText)`. The
client-side `checkAlreadyReposted()` pre-check (a localStorage lookup)
is removed entirely — the SERVER is now the source of truth for
duplicates, surfaced via the existing "it is already reposted" copy on a
409. A post with no `serverPostId` (mock/synthetic feed content, never
published to the real backend) is honestly rejected ("This post can't
be reposted yet...") rather than faking success into a Reposts tab that
could never show it. The `addSignal` call is removed (redundant with the
real server-side `repost`/`quote_repost` notification).

Deliberately did NOT remove the local `skrimchat_reposts` wrapper write
itself — investigated its blast radius first and found real, unrelated
consumers that would regress if it were dropped: `PulseScreen.tsx`'s own
main feed stitches this exact wrapper shape onto page 0
(`RepostCard`/`updatePostById`/`findPostById` all reach into
`p.originalPost`), and `savedStore.ts`'s offline fallback derives
`repostedPosts` from it. This is NOT the dual-write problem VibesScreen
had (below) — no second REAL row is created, `skrimchat_reposts` here is
purely a client-local feed-rendering cache mirroring the one real repost
pointer, kept as a genuine optimistic update (written before the network
call, reverted via a new `skrimchat_post_repost_failed` event —
`PulseScreen.tsx`'s existing repost-feed-splice effect gained a matching
removal listener — if `createRepost()` fails). `IdentityScreen.tsx`'s
Reposts tab no longer reads this cache at all (see #4).

**3. `PulseSheets.tsx`'s `handleShareAsSpark`** (`PulseReshareSheet`'s
"Share as Spark Story" — the one adjacent to `buildRepost` in the same
sheet, per this task's own framing; `PulseSendSheet`'s separate,
generic multi-platform "Send" sheet has its own same-named
`handleShareAsSpark`/an unused `handleShareAsVibe`, deliberately left
untouched as out of scope — investigated, not assumed: `VibesScreen.tsx`'s
own `PulseSendSheet` call site constructs a stripped-down `post` object
with no `serverVibeId` field at all, so wiring that path too would need
additional plumbing this task didn't ask for) now calls real
`createSparkReal(...)` with `resharedFromContentType: 'pulse_post'`,
`resharedFromContentId: post.serverPostId`, best-effort, gated on
`serverPostId` existing (same boundary as #2).

**4. `VibesScreen.tsx`'s `handleReshare`** (vibe→vibe reshare button) —
the confirmed dual-write (a new Vibe row AND a `skrimchat_reposts`
wrapper for the same event) is now genuinely gone: verified by grep,
`skrimchat_reposts` no longer appears as a write target anywhere in this
file. Now calls real `createVibeReal(...)` with
`resharedFromContentType: 'vibe'`, `resharedFromContentId:
(vibe as any).serverVibeId` (matching this file's own existing
`(vibe as any).serverVibeId` cast convention for reactions rather than
widening the shared `VibePost` type), gated on both that id and a real
`videoSrc` existing (mirrors the composer's own "video Vibes only, real
`createVibeSchema` requires a videoUrl" boundary). The `addSignal` call
is removed. The generic `window.dispatchEvent(new
Event('skrimchat_post_reposted'))` used to notify `IdentityScreen`'s
Reposts tab is also removed — correctly, since a Vibe reshare was never
supposed to appear there at all (mechanism #2 creates a real Vibe row,
not a repost pointer); it only ever showed up in the old code because of
the dual-write this fix removes.

**5. `IdentityScreen.tsx`'s Reposts tab rewritten** around a new
module-level `resolveReposts(reposts, myUserId)` helper: fetches real
pointers via `listReposts()`, groups by `originalContentType`, resolves
each group CONCURRENTLY (`Promise.allSettled` per group via
`getPost`/`getSpark`/`getVibe`) rather than one pointer at a time in a
sequential loop (the N+1 problem this was written to avoid from the
start), adapts each resolved view via the existing
`pulsePostViewToLegacyShape`/`sparkViewToLegacyShape`/
`vibeViewToLegacyShape` functions, and drops any pointer whose original
content 404s (deleted/expired) rather than failing the whole tab. The
pre-existing `editedTexts`/`getPostCommentCount` live-patch logic is
preserved on top, applied to the resolved content (with a defensive
`comments`/`replies` field-name fallback, since Sparks' legacy shape
names this field differently than Pulse/Vibes). Runs in a new
`[user, refreshTrigger]` effect, replacing the old
`skrimchat_reposts`-localStorage read that lived inside the unrelated
`[savedPosts, repostedPosts, savedFullPosts, refreshTrigger]` effect.

**6. Feed-interleave reshare exclusion** — `skrimAlgorithm.ts`'s
`fetchRealVibesForInterleave` (used by `assembleVibesFeedLocal`) now
filters out any real Vibe with a non-null `resharedFromContentId` from
the interleave candidate pool BEFORE adapting to the legacy shape (that
field doesn't survive `vibeViewToLegacyShape`'s adapter, so the filter
has to happen on the raw `VibeView[]`), matching the synthetic
generators' own pre-existing `isReshare` filter. No equivalent filter
was needed in `fetchRealPulsePostsForInterleave` — confirmed by reading
`contentSchemas.ts` directly, a Pulse post can never itself carry
`resharedFromContentType` (mechanism #2 targets Sparks/Vibes only, not
Pulse posts). `pulseContentApi.ts`'s `SparkView`/`VibeView`/
`CreateSparkInput`/`CreateVibeInput` gained the additive
`resharedFromContentType`/`resharedFromContentId` fields needed for all
of the above.

**Notifications — redundant local `addSignal` calls removed, confirmed
safe.** Checked first, per this task's own instruction, whether the
Signal tab reads real notifications anywhere before removing the local
signals that duplicated them: grepped the whole app for any
`/notifications` reference — zero matches anywhere in main-app. The
Signal store/tab is 100% local/mock today, so removing these three calls
(Pulse repost, Vibe reshare, and Spark reshare which fired none before
this pass anyway) creates an honest, expected gap — real reshare
notifications now only exist server-side — rather than a silent
regression, since nothing in this app currently surfaces real
notifications at all. Revisit once a future phase wires `GET
/notifications` into the Signal tab for real.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (334/334 permanent signaling
tests, 16 files — this repo gained `part13`–`part16` test files since
earlier passes' "260/260" baseline), then a TEMPORARY test file
(`test/tmp-mainapp-reshare-verification.test.ts`, written, run, deleted
— not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 334/334 afterward)
exercising the EXACT flows main-app's new code performs, end-to-end
against the real server with real accounts: `buildRepost`'s instant-
repost flow (create post → repost → 409 on a repeat tap →
`listReposts()`+`resolveReposts()`-equivalent "fresh page load" resolves
the correct, real caption/media/author); `handleReshare`'s vibe-reshare
flow (real new vibe row with `resharedFromContentType`/
`resharedFromContentId` set, a real `vibe_reshare` notification fires,
and — the specific regression this fix was written to prevent — zero
`reposts` rows exist for the reshare event, confirmed both via `GET
/reposts/me` and a direct SQL count); `handleShareAsSpark`'s reshare-
into-Spark flow (real spark with resharedFrom fields, real
`spark_reshare` notification); `resolveReposts`'s batch resolution with
a MIXED pulse_post + vibe pointer set resolving concurrently to the
correct distinct content; and a repost pointer to since-deleted content
correctly dropped (not crashed) rather than surfaced. All 5 assertions
passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all
pass in main-app throughout. Files changed: `src/lib/repostsApi.ts`
(new), `src/lib/pulseContentApi.ts` (additive reshare fields only),
`src/components/PulseSheets.tsx`, `src/screens/VibesScreen.tsx`,
`src/screens/IdentityScreen.tsx`, `src/screens/PulseScreen.tsx` (one new
revert-listener in the existing repost-feed-splice effect),
`src/lib/mock/skrimAlgorithm.ts`. No signaling-repo files changed
(temporary test only, deleted).

**Deliberately out of scope, per instruction**: Sparks' own
reshare-into-Spark UI beyond the additive `resharedFrom` fields on its
existing create call; reactions/comments logic beyond what
`resolveReposts` needed; `PulseSendSheet`'s separate `handleShareAsSpark`/
`handleShareAsVibe` (see #3); and `mockServices.ts`'s `getSparks()` (a
separate, all-users Sparks feed that could in principle show a reshared
Spark the same way Vibes' interleave could — not touched, since the task
named only `assembleFeed`/`assembleVibesFeed` specifically). Flagged
here as a related, not-yet-addressed gap rather than silently expanding
scope to cover it.

## Fix: Send-to-chat, real delivery (main-app + signaling repos, 2026-07-18)
Follows two earlier report-only scoping sessions (no prior code changes).
Replaces `skrimchat_custom_chats`-based "sharing" (PulseSendSheet's
"Send in Connect" flow — Pulse posts, Sparks, Vibes) — which only ever
"worked" because sender and recipient were the same browser's localStorage
— with genuine real-time delivery over skrimchat-signaling, riding the
same real per-device Double Ratchet encryption every other 1:1 chat
message already uses. Delivery is real-time-only, matching every other
chat message in this app — there is no server-side chat message
persistence anywhere in skrimchat-signaling, so an offline recipient will
not receive a share, with no catch-up mechanism; this was an explicit,
pre-accepted constraint, not something this fix attempted to solve.

**Signaling repo — new `content-share` message type** (`messageSchemas.ts`,
`server.ts`, `ratelimit/wsRateLimiter.ts`): mirrors `live-chat-attachment`'s
envelope-vs-plaintext (1:1 vs group) split exactly, but — unlike that
type's fully-opaque `payload` blob (which has to accommodate several
different attachment shapes) — content-share has exactly one wire shape,
so its group/plaintext path is validated structurally
(`contentType: z.enum(["pulse_post","spark","vibe"])`, `contentId`,
`snapshot`) rather than swallowed into an opaque JSON record; this is what
lets the server reject an invalid `contentType` outright for the group
path. Relayed through the same `broadcastToRoom` path as every other chat
message, same "chat" rate-limit bucket as `live-chat-message`/
`live-chat-attachment`. Verified with the real running server: 337/337
signaling tests pass (334 baseline + 3 new permanent tests in
`part2-message-coverage.test.ts` covering the envelope shape, the
plaintext/group shape, and rejection of an invalid `contentType`).

**Main-app — headless send primitive, extracted not duplicated.** New
`src/lib/e2e/chatSend.ts`: `sendEncryptedEnvelopeToPeer` is
`ChatThreadScreen.tsx`'s old `broadcastEncryptedEnvelope` logic pulled out
verbatim (it never actually depended on component state beyond
activeSocket/myUserId/peerUserId/wsType/plaintext/extraFields — every
other input already lived in its own standalone module:
`deviceDirectory.ts`, `session.ts`, `sessionSendLock.ts`,
`deviceRegistration.ts`). `ChatThreadScreen.tsx`'s `broadcastEncryptedEnvelope`
is now a thin wrapper (keeps its group-chat guard, delegates everything
else) — same call signature at every existing call site, zero behavior
change there. New `sendChatMessageHeadless` is the genuinely new piece:
opens a dedicated signaling connection, joins the deterministic pair room
(`deriveChatPairRoomId`), sends one message via
`sendEncryptedEnvelopeToPeer`, closes the connection — everything a caller
with no mounted chat screen needs.

**Connection reuse — investigated, concluded not realistically possible.**
Grepped the whole app for `new WebSocket(`: exactly three call sites
(`ChatThreadScreen.tsx`, `callEngine.ts` — calls' own separate connection/
room, unrelated — and `QrLoginShowSheet.tsx` — its own unrelated
device-pairing flow). Chat's socket is private `useState` inside
`ChatThreadScreen`'s component closure — never exported, never placed in a
store, no lookup-by-peer registry exists anywhere. Building one would be a
materially bigger, separately-scoped change. `sendChatMessageHeadless`
always opens its own dedicated connection and closes it once done, same as
any other one-shot API call — flagged rather than silently assumed
possible.

**PulseSendSheet's contact picker — real recipients only, mockUsers
removed.** `allContacts` now sources from `contactResolution.ts`'s
`listResolvedContacts()` (the same "Add Contact by Username" mapping 1:1
calls already require) instead of a hardcoded `mockUsers` slice — a
contact selected here now always has a real `signalingUserId` a send can
actually reach. **Honest, expected consequence**: this measurably shrinks
who's available to share to — only contacts this device has actually
resolved via "Add Contact by Username" appear, which is normally a short
list, not "every mock user." An empty-state message
("No contacts yet. Add someone via 'Add Contact by Username'...") replaces
silently showing fake entries that could never actually receive anything.
Avatar uses the same dicebear-placeholder convention
`groupChatMembership.ts`'s `resolveGroupSenderDisplay` already established
for a resolved-but-nameless contact.

**`handleSendInApp` rewritten for real delivery.** For each selected
(now-real) contact: builds a small denormalized `snapshot`
(caption/thumbnailUrl/authorDisplayName/authorAvatar — same defensive
`post.user?.displayName || post.user?.username || post.user` fallback
chain `handleShareAsSpark` above already uses, since Pulse/Spark/Vibe
callers don't all shape `post.user` the same way) and calls
`sendChatMessageHeadless(myUserId, contact.signalingUserId,
"content-share", JSON.stringify({contentType, contentId, snapshot}))` —
`contentId` is the SAME gated `serverPostId`/`serverSparkId`/`serverVibeId`
the earlier "gate send-to-chat on real content id" fix already established
(a mock/synthetic post still fails honestly, unchanged). The
`skrimchat_custom_chats` write (and its now-dead `skrimchat_post_shared`/
`skrimchat_custom_chats_updated` dispatches — confirmed via grep that the
former had zero listeners anywhere, and the latter's OTHER writers/
listeners, `SparkViewer.tsx`'s story-reply-to-chat path and
`ConnectScreen.tsx`'s own send flow, are confirmed separate,
unrelated code paths, correctly left untouched per this fix's own scope)
is removed entirely for this path, not kept running alongside real
delivery. Since delivery is real-time-only, a failed send is surfaced
honestly (`"⚠️ Couldn't send — they may be offline. Try again."`, or a
partial-failure list naming which contacts weren't reached) rather than
always claiming success — multi-recipient fan-out is genuinely N separate
real sends (no batched primitive exists anywhere in this app), each with
its own device-fan-out underneath.

**`ChatThreadScreen.tsx` — new "content-share" receive branch**, following
the exact same envelope-vs-payload / `resolveIncomingEnvelope` /
`groupSenderDisplay` pattern the adjacent `live-chat-attachment` branch
already uses. Reuses the EXISTING `SparkShareMessage`/`PostShareMessage`
display shapes from `types.ts` rather than inventing a new one — a real
Spark maps onto `spark_share` exactly; a real Pulse post OR a Vibe both
map onto `post_share` (the more generic of the two: no content-specific
badge/CTA copy that would mislabel a Vibe as a Spark). **Honest gap**:
this app has no per-vibe detail route (`App.tsx` only has
`/spark/:sparkId` and `/post/:postId`, no `/vibe/:id`) — `post_share`'s
bubble navigates to `/post/<contentId>` on tap, which will not correctly
resolve for a shared Vibe. Not fixed here — a real vibe detail route is
separate, unscoped work.

**Genuine pre-existing bug found and fixed while building the live
verification below, not hypothetical.** A `chat_<a>_<b>` pair room
(`deriveChatPairRoomId`, from the earlier "1:1 chat asymmetric room id"
fix) is auto-provisioned as an `AD_HOC_CALL_ROOM_TYPE` room — subject to
the SAME P1.1e invite boundary 1:1 CALLS already needed GAP1's
`inviteeIds` fix for: only the room's creator is auto-authorized: every
other joiner needs an active `call_invites` row. Neither
`ChatThreadScreen.tsx`'s own join message NOR the new `chatSend.ts`'s
join message ever declared `inviteeIds` — meaning **1:1 chat between two
genuinely distinct real accounts could never actually both join the same
room**: whichever side's join won the room-creation race became the
room's permanent creator, and the OTHER real account's join was silently
rejected `UNAUTHORIZED` forever after. This predates and is independent of
this fix's own new code (it would have equally broken plain 1:1 text
chat between two real accounts) but was only actually caught here, while
building a genuine two-real-account live test — confirmed live, not just
by reading source (see below). Fixed by mirroring GAP1's identical
precedent exactly: both `ChatThreadScreen.tsx`'s join message (gated on
`!isGroupChat && resolvedChat.signalingUserId`, same condition `wsRoomId`
itself already uses) and `chatSend.ts`'s join message now send
`inviteeIds: [peerUserId]` unconditionally — safe regardless of which
side's join actually wins the room-creation race, since the server only
ever consumes `inviteeIds` on the room's creator's own first join,
ignored otherwise.

**Live-verified with TWO REAL, DISTINCT accounts, not a same-connection
simulation** — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`), then a TEMPORARY test file in the
signaling repo (`test/tmp-content-share-two-account-verification.test.ts`,
written, run, deleted — not part of the permanent suite; confirmed the
sibling repo's test directory is back to its original 16 files and
337/337 afterward) importing `deriveChatPairRoomId` directly from this
repo (a pure, dependency-free function — safe cross-repo import) and
driving the real `getTestServer()` in-process harness (real Postgres/
Redis, real `src/server.ts`) with real, distinct account ids: (1)
**confirmed the bug above via its OLD (no-`inviteeIds`) shape** — a
second real account's join to the identical real derived pair room was
in fact rejected `UNAUTHORIZED`; (2) **confirmed the fix** — both real
accounts join the same real pair room successfully once both sides send
`inviteeIds`, regardless of join order, and `deriveChatPairRoomId`'s
symmetry held for both orderings; (3) **confirmed real cross-account
relay** — real Account A, on its own real WS connection, sent a real
`content-share` envelope; real Account B, on its OWN separate real WS
connection already joined to the same real derived room (mirroring "the
recipient's chat is already open"), actually received it, with
`userId`/`envelope`/`id`/`senderDeviceId` intact. All 3 assertions passed.

**Also verified the actual crypto/reconstruction pipeline with real
production code**, reusing this repo's own established two-simulated-
device technique (`__selftest__.ts`'s `runAsParty` — swap
`globalThis.indexedDB` to a fresh, independent `fake-indexeddb`
`IDBFactory` per simulated party) via a TEMPORARY test
(`src/lib/e2e/tmp-content-share-session-verification.test.ts`, written,
run, deleted): a genuinely separate simulated "Account A" and "Account B"
(separate IndexedDB, separate key material) exercising `session.ts`'s
REAL `initiateSession`/`encryptMessage`/`decryptMessage` (the exact
functions `chatSend.ts` calls — one level above the raw X3DH/Double-
Ratchet primitives `__selftest__.ts` itself exercises) — a real content-
share JSON payload encrypted by "Alice," decrypted byte-for-byte correctly
by "Bob" with no prior session established on his side (transparent X3DH-
as-responder bootstrap from the envelope's header, exactly as production
code does for the very first message from a new peer), then run through
the EXACT reconstruction mapping added to `ChatThreadScreen.tsx`'s new
receive branch, producing a correctly-typed `SparkShareMessage`. A
tampered-ciphertext second message was correctly rejected by AES-GCM's
tag check. The only mocked boundary was the prekey-bundle HTTP fetch
(returned Bob's own real, locally-generated bundle directly, exactly
mirroring how `__selftest__.ts` already fabricates that same response for
the identical reason) — X3DH, the Double Ratchet, AES-GCM, and
IndexedDB-backed key storage are all real, unmodified production code.

**Honest remaining gap, not covered by either verification above**:
neither test exercises the REAL browser `WebSocket`/`fetch`/`IndexedDB`
under a real Cognito-issued JWT, nor two genuinely separate browser tabs/
processes running this app's actual compiled bundle end-to-end (no such
environment reachable from this sandbox) — same class of "structurally
verified + live-tested against the real server where feasible, genuinely
untestable without live infrastructure where not" split every other
networked phase in this file already carries.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app. Files changed: `src/lib/e2e/chatSend.ts` (new),
`src/screens/ChatThreadScreen.tsx` (broadcastEncryptedEnvelope now
delegates to chatSend.ts; new "content-share" receive branch; join
message gained `inviteeIds`), `src/components/PulseSheets.tsx`
(`allContacts` now real, `handleSendInApp` rewritten). Signaling repo:
`src/validators/messageSchemas.ts`, `src/server.ts`,
`src/ratelimit/wsRateLimiter.ts`, `test/part2-message-coverage.test.ts`
(3 new permanent tests). No other signaling-repo files changed (both
verification tests were temporary, written/run/deleted).

**Deliberately out of scope, per instruction, confirmed separate before
leaving untouched**: `SparkViewer.tsx`'s story-reply-to-chat path and
`ConnectScreen.tsx`'s own send flow both have their own, separate
`skrimchat_custom_chats` read/write logic — grepped both files first and
confirmed neither calls into `PulseSendSheet`/`handleSendInApp` at all
(SparkViewer.tsx DOES use `PulseSendSheet` for its OWN "Send in Connect"
share button, which this fix already covers — that is the same code path,
not a separate one). Group chat content-share (the group/plaintext wire
shape exists server-side, but no main-app call site sends it yet — every
current `sendChatMessageHeadless` caller is 1:1 only) is unbuilt, same as
group TEXT's own still-plaintext, still out-of-scope boundary elsewhere in
this file.

## Fix: real user profile + follow graph (main-app side, 2026-07-19)
Wires main-app to skrimchat-signaling's real `users`/`follows` backend
(`src/userProfileRegistry.ts`/`src/services/userProfileService.ts` —
`GET`/`PATCH /users/me`, `GET /users/:username`, `POST`/`DELETE
/follows/:userId`, `GET /users/:userId/followers`, `GET
/users/:userId/following`, `GET /users/:userId/follow-status`, all
`requireJwtAuth`), already shipped signaling-side ahead of this pass,
confirmed by reading that repo's registry/service/schema source directly.
Replaces `mockUsers`/`mockSocialGraph.ts`'s localStorage-simulated
follow graph at the specific call sites listed below — `mockSocialGraph.ts`
itself is NOT deleted (its message-requests/blocked/muted/close-friends/
keyword-filter/pinned-posts/mutual-followers/people-also-follow systems
have no real backend yet and were explicitly out of scope for this pass).

**1. New `src/lib/userProfileApi.ts`** — mirrors `worldsApi.ts`'s exact
conventions (`getSignalingHttpUrl()`, access-token `Authorization: Bearer`,
a typed `UserProfileApiError` with the same
not_found/forbidden/conflict/network/rate_limited/unknown code union, no
localStorage fallback): `getMyProfile`, `updateMyProfile`,
`getProfileByUsername`, `followUser`, `unfollowUser`, `getFollowStatus`,
`getFollowers`, `getFollowing`. Every response shape (the `{success,
profile}` / `{success, isFollowing, isNew?}` / `{success, followers|
following}` wrapping, `UserProfile`'s exact field names) was taken
verbatim from the signaling repo's real route handlers and service
functions, not guessed.

**2. Canonical `FollowButton` — rewritten, not duplicated.** A `FollowButton`
already existed in `src/components/ui.tsx`, keyed by `username` against
the old mock follow graph. Rewritten in place (same export, same two
call sites that already used it) to take a real `userId` prop instead:
fetches real `getFollowStatus(userId)` on mount, calls real
`followUser`/`unfollowUser` on click with optimistic UI + rollback on a
failed request, and surfaces the real error inline (e.g. a mock/
never-real userId 404s "not_found" honestly rather than silently
succeeding). New optional `onFollowChange` callback lets a call site keep
its own separately-fetched follow-status state in sync without a full
re-fetch.

**3. `IdentityScreen.tsx`** — `handleSaveProfile` now calls real
`updateMyProfile()` (displayName/username/bio/avatarUrl/coverUrl/
location/links) instead of only writing `localStorage.setItem
('skrimchat_user', ...)`; a taken username (409) or any other real
failure is now shown inline in the edit-profile modal (`profileSaveError`)
instead of always silently "succeeding". A new mount-time effect
hydrates from `getMyProfile()` once per session, merged into the existing
localStorage-cached user object field-by-field (a field the real profile
has never saved stays on its old local value; a brand-new account with
`hasProfile: false` is left alone entirely) — migration-safe, not a hard
replace. The People-You-May-Know row (`mockUsers.slice(3,8)`) is left as
mock data with an explicit TODO comment — no real "suggestions" endpoint
exists in skrimchat-signaling, and per this task's own instruction, no
fake client-side suggestion algorithm was invented to replace it; its
`FollowButton` was still updated to the new `userId` prop, so it will
honestly 404 on a mock entry rather than silently "follow" a fake account.

**4. `OtherUserProfileScreen.tsx`** — the old `mockUsers.find(...)`
lookup (with a synthetic fallback identity for anyone not found) is
replaced entirely by real `getProfileByUsername(username)`. A username
nobody has ever saved a real profile for is a real, honest 404 — now
shown as a distinct "Profile Unavailable" state (not the old fully-fake
identity, and not the generic "Sync Protocol Failed" used for the
screen's other, still-mock social-settings load). Follower/following
counts are best-effort (`getFollowers`/`getFollowing` with `limit: 50`,
array length — the real backend has no dedicated count endpoint, only
paginated lists, confirmed by reading `userProfileService.ts` directly).
`followStatus` (which also gates the Message button and the "Follow to
connect" caption) now comes from real `getFollowStatus`, kept in sync via
`FollowButton`'s `onFollowChange` rather than a full re-fetch on every
toggle. Deliberately left untouched, confirmed still mock and out of this
pass's scope: message-request flow, block/mute/close-friend actions,
mutual-followers, people-also-follow, and the creator-stats panel — all
still `mockSocialGraph.ts`/a separate unverified stats endpoint.

**5. `FollowButton` wired into four more real call sites**, per instruction
("every place a Follow/Following button currently appears against mock
data") — investigated each one directly rather than assumed, since
`DiscoverScreen.tsx`/`OrbitUserCard.tsx`/`WorldDetailScreen.tsx`/
`ConnectScreen.tsx` had NO existing Follow button anywhere before this
pass (confirmed by grep), contrary to the instruction's framing:
   - **Discover** (`CreatorFollowRow`, used by Suggested Creators/People/
     Creator search results): added `FollowButton userId={creator.id}`.
     Underlying data is 100% `mockUsers`/mock reel-author objects with no
     real backend id — this will honestly 404, by design (see #3's same
     reasoning), rather than fabricate a working follow for fake people.
   - **Orbit reveal** (`OrbitUserCard.tsx`, `status === 'accepted'` row) —
     the one genuinely-real integration among these four. Orbit's reveal
     is explicitly user-action-gated, never automatic (existing, load-
     bearing design rule — see the Orbit publicId/reveal section above),
     and reveal→navigate happens immediately with no intermediate screen
     to show a button on. Solved without violating that rule: new
     `saveRevealedPublicIdMapping`/`getRevealedUserIdForPublicId`
     (`src/lib/orbitReveal.ts`, additive) cache the real userId a past
     reveal already disclosed, keyed by the match's stable `publicId`.
     `useOrbit.ts`'s `revealMatch` now also writes this mapping alongside
     its existing `saveRevealedOrbitContact` call. `OrbitUserCard.tsx`
     looks up this cache for `status === 'accepted'` rows and only renders
     a real, functional `FollowButton` when a real userId is already
     known (i.e. this device revealed this same match at least once
     before, in a past session) — never triggers a new reveal itself.
   - **Worlds member lists** — `WorldDetailScreen.tsx`'s `MembersTab` is a
     purely decorative star-constellation canvas with no real per-member
     rows at all (confirmed by reading it fully); the only real,
     userId-bearing member-shaped list anywhere in this screen is the
     owner/admin pending-join-requests panel (`AboutTab`, `GET
     /skrimchat-world-members/:worldId/pending`). Confirmed directly
     against `worldsRegistry.ts`'s own doc comment that `req.id` (and
     `req.name`, used as the row's own placeholder label) IS the
     requester's real Cognito sub — so this is a genuinely real,
     functional follow, unlike Discover's mock rows above. Added
     `FollowButton userId={req.id}` to each pending-request row.
   - **Connect's contact list** — `MOCK_CHATS`/the "New Chat" picker's
     existing contact list are explicitly off-limits per instruction, and
     ConnectScreen had no other real, userId-bearing contact list to wire
     into. Added a new, additive "Your Contacts" section to the top of
     the New Chat picker (sourced from `contactResolution.ts`'s
     `listResolvedContacts()` — the same real username→signalingUserId
     mapping 1:1 calls already require via "Add Contact by Username"),
     each row showing a real `FollowButton userId={contact.
     signalingUserId}` plus a tap-to-chat action (`navigate('/chat/
     custom_' + contact.username)`, resolving through
     `mockChatDirectory.ts`'s existing `custom_<username>` branch — the
     same convention 1:1 calls/chat already use for a resolved contact).
     Does not modify `MOCK_CHATS` itself or merge into it.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`), confirmed clean baseline first
(345/345 permanent signaling tests, 16 files — this repo gained
`part13`–`part16` test files since the 334/334 baseline recorded in the
reshare-wiring section above), then a TEMPORARY test file
(`test/tmp-user-profile-follow-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server with TWO real, distinct
accounts (per this task's own "use two separate logged-in test accounts"
instruction): a brand-new account's `GET /users/me` returning
`hasProfile:false`; `PATCH /users/me` saving a real profile and a page
reload (a second `GET /users/me`) confirming it actually persisted;
a second account attempting to save the SAME username correctly
409-conflicting; `GET /users/:username` resolving the real saved profile
for the other account, and 404ing for a syntactically-valid but
never-saved username; follow-status correctly starting false/false; a
real follow updating follow-status on BOTH sides AND showing up in the
followee's real `GET /followers` list and the follower's real `GET
/following` list; idempotent re-follow (`isNew: false`); self-follow
400-rejected; following a userId with no saved profile 404ing
`not_found` (confirming the exact case Discover's mock `FollowButton`
rows above will hit); a real unfollow updating follow-status and the
followers list immediately; and an idempotent repeat unfollow. All 18
assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/userProfileApi.ts` (new),
`src/components/ui.tsx` (`FollowButton` rewritten), `src/screens/
IdentityScreen.tsx`, `src/screens/OtherUserProfileScreen.tsx`,
`src/screens/DiscoverScreen.tsx`, `src/lib/orbitReveal.ts` (additive),
`src/hooks/useOrbit.ts` (one additive call in `revealMatch`),
`src/components/orbit/OrbitUserCard.tsx`, `src/screens/
WorldDetailScreen.tsx`, `src/screens/ConnectScreen.tsx`. No signaling-repo
files changed (temporary test only, deleted). `achievementEngine.ts` and
`MOCK_CHATS` (`ConnectScreen.tsx`) were not touched, per instruction.

**Honest, deliberately out-of-scope gaps**: no real "people you may know"/
suggestions algorithm exists anywhere (see #3); Discover and the People-
You-May-Know row's `FollowButton`s will 404 against their mock underlying
data until those screens get a real data source of their own (separate,
larger, unscoped work); follower/following COUNTS are best-effort-capped
at 50 (no real count endpoint exists); message requests, block/mute/
close-friends, mutual-followers, and people-also-follow remain entirely
on `mockSocialGraph.ts`, untouched by this pass.

## Fix: real conversations + message-requests backend wired into Connect
## screen (main-app side, 2026-07-19)
Wires the Connect screen to skrimchat-signaling's real `conversations`/
`conversation_members`/`message_requests` backend
(`src/conversationsRegistry.ts`/`src/services/conversationsService.ts` —
`GET`/`POST /conversations`, `PATCH /conversations/:id/read`,
`POST /message-requests`, `GET /message-requests`, `POST
/message-requests/:id/accept|decline`, all `requireJwtAuth`), already
shipped signaling-side ahead of this pass, confirmed by reading the
registry/service/migration source directly. Replaces `MOCK_CHATS` as the
Connect screen's chat-list/New-Chat-picker source of truth, and wires up
the `activeTab`/`requests` state that already existed in `ConnectScreen.tsx`
but was confirmed dead code (never rendered) before this pass.

**1. New `src/lib/conversationsApi.ts`** — mirrors `worldsApi.ts`'s exact
conventions (`getSignalingHttpUrl()`, access-token `Authorization: Bearer`,
a typed `ConversationsApiError`, no localStorage fallback):
`listConversations`, `createConversation` (403 `MESSAGE_REQUEST_REQUIRED`
returned as a typed `{ok:false, reason:"requires_request"}` result rather
than thrown, so a caller can fall back to `sendMessageRequest` without a
try/catch on an opaque error — same convention as `sendMessageRequest`'s
own `ALREADY_MUTUAL_FOLLOW` 400), `createGroupConversation`,
`markConversationRead`, `sendMessageRequest`, `listMessageRequests`,
`acceptMessageRequest`, `declineMessageRequest`. Documents, in its own
module doc comment (taken from the migration's doc comment, not assumed):
`lastMessagePreview` is always null for a 1:1 conversation (this server
never sees 1:1 plaintext) and, as of this backend's current scope,
`lastMessageAt` only ever reflects conversation-CREATION time — nothing
server-side updates it when a real chat message is actually sent yet (the
WS relay and this REST index are still unwired to each other, per that
migration's own explicit out-of-scope note).

**2. New `src/lib/conversationDirectory.ts`** — a small in-memory cache of
`ConversationSummary` rows keyed by `conversationId`, mirroring
`contactResolution.ts`/`orbitReveal.ts`'s existing "cache populated
elsewhere, read by `getChatById`" pattern. `mockChatDirectory.ts`'s
`getChatById` gained a new `dm-<a>:<b>` / `gconv-...` branch (conversation
id schemes are `conversationsService.ts`'s own, confirmed distinct from
every existing `custom_`/`orbit_`/`group_`/numeric prefix already handled
there) that resolves a real conversation's own participant data directly
— no separate username-resolution network call needed the way `custom_`
requires, since a 1:1 conversation's participant already carries a real
`userId`. Deliberately in-memory only, not persisted to localStorage (a
`ConversationSummary` can go stale — name/avatar edits, membership
changes — and this repo has no push mechanism to invalidate a persisted
copy); `ConnectScreen.tsx` re-primes it on every `listConversations()`
call, and `ChatThreadScreen.tsx` gained a resilience effect (see #4) for
the direct-navigation/refresh case where nothing has primed it yet this
session.

**3. `ConnectScreen.tsx` rewritten**:
- `ALL_CHATS` is now `[...customGroups, ...realChatRows]` —
  `customGroups` is kept, per instruction, since it still does something
  real (`POST /group-chats` via `GroupCreateFlow`'s
  `createGroupChatOnBackend`, confirmed to be a DIFFERENT real backend
  than this pass's `conversations`/`gconv-` — the migration's own doc
  comment explicitly flags these as two deliberately separate concepts,
  not to be confused). `MOCK_CHATS` is no longer part of the chat list —
  it's still imported and used, unchanged, for the explicitly-out-of-scope
  "Live Vibe Stories" mock row only.
- The dead `chats`/`getChats()`/`FEATURE_FLAGS.MOCK_MODE` fetch effect
  (confirmed dead: it set a `chats` state variable that was never read
  anywhere in the component, verified by grep before removing) and its
  `skrimchat_custom_chats`-merge logic are removed — `loading`/`error`
  state are repurposed for a real `listConversations()` fetch instead.
  This also means Live-Vibe-Stories reply/reaction events
  (`sendStoryReply`/`sendStoryReaction`, untouched, still write to
  `skrimchat_custom_chats` and still dispatch
  `skrimchat_custom_chats_updated`) no longer surface as a fake chat-list
  row the way they briefly did before — a deliberate, in-scope consequence
  of "stop treating [any local/mock chat data] as the source of truth for
  the chat list," not a regression in the story feature itself (story
  creation/viewing/reply/reaction all work exactly as before).
- **Requests tab, now real and rendered** (previously true dead code —
  `activeTab`/`requests` state existed but no tab switcher or requests UI
  existed anywhere in the JSX, confirmed by reading the file fully before
  this pass). A new tab bar (Messages/Requests, badge = pending count) sits
  above the chat list; `listMessageRequests()` is polled every 20s — same
  honest "diff-on-fetch, not realtime" limitation this app already
  documents for Phase 7's `deviceSessionWatcher.ts` and Orbit's incoming-
  request polling, since there's no push/WS channel for message requests
  either. Accept/decline call the real endpoints; accept also re-fetches
  the conversation list and switches back to the Messages tab so the new
  conversation is immediately visible.
- **New Chat picker** — `MOCK_CHATS.filter(c => !c.isGroup)` replaced by
  real candidates from `userProfileApi.ts`'s `getFollowing`/`getFollowers`
  (limit 50 each, same best-effort cap Phase 1's follow-graph pass already
  established for follower/following counts elsewhere). Each candidate is
  tagged `iFollow`/`followsMe`/`mutual`; tapping a `mutual` candidate calls
  `createConversation()` and navigates straight to `/chat/<conversationId>`,
  a non-mutual candidate calls `sendMessageRequest()` and shows a "Request
  sent" state inline instead of opening a thread. Both paths have a
  same-function fallback for the case where the client's cached
  mutual-follow snapshot is stale relative to the server (a
  `requires_request` 403 on what the UI thought was mutual falls back to
  `sendMessageRequest`; an `ALREADY_MUTUAL_FOLLOW` 400 on what the UI
  thought was one-directional falls back to `createConversation`) — traced
  and handled explicitly rather than assumed impossible. The pre-existing
  "Your Contacts" section (`contactResolution.ts`'s resolved-by-username
  list, used for calling) is untouched and kept as a separate section
  above the new follow-graph list.
- Unread badge/ordering: `conversationToChatRow` (new module-level
  adapter) derives `unread` from `!lastReadAt || lastReadAt <
  lastMessageAt` — a boolean presence dot, not a fabricated count, since
  this backend has no real per-message unread COUNT (see
  `conversationsApi.ts`'s doc comment above). Ordering comes directly from
  the server's own `ORDER BY last_message_at DESC` — no client-side
  re-sort.
- **Discriminated-union narrowing quirk, same one already documented for
  Orbit's reveal flow**: `if (result.ok === false)` is used explicitly
  throughout this pass's new handlers rather than `if (!result.ok)`,
  matching this codebase's own established, previously-confirmed TS
  narrowing workaround (see the Orbit publicId/reveal section above) —
  hit again here independently, not copy-pasted blind.

**4. `ChatThreadScreen.tsx`** — two new, additive effects, no change to
the existing real message send/receive logic:
  - On mount/chatId-change, if `chatId` is a real conversationId
    (`dm-`/`gconv-`) and not yet cached (e.g. a direct link/refresh with
    no prior visit to Connect this session), re-fetches
    `listConversations()` once, re-primes the cache, and forces a
    re-render — otherwise `getChatById`'s new branch would resolve to the
    generic placeholder with no `signalingUserId`, unable to send. Mirrors
    this file's own existing "prefetch, non-blocking, re-render once
    resolved" convention (`fetchGroupMembers`'s roster prefetch).
  - Calls `markConversationRead(chatId)` on open, gated on
    `isRealConversationId(chatId)` (mock/legacy/group-call chatIds are
    silently skipped).

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-connect-conversations-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: a non-mutual pair's direct
`POST /conversations` correctly 403-rejected `MESSAGE_REQUEST_REQUIRED`,
followed by a real message-request -> accept flow producing a real
conversation both sides see via `GET /conversations`, with the request
correctly recipient-only-visible (not shown in the sender's own list) and
correctly gone from the Requests list once accepted, and a repeat
accept/decline correctly 409-conflicting; `PATCH /conversations/:id/read`
confirmed to update ONLY the calling participant's own `lastReadAt` (the
other side's stays null) — the exact per-participant behavior
`ConnectScreen`'s unread-dot derivation and `ChatThreadScreen`'s
mark-as-read effect both depend on; a mutual-follow pair's direct
`POST /conversations` succeeding with no message request, producing a
deterministic `dm-` id identical regardless of which side calls it, and
idempotent on repeat calls (200 not 201, same id, no duplicate row); an
already-mutual pair's `POST /message-requests` correctly 400-rejected
`ALREADY_MUTUAL_FOLLOW`; self-conversation and self-message-request both
400-rejected; a group create via `participantUserIds` producing a
`gconv-` id with every named participant (who never called the route
themselves) able to see it in their own `GET /conversations`; and 401 on
every route this pass uses when unauthenticated. All assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/conversationsApi.ts`
(new), `src/lib/conversationDirectory.ts` (new),
`src/lib/mock/mockChatDirectory.ts`, `src/screens/ConnectScreen.tsx`,
`src/screens/ChatThreadScreen.tsx`. No signaling-repo files changed
(temporary test only, deleted).

**Deliberately out of scope, per instruction, confirmed separate before
leaving untouched**: mood status, game challenge, GIF/sticker/song/
location fake pieces, and the "Live Vibe Stories" mock row itself (its
underlying story create/view/reply/react logic is completely untouched —
only its incidental, already-broken side effect of appearing as a fake
chat-list row is gone, see #3 above). Group conversation creation
(`createGroupConversation`) is implemented in `conversationsApi.ts` per
instruction but has no UI call site yet — `GroupCreateFlow.tsx` still
targets the separate, pre-existing `group_chats` backend (`customGroups`),
unchanged; wiring `GroupCreateFlow` to ALSO create a `gconv-` conversation
row (or reconciling the two group concepts) is unscoped follow-up work,
not assumed here. `lastMessagePreview` for a group conversation (the one
case the migration says is technically permitted server-side) is not
populated by anything in this pass either — group chat TEXT delivery was
out of scope, per this file's own already-documented plaintext boundary.

## Fix: real Following tab (Pulse/Vibes), Discover search/suggested
## creators, and a savedStore.ts wiring bug found while verifying Saved
## (main-app + signaling repos, 2026-07-19)
Wires main-app to three pieces skrimchat-signaling shipped ahead of this
pass: an optional `authorIds` filter on `GET /posts`/`/sparks`/`/vibes`
(`contentSchemas.ts`'s `authorIdsQuerySchema` — comma-separated, NOT
repeated params), `GET /discover/search` + `GET /discover/suggested-creators`
(`discoverRegistry.ts`/`discoverService.ts`), and the real
`GET`/`POST /skrimchat-saved-items` backend
(`savedItemsRegistry.ts`/`savedItemsService.ts`).

**1. Following tab (Pulse/Vibes) — real, no synthetic interleave.**
`pulseContentApi.ts`'s `listPosts`/`listVibes` gained an optional
`authorIds?: string[]` (serialized `?authorIds=a,b,c`, matching the
server's comma-separated contract exactly — confirmed by reading
`authorIdsQuerySchema` directly, not a repeated-param guess).
`PulseScreen.tsx`'s `loadPage`/`VibesScreen.tsx`'s initial-load and
load-more effects now branch on `tab === 'following'`/
`activeFilter === 'following'`: fetch the caller's real following list via
`getFollowing(resolveMyUserId(), {limit: 200})` (Phase 1's follow graph),
then call `listPosts`/`listVibes` with those ids as `authorIds` — entirely
replacing the old fake-MOCK_USERS-membership-filter (Pulse) /
seeded-offset-into-the-same-synthetic-generator (Vibes) behavior for this
one tab. Follows-nobody is a distinct, honest empty state
(`followsNobody`, "Follow people to see their posts/vibes here") from
"follows people but they haven't posted yet" — both real, neither a
fallback to showing everyone. `skrimAlgorithm.ts`'s `resolveMyUserId`
(previously private, used internally for the real-content interleave) was
exported so both screens could reuse the exact same real-userId-resolution
convention rather than duplicating it.

**2. Discover — new `src/lib/discoverApi.ts`** (`searchDiscover`,
`getSuggestedCreators`), same `getSignalingHttpUrl()` + access-token
conventions as every other real client in this app.
`DiscoverScreen.tsx`'s `SearchResultsSection`: the people/creators tabs'
mock `mockUsers`/`allCreators` substring filter is replaced by real,
debounced (300ms) `searchDiscover(query)` calls; a new "Posts" section
(real `posts` results — pulse_post/spark/vibe, whichever contentType)
renders under the 'all' tab, since the search endpoint returns real
content hits too and the task's own test plan expects "real content" back,
not just accounts. The empty-query "Suggested Creators" list now comes
from real `getSuggestedCreators()` instead of `allCreators.slice(0,5)`.
`CreatorFollowRow` (shared by both real and still-mock call sites — the
autocomplete dropdown and the "Your People" section stay on mock data,
explicitly out of scope per instruction) now guards `followers`/
`creatorLanguage`/`creatorRegion` being absent, since a real `UserProfile`
carries none of those fields. Deliberately left untouched, per
instruction: Games/leaderboard/"Hot Vibe" (`getReels()`-backed), and the
Vibes/Worlds search tabs (same `getReels()`/mock-worlds data source).

**3. `savedStore.ts` — found a real wiring bug, not just a shape
mismatch.** Investigated per this task's own "adjust the client's parsing,
don't ask the backend to match assumed client shape" instruction, and
found the premise was incomplete: `savedStore.ts` was calling the new
`/skrimchat-saved-items` routes through `apiClient`
(`config.apiBaseUrl` + the Cognito ID token) — the same unverified third
backend and wrong-token-type bug already fixed everywhere else in this app
(`callEngine.ts`/`deviceDirectory.ts`/`pulseContentApi.ts`/etc.), confirmed
directly against `apiClient.ts`'s `getConfig().apiBaseUrl`/`idToken` usage.
This meant every real save/unsave/hydrate call was silently 401ing (wrong
base URL entirely, and `requireJwtAuth` checks the access token's
`client_id`, not the ID token's `aud`) and falling straight through to the
pre-existing localStorage fallback — the backend was never actually being
reached at all, not just returning an unexpected shape. Fixed with a new
`src/lib/savedItemsApi.ts` (same `getSignalingHttpUrl()` + access-token
convention as every other real client here); `savedStore.ts` now calls
that instead of `apiClient`.

On top of the transport fix, there WAS also a genuine shape mismatch, as
anticipated: `GET /skrimchat-saved-items`'s `savedFullPosts` entries are
the raw `PulsePostView`/`SparkView`/`VibeView` server shape (real field
names: `authorUserId`/`caption`/`textContent`/`reactionCounts`, plus a
`contentType` tag) — not the legacy mock shape `IdentityScreen.tsx`'s
Saved tab and the Pulse/Vibes bookmark-icon consumers actually render.
Fixed by reusing the SAME adapters real feed content already goes through
(`pulsePostViewToLegacyShape`/`sparkViewToLegacyShape`/
`vibeViewToLegacyShape`, `pulseContentApi.ts`), dispatched on the
`contentType` tag, rather than inventing a parallel adapter.
**Honest, left-as-is gap, not silently fixed**: the Pulse/Vibes feed's
per-card `isSaved` bookmark badge still reads a separate, purely local
`skrimchat_saved_posts` localStorage array (populated by `savePost`/
`unsavePost`'s own always-runs local bookkeeping, unchanged) rather than
`useSavedStore`'s now-real `savedPosts` state — this already "worked"
across a reload on the SAME device before this fix (local bookkeeping
persists in localStorage regardless of whether the real backend call
succeeds), so it wasn't the broken piece this pass was scoped to; on a
DIFFERENT device with empty localStorage, the feed badge won't reflect a
real save made elsewhere, only the Saved tab will (since that reads the
now-fixed real `hydrate()` state directly). Flagged rather than expanded
into a bigger cross-device feed-badge sync, which wasn't part of this
task's scope.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-mainapp-discover-following-saved-verification.test.ts`,
written, run, deleted — not part of the permanent suite; confirmed the
sibling repo's test directory is back to its original 16 files and
345/345 afterward) covering, end-to-end against the real server: `GET
/posts?authorIds=`/`GET /vibes?authorIds=` each correctly returning ONLY
the targeted author's content; `GET /discover/search` returning a real
matching user (exact `username`/`userId` match) AND a real matching post
(`contentType`/`text` match) for a real query, and an empty `{users:[],
posts:[]}` for a query matching nothing; `GET /discover/suggested-creators`
correctly excluding both the caller and an already-followed account while
including a real popular account with a real `followerCount >= 1`; a full
saved-items round trip (save → real `isNew:true` → `GET
/skrimchat-saved-items` showing the item in `savedPosts` AND a correctly
`contentType`-tagged, correctly-fielded `savedFullPosts` entry → idempotent
re-save `isNew:false` → unsave → confirmed gone from a fresh list); and a
mock-shaped (non-uuid) `postId` correctly 400-rejected by `POST
/skrimchat-saved-items/save`, confirming the honest "gate on real content
id" boundary `savePost(postId)` already relies on for every other
real-content write in this app. All 7 assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/pulseContentApi.ts`
(additive `authorIds` param), `src/lib/mock/skrimAlgorithm.ts`
(`resolveMyUserId` exported, no behavior change), `src/screens/
PulseScreen.tsx`, `src/screens/VibesScreen.tsx`, `src/lib/discoverApi.ts`
(new), `src/screens/DiscoverScreen.tsx`, `src/lib/savedItemsApi.ts` (new),
`src/store/savedStore.ts`. No signaling-repo files changed (temporary test
only, deleted).

## Fix: notifications completeness — real follows/world-events/new-message
## notifications, live WS push, real preferences persistence (2026-07-19)
Wires main-app to three pieces skrimchat-signaling shipped ahead of this
pass (already documented above in `notificationsApi.ts`'s own real
`GET/PATCH /notifications` client — this pass extends that same file):
real `new_follower`/`new_message`/`world_event`/`world_announcement`
notification creation (`userProfileRegistry.ts`'s follow route,
`server.ts`'s `maybeNotifyNewMessage`, `worldPostsService.ts`'s
`fanOutWorldPostNotification` — all confirmed by reading source directly),
a real `notification:new` WS push (`notificationsService.ts`'s
`createNotification` -> `redis/userNotify.ts`'s `pushToUser`, fired the
instant a recipient has ANY open WebSocket, not room-scoped), and real
`GET`/`PATCH /notifications/preferences` (`notificationSchemas.ts`'s
`updateNotificationPreferencesSchema`: `reactionsEnabled`/`commentsEnabled`/
`repliesEnabled`/`worldEventsEnabled`/`newFollowersEnabled`/
`newMessagesEnabled`/`blazeRemindersEnabled`/`soundEnabled`).

**1. `notificationsApi.ts`** — `KNOWN_NOTIFICATION_TYPES` grew from 8 to 12
real values; `adaptOne` gained cases for all four new types.
`new_follower` -> Signal `type: 'new_follower'`, text "started following
you". `new_message` -> `type: 'new_message'`, `chatId` taken from
`metadata.conversationId` (the real `dm-<a>:<b>`/`gconv-...` id the
"real conversations backend" fix above already knows how to resolve via
`mockChatDirectory.ts`'s `dm-`/`gconv-` branch — no new resolution needed).
`world_event`/`world_announcement` -> read `metadata.worldId`/
`metadata.worldName` directly (both travel in the notification's own
metadata per `fanOutWorldPostNotification`, unlike `world_join_approved`,
which needs a separate `listCommunities()` lookup). Also added
`getNotificationPreferences`/`updateNotificationPreferences` (real
`GET`/`PATCH /notifications/preferences`) and exported the previously
internal `resolveMyUserId` so `signalStore.ts`'s live-push handler can
reuse the same identity resolution `fetchAdaptedSignals` already uses.

**2. `screens/SignalScreen.tsx`** — the hardcoded `fomoNotifs` seed array
(NeonSamurai/CyberGhost "BLAZE CREATOR"/"FLAME CREATOR" rows, injected
into EVERY account's feed regardless of real activity) is deleted
entirely, not just hidden. Added icon (UserPlus green for `new_follower`,
MessageCircle emerald for `new_message` — reusing the same styling the
pre-existing local-mock `follow`/`message` types already use, since
they're visually the same kind of event, just now real), `Calendar`
orange for `world_event` (new icon import, distinguishing it from
`Megaphone` orange for `world_announcement`), and matching deep-links:
`new_follower` -> `/profile/<slug>` (same convention as the existing
`follow`/`fomo` cases — an honest, pre-existing limitation, not new: a
real `actorUserId` this device has never resolved via "Add Contact by
Username" only produces a `Member #<id>`-style placeholder slug, same gap
`groupChatMembership.ts`/Orbit's placeholder convention already document
elsewhere in this file), `new_message` -> `/chat/<conversationId>` (same
convention as the existing `message`/`game_invite` cases), `world_event`/
`world_announcement` -> `/world/<worldId>` (same convention as the
existing `world_join`/`world_admin` cases — no post-specific deep link
exists anywhere in `WorldDetailScreen.tsx` to jump further than that,
confirmed before settling on this, so this matches the existing
`world_join` precedent rather than inventing new scroll-to-post scope).

**3. `store/signalStore.ts`** — two real additions:
  - **Live push**: new `receiveLiveNotification(row)` action adapts a
    single pushed row via `adaptNotificationsToSignals([row], ...)` (the
    same adapter the 20s poll already uses) and prepends it immediately,
    deduped by id. New module-scope `wireLiveNotifications()` (exported,
    called once from `App.tsx`) subscribes to `callEngine.on(
    'unhandledMessage', ...)`, filtered on `data.type === 'notification:new'`.
    **Why callEngine, not a chat-thread-scoped listener**: grepped every
    `new WebSocket(` call site first — main-app has exactly three
    (`ChatThreadScreen.tsx`, `callEngine.ts`, `QrLoginShowSheet.tsx`), and
    only `callEngine.ts`'s is genuinely app-lifetime (opened once at login
    via `initCallEngine`, joined to `GLOBAL_SIGNALING_ROOM` for the whole
    session — see the calling Architecture section above). Since
    `pushToUser` registers every accepted WS connection for a user at
    connect time, independent of room/chat-thread state, this connection
    receives the push any time the app is open, not just while a specific
    chat screen happens to be mounted — a materially wider window than
    wiring this into `ChatThreadScreen.tsx`'s own `ws.onmessage` (which
    the task's own wording floated as one option) would have given.
    `callEngine.ts`'s `handleSignal` has no case for `"notification:new"`,
    so it falls through to the existing `default: this.emit(
    "unhandledMessage", data)` branch — the exact same piggyback mechanism
    `streamTransport.ts`/`worldVoiceSignaling.ts` already use for their
    own room-scoped message types on this same connection; no
    `callEngine.ts` changes were needed.
  - **Real preferences**: `toggleLikesSignals`/`toggleCommentsSignals`/
    `toggleRepliesSignals`/`toggleBlazeRunReminders`/`toggleSoundEffects`
    are now optimistic-write-through — set local state immediately, PATCH
    the corresponding real field (`reactionsEnabled`/`commentsEnabled`/
    `repliesEnabled`/`blazeRemindersEnabled`/`soundEnabled`) in the
    background, roll back on failure. New `hydratePreferences()` (called
    once per session from `App.tsx`, alongside the existing `fetchSignals`
    effect) hydrates all five from a real `GET` on load — this is what
    makes a toggle survive a reload instead of silently resetting.
    **Honest, confirmed-not-assumed gap**: `likesMilestonesOnly`/
    `blazeRunReminderTime`/`pulseRewardsEnabled`/`languageMatchSignalsEnabled`/
    `globalVibeSignalsEnabled` have NO corresponding field in the real
    `updateNotificationPreferencesSchema` (confirmed by reading it
    directly before wiring anything) — these five stay local-only/
    in-memory, exactly as before this pass; only the five toggles with a
    real backing field were converted. `worldEventsEnabled`/
    `newFollowersEnabled`/`newMessagesEnabled` also have no UI toggle
    anywhere in `SignalScreen.tsx` today (confirmed by reading the whole
    settings sheet before starting) — left at their server-side default
    (always true), since this pass's brief was wiring existing UI toggles
    to real preferences, not inventing new ones.

**4. `components/CommunityFeed.tsx`** — the local `world_admin` ->
`addSignal` synthesis (fired only when a device happened to poll a
world's feed and notice an unseen announcement/event post from someone
else, keyed by a per-world `world_admin_notified_<id>` localStorage set)
is deleted entirely, along with the now-unused `useSignalStore` import.
This is now fully superseded by the real server-side
`fanOutWorldPostNotification` fan-out, which already reaches the Signal
feed via the normal `GET /notifications` poll / `notification:new` WS
push path — keeping the local synthesis running alongside the real one
would have produced a visible duplicate notification per post, not a
harmless redundancy, per this pass's own instruction.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-notifications-completeness-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: a `new_follower` notification
delivered BOTH as a real `GET /notifications` row AND as a real, live
`notification:new` WS push to a connected recipient, with the exact field
shapes (`actorUserId`/`recipientUserId`/`contentType: null`/
`contentId: null`) this pass's `adaptOne` code was written against; a
`new_message` notification for a genuinely offline recipient carrying
`metadata.conversationId`/`metadata.senderUserId` exactly as read by this
pass's `chatId` derivation; confirmation that a recipient with an open WS
connection gets NO `new_message` row at all (the server's own
"real-time already covered it" gate — `getPresence(...).status !==
"offline"` — confirmed live, not assumed); a real `world_announcement`
fan-out producing EXACTLY ONE notification for another world member (not
two — confirms the duplicate risk this pass's own instructions warned
about was a client-side risk from `CommunityFeed.tsx`'s now-removed local
synthesis, not a server-side double-fire) with `metadata.worldId`/
`metadata.worldName` populated as read by `adaptOne`, and zero
notifications for the posting owner; a preferences `PATCH` surviving a
completely fresh `GET` with no client state carried over (the exact
"toggle stays off after reload" scenario this pass's own test plan
called out as the key test), with untouched fields keeping their default
(confirming the partial-update semantics each individual toggle's PATCH
call relies on); and `reactionsEnabled: false` actually suppressing a
real `reaction` notification's row creation server-side (confirming the
preference-gating this pass's toggles now control is real, not cosmetic).
All 6 test cases passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/notificationsApi.ts`,
`src/store/signalStore.ts`, `src/screens/SignalScreen.tsx`,
`src/components/CommunityFeed.tsx`, `src/App.tsx`. No signaling-repo files
changed (temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: true push notifications (FCM/APNs/Web Push) — 
`requestPushPermission()` stays a no-op stub, now with a doc comment
clarifying it's intentionally deferred to Phase 18 rather than forgotten;
this repo has zero push-credential plumbing anywhere (confirmed by grep
before this pass). The live WS push this pass DOES add only reaches a
client with a currently-open WebSocket connection — a fully closed app
still relies on the next `fetchSignals` poll (or a future real push
phase) to catch up, an honest limitation stated directly in this pass's
own code comments rather than left implicit.

## Fix: Social Calendar wired to the real calendar-events backend
## (main-app side, 2026-07-21)
Wires `screens/SocialCalendarScreen.tsx` to skrimchat-signaling's real
`calendar_events` table (`src/calendarRegistry.ts`/
`src/services/calendarService.ts` — `GET`/`POST /calendar-events`,
`PATCH`/`DELETE /calendar-events/:id`, plus a daily job firing real
`calendar_reminder` notifications through the already-real Phase 6
notification pipeline), already shipped signaling-side ahead of this pass,
confirmed by reading the registry/service/schema source directly. Replaces
100% localStorage persistence (the `skrimchat_social_calendar` key, an
8-event hardcoded mock seed) — confirmed this screen had zero backend
before this pass, same starting condition as every other "wire X to the
real backend" fix in this file.

**1. New `src/lib/calendarApi.ts`** — mirrors userProfileApi.ts's/
conversationsApi.ts's exact conventions (`getSignalingHttpUrl()`, an
access-token `Authorization: Bearer` header, a typed `CalendarApiError`,
no localStorage fallback): `listCalendarEvents`, `createCalendarEvent`,
`updateCalendarEvent`, `deleteCalendarEvent`. Confirmed by reading
`calendarRegistry.ts`'s own module doc comment before writing anything:
mute is NOT a separate route — `reminderMuted` is just another optional
field on the same `PATCH /calendar-events/:id` body a dedicated mute
route would be a strictly narrower version of. `muteCalendarEvent(id,
muted)` is accordingly a thin wrapper around `updateCalendarEvent(id,
{reminderMuted: muted})`, not a distinct endpoint call — matches this
task's own instruction to check which shape the real backend actually
used rather than assume a dedicated route.

**2. `SocialCalendarScreen.tsx` rewritten around real data.** The 8-event
`SEED_EVENTS` mock array and the entire `loadEvents`/`saveEvents`
localStorage round-trip are gone; `listCalendarEvents()` is called once on
mount, real state only. Add/Edit modal's "Add Reminder"/"Save Changes"
button now calls `createCalendarEvent()`/`updateCalendarEvent()`; the
per-event Edit/Delete icons call the same; the mute bell icon calls
`muteCalendarEvent()` with optimistic local update + rollback on failure
(matching this app's established optimistic-write-through pattern, e.g.
signalStore.ts's preference toggles). Upcoming/Today/All tabs keep the
exact same client-side derivation shape as before, just now reading the
server's own `daysUntilNext`/`isToday` fields directly
(`calendarService.ts`'s `computeDaysUntilNext`) instead of a local
`getDaysUntil(mmdd)` re-derivation — one fewer independent date-math
implementation to drift from the server's, not a behavior change. The
Add Reminder modal's "Push notification" toggle now maps directly to
`pushEnabled` sent on create/update (previously a no-op local flag with
no wired effect at all).

**3. "Link SkrimChat Account" step added to the Add/Edit modal — did not
exist before this pass, confirmed by reading the file fully first.**
Required because `linkedUserId` (the field Spark Wish depends on) has no
prior UI path to set it: the old mock only ever seeded `userId` from
`mockUsers`, with no way for a user-created reminder to reference a real
account at all. New debounced (300ms, matching DiscoverScreen.tsx's own
convention) `searchDiscover()` (Phase 4's discoverApi.ts) search box lets
the user optionally pick a real account when creating/editing a reminder;
selection is stored as `linkedUserId` server-side and a small
displayName/avatar snapshot is cached locally
(`skrimchat_calendar_linked_profiles`, keyed by userId) purely for display
— **necessary because there is no `GET /users/id/:userId` route anywhere
in skrimchat-signaling (only `GET /users/:username`)**, confirmed by
reading `userProfileRegistry.ts`'s route list directly before designing
this, so a reminder's linked account can't be redisplayed by fetching it
back from the server. A reminder linked on a different device (or before
this cache existed) falls back to a deterministic placeholder (`Skrim
User #<last 6 chars>` + a dicebear avatar seeded by the real userId) —
same convention `groupChatMembership.ts`'s `resolveGroupSenderDisplay`/
`orbitReveal.ts` already established elsewhere in this app, not a new
pattern invented here. Linking is optional and skippable for a reminder
about someone not on the platform, per instruction.

**4. Spark Wish rebuilt around the real chat pipeline instead of a fake
reward + a dead-end mock chat link.** Old behavior: `simulatePulseReward`
+ `navigate(/chat/${event.userId})` with `event.userId` sourced from
`mockUsers` and no message ever sent. New `handleWish`:
  - **No `linkedUserId`** → does not attempt to open a chat at all; shows
    an inline "No contact linked" state on the Wish button itself for
    ~2.2s (same transient-label convention the pre-existing `sentWish`
    state already used), per instruction.
  - **Real `linkedUserId`** → calls `createConversation(linkedUserId)`
    (Phase 3's real conversations backend). A mutual-follow pair gets a
    real `dm-` conversationId back immediately (`cacheConversation()`'d
    the same way ConnectScreen.tsx already does, so
    `mockChatDirectory.ts`'s `dm-` branch resolves it without a remount
    race). A non-mutual pair gets the real `requires_request` result —
    handled by falling back to `sendMessageRequest(linkedUserId)` and
    telling the user a request was sent, exactly mirroring
    ConnectScreen.tsx's own `tryCreateConversationAndNavigate` fallback
    (same discriminated-union `=== true`/`=== false` narrowing convention
    this codebase already established for these result types — see the
    Orbit reveal section above for why `!result.ok` doesn't reliably
    narrow here). **Does not attempt to deliver the wish text via the
    message request** — confirmed by reading
    `conversationsRegistry.ts`/`conversationsService.ts` directly,
    `POST /message-requests`'s body is `{recipientId}` only, no text
    field of any kind, so there is no way to attach a message to an
    unaccepted request; the user is told to try Spark Wish again once
    the other side accepts.
  - Once a real conversationId exists, navigates to
    `/chat/<conversationId>` with `{state: {prefillMessage:
    buildWishMessage(event)}}` — **reuses this codebase's own existing
    precedent** for composing-with-prefill rather than inventing a new
    one: `CreatorDashboardScreen.tsx` already does
    `navigate('/promote', {state: {prefillContentId}})` /
    `PromoteScreen.tsx` already reads `location.state.prefillContentId`
    on mount. `ChatThreadScreen.tsx` gained the mirroring read
    (`prefillMessage`), threaded through as a new, additive
    `initialDraftText` prop on `ChatInput.tsx` — applied at most once
    (a ref guard, not a dependency-array assumption alone) via the exact
    same "set text + focus the textarea" effect shape the pre-existing
    `editingMessage` pre-fill already uses, just triggered once rather
    than keyed on a changing message id. **The user still has to review
    and tap Send themselves — nothing here auto-sends** (the task's own
    explicit requirement); the message then flows through
    `ChatThreadScreen.tsx`'s completely unmodified real send pipeline
    (Phase 3/6 E2E, GAP1/chatRoomId.ts's pair-room derivation) — no new
    send mechanism was built for this, by design.
  - The fake Pulse-Points reward toast (`simulatePulseReward('birthday')`)
    is deliberately left in place with a new `TODO(Phase 8 — real Pulse
    Score)` comment, per instruction — Phase 8 (Passkeys/WebAuthn) has not
    run yet in this file's roadmap, and this app has no real Pulse Score
    system to award points from yet either.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-calendar-events-verification.test.ts`, written, run, deleted —
not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: full calendar-event CRUD
lifecycle (create with a `linkedUserId` pointing at an account with no
`users` row at all, confirming calendarSchemas.ts's own documented "no
FK/existence check" — real, server-computed `daysUntilNext`/`isToday`
correct for a same-day event — list — a DIFFERENT real account's list
correctly excluding it — cross-account update/delete both correctly
404ing, never 403ing, matching calendarService.ts's own "don't leak
existence" posture — real owner update changing personName/note while
leaving linkedUserId untouched — mute/unmute via the general PATCH route
— explicit unlink via `linkedUserId: null` — real owner delete — a fresh
list confirming the delete actually persisted, the key test this task's
own instructions called out — and a repeat delete of the same id
correctly 404ing rather than crashing); a real invalid-date rejection
(Feb 30); and, specific to Spark Wish's own dependency chain: two real
accounts with real saved profiles, a real mutual follow, a real
`createConversation()` producing a `dm-` id, and — the actual delivery
question the task's TESTING section called out ("confirm a real message
actually arrives... check from that second account's side") — two real
WS clients joined to the EXACT `deriveChatPairRoomId(userA, userB)` room
Spark Wish's target conversationId resolves to (imported directly from
this repo's own `src/lib/chatRoomId.ts` into the signaling repo's test —
a pure, dependency-free function, same cross-repo test-import precedent
already used for the "Send-to-chat, real delivery" verification above),
with a real birthday-wish-shaped text message sent from account A and
confirmed actually received on account B's own connection, `userId`
field intact. All assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/calendarApi.ts` (new),
`src/screens/SocialCalendarScreen.tsx` (rewritten), `src/screens/
ChatThreadScreen.tsx` (one new `useLocation` read, one new prop passed to
`ChatInput`), `src/components/ChatInput.tsx` (one new additive
`initialDraftText` prop + one-time pre-fill effect). No signaling-repo
files changed (temporary test only, deleted).

**Honest, deliberately out-of-scope gaps**: the daily reminder-firing job
(`calendarReminderJob.ts`) and its resulting `calendar_reminder`
notifications were explicitly stated as already real/already wired
through Phase 6's notification pipeline in this task's own framing, and
were not touched or re-verified here — this pass only wires the CRUD
screen itself. The Connect screen's other mock pieces (mood status, game
challenge, GIF/sticker/song fake pieces) were explicitly out of scope, per
instruction, and untouched. Group reminders / shared calendars (a
reminder visible to more than its one owner) do not exist anywhere in the
real backend and were not built here — every event is single-owner, per
`calendarService.ts`'s own schema.

## Fix: real profile-view counting + Creator Rating (main-app side, 2026-07-21)
Wires main-app to skrimchat-signaling's Phase 8B follow-up backend:
automatic real profile-view counting on `GET /users/:username`
(deduped per (viewer, target) pair, never counts a self-view —
`userProfileRegistry.ts`/`userStatsService.ts`'s `recordProfileView`) and a
real Creator Rating feature (`POST`/`GET`/`DELETE /creator-ratings/:userId`
— `creatorRatingsRegistry.ts`/`creatorRatingsService.ts`), both already
shipped signaling-side ahead of this pass, confirmed by reading the
registry/service source directly. `GET /user-stats/me` now also returns
real `profileViews`/`averageRating`/`totalRatings` fields alongside the
existing pulseScore/rank/blazeRunDays/isAtRisk/badges.

**1. `userStatsApi.ts`** — `UserStatsSummary` gained `profileViews: number`,
`averageRating: number | null`, `totalRatings: number` (parsed the same
defensive way as every other field there). New `CreatorRatingSummary`
type (`averageRating`/`totalRatings`/`myRating`) plus `rateCreator(userId,
rating)` (POST, upsert — a repeat rating just updates your existing one),
`getCreatorRating(userId)` (GET), `removeCreatorRating(userId)` (DELETE,
idempotent). All three throw `UserStatsApiError` on failure (same
convention as the pre-existing `getMyStats`/`getDailyMissions`, not
`claimMission`'s discriminated-result convention — rating actions don't
have `claimMission`'s multi-branch business logic, just ordinary
success/error).

**2. New `src/components/CreatorRatingWidget.tsx`.** Checked first, per
instruction, whether a reusable star-rating input already existed
anywhere in the app: every existing `Star` icon usage found (grepped
`SkrimGamesSection.tsx`'s game rating, `OtherUserProfileScreen.tsx`'s own
pre-existing "Close Friends" toggle, `MonetizationSetupScreen.tsx`'s perk
list) is decorative/read-only, never a clickable rating input — so this
is a new, small, self-contained component, not a duplicate. Fetches
`getCreatorRating(userId)` on mount; renders 5 tappable stars (pre-filled
from the response's real `myRating`, hover-preview before submit), the
real `averageRating.toFixed(1)` + `(totalRatings)` count when
`totalRatings > 0`, or an honest "Not yet rated" label otherwise — never a
fabricated number. A "Remove" link appears once the caller has an
existing rating, calling `removeCreatorRating`. Errors (rate-limited,
network) render inline rather than failing silently.

**3. `OtherUserProfileScreen.tsx`** — renders `<CreatorRatingWidget
userId={profile.userId} />` gated on `profile && profile.userId !==
myRealUserId` (real profile loaded via the existing `getProfileByUsername`
call, and never on your own profile — you can't rate yourself, enforced
both client-side here and server-side by the 400 on self-rating).
Deliberately placed as a distinct section from the screen's existing
"Rating" micro-stat pill (part of `getStats()`'s separate, already-mock
0-10 `vibeRating`/`apiClient` "/creator/stats" system, unrelated and
untouched — conflating a real 1-5 creator rating with that pre-existing
mock 0-10 stat would have been inconsistent and was not asked for).

**4. `IdentityScreen.tsx` — "VIBE RATING"/"PROFILE VIEWS" stat cards.**
Investigated first, per instruction, rather than assuming Profile Views
already read from `getMyStats()`: it did not — both `views` and `vibe` in
`statsData` were purely local, `localStorage`-incremented fakes
(`skrimchat_profile_views` bumped by `Math.random()` on every mount,
`skrimchat_vibe_rating` hardcoded to 9.1) with no backend involvement at
all, contrary to this task's own framing that Profile Views was "likely"
already wired. Fixed: the quick-init effect that faked both values via
localStorage is removed entirely (followers' local-count fallback,
unrelated to this fix, is kept); the existing real-stats sync effect
(fed by `useUserStats()` → `getMyStats()`) now also sets
`views: realStats.profileViews` and `vibe: realStats.averageRating ?? 0`.
A new `hasRealRating = !!realStats && realStats.totalRatings > 0` flag
drives a new `unrated` field on the Vibe Rating stat-card entry — when
true, the card renders "Not yet rated" text in place of the animated
`CountUp`, matching this task's explicit "honest empty state, never a
fabricated number" requirement; Pulse Score/Blaze Run/Profile Views all
keep `unrated: false` (a real 0 profile views is a legitimate number, not
an empty state to special-case). `BadgeRow`'s `stats.vibeRating` prop
still receives `statsData.vibe` unchanged — safe, since that call site
already always passes `realBadgeIds` too, so `calculateBadges(stats)`
(the only consumer of the local mock `vibeRating` number) is never
actually invoked there regardless of its value.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-profileviews-creatorratings-verification.test.ts`, written,
run, deleted — not part of the permanent suite; confirmed the sibling
repo's test directory is back to its original 16 files and 345/345
afterward) covering, end-to-end against the real server: a real profile
view counted exactly once for a genuinely different viewer, a self-view
NOT counted, and a repeat view from the same viewer deduped (confirmed
via a real `GET /user-stats/me` before/after diff of exactly +1); a full
creator-ratings lifecycle — self-rating rejected 400, a first real
rating producing the exact real average/total, a second rater's rating
producing a real recomputed average, upserting (re-rating) updating in
place rather than duplicating, the creator's own `GET /user-stats/me`
reflecting the same real average/total this task's Part 3/4 depend on,
a real removal recomputing the average correctly and reverting
`myRating` to null, an idempotent repeat removal still 200ing, and
out-of-range ratings (0, 6) rejected 400; and unauthenticated requests
401ing on all three creator-ratings routes. All assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/userStatsApi.ts`,
`src/components/CreatorRatingWidget.tsx` (new),
`src/screens/OtherUserProfileScreen.tsx`, `src/screens/IdentityScreen.tsx`.
No signaling-repo files changed (temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: `OtherUserProfileScreen.tsx`'s own separate mock "Rating"
micro-stat pill and its underlying `getStats()`/`/creator/stats` system
(unrelated, pre-existing, already-flagged gap); follower/following counts
(still best-effort-capped, unrelated to this pass); the `StatBreakdownSheet`
"vibe" detail view's decorative 0-10 breakdown content (unrelated mock
system, this pass's honesty requirement was scoped to the stat CARD's own
number/empty-state, not that sheet's separate illustrative content).

## Fix: Veil real invite protocol (main-app side, 2026-07-21)
Wires main-app's Veil invite ceremony to skrimchat-signaling's real
`veil_invites` protocol (`src/veilInvitesRegistry.ts`/
`src/services/veilInvitesService.ts` — `POST /veil-invites`, `GET
/veil-invites/pending`, `GET /veil-invites/sent`, `POST
/veil-invites/:id/accept|decline`, plus a dedicated `pushToUser`-based WS
push — `"veil-invite-received"` on send, `"veil-invite-accepted"`/
`"veil-invite-declined"` pushed back to the original sender on response —
deliberately never routed through the general notifications system, per
that registry's own "PRIVACY BOUNDARY" doc comment), already shipped
signaling-side ahead of this pass, confirmed by reading the
registry/service/schema source directly. Replaces
`VeilUnlockedInbox.tsx`'s entirely fake pending-invite ceremony (a
hardcoded seed invite from "Shruti Desai", a hardcoded seed sent-invite
to "Alex Chen" that was fetched into state but never actually rendered
anywhere in the file, and `setTimeout`-based Accept/Decline handlers that
only ever mutated local state) with the real thing, and the search-based
"Invite" flow (`VeilInviteSheet.tsx`) from an instant-connect
(`resolveAndSaveContact` + immediately opening a chat thread) to a real
pending invite the recipient must explicitly accept — the CORRECT
behavior per this protocol's own design (there was and is no
`veilChatConnection.ts`-style instant-connect precedent on the signaling
side to preserve; the old instant-connect was itself the bug this
protocol exists to close).

**1. New `src/lib/veilInvitesApi.ts`** — mirrors `conversationsApi.ts`'s
exact conventions (`getSignalingHttpUrl()`, access-token
`Authorization: Bearer`, a typed `VeilInvitesApiError`, no localStorage
fallback): `sendVeilInvite`, `getPendingVeilInvites`, `getSentVeilInvites`,
`acceptVeilInvite`, `declineVeilInvite`. Also: `resolveVeilCounterpartDisplay`
(mirrors `groupChatMembership.ts`'s `resolveGroupSenderDisplay` placeholder
convention exactly, since invite rows carry only a bare userId — no
display name/avatar is denormalized server-side, confirmed by that
service's own doc comment) and `onVeilInviteEvent` (rides callEngine's
app-lifetime WS connection via the same `"unhandledMessage"` piggyback
`signalStore.ts`'s `wireLiveNotifications` already established for
`"notification:new"` — component-scoped with an unsubscribe return, not a
module-singleton, since `VeilUnlockedInbox` only exists while Veil is
unlocked and mounted).

**2. Real, honest room-id bug found and fixed while wiring this in — not
hypothetical, verified live (see below).** `veilInvitesService.ts`'s
server-side `veilRoomId(a, b)` produces a sorted `veil-<first>:<second>`
id (hyphen prefix, colon separator) — but `veilChatConnection.ts`'s
pre-existing `deriveVeilPairRoomId` (built before this protocol existed,
for the old instant-connect flow) produced `veil_<first>_<second>`
(underscore prefix, underscore separator). Since `respondToVeilInvite`'s
`ensureMutualAdHocRoom` provisions and grants both parties access to the
SERVER's roomId scheme specifically, this mismatch would have meant both
sides of an accepted invite silently joined two DIFFERENT rooms and never
saw each other's messages — a real, previously-latent bug now exposed and
fixed by wiring this real accept flow in for the first time. Fixed to
match exactly (both the doc comment and the format string in
`veilChatConnection.ts`).

**3. `VeilInviteSheet.tsx`** — the invite action itself now resolves the
picked contact's username to a real signalingUserId (same
`resolveAndSaveContact` mechanism 1:1 calls/chat already require) and
calls real `sendVeilInvite`, inline per-contact, instead of bubbling a
username up to the parent for an instant connect. Shows a per-contact
"Invite sent — waiting for them to accept" (or "You're already connected
on Veil" for the idempotent `already_connected` outcome) state instead of
closing the sheet and opening a chat thread. The sheet deliberately never
opens a conversation itself — that only ever happens once the recipient
explicitly accepts, per this protocol's real design.

**4. `VeilUnlockedInbox.tsx` rewritten around real data.** Fetches real
`getPendingVeilInvites()`/`getSentVeilInvites()` on mount (skipped
entirely in decoy mode — same posture the pre-existing mock seeds already
had); `inviteUiState` layers purely-local UI state (the Reveal ceremony
gate, in-flight accept/decline spinners) on top of the real rows — the
server has no concept of "revealed", that's a client-side theatrical gate
before allowing a real accept/decline action, same trust model view-once
already has. Real accept (`acceptVeilInvite`) provisions the actual mutual
ad hoc room server-side; the existing 1.5s fade/blur ceremony animation on
the invite row is kept for visual continuity but now only ever plays AFTER
a real accept has already succeeded, never as decoration with nothing
behind it, per this pass's own instruction. Real decline
(`declineVeilInvite`) replaces the old "they will NOT be notified" confirm
text (now false — see below) with an honest one. Both pending and sent
lists now support multiple real rows (`.map`, not a single hardcoded
entry); the sent-invites list is now actually rendered (previously fetched
into state — `sentInvites`/`inv_001` — but never rendered anywhere in the
file, confirmed by reading it fully before this pass).

Wired via `onVeilInviteEvent` to all three real push types, not just the
`"veil-invite-received"` this pass's own instructions named — a small,
directly-related extension using the exact same mechanism (both
`"veil-invite-accepted"`/`"veil-invite-declined"` are pushed to the
ORIGINAL SENDER by the identical `pushToUser` call): a live
`"veil-invite-accepted"` push means this device's OWN previously-sent
invite was just accepted elsewhere, and since this file has no polling
fallback, surfacing the new real conversation immediately (removing the
sent-invite row, adding a real conversation with the real counterpart) is
what makes the sender's own side of "both parties land in a working
conversation" true without requiring them to reopen Veil.

**Old, now-inaccurate decline copy fixed.** The pre-existing confirm
dialog claimed "They will NOT be notified that you declined" — no longer
true: `respondToVeilInvite`'s own doc comment states declining
deliberately DOES push a live `"veil-invite-declined"` event back to the
sender (a judgment call that repo made beyond its own task's literal ask,
per its comment). Changed to a plain "Decline this Veil invitation?"
rather than continuing to assert something false.

**Old, unrenderable `handleCancelSentInvite` removed, not migrated** — it
had no real backend counterpart (no cancel/withdraw route exists for a
sent invite; only the recipient can accept/decline) and was never called
from anywhere in the file's JSX (confirmed by grep before removing) — a
second piece of the same dead-seed-data problem as the unrendered
`sentInvites` list itself, not a feature this pass was asked to add.

**5. Dev "🧪 Simulate single/multiple/invite" menu removed entirely**,
per instruction — its `'veil_notify'` `CustomEvent` dispatches (types
`'message'`/`'invitation'`) were the ONLY dispatcher of that event
anywhere in the app (confirmed by grep); the `onNotify` listener in this
file that consumed them is now fully dead code and was removed alongside
the menu, rather than left as an orphaned no-op. `VeilSignalManager.tsx`
(a separate, app-wide system-banner component) still listens for
`'veil_notify'` for its OWN, unrelated purpose and was NOT touched — it
already self-suppresses its banner whenever Veil is open and unlocked
(its own existing logic, unchanged), which is the only state
`VeilUnlockedInbox`'s own toast can fire from anyway, so no functional
banner was lost by removing this dead dispatcher. **Honest, deliberately
unaddressed gap**: `VeilSignalManager`'s banner has no real dispatcher for
a genuine background `"veil-invite-received"` push (i.e. while Veil
itself isn't open) — wiring that would need its own module-level
`onVeilInviteEvent` subscription from `App.tsx`, mirroring
`wireLiveNotifications`'s pattern; out of this pass's scope, which was
Veil's own inbox ceremony, not the app-wide signal-banner system.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-veil-invites-verification.test.ts`, written, run, deleted — not
part of the permanent suite; confirmed the sibling repo's test directory
is back to its original 16 files and 345/345 afterward) covering,
end-to-end against the real server with real WS connections: a real send
delivering a live `"veil-invite-received"` push to a connected recipient,
listed correctly on both the recipient's pending and sender's sent lists,
idempotent on repeat send; self-invite rejected 400; a real decline
correctly creating NO working room — proven not by inspection but by
actually having the decliner join the real derived room (becoming its
accidental ad hoc creator, since it was never provisioned) and then having
the original sender's OWN join to that same room rejected `UNAUTHORIZED`
— plus a live `"veil-invite-declined"` push to the sender, both lists
correctly cleared, and a repeat decline correctly 409-conflicting; a real
accept correctly provisioning the mutual room and returning a `roomId`
confirmed BYTE-FOR-BYTE equal to main-app's own fixed
`deriveVeilPairRoomId` output (the actual proof the room-id fix above is
correct, not just that it compiles), a live `"veil-invite-accepted"` push
to the sender carrying that same roomId, both real parties then actually
joining that real room and exchanging a real `"reaction"` message
end-to-end, a repeat accept correctly 409-conflicting, and a fresh invite
attempt between the now-connected pair correctly short-circuiting to
`already_connected` with the same roomId; and recipient-only enforcement
(sender and an uninvolved third party both 403 on accept) plus a
nonexistent invite id 404ing. All assertions passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/veilInvitesApi.ts` (new),
`src/lib/veilChatConnection.ts` (room-id fix only), `src/components/
VeilInviteSheet.tsx`, `src/components/VeilUnlockedInbox.tsx`. No
signaling-repo files changed (temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: `VeilSignalManager.tsx`'s app-wide background banner wiring
(see above); `VeilChatThread.tsx`'s messaging/ceremony/cloak/clock-mode
logic itself (unchanged — this pass only changes how a conversation comes
to exist, not what happens inside one); the 3 hardcoded demo conversations
(`VEIL_CONVERSATIONS_MOCK`) kept for the existing demo experience, per
this file's own pre-existing doc comment.

## Fix: real Keyword Filters / Hidden Words / Data Retention settings
## (main-app side, 2026-07-22)
Wires main-app to skrimchat-signaling's real, server-ENFORCED Keyword
Filters / Hidden Words (`keyword_filters`/`hidden_words` tables —
`src/privacySettingsRegistry.ts`'s `registerWordListRoutes` +
`src/services/keywordFilterService.ts`) and real Data Retention settings
(`data_retention_settings` table — `src/dataRetentionRegistry.ts`/
`src/services/dataRetentionSettingsService.ts`, backing a real daily
deletion job at `src/jobs/dataRetentionJob.ts`), both already shipped
signaling-side ahead of this pass, confirmed by reading the
registry/service/schema source directly.

**Real, confirmed distinction between the two word lists** (from
keywordFilterService.ts's own doc comment, not assumed): Keyword Filters
hide COMMENTS containing the word (`commentsService.ts`'s `listComments`,
filtered by the VIEWER's own list); Hidden Words hide the CALLER's own
FEED content (Pulse/Sparks/Vibes captions) containing the word
(`pulsePostsService.ts`/`sparksService.ts`/`vibesService.ts`'s list
functions). Both are case-insensitive substring matches. Keyword Filters
do NOT reach DMs — 1:1 chat is E2EE opaque envelopes this server never
decrypts; this is a real, permanent scope limit of the backend, not a gap
in this client pass.

**1. `privacyApi.ts`** gained `addKeywordFilter`/`removeKeywordFilter`/
`getKeywordFilters`/`addHiddenWord`/`removeHiddenWord`/`getHiddenWords` —
same conventions as the file's existing block/mute/restrict functions
(`getSignalingHttpUrl()`, access-token auth, `PrivacyApiError`), against
`POST`/`DELETE`/`GET /keyword-filters` and `/hidden-words`.

**2. New `src/lib/dataRetentionApi.ts`** — `getDataRetentionSettings()`/
`updateDataRetentionSetting(contentType, retentionDays)`, mirroring
calendarApi.ts's conventions. Confirmed the real
`RETENTION_DURATION_DAYS` set server-side
(`[1,7,14,28,56,84,182,365]`) is IDENTICAL to main-app's own pre-existing
`dataRetention.ts`'s `RETENTION_DURATIONS` — no duration-value
translation needed, only a category-name mapping (client's short ids —
`pulse`/`vibe`/`saved`/`reshare`/`tags`/`connectMessages`/`gameCoins` —
to the server's descriptive `content_type` strings —
`pulse_posts`/`vibe_posts`/`saved_items`/`reshares`/`tags_mentions`/
`connect_messages`/`game_coins`), owned by `retentionStore.ts`.

**3. `PrivacySettingsSheet.tsx`** — its Keyword Filters / Hidden Words
sub-views now import `getKeywordFilters`/`addKeywordFilter`/
`removeKeywordFilter`/`getHiddenWords`/`addHiddenWord`/`removeHiddenWord`
from `privacyApi.ts` instead of `mockSocialGraph.ts`'s mock (`apiClient`
+ localStorage-fallback) versions. Hidden Words' add/remove UI was
restructured from its old bulk `saveHiddenWords(wholeArray)` pattern
(no bulk endpoint exists server-side) to per-word `addHiddenWord`/
`removeHiddenWord` calls followed by a fresh `getHiddenWords()`, matching
Keyword Filters' own existing add/remove/refetch shape. Both add flows
now wrapped in try/catch showing the real error inline (e.g. a
rate-limited add) instead of the old fire-and-forget mock calls, which
never meaningfully failed. `getSensitiveContentFilter`/
`setSensitiveContentFilter`/Follow Requests are UNCHANGED, still on
`mockSocialGraph.ts` — confirmed no real backend route exists for either
(reading `privacySettingsRegistry.ts` directly), so wiring them would
have been fabricating a call to nothing.

**4. Real, previously-latent sync gap found and fixed while wiring this
in, not hypothetical.** `mockSocialGraph.ts`'s OWN `getKeywordFilters`/
`addKeywordFilter`/`removeKeywordFilter` (a second, separate copy, feeding
`containsFilteredKeyword` — consumed by `ChatInput.tsx`'s DM-composer
pre-send check and `PulseSheets.tsx`'s local comment-list filtering) read
from a DIFFERENT storage path (the old `apiClient`/`skrimchat_keyword_
filters` localStorage mock) than `PrivacySettingsSheet.tsx` now writes to.
Left alone, the Settings screen and these two other call sites would have
silently diverged — a keyword added in Settings would never affect
`ChatInput.tsx`/`PulseSheets.tsx`'s own filtering, and vice versa, since
neither reads the other's list. Fixed by having `mockSocialGraph.ts`'s
three functions delegate to `privacyApi.ts`'s real ones (same exported
signatures, so `ChatInput.tsx`/`PulseSheets.tsx` needed no changes) —
never throws past this boundary, falls back to a safe empty-list/no-op on
failure, preserving the "never throws" contract those call sites already
relied on. `getHiddenWords`/`saveHiddenWords` in `mockSocialGraph.ts` had
no other call site once `PrivacySettingsSheet.tsx` was repointed (confirmed
by grep) — left in place, unexported-in-practice dead code, not deleted,
since removing unused code wasn't part of this pass's ask.

**5. `retentionStore.ts` — found and fixed a real, pre-existing wrong-
backend bug while removing its now-legacy import.** Its
`setCategoryDuration`/`setAllDurations`/`completeOnboarding` all called
`apiClient.put('/retention-settings', ...)` — the same unverified
third backend (`config.apiBaseUrl` + Cognito ID token, not the access
token `requireJwtAuth` checks) this file has flagged and fixed
repeatedly elsewhere (calling/device-registration/saved-items/etc.) —
confirmed this route was never real (no `/retention-settings` path
exists anywhere in skrimchat-signaling) and was silently swallowed by
its own catch block every time, meaning NO data retention setting had
ever actually persisted server-side before this pass, only to
`localStorage` (which is what let the setting appear to "work" within a
single device/session while silently resetting cross-device/on a fresh
install). Replaced with real `updateDataRetentionSetting()` calls (one
per changed category — the real backend has no bulk `PUT`, only a
single-category `PATCH`, confirmed by reading `dataRetentionRegistry.ts`
directly) via a new `CATEGORY_TO_CONTENT_TYPE` map. New `hydrate()`
action calls real `getDataRetentionSettings()` and merges the 7 real
rows into local state (categories with no explicit server row keep
their existing default, matching the server's own `isDefault` semantics).
`setAllDurations`/`completeOnboarding` (used by `RetentionSetupScreen.tsx`'s
onboarding flow, which shares this same store) now correctly persist
every category to the real backend too — the identical bug, fixed in the
same pass since it lived in the same now-touched file, not separately
scoped.

**6. `DataRetentionSettingsSheet.tsx`** gained a mount-time `hydrate()`
call (real settings take priority over whatever local default/cache is
currently in state — the literal fix for "wire hydrate initial selected
state from real getDataRetentionSettings() instead of whatever local
default is currently shown") plus a small "Syncing…" label while that
fetch is in flight. `RetentionSettingsPanel.tsx`'s selection buttons were
already correctly wired to `onChange` → `setCategoryDuration` — the
"currently-decorative" framing in this task's own instructions was
about `setCategoryDuration`'s BACKEND call silently no-op'ing (see #5),
not the UI wiring itself, which was already correct; confirmed by
reading the component before assuming its onClick handlers needed
changes.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-keyword-hidden-retention-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: keyword-filter add/list/
remove round-trip with idempotent re-add and per-account list isolation;
**real-time comment-hiding enforcement** — a comment containing a
filtered word disappearing from the filtering viewer's own `GET
/comments` response while a second, unrelated account with no filter
still sees it normally, and reappearing the instant the filter is
removed (the exact scenario this task's own TESTING section describes);
the identical round-trip/isolation shape for hidden words; **real-time
feed-hiding enforcement** — a post containing a hidden word disappearing
from the filtering viewer's own `GET /posts?authorIds=` while a second
account still sees it, confirmed to apply even to the POST'S OWN AUTHOR
when the author sets the same hidden word on their own account
(proving this is a pure viewer-side filter, not an authorship
exemption), and reappearing on filter removal; and data retention's full
lifecycle — all 7 categories defaulting to 365/`isDefault:true` for a
fresh account, a `PATCH` persisting across a completely fresh `GET` (the
exact "reload the settings screen, confirm the selection persisted"
scenario), every OTHER category staying untouched (partial-update
semantics), a re-`PATCH` upserting in place rather than duplicating, and
invalid `contentType`/`retentionDays` both correctly 400-rejected. All 6
test cases (multiple assertions each) passed, plus a 401-on-every-route
check.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all
pass in main-app throughout. Files changed: `src/lib/privacyApi.ts`,
`src/lib/dataRetentionApi.ts` (new), `src/components/PrivacySettingsSheet.tsx`,
`src/lib/mock/mockSocialGraph.ts` (keyword-filter functions only, delegated
to the real backend), `src/store/retentionStore.ts`,
`src/components/DataRetentionSettingsSheet.tsx`. No signaling-repo files
changed (temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: the daily deletion sweep job itself
(`src/jobs/dataRetentionJob.ts`) was explicitly stated as already real/
already running in this task's own framing and was not touched or
re-verified here — this pass only wires the settings CRUD screens, per
the task's own explicit "hard to fully verify from the UI alone since
deletion runs on a daily job — focus UI testing on confirming settings
save and reload correctly" scoping. `getSensitiveContentFilter`/
`setSensitiveContentFilter` and Follow Requests remain entirely on
`mockSocialGraph.ts`'s mock/localStorage path, confirmed no real backend
route exists for either.

**UPDATE — Follow Requests is now real, see the "Fix: Private Account
approval-gating" entry below.** The line above was accurate when written;
skrimchat-signaling has since shipped a real `follow_requests` backend and
this app's Follow Requests UI (the `PrivacySettingsSheet.tsx` sub-view
this exact paragraph is talking about) was wired to it for real.

## Fix: Private Account approval-gating — real Follow Requests (main-app
## side, 2026-07-22)
Wires main-app to skrimchat-signaling's real approval-gated private-account
follow flow: following a private account no longer follows instantly —
`POST /follows/:userId` now creates a pending `follow_requests` row and
returns `{success, isFollowing: false, status: "pending", request}`
instead of `{isFollowing: true}` (confirmed by reading
`userProfileRegistry.ts`/`userProfileService.ts`'s `followOrRequestFollow`/
`respondToFollowRequest` directly), plus new `GET /follow-requests/pending`
(the caller's own INCOMING requests) and `POST
/follow-requests/:requestId/approve|deny` (target-only — see below), all
already shipped signaling-side ahead of this pass.

**1. `userProfileApi.ts`** — `FollowResult` gained a required `status:
"following" | "pending"` field (`unfollowUser` always returns
`"following"`, since unfollow has no pending concept) and an optional
`requestId` (only present when `status === "pending"`). `followUser()`
branches on the real response's `data.status === "pending"` rather than
always assuming an instant follow. New `IncomingFollowRequestView` type +
`getPendingFollowRequests()`/`approveFollowRequest(id)`/
`denyFollowRequest(id)`, matching the real route shapes verbatim.

**2. Investigated first, per this task's own instruction, before adding a
cancel action — confirmed the requester CANNOT cancel their own pending
request today.** Read `respondToFollowRequest` directly:
`row.target_id !== callerId` 403s ("forbidden") unconditionally, including
for the request's own original requester — there is no
DELETE/cancel/withdraw route for the requester side at all. Not invented
here, per instruction; flagged as a small backend follow-up instead (a
real cancel would need a new signaling-side endpoint, e.g. `DELETE
/follow-requests/:id` scoped to the requester, distinct from the existing
target-only approve/deny pair).

**3. New `src/lib/pendingFollowRequests.ts`** — a small localStorage cache
of the caller's own OUTGOING pending requests, keyed by target userId
(mirrors `contactResolution.ts`'s storage-plus-window-event pattern).
Necessary because there is no server-queryable way for a requester to
learn "do I have an outstanding request to this specific user" after the
initial POST response — `GET /follow-requests/pending` only ever returns
INCOMING requests (where the caller is the target), and `GET
/users/:userId/follow-status` has no pending-request field at all
(confirmed by reading `getFollowStatus` directly — it only ever computes
`isFollowing`/`isFollowedBy`). **Honest, documented limitation, not
solved**: if the target denies the request, there is no push/poll signal
back to the requester (`respondToFollowRequest` never notifies the
requester) — this cache has no way to learn that, and `FollowButton` will
keep showing "Requested" until the requester independently attempts to
follow again (which resets a denied request back to pending server-side,
per `followOrRequestFollow`'s own `ON CONFLICT` clause) or local data is
cleared.

**4. `FollowButton` (`ui.tsx`)** — gained a `requested` state, checked on
mount against `pendingFollowRequests.ts`'s cache (cleared automatically
once `getFollowStatus` confirms `isFollowing: true` — i.e. approved).
`handleToggle` no longer optimistically flips to "Following ✓" before a
follow call resolves (a genuine behavior change from before this pass) —
whether a given target is private isn't known to this generic, reusable
button in advance, so guessing "instant follow" and correcting after the
fact would flash a false "Following ✓" for a private target for one
frame; the real result is awaited with no optimistic assumption instead
(unfollow, which has no pending concept, is still optimistic, unchanged).
Tapping the button while in the "Requested" state surfaces the honest
"Can't cancel yet — waiting for them to respond" message from finding #2
above, rather than faking a local-only cancel that would desync from the
still-pending server row (approval would then silently create a real
follow the user believed they'd cancelled).

**5. Real "Follow Requests" UI — found and real-wired a PRE-EXISTING mock
sub-view rather than building a new one.** Before touching any UI,
grepped for existing Follow-Requests-shaped code and found
`PrivacySettingsSheet.tsx` already had a complete `subView ===
'follow_requests'` sub-view (list + Accept/Decline buttons + a menu entry
under Privacy & Safety showing a pending count) — built against
`mockSocialGraph.ts`'s `getFollowRequests`/`acceptFollowRequest`/
`declineFollowRequest` mock functions (that file's own `apiClient` +
localStorage fallback, per its "TODO: Real backend ... not ready"
comments). This is a better fit than adding a second, separate entry
point: real-wired this EXISTING sub-view directly rather than building a
duplicate `FollowRequestsSheet` component (built one initially, then
removed it once this was found, to avoid two different "Follow Requests"
UIs living side by side). Confirmed `sendFollowRequest`/
`hasSentFollowRequest` (the mock's own "outgoing" half) have zero call
sites anywhere in the app before leaving them untouched as dead code, same
convention this file already uses elsewhere for now-unused
mock functions once a real backend supersedes them (e.g. the Keyword
Filters fix above). `PrivacySettingsSheet.tsx` now imports
`getPendingFollowRequests`/`approveFollowRequest`/`denyFollowRequest` from
`userProfileApi.ts` instead; the row rendering was adapted from the
mock's flat `{fromUsername, fromDisplayName, fromAvatar}` shape to the
real `{requester: UserProfile}` shape (dicebear-seed avatar fallback,
matching `groupChatMembership.ts`'s placeholder convention, instead of the
mock's pravatar.cc fallback); Accept/Decline errors are now shown via a
real toast (`e.message`) instead of only `console.error`, since a real
409 (already responded)/429 (rate-limited) can genuinely happen now,
unlike the mock's always-succeeds local writes. The dead
`skrimchat_follow_requests_updated` window-event listener (only ever
dispatched by the now-unused mock functions) was removed and replaced
with a 20s poll while the sheet is mounted — diff-on-fetch, not realtime,
same limitation this app already accepts for message requests / Orbit
incoming requests / new-device detection, since no push channel exists
for follow requests either.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-follow-requests-verification.test.ts`, written, run, deleted —
not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: a private account's follow
returning `status: "pending"` with a real request id (not an instant
follow), the requester's own follow-status staying `isFollowing: false`
while pending (the exact "B cannot see A's content yet" boundary this
task's own TESTING section calls out), an idempotent repeat follow while
pending returning the SAME pending request rather than a duplicate; the
real inbox (`GET /follow-requests/pending`) listing it with the correct
requester profile fields; the requester attempting to approve/deny their
OWN request correctly 403-forbidden (confirming `FollowButton`'s "can't
cancel yet" honesty note is accurate, not overly cautious) and an
uninvolved third party also 403-forbidden; a real approve producing
`isFollowing: true` for the requester and removing the request from the
target's inbox; a repeat approve/deny on an already-resolved request
409-conflicting; a subsequent already-following re-follow correctly
short-circuiting to a plain instant-follow shape (no `status` field) per
`followOrRequestFollow`'s own "already_following short-circuits
regardless of current privacy" order-of-checks; a deny path correctly
leaving the requester not-following with the request removed from the
inbox, and a re-attempt afterward correctly resetting the SAME request row
back to pending (not a new row); and a non-private target still following
instantly (`status` field absent entirely). All assertions across 3 test
cases passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/userProfileApi.ts`,
`src/lib/pendingFollowRequests.ts` (new), `src/components/ui.tsx`
(`FollowButton`), `src/components/PrivacySettingsSheet.tsx`. No
signaling-repo files changed (temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: a real cancel/withdraw endpoint for the requester's own
pending request (see finding #2 — flagged as a follow-up, not built,
since the task's own instructions said not to invent new backend
behavior in a frontend-only pass); `sendFollowRequest`/
`hasSentFollowRequest` in `mockSocialGraph.ts` (confirmed dead code, left
in place rather than deleted, since removing unused code wasn't part of
this pass's ask); `getSensitiveContentFilter`/`setSensitiveContentFilter`
(still mock, no real backend route exists).

## Fix: real media presigned-url upload wired for real, wrong-backend
## transport bug fixed, silent broken-upload fallbacks replaced with
## visible errors (main-app side, 2026-07-22)
skrimchat-signaling shipped a real `POST /media/presigned-url`
(`src/mediaRegistry.ts`/`src/services/s3PresignedUrlService.ts`,
`requireJwtAuth`) ahead of this pass. main-app's `src/lib/services/
s3Upload.ts` (`uploadToS3`) was already fully built against this exact
contract — confirmed by reading the signaling repo's own doc comments,
which state main-app's real client's request/response shapes
(`{path, contentType}` / `{success, uploadUrl, publicUrl, key}`, only
`uploadUrl` consumed) were taken verbatim from this app's actual source.
Body/response shapes needed NO changes.

**Real transport bug found and fixed, same recurring class already fixed
repeatedly elsewhere in this file (callEngine.ts/deviceDirectory.ts/
pulseContentApi.ts/savedItemsApi.ts/userProfileApi.ts/etc.).**
`uploadToS3` called `apiClient.post('/media/presigned-url', ...)` —
`config.apiBaseUrl`, the unrelated third backend, using the Cognito ID
token. The real route lives in skrimchat-signaling and is gated by
`requireJwtAuth`, which verifies the ACCESS token's `client_id` claim with
zero fallback to the ID token's `aud`. This meant the endpoint this pass
was supposed to verify was never actually reachable from this client at
all — every media upload attempt (avatar/cover, chat photo/video/file/
voice-note, Pulse/Spark/Vibe media, portfolio media, book PDFs) would 404
or 401 against the wrong server before ever reaching skrimchat-signaling's
real implementation. Fixed: `s3Upload.ts` now calls `getSignalingHttpUrl()`
+ an access-token `Authorization: Bearer` header directly (same convention
as every other real-backend client in this app), with a typed
`S3UploadError` (`network`/`not_configured`/`rate_limited`/`invalid`/
`unknown`) so callers can distinguish failure classes. `world-media`
(declared in `S3Category` but confirmed, again, to have zero real call
site anywhere in main-app — grepped before starting) remains unused,
matching the signaling repo's own doc comment.

**Error handling — silent "falls back to a local blob/data URL that won't
reach the peer" replaced with a real, visible error, for the call sites
where that silent fallback produced an actually broken result:**
- `AttachmentPicker.tsx` (chat photo/video/file): a failed upload now sets
  a visible red banner ("⚠️ Upload failed, please try again.") and no
  longer calls `onSendPhoto`/`onSendVideo`/`onSendFile` at all — previously
  it silently sent a message pointing at a local `blob:` URL that could
  never resolve for the recipient (or even for the sender after a reload).
- `ChatInput.tsx` (voice notes): same fix — a failed encrypt/upload (or a
  file exceeding `MAX_ENCRYPTABLE_FILE_BYTES`) now shows a visible banner
  (mirroring the existing mic-permission-denied banner) and revokes the
  local blob: URL instead of silently sending a voice note only the
  sender's own device could ever play.
- `IdentityScreen.tsx`'s real profile save (`handleSaveProfile`): a failed
  avatar/cover upload now sets `profileSaveError` and aborts the save,
  instead of falling through to sending the raw Base64 `data:` URL as
  `avatarUrl`/`coverUrl` — confirmed via `userProfileSchemas.ts` that both
  fields are capped at 2048 chars server-side, which any real photo's
  Base64 encoding blows past by orders of magnitude, so that old
  "fallback" would almost always have failed anyway with a confusing
  generic error instead of this clear one. The separate, purely-local
  quick-avatar-crop flow (`handleEditorSave`, which never calls the real
  `updateMyProfile` at all) was left non-blocking but now shows a
  dismissible toast warning that the change is local-only until upload
  succeeds — appropriate since nothing server-side is at risk there.
- `PortfolioEntryComposer.tsx`: reused its existing `error` state/banner —
  a failed upload now aborts the save with a clear message instead of
  silently saving the local data: URL as `mediaUrl`.
- `SparkCreator.tsx`: a failed upload now `alert()`s (matching this file's
  own existing validation-error convention) and aborts posting.
- `PulseScreen.tsx`'s Pulse composer (`PulseCreateSheet`): a real,
  previously-unflagged bug found while reviewing this path — a failed
  per-item upload silently left `item.url` as the local blob: URL, which
  then became `newPost.image`/`videoSrc`, which `publishPulse` passes to
  the real `createPostReal`. In practice this rarely created a persisted-
  but-broken REAL post (a real photo's data:/blob: URL almost always
  exceeds `createPulsePostSchema`'s 4096-char `mediaUrl` cap, so the
  existing outer try/catch already silently no-ops the real save) — but it
  still meant the LOCAL post silently "succeeded" with unusable media and
  no real backend copy, with no indication to the user anything went
  wrong. Fixed: any per-item upload failure now shows a visible warning
  (reusing the composer's existing `mediaLimitWarning` banner) and aborts
  posting entirely, for both local and remote correctness.
- **Deliberately left unchanged, reviewed not overlooked**:
  `VibesScreen.tsx`'s video-Vibe composer wraps its S3 upload and
  `createVibeReal` call in the SAME try/catch, so a failed upload never
  reaches the real backend with a broken URL — the local Vibe still saves
  fine (its `mediaUrl` is a `data:` URL there, not `blob:`, so it doesn't
  expire) and this already matches this file's own long-established
  "real backend persistence, best-effort, never blocks the local publish"
  posture used throughout this app for many other reasons (schema gaps,
  etc.) — changing this one call site's failure handling in isolation
  would have been inconsistent with that broader, deliberate pattern.
  `mockBooks.ts`'s `addBookWithBlob` was also left unchanged — its catch
  block wraps BOTH the S3 upload AND a call to the entirely separate,
  still-unverified `/books` REST backend (`apiClient`, a different,
  unrelated "TODO: real backend not ready" system), so isolating "the S3
  part failed" from "the whole books backend doesn't exist yet" isn't
  possible without touching that unrelated system — out of this pass's
  scope.

**Testing — no real S3 bucket or LocalStack was available in this
sandbox** (confirmed: no S3 env vars in either repo, no LocalStack/S3
container in `docker ps`) — the live avatar-reload and second-account
chat-photo tests this fix's own task description asked for could NOT be
run, and are NOT claimed as verified. What WAS verified: `npx tsc
--noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass in
main-app; the signaling repo's own permanent suite (345 tests, 2
pre-existing unrelated flaky rate-limit-timing failures in
part14-reactions/part16-reposts, confirmed unrelated to media and not
caused by this pass) stayed clean; and a TEMPORARY test file
(`test/tmp-media-presign-verification.test.ts`, written, run, deleted —
not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files afterward) confirmed, against
the real running server (this repo's own docker-compose Postgres/Redis):
401 on an unauthenticated request; 401 on an ID token (confirming the
transport fix targets the right auth boundary); the EXACT `{path,
contentType}` body shape main-app's fixed client now sends is accepted
and, with no S3 configured in this environment (this sandbox's real,
current state), fails clearly with 503 rather than a confusing error;
400 for a path whose userId segment doesn't match the authenticated
caller; 400 for an unsupported contentType; 400 for a missing
`contentType` field; and both the 3-segment (`profile-pictures`/
`voice-notes`) and 4-segment (entity-scoped, e.g. `chat-media`) path
shapes main-app's real `s3Paths.ts` produces are both accepted (reach the
503 s3-not-configured stage, not a 400 shape-validation error). **Genuinely
unverified**: whether `getSignedUrl`'s produced URL actually accepts a
real `PUT` and whether the resulting object is actually fetchable back —
requires a real or LocalStack-emulated bucket, neither available here;
re-verify end-to-end (avatar upload + reload, cross-account chat photo
delivery) once real S3 credentials exist in an environment.

Files changed: `src/lib/services/s3Upload.ts`, `src/components/
AttachmentPicker.tsx`, `src/components/ChatInput.tsx`,
`src/screens/IdentityScreen.tsx`, `src/components/
PortfolioEntryComposer.tsx`, `src/components/SparkCreator.tsx`,
`src/screens/PulseScreen.tsx`. No signaling-repo files changed (temporary
test only, deleted).

## Fix: Orbit real Discovery Radius + Age Filter wiring, DOB prompt, and
## real Account Verification (replacing "Mock verify") (main-app side,
## 2026-07-22)
Wires main-app to skrimchat-signaling's already-shipped real Discovery
Radius + Age Filter enforcement (`POST /presence/orbit/update`'s optional
`radiusKm`/`ageMin`/`ageMax`, plus a dedicated `GET`/`POST
/presence/orbit/preferences` for changing them without a fresh location
fix) and real, Cognito-backed Account Verification (`GET
/users/me/verification-status`), both confirmed by reading
`orbitSchemas.ts`/`orbitService.ts`/`userProfileRegistry.ts` directly. Per
that repo's own CLAUDE.md, this backend feature was already comprehensively
live-verified (7/7) before this pass — this entry only covers the CLIENT
wiring.

**1. Radius/Age Filter now actually transmitted.** Before this fix,
`OrbitSettingsSheet.tsx`'s Discovery Radius/Age Filter pills only wrote to
local `orbit_settings` — `updateOrbitPresence()` never sent either value,
confirmed by reading `useOrbit.ts` before touching it. `orbitApi.ts`'s
`updateOrbitPresence` gained an optional 5th `preferences` param
(`{radiusKm, ageMin, ageMax}`, spread into the same body); new
`getOrbitPreferences`/`updateOrbitPreferences` hit the dedicated
preferences route. `useOrbit.ts`'s coords-effect (first location grant) and
`updateSettings` now both include the current radius/age (via a new
`ageFilterToBounds` helper mapping the local `'18-25'|'25-35'|'35-45'|'all'`
enum to real `ageMin`/`ageMax` — `'all'` sends explicit `null`/`null` to
CLEAR a previously-set server-side filter, not omit the fields, matching
`updatePresenceSchema`'s own documented distinction): a mood/presence
change still goes through the full `updateOrbitPresence` call (now also
carrying radius/age so a single call never leaves server state stale), a
radius/age-only change uses the lightweight `updateOrbitPreferences` call
instead (no location fix needed) — gracefully no-ops (`OrbitNoPresenceError`
caught, local setting still applied) if the user hasn't granted location
yet, since that dedicated route requires an existing presence row.

**2. One-time date_of_birth prompt gating Age Filter — real gap found and
closed, not just the new prompt.** `date_of_birth` is genuinely write-only
server-side (`PATCH /users/me`, never returned by `GET /users/me` — see
`userProfileService.ts`'s own doc comment), so there's no way to ask the
server "has this account set one." A new `getCachedDateOfBirth()`/
`setCachedDateOfBirth()` pair in `useOrbit.ts` reuses the SAME
`skrimchat_user.dateOfBirth` localStorage field `IdentityScreen.tsx`/
`PersonalDetailsSettingsSheet.tsx` already read/write (not a new,
duplicate flag) — a best-effort, device-local "have I ever submitted one"
signal, honestly limited (a DOB set from a different device won't be known
here until this device also submits one; harmless to resubmit, since the
real PATCH just overwrites the same value). New `hasDateOfBirth`/
`submitDateOfBirth(dob)` exposed from the hook; `OrbitSettingsSheet.tsx`'s
Age Filter pills now gate any non-`'all'` selection on `hasDateOfBirth` —
tapping one without it opens a new inline `DateOfBirthPrompt` (date input +
explicit "why" copy: age-range matching + Orbit's 18+ safety requirement)
instead of silently sending a filter with nothing behind it; the pending
selection applies automatically once the DOB save succeeds.

**Real, previously-latent bug found and fixed while wiring this in**:
`PersonalDetailsSettingsSheet.tsx` already had its own Date of Birth field
— but it only ever wrote to a local mock user object
(`mockUpdatePersonalDetails`), NEVER to the real backend
`users.date_of_birth` column this whole feature (and Orbit's existing 18+
presence gate) depends on. A user who'd already "set" their DOB there would
have `hasDateOfBirth` read `true` locally while the server had nothing on
file — silently defeating both this feature's own age filter AND making
that account invisible to any OTHER user's active age filter (per
`findNearby`'s "no `date_of_birth` on file -> excluded when a filter is
active" rule). Fixed: `handleSave` now calls real `updateMyProfile({
dateOfBirth })` first when the DOB field changed, and aborts the whole
save with a visible error if that specific call fails — name/username/
email/location remain the pre-existing local-mock save, unchanged, out of
this fix's scope.

**3. "Mock verify" removed — real, live Cognito-backed status.** Confirmed
by reading `OrbitSettingsSheet.tsx` before touching it: there was no
literal "Mock verify" BUTTON left in this codebase (an earlier pass already
removed that per this file's own Orbit Phase-1 history) — its "Account
verification" section instead read `profile?.verified`, the CACHED
`orbit_profiles.verified` flag (only refreshed at the user's next Orbit
profile edit). Replaced with a live fetch of the real `GET
/users/me/verification-status` (new `getMyVerificationStatus()` in
`userProfileApi.ts`) every time the settings sheet opens — this ALSO
best-effort refreshes the cached Orbit badge server-side (the route's own
documented side effect), so no separate sync call is needed. Not verified
shows: "Verify your email or phone number in Account Settings to get the
Verified badge" (the task's own suggested copy, kept as plain text, no
fake action) rather than inventing a working re-verification flow here.
**Honest, deliberately-not-fixed gap, flagged rather than silently
assumed**: `PersonalDetailsSettingsSheet.tsx`'s own email "Verify" button
(the one place "Account Settings" could point to) is 100% mock
(`mockVerifyEmailChangeOTP`, hardcoded `123456` test code, updates only the
local mock user object) — it does not touch real Cognito attribute
verification at all, so following that pointer would not actually change
the real `isVerified` status this new section reads. Most real accounts
will already show verified regardless, since Cognito requires email
confirmation (`confirmSignUp`) at signup — the false-negative case (never
completed signup confirmation, or changed email since) has no real
in-app remediation today; building one is a separate, unscoped Cognito
attribute-verification feature, not invented here.

**4. Nearby People cards' verified badge — already real, confirmed not
changed.** Traced `OrbitUserCard.tsx`'s `user.isVerified` back through
`useOrbit.ts`'s `mapCandidate` to `orbitApi.ts`'s `OrbitCandidate.verified`
— this was ALREADY the server's real, Cognito-derived per-candidate
`orbit_profiles.verified` column (confirmed via `findNearby`'s SELECT list
and `computeVerifiedOrUndefined`'s doc comment), not a mock toggle. No code
change was needed for this item — flagged here rather than silently
skipped, so it's clear this was verified, not overlooked.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-mainapp-orbit-radius-age-verification.test.ts`, written, run 3x
with no flakes, then deleted — not part of the permanent suite; confirmed
the sibling repo's test directory is back to its original 16 files and
345/345 afterward) covering, end-to-end against the real server, the
EXACT request/response shapes this pass's client code sends/parses: a
small `radiusKm:1` presence update correctly excluding both a ~3km and a
~55km candidate, widening via the dedicated `POST /presence/orbit/preferences`
(no fresh location fix) to `radiusKm:10` correctly including the ~3km
candidate while still excluding the ~55km one, and `GET
/presence/orbit/preferences`'s read-back matching exactly; a real
`ageMin:25`/`ageMax:35` filter (set via the dedicated preferences route)
correctly including only a real-DOB 30-year-old while excluding a real-DOB
50-year-old AND a no-DOB candidate, and an explicit `{ageMin:null,
ageMax:null}` clear correctly bringing all three back — using `PATCH
/users/me` with `dateOfBirth` for the DOB writes, the exact call
`submitDateOfBirth`/`PersonalDetailsSettingsSheet.tsx`'s fixed save now
makes; `GET /users/me/verification-status` returning the exact `{success,
isVerified, emailVerified, phoneVerified}` shape `getMyVerificationStatus()`
parses, for both a Cognito-verified and unverified mocked account (a
standalone `ListUsersCommand` nock mock, since this repo's existing
`cognitoAdminMock.ts` only covers `AdminGetUser`); and a Cognito-verified
account's cached Orbit `verified` flag confirmed refreshed by the
verification-status check and visible to a third party's real `findNearby`
result as `verified: true` — the exact field `OrbitUserCard.tsx` renders.

**Found and fixed two real test-infrastructure bugs while building this
verification, both left as lessons in the temp test's own comments before
deletion**: (1) raw candidate-array-length assertions were polluted by
real leftover `orbit_presence` rows (`duration: "always"`, never
expiring) from many prior verification sessions on this same long-running
docker Postgres — fixed by tagging every test-created nickname with a
per-test random prefix and filtering results down to that tag before
counting, plus using a random base coordinate per test rather than a fixed
one. (2) the standalone `ListUsersCommand` nock mock, matched only by path
(`.post("/")`), shadowed `cognitoAdminMock.ts`'s own `AdminGetUser`
interceptor in test files run later in the same suite (nock resolves
against the FIRST matching persistent interceptor on a host+path,
regardless of the `x-amz-target` header) — this silently broke Part 6/7's
own tests when the full suite ran, caught by running the FULL suite (not
just the new file) before considering this done, per this repo's own
established convention. Fixed by matching on the request BODY (`Filter`
field, which only a ListUsers request has) instead of just the path, so a
non-ListUsers request simply doesn't match and falls through to whichever
other interceptor actually handles it.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/orbitApi.ts`,
`src/lib/userProfileApi.ts`, `src/hooks/useOrbit.ts`,
`src/components/orbit/OrbitSettingsSheet.tsx`, `src/screens/OrbitScreen.tsx`,
`src/components/PersonalDetailsSettingsSheet.tsx`. No signaling-repo files
changed (temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving untouched**:
`PersonalDetailsSettingsSheet.tsx`'s name/username/email/location fields
remain on the pre-existing local-mock save path (only its DOB field was
made real, per this fix's own scope); a real Cognito email/phone
re-verification UI (see item 3's honest gap above); AuthScreen.tsx's
signup-time DOB collection (`birthdate` Cognito attribute, a DIFFERENT
store than `users.date_of_birth`) was read for investigation but not
touched — it never reaches the signaling DB either, a related but
separately-scoped gap, not fixed here.

## Fix: Spark mood filtering, Close Friends visibility, real "seen by",
## real Report, real Highlights (main-app side, 2026-07-23)
Wires main-app's Spark UI to skrimchat-signaling's already-shipped real
mood filtering (`GET /sparks?mood=`), Close Friends
(`close_friends` table + `sparks.visibility`), author-only view tracking
(`GET /sparks/:id/viewers`, reusing Phase 8C's `POST
/content/:contentType/:contentId/view`), a generic content-report endpoint
(`POST /content-reports` — NOT Orbit's `POST /presence/orbit/report`,
which is publicId-scoped and unrelated), and Highlights (`POST`/`DELETE
/sparks/:id/highlight`, `GET /users/:userId/highlights`, which also
exempts a spark from its normal 24h expiry filter) — all confirmed by
reading `contentRegistry.ts`/`sparksService.ts`/
`contentReportsRegistry.ts`/`privacySettingsRegistry.ts` directly, not
assumed.

**1. `pulseContentApi.ts`** — `listSparks()` gained an optional `mood`
param (exact-match query string, confirmed NOT comma-separated like
`authorIds`). `SparkView`/`CreateSparkInput` gained `visibility:
"everyone"|"followers"|"close_friends"` (`SparkVisibility`, matches the
server's `sparkVisibilitySchema` verbatim). New: `getSparkViewers(id,
opts)` → `{viewers, totalCount}` (`ContentViewerEntry` = `{userId,
viewedAt}`, no display data — same real-userId-only placeholder gap every
other real-userId surface in this app already has), `highlightSpark(id)`/
`unhighlightSpark(id)`, `getUserHighlights(userId)`, and a new content-
reports section: `reportContent(contentType, contentId, reason, details?)`
+ `ContentReportReason`/`ContentReportView` types. `sparkViewToLegacyShape`
threads `visibility` through so downstream UI can read it.

**2. `privacyApi.ts`** — Close Friends added as a 4th `RelationKind`
(`"close-friends"`, its own `/close-friends` path — no `-users` suffix,
unlike blocked/muted/restricted), reusing the exact same `addRelation`/
`removeRelation`/`listRelation` generics: `addCloseFriend`/
`removeCloseFriend`/`getCloseFriends`.

**3. Mood filter — a real, DEDICATED Spark mood-filter row, not the
pre-existing Pulse-feed mood tabs.** Investigated first: Pulse's own
`MOODS` (skrimAlgorithm.ts, short ids like `'funny'`/`'chill'`) sits
directly above the Spark tray visually but was never actually passed into
`getSparks()` — a real no-op for Sparks, confirmed by tracing the
`[selectedMood, activeTab]` effect in `PulseScreen.tsx` before touching
it. Also confirmed a Spark's real saved `mood` is a single EMOJI (e.g.
`"🔥"`, from `SparkCreator.tsx`'s own mood picker — `setMood(emoji)`,
never the full label string), an entirely different vocabulary from
Pulse's post-mood ids — reusing `MOODS` would never exact-match anything.
New `SPARK_MOODS` (`skrimAlgorithm.ts`, emoji+label pairs) is shared
between `SparkCreator.tsx`'s creation picker (now derived from this
constant instead of a second, separately-hardcoded 12-emoji array) and a
new mood-pill row in `PulseScreen.tsx` (`sparkMoodFilter` state, own
effect, `getSparks(mood)` → `listSparksReal({mood})`) — so the values you
can FILTER by are always exactly the values a Spark can actually be
SAVED with. The Sparks fetch was split out of the pre-existing
`[selectedMood, activeTab]` effect (which only ever incidentally
refetched sparks on every Pulse-tab/mood change, unrelated to sparks
themselves) into its own `[sparkMoodFilter]`-keyed effect.
`mockServices.ts`'s `getSparks(mood?)` also applies a best-effort
exact-match filter on its local/mock fallback path for parity.

**4. Visibility on creation + real Close Friends management.**
`SparkCreator.tsx`'s pre-existing "Who can see this" selector
(Everyone/Followers/Close Friends) already had local `audience` state but
sent nothing real — `CreateSparkInput` had no visibility field at all
before this pass. Now maps `audience` → a real `visibility` value sent to
`createSparkReal` (`PulseScreen.tsx`'s `onPost` handler). The composer's
"you haven't starred anyone" warning now reads a REAL close-friends count
(`getCloseFriends()`) instead of the old `useCloseFriends()` mock hook
(`mockSocialGraph.ts`, `apiClient` + username-keyed localStorage — left in
place as now-unused dead code, not deleted, per this file's established
convention).

New **"Close Friends" management sub-view** in `PrivacySettingsSheet.tsx`
(`SubView` gained `'close_friends'`), mirroring the Blocked/Muted rows'
list+remove shape exactly, PLUS a real debounced (300ms) `searchDiscover()`
-backed add flow — necessary because, unlike Block/Mute (which are added
contextually from a profile's own menu), Close Friends had no OTHER real
"add" entry point in this pass's scope besides that same profile menu
toggle (see below), so this sub-view needed its own way to find someone to
add.

**Real, previously-latent gap found and fixed while wiring this in**:
`OtherUserProfileScreen.tsx` already had an "Add/Remove Close Friends"
toggle in its profile menu — but it called the OLD username-keyed mock
(`isCloseFriend`/`toggleCloseFriend`), completely disconnected from the
real backend this pass wires up (adding someone there would never have
made their close-friends-only Sparks visible for real). Fixed to mirror
the adjacent, already-real Block/Mute/Restrict toggles in the exact same
menu exactly: gated on `profile?.userId`, calls real
`addCloseFriend`/`removeCloseFriend`, membership check folded into the
same `Promise.all` as the other three real relation checks.

**5. Real "seen by" / Total Views — author-only, matches the server's own
403 boundary.** `SparkViewer.tsx`'s Insights sheet used to compute both
the view count AND the "seen by" list entirely from a localStorage hash-
seeded fabrication (`sparkViewers.ts`'s own "TODO(placeholder, not real)"
doc comment). Now: for a real spark (`serverSparkId` present), a new
effect fetches `getSparkViewers(id)` ONLY while the Insights sheet is
actually open for the spark's own author (`isOwnSpark` gate) — never
attempted for a non-author, matching the server's real 403 rather than
relying on it. Real viewers are mapped through the existing
`resolvePulseAuthorDisplay` placeholder convention (no `userId -> display
name` endpoint exists anywhere, same confirmed gap this file already
documents in several other places) before being handed to the existing
`SparkSeenBy` component. A mock/local spark (no `serverSparkId`) still
falls back to the old fabricated list — unchanged, since there's no real
data possible for it. The 👁️ views pill / radial "Insights" entry were
ALREADY author-gated before this pass (confirmed, not changed) — so the
"never render this for a non-author" requirement was already satisfied
structurally.

**6. Real Report — a NEW generic sheet, not a reuse of `ReportUserSheet`.**
Investigated first: `SparkViewer.tsx`'s "Report Spark" action was calling
`ReportUserSheet` → `reportOrbitUser(reportedUserId, ...)` — confirmed
this is Orbit-ONLY (`POST /presence/orbit/report`, keyed by an opaque
Orbit `publicId`, resolved server-side against Orbit-specific tables per
`orbitApi.ts`'s own doc comment) — passing a real spark author's
`userId` there was always a mismatch, almost certainly failing or
reporting nothing meaningful. New `src/components/ReportContentSheet.tsx`
— a smaller, generic sibling (contentType/contentId-keyed, not user-
keyed) whose 4-reason taxonomy (Spam/Harassment/Inappropriate/Other) maps
1:1 onto the server's real, fixed `REPORT_REASONS` enum with no
translation layer needed (unlike `ReportUserSheet`'s 8-reason UI mapped
down onto Orbit's different set). `SparkViewer.tsx` now calls
`reportContent("spark", serverSparkId, reason, details?)`; the "Report
Spark" button is disabled (toast) for a mock/local spark with no
`serverSparkId` rather than attempting a call that would 400 on an
invalid UUID.

**7. Real Highlights — layered ON TOP of the existing local named-
collection UI, not a replacement, because of a real shape mismatch.**
Confirmed by reading `sparksService.ts` directly: the real backend is a
flat "highlighted or not" boolean per spark (`spark_highlights`, no named
collections) — but `SparkViewer.tsx`/`IdentityScreen.tsx` already had a
substantial, fully-built Instagram-style NAMED-highlight-reel system
(create/rename/delete a collection, custom emoji+cover, multiple sparks
per collection), 100% `localStorage['skrimchat_highlights']`, that this
pass's own brief didn't ask to rebuild. Rather than force an incompatible
shape together, this pass added the real, flat guarantee ADDITIVELY:
`handleAddToHighlight`/`handleCreateHighlight` now ALSO call real
`highlightSpark(serverSparkId)` best-effort (a spark added to ANY local
named collection is now ALSO really exempted from 24h expiry
server-side) — the local named-collection UI itself is completely
unchanged.

A SEPARATE, NEW "⭐ Highlighted" section was added to `IdentityScreen.tsx`
(own profile), directly below the existing named-highlights ring row,
showing the REAL flat list via `getUserHighlights(myUserId)` — this is
what satisfies the task's literal "add a Highlights section... showing
real highlighted sparks" ask, distinct from (and not replacing) the local
named-collection ring row above it. Tapping a real-highlighted thumbnail
opens the existing `SparkViewer` in highlight mode (reusing the SAME
`activeHighlightGroup`/`isHighlightViewer` state machinery the local
named-collection viewer already uses — a `userId: 'real_highlights'`
sentinel on the group lets the shared `onDelete` callback route a delete
here to a REAL `unhighlightSpark()` call instead of local highlight-array
bookkeeping).

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-spark-features-verification.test.ts`, written, run, deleted —
not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: `GET /sparks?mood=` exact-
match filtering excluding a differently-moods spark; a full close-friends
add/list/remove round trip with real `visibility: "close_friends"`
enforcement (a real close friend can see it, a non-close-friend gets a
404 indistinguishable from missing/expired, and removal immediately
revokes access); real view recording + author-only viewer list (two real
viewers recorded and correctly listed for the author, a non-author
correctly 403'd); a real content report persisted to `content_reports`
with the exact reporter/contentType/contentId/reason fields this app's
new client sends; and a full highlight lifecycle — author-only highlight
grant, real inclusion in `GET /users/:userId/highlights`, confirmed still
visible via both `GET /sparks/:id` AND the highlights list after forcing
`expires_at` into the past (the literal "wait past 24h, still visible"
scenario), a second, non-highlighted spark from the same forced-expired
state correctly disappearing (proving the exemption is real and specific,
not a blanket bypass), and immediate disappearance once unhighlighted
(no grace period). All assertions across 5 test cases passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/pulseContentApi.ts`,
`src/lib/privacyApi.ts`, `src/lib/mock/mockServices.ts`,
`src/lib/mock/skrimAlgorithm.ts` (added `SPARK_MOODS`),
`src/components/SparkCreator.tsx`, `src/screens/PulseScreen.tsx`,
`src/components/ReportContentSheet.tsx` (new),
`src/components/SparkViewer.tsx`,
`src/components/PrivacySettingsSheet.tsx`,
`src/screens/OtherUserProfileScreen.tsx`, `src/screens/IdentityScreen.tsx`.
No signaling-repo files changed (temporary test only, deleted).

**Deliberately out of scope / honest gaps, confirmed rather than
silently overreached**: group chat has no visibility/close-friends
concept at all — untouched, unrelated (Sparks visibility is a per-spark
field, not a chat-room concept). `mockSocialGraph.ts`'s old username-keyed
close-friends functions are left in place as dead code (no remaining call
sites, confirmed by grep), not deleted. `OtherUserProfileScreen.tsx`'s
Close Friends toggle and the new `PrivacySettingsSheet.tsx` sub-view are
now the only two real "add" entry points for Close Friends — no
Discover-style dedicated "Add Close Friend" button exists anywhere else,
and none was added beyond these two, per this pass's own scope (mirroring
Blocked/Muted's own "managed from a profile menu + a settings list"
posture). The Insights sheet's real-viewer avatars are dicebear
placeholders (`Member #<id>` display), same honest, already-documented
"no `userId -> display name` endpoint" limitation as everywhere else in
this app — not fixed or fixable here.

## Fix: Connect real-features wiring — mood, streak, game challenges,
## GIF/sticker, song sharing, real location (main-app side, 2026-07-23)
Wires main-app to skrimchat-signaling's already-shipped Connect real-
features backend (`src/userProfileRegistry.ts`'s `PATCH`/`GET .../mood`,
`src/conversationsRegistry.ts`'s `GET /conversations/:id/streak`,
`src/gameChallengesRegistry.ts`'s real `game_challenges` CRUD,
`src/mediaRegistry.ts`'s `GET /media/gif-search`/`GET
/media/trending-songs`), confirmed by reading each registry/service/schema
directly, plus a client-only fix for location sharing's hardcoded
coordinates using the device's real GPS.

**1. Mood status.** New `updateMyMood`/`getUserMood`/`onUserMoodUpdated`
(`userProfileApi.ts`). `ChatThreadScreen.tsx`'s `handleSetMood` now calls
real `PATCH /users/me/mood` on a genuine mood change (clearing stays
local-only — the schema requires a non-empty string, there is no real
"clear mood" capability server-side to call). `otherMood` (previously a
hardcoded `'chill'` default) is now hydrated once via `GET
/users/:userId/mood` against the peer's real `resolvedChat.signalingUserId`
and kept live via the real `user-mood-updated` push — same app-lifetime
callEngine "unhandledMessage" piggyback `signalStore.ts`'s
`wireLiveNotifications`/`veilInvitesApi.ts`'s `onVeilInviteEvent` already
established (confirmed this is the right connection: `pushToUser`
registers every open WS for a user regardless of room, and callEngine's
is the only genuinely app-lifetime one — see those files' own doc
comments). The old `setTimeout`-simulated fake mood flip is gone entirely;
the `moodSignal` toast it used to drive is now fired from the real push
instead, so a live mood change stays visually confirmed the same way it
always was, just for real.

**2. Streak counter.** New `getConversationStreak` (`conversationsApi.ts`).
`triggerBondUpdate` (every real send call site — text/voice/photo/video/
file/location/song/gif/sticker/challenge) now refetches the real streak
~700ms after a send (no WS push exists for this endpoint server-side, so
refresh-on-send is the mechanism, per this task's own instruction) instead
of bumping a local `bondEngine.ts` counter. Milestone/broken-flow
detection (`showMilestone`/`showBrokenFlow`) now compares the real fetched
`currentStreakDays` against the last real value seen
(`lastKnownStreakCountRef`), not a localStorage read. Real 1:1-conversation
only (`isRealConversationId(chatId) && !isGroupChat`) — a mock/legacy/
group chatId simply shows no flame, never a fabricated number.
`bondEngine.ts`'s `MOCK_BONDS` (the hardcoded fake seed streaks for chat
ids "1"/"2"/"5") is deleted; `getBond`/`saveBond`/`updateBond`/
`getTierInfo` themselves are kept as a plain localStorage cache/pure
tier-derivation helper for `ConnectScreen.tsx`'s still-decorative chat-list
flame preview and `BondDetailModal`'s already-dead (no button calls it,
confirmed by grep before touching it) `handleFreeze` — neither was in this
task's scope, and removing `MOCK_BONDS` alone satisfies "remove/retire the
fake seed data" without silently expanding scope to rebuild
`ConnectScreen`'s own list preview.

**3. Game Challenge.** New `gameChallengesApi.ts` — `createGameChallenge`/
`listGameChallenges`/`respondToGameChallenge`/`onGameChallengeEvent`, plus
`mapClientGameIdToServerGameType` (the server's real `GAME_TYPES` enum is
only 5 values — `snake`/`emoji_guess`/`tic_tac_toe`/`quiz_battle`/
`snakes_ladders` — while main-app's `AVAILABLE_GAMES` offers 13; only 5
map onto it, with `"quiz"` renamed to `"quiz_battle"`). `handleSendChallenge`
calls real `POST /game-challenges` only when the chat is a real 1:1
conversation AND the picked game maps onto the server's enum; every other
case (group chat, mock/legacy chat, an unsupported game like "chess") sends
the exact same local-only card as before, now explicitly carrying
`delivered: false` rather than silently implying delivery — `MessageBubble.tsx`
surfaces this with a small inline "⚠️ Not delivered" note, kept minimal per
this task's own "delivery-layer fix, not a redesign" instruction.
`handleAcceptChallenge`/`handleDeclineChallenge` call real `POST
/game-challenges/:id/accept|decline` when the card carries a real
`challengeId` (every genuinely-delivered incoming challenge does — see the
new live-listener effect below, which reconstructs an incoming card from a
real `game-challenge-received` push using `AVAILABLE_GAMES.find(g =>
mapClientGameIdToServerGameType(g.id) === challenge.gameType)` to recover a
label/emoji); falls back to the old local-only toggle for the pre-existing
mock seed challenge message (`id: "ch1"`, no real `challengeId`). A small
"Self-reported — not yet verified by real multiplayer play" note was added
near both the challenge card's "Score to beat" and the challenge-result
card's scores, per this task's own explicit instruction not to silently
imply a verified score — exact wording was not separately reviewed with a
team (none available in this sandbox), chosen to state the limitation
plainly without overstating it.

**4. GIF/Sticker.** New `mediaApi.ts` — `searchGifs`/`getTrendingSongs`.
`components/EmojiPicker.tsx`'s `MOCK_GIFS` (fake emoji tiles, no real image
at all) is replaced entirely by a real, 350ms-debounced search against
`GET /media/gif-search`; the pre-existing category pills (trending/
cricket/bollywood/sad) now just run a canned search query each (Giphy's
search API has no separate "browse by category" endpoint this proxy
exposes, so this is an honest approximation, not a fabricated trending
feed). `GifMessage.gif` (`types.ts`) changed shape from a decorative
`{id,emoji,label,color,animation}` to the real `{id,url,previewUrl}` —
`MessageBubble.tsx`'s 'gif' case now renders a real `<img>` instead of a
CSS-animated emoji tile. Sending a GIF or sticker now calls
`sendAttachmentEnvelope('gif'|'sticker', ...)` — the SAME real chat-send
envelope path (`live-chat-attachment`, encrypted 1:1/plaintext group,
per-device fan-out) photo/video/file/location/contact already use, not a
new transport; both are inline metadata (a real Giphy URL, or a local
sticker pack id/emoji/label/bg) with nothing to encrypt-and-upload, same
non-file-based category as location/contact. Sticker PACKS themselves
stay local/decorative (this task only asked to wire delivery, not build a
real sticker catalog backend) — only what gets sent over the wire changed.

**5. Song sharing.** `AttachmentPicker.tsx`'s "Upload Audio File" now
actually encrypts+uploads the file (`encryptAndUpload`, the same real S3
presigned-URL path photo/video/file already use) instead of only creating
a local blob: URL — the resulting `cdnUrl`/`fileKeyB64`/`fileIvB64`/
`mimeType` travel through `sendAttachmentEnvelope('song', ...)` and the
recipient decrypts it back into a playable `uri` via the SAME attachment
decrypt effect photo/video/file/voice already use (`getAttachmentRef`/
`withAttachmentUri`/`clearStaleAttachmentUris` in `ChatThreadScreen.tsx`
now also cover `'song'`). Trending Songs' hardcoded `MOCK_SONGS` is
replaced by the real `GET /media/trending-songs` catalog; its own "Share"
button (previously fully decorative, no `onSendSong` call at all for
uploaded audio and a real but undelivered local message for a trending
pick) now sends real `{title, artist, previewUrl}` metadata the same way.
`previewUrl` is `null` in this environment (matches `config.trendingSongs`'s
own documented default — no fake preview is fabricated for a song with
none configured); the "Preview"/mini-player "Play" buttons are honestly
disabled when no playable URL (`uri` or `previewUrl`) exists, rather than
silently doing nothing. `types.ts`'s `SongMessage.song` gained optional
`isUpload`/`previewUrl`/the shared `EncryptedAttachmentRef` fields,
additive.

**6. Location sharing — real GPS, no fake reverse-geocoded place name.**
`AttachmentPicker.tsx`'s location step no longer sends the hardcoded
"Nellore, Andhra Pradesh" — it now reuses the existing, pre-built
`locationPermission.ts`'s `requestCurrentPosition`/`checkLocationSupport`
(the same one-shot geolocation helper Orbit's presence flow already uses),
gated behind an explicit "Allow & Share My Location" button (never
auto-requests the browser permission prompt on step entry) with copy
explaining why location access is being requested. Denied/unsupported
states show a clear, honest error ("Couldn't get your location…") with a
Retry action for the denied case — never a silent fallback to the old
hardcoded city. Per this task's own explicit allowance ("acceptable to
send just the real coordinates... do not fake a place name"), no reverse-
geocoding exists in this app (would need a paid geocoding API this repo
has no credentials for) — a granted location sends real
`{lat, lon}` only; `types.ts`'s `LocationMessage.location` widened to
`{name?, country?, lat?, lon?}` (name/country stay optional legacy fields
for the pre-existing mock messages that still carry them).
`MessageBubble.tsx`'s location card now renders real coordinates when no
name is present, and its previously-decorative, unwired "Open Map" button
now actually opens a real Google Maps link for the real coordinates
(`https://www.google.com/maps?q=lat,lon`) — this button had no `onClick`
at all before this fix.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-connect-features2-verification.test.ts`, written, run, deleted
— not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server with real WS connections: a
real mood PATCH updating the real `users.current_mood`/`mood_updated_at`
row and pushing a live `user-mood-updated` event to a real conversation
partner's own open connection, `GET /users/:userId/mood` reading it back,
and a user who never set one honestly returning `null`; a real streak
lifecycle — zero activity reading an honest all-zero/not-at-risk summary,
real mutual same-day activity producing a real 1-day streak, a second
consecutive day (via `recordConversationActivity`, this pass's own
production streak-recording function, called directly for test setup,
same as `part12-notifications.test.ts`'s own precedent of calling a real
service function directly to set up test state) bumping it to a real
2-day streak, and a conversation stuck at yesterday's activity correctly
reporting `isAtRisk`; a non-member correctly 403-rejected from reading a
conversation's streak; a real game-challenge create producing a live
`game-challenge-received` push to the recipient's own connection (and
ONLY the recipient's), an unsupported game type (`"chess"`, confirming
`mapClientGameIdToServerGameType`'s gating is necessary, not decorative)
correctly 400-rejected, the challenger and an uninvolved third party both
correctly 403-rejected from accepting/declining, the real recipient's
real accept producing a live `game-challenge-accepted` push back to the
challenger, a repeat respond correctly 409-conflicting, and a second real
challenge's real decline producing a live `game-challenge-declined` push;
and the real media catalog — `GET /media/gif-search` confirmed to
respond coherently either way depending on whether Giphy happens to be
configured in a given environment (503 in this sandbox, since no
`GIPHY_API_KEY` is set here — confirmed, not assumed), and `GET
/media/trending-songs` returning a real, non-empty catalog with the exact
`{id, title, artist, previewUrl}` shape `mediaApi.ts`'s client parses. All
18 assertions across 4 test groups passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/userProfileApi.ts`
(additive mood functions), `src/lib/conversationsApi.ts` (additive
streak function), `src/lib/gameChallengesApi.ts` (new),
`src/lib/mediaApi.ts` (new), `src/lib/bondEngine.ts` (MOCK_BONDS removed),
`src/screens/ConnectScreen.tsx` (one import fix), `src/types.ts`
(`GameChallengeMessage`/`GifMessage`/`SongMessage`/`LocationMessage`
shape changes, all additive except `GifMessage.gif`'s real shape swap),
`src/screens/ChatThreadScreen.tsx`, `src/components/MessageBubble.tsx`,
`src/components/EmojiPicker.tsx` (rewritten), `src/components/
AttachmentPicker.tsx`. No signaling-repo files changed (temporary test
only, deleted).

**Honest, deliberately out-of-scope gaps**: no live end-to-end test of
real Giphy search results exists (no `GIPHY_API_KEY` configured in this
sandbox — the 503 "not configured" path is what's actually verified);
sticker packs remain a local, non-networked decorative catalog (delivery
wired, the catalog itself was not asked to become a real backend-search
feature the way GIFs did); 8 of main-app's 13 Discover games
(`kabaddi`/`chess`/`mafia`/`wordchain`/`bluffquiz`/`uno`/
`bubbleshooter`/`bounceball`) have no server-side Game Challenge delivery
mechanism and remain local-only-and-explicitly-marked-so, a gap in the
server's own fixed enum, not something to invent client-side; a mood
"clear" action has no real backend counterpart (schema requires a
non-empty string) and stays local-only; game-challenge/mood live pushes
only reach a device with a currently-open connection, same "diff-on-fetch
for anything else" limitation this file already documents for
notifications/message-requests/follow-requests elsewhere.

## Fix: World Voice Rooms wired to the real REST discovery/session-lifecycle
## layer (main-app side, 2026-07-23)
Wires `WorldDetailScreen.tsx`/`VoiceRoom.tsx` to skrimchat-signaling's new
`src/worldVoiceRegistry.ts`/`src/services/worldVoiceService.ts` — a REST
discovery/session-lifecycle layer shipped ahead of this pass, confirmed by
reading both files directly. **Important correction to this task's own
framing**: the task described World Voice Rooms as "fully-mock, does
nothing" — that was NOT accurate; Phase 16 above already wired the actual
audio connection (real `world_members`-gated join, real LiveKit SFU via
`callEngine.joinWorldVoiceRoom`, real host claim/transfer, real Redis
speaker/lock state, a full real in-room participant list with host-only
mute/demote/kick/transfer-host controls in `VoiceRoomControls`) — confirmed
by reading `voiceRoomStore.ts`/`VoiceRoom.tsx` fully before writing any code
for this pass, not assumed from the task's own description. What this pass's
new REST layer actually adds, and what this pass's real work is:
  1. **Real cross-device discovery** (`GET /worlds/:worldId/voice-rooms/
     active`) — Phase 16's own documented gap ("isLive cannot show someone
     ELSE is in the room before this device joins — no REST/WS mechanism
     exists to peek without joining") is now closed for real.
  2. **A real "force end for everyone"** (`POST /voice-rooms/:sessionId/
     end`, host/world-admin-only) — Phase 16's other documented gap ("End
     Room only really ends the session if the ender happens to be the last
     participant; every other participant just sees them leave") is now
     closed for real.
  3. `startVoiceRoom`/`joinVoiceRoom`/`leaveVoiceRoom`/`muteParticipant`/
     `promoteParticipant` — real, but confirmed (by reading
     `worldVoiceService.ts`'s own doc comments) to be a THIN layer that
     mints tokens/does authorization via the exact same underlying
     mechanisms (`mediaServerAdapter.ts`, Redis speaker set, Postgres
     `room_members`) the pre-existing WS path already uses — not a second
     implementation, and NOT a replacement for the real audio connection
     path, which still goes through the existing, already-working
     `connectWorldVoiceRoom` -> `callEngine.joinWorldVoiceRoom` WS+LiveKit
     pipeline (per this task's own "reuse the existing call-UI, don't build
     a second one" instruction).

**1. New `src/lib/worldVoiceApi.ts`** — mirrors `worldsApi.ts`'s exact
conventions (`getSignalingHttpUrl()`, access-token `Authorization: Bearer`,
a typed `WorldVoiceApiError`, no localStorage fallback): `startVoiceRoom`,
`getActiveVoiceRoom`, `joinVoiceRoom`, `leaveVoiceRoom`, `endVoiceRoom`,
`muteParticipant`, `promoteParticipant`. **Deliberate naming deviation from
the task's literal ask**: the task named these `(roomId, ...)`, but the
real REST resource these routes address is a `world_voice_sessions.id`
(a UUID), distinct from the deterministic `world-voice:{worldId}` roomId
string the WS/LiveKit machinery uses internally (passing that string would
just 400 the route's UUID validation) — every function here takes
`sessionId` instead, matching what the server actually expects.

**2. `voiceRoomStore.ts`** — `VoiceRoomData` gained an additive
`sessionId?: string` (the REST session id, separate from `id`, the
deterministic roomId). New `remoteSession` state +
`refreshActiveVoiceRoom(worldId)` action for cross-device discovery. New
`mapRoomTypeToServerFormat` maps main-app's 6 RoomCreationSheet room types
onto the server's 3-value `roomFormat` enum (campfire/roundtable/stage) —
confirmed purely cosmetic server-side (no behavioral effect), so
lounge->campfire, debate->roundtable, studio->stage.
`connectWorldVoiceRoom` now calls the real REST start (host) or
discovery+join (non-host) BEFORE the existing WS+LiveKit connect — a real,
specific REST rejection (not a world member / room locked / LiveKit not
configured) blocks with a clear `connectError` before ever attempting the
WS round-trip; a network/not-found REST hiccup does NOT block, deliberately
falling through to the pre-existing WS-only behavior so this discovery
layer's absence never regresses a previously-working join.
`leaveRoom()` now also fires a best-effort REST `leaveVoiceRoom` alongside
the existing real WS leave (keeps the REST layer's own session/participant
bookkeeping accurate for other members' discovery polls). New
`endRoomForEveryone()` action calls real REST `endVoiceRoom` then performs
the same local teardown `beginRealTeardown` already did. New
`voice-room-session-ended` handler in `wireVoiceRoomEngineOnce` — **the
one genuinely new, load-bearing wiring this pass required**: without it, a
real force-end would leave every OTHER participant's client showing a
"live" room over a connection the server already tore down; this handler
tears down their local WS/LiveKit connection too and shows the summary
screen, mirroring the existing `disconnectedFromSignaling`/
`participant-removed` handlers' pattern exactly.

**3. `WorldDetailScreen.tsx`'s `WorldTab`** — new `remoteSession`-backed
`connectedHere`/`remoteLive` distinction: `isLive` is now true either when
THIS device is connected (`connectedHere`, Phase 16's original signal) OR
when real cross-device discovery found an active session (`remoteLive`,
this pass's new signal) — polled every 20s while not yet connected, same
"diff-on-fetch, not realtime" convention this app already uses for message
requests/follow requests/Orbit incoming requests (no WS push exists for
this either). The room card's title/participant-count now reflect
`remoteLive`'s real, server-reported data when this device hasn't joined
yet, instead of always falling back to the empty state; per-speaker avatar
initials are deliberately NOT fabricated for a room only known via
discovery (no per-speaker data in that response, only a count) — those
still only render once actually connected. "+ Start a Room"/"Join Voice
Room" click handlers are unchanged (the REST wiring lives inside
`connectWorldVoiceRoom`, not at these call sites) — `previewJoinWorldRoom`/
`previewStartWorldRoom` -> `RoomCreationSheet`/`PreEntryCheck` -> real
`connectWorldVoiceRoom` was already the correct existing pipeline to hook
into.

**4. `VoiceRoom.tsx`** — the manage sheet's "End {room}" button now calls
`endRoomForEveryone()` instead of `beginRealTeardown()` for a world room,
closing the exact gap that button's own doc comment used to describe (now
corrected in place). Everything else in this file — the full real
participant list, host/world-admin-gated mute/demote/kick/transfer-host/
lock controls (`VoiceRoomControls`'s `canModerate` gate) — is Phase 16's
pre-existing, already-real, already-live-verified work and was
**deliberately left unchanged**: the new REST `muteParticipant`/
`promoteParticipant` functions exist in `worldVoiceApi.ts` (per this task's
own ask) but are not wired into these buttons, since doing so would only
produce the IDENTICAL server broadcast the existing WS-based
`muteParticipantReal`/`approveSpeakerReal` actions already produce
(confirmed in `worldVoiceService.ts`'s own doc comments: "mirrors that
handler's exact broadcast shape") — switching a proven, already
live-verified mechanism for no functional gain was judged not worth the
added latency/risk, and is called out explicitly here rather than silently
decided.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-worldvoice-rest-verification.test.ts`, written, run, deleted —
not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward).
**Environment note, stated plainly**: this sandbox has no real DEPLOYED
LiveKit media server (no `.env`, no LiveKit container running) — but
`test/helpers/testEnv.ts` sets fake-but-syntactically-valid
`LIVEKIT_URL`/`API_KEY`/`API_SECRET` (an `.invalid`-TLD host, real
token-signing credentials) purely so `AccessToken.toJwt()` — a pure,
offline JWT-signing operation — succeeds without a network call. This let
the verification exercise far more than originally expected: real 401/403/
400/404 boundaries on every route; a real two-account end-to-end lifecycle
(host REST-starts a real session with a real token+session id, idempotent
re-start correctly reports `alreadyActive`, host's real WS client joins,
a real cross-device `GET .../active` from the SECOND account — who hasn't
joined at all — correctly reports the room live with a real
Redis-backed `participantCount: 1`, the second account REST-joins then
also WS-joins, participant count correctly becomes `2`; a real REST
`promoteParticipant` producing the exact `voice-room-speaker-approved`
broadcast on the second account's real WS connection; a real REST
`muteParticipant` producing the exact `participant-mute-changed` broadcast;
the non-host correctly 403-rejected from mute/promote/end; a real REST
`endVoiceRoom` producing the exact `voice-room-session-ended` broadcast on
the second account's connection — the exact new signal main-app's new
handler reacts to — and a fresh discovery confirming the session is
really gone, with a repeat end correctly 404ing); and a separate real
leave lifecycle (a non-last-member's leave correctly leaves the session
active with `sessionEnded: false`; the last member's leave correctly ends
it with `sessionEnded: true`). All assertions across 7 test cases passed.
**Genuinely UNTESTABLE without a real deployed LiveKit instance**, stated
honestly rather than glossed over: whether the minted tokens actually
authenticate against a real LiveKit media server, and any real audio
transport itself — same class of limitation this repo's own CLAUDE.md
already documents for Phase 10's SFU work.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/worldVoiceApi.ts` (new),
`src/store/voiceRoomStore.ts`, `src/screens/WorldDetailScreen.tsx`,
`src/components/VoiceRoom.tsx`. No signaling-repo files changed (temporary
test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: a real cancel/withdraw for a mid-flight REST join that never
also WS-joins (the REST layer's own documented limitation — a REST-only
join has no live presence/broadcast registration; main-app always follows
it with a real WS join, so this never actually arises in practice here);
Orbit's voice rooms (fully mock, a separate safety-sensitive rebuild, per
this file's own Orbit section); any change to the underlying WS/LiveKit
connection logic itself (`callEngine.ts`/`sfuCall.ts` untouched — this
pass is a REST client + discovery/end wiring pass only).

## Fix: Discover Games (Snake, Emoji Guess) wired to real score
## persistence, anti-replay, leaderboard, and real Game Challenge
## scoreToBeat/win-detection (main-app side, 2026-08-01)
Wires main-app to skrimchat-signaling's real `game_sessions`/`game_scores`
backend (`src/gamesRegistry.ts`/`src/services/gamesService.ts` —
`POST /games/:gameType/start`, `POST /games/:gameType/submit-score`,
`GET /games/:gameType/leaderboard`, `GET /games/:gameType/my-best`, plus
`game_challenges.winner_user_id` real win detection), already shipped
signaling-side ahead of this pass, confirmed by reading the
registry/service/schema/migration source directly. Real backing is
deliberately scoped to exactly two games — `snake`/`emoji_guess`
(`gamesSchemas.ts`'s `GAME_TYPES`) — every other Discover game (Lagori,
Kancha, Kabaddi, Tic Tac Toe, Ludo, etc.) has no real score backend and is
untouched by this pass.

**1. New `src/lib/gamesApi.ts`** — mirrors `gameChallengesApi.ts`'s/
`worldVoiceApi.ts`'s exact conventions (`getSignalingHttpUrl()`, an
access-token `Authorization: Bearer` header, a typed error class, no
localStorage fallback): `startGameSession`, `submitScore`, `getLeaderboard`,
`getMyBest`. `submitScore` returns a discriminated `{ok:true|false}`
result rather than throwing for an EXPECTED rejection (an expired/
already-used session, or a score outside the server's sanity ceiling) —
the most likely real-world case is a session that expired because a game
ran unusually long, which needed a clear, honest message rather than a
generic crash (this pass's own explicit requirement). A genuine network/
server failure still throws. Also exports `CLIENT_GAME_ID_TO_REAL_TYPE`,
a single shared map from Discover's several different client-side ids
for these two games (`SkrimGamesSection.tsx`'s `"emoji"` vs
`constants/games.ts`'s `"emoji_guess"`) onto the server's real
`GAME_TYPES`, reused by every call site below rather than duplicated per
file.

**2. New `src/hooks/useGameScoreSession.ts`** — shared session/submit
wiring for both real game screens: `beginSession()` fires
`POST .../start` in the background the instant gameplay begins (never
blocks the game from starting — held via a Promise ref so
`submitFinalScore` can await it regardless of resolution order),
`submitFinalScore(score)` is the single call site for
`POST .../submit-score`. `canRetry` is only true for a genuine network/
server failure where the session token was never actually consumed — an
honest rejection (expired/already-used) has nothing a retry could fix,
since that exact playthrough's proof-of-play window already closed; the
UI states this plainly rather than offering a retry that can't work.

**3. `NeonSnakeScreen.tsx`/`EmojiGuessScreen.tsx`** — `startGame`/
`initiateGame` now call `scoreSave.beginSession()` right as gameplay
starts; `gameOver`/`endGame` now call `scoreSave.submitFinalScore(score)`
instead of the old purely-local `saveGameScore()` (`gamesStorage.ts` —
an unverified third-backend client with a localStorage fallback, per its
own "TODO: Real backend... not ready" comment; left untouched for every
OTHER game that still uses it). The Game Over screen's "Coins Earned"
line now shows the REAL `coinsAwarded` from the submit-score response
(replacing `coinsForScore()`'s local guess) once saving succeeds, a
"Saving score…" state while in flight, and an honest "Not saved" +
inline error message (with a Retry button only when `canRetry` is true)
on failure — satisfying this pass's own "handle score-submission
failures gracefully" requirement. `EmojiGuessScreen.tsx` gained a Coins
Earned line it never had before (the coin award was previously an
invisible side effect of the old local `saveGameScore` call).

**4. `SkrimGamesSection.tsx` (Discover's Games section)** — the
per-card `🏆 Your: {game.score}` line (a hardcoded fake number from the
`GAMES` array) is now `🏆 Your Best: {realBest}` for Snake/Emoji Guess,
fetched via real `getMyBest()` and OMITTED entirely (not shown as a fake
0) until a real score actually exists — every other game's card keeps
its pre-existing hardcoded placeholder, unchanged, since no real backend
exists for them. Same fix applied to the "Continue Playing" row's Snake
entry (`RECENT_GAMES`'s hardcoded `scoreValue: "240"`). The decorative,
permanently-hardcoded **"#4 Rank" badge — found to be entirely fake, no
real per-user overall-rank concept exists anywhere server-side to back
it** — was removed rather than left dishonestly displaying a fixed
number; replaced with a real, functional "Leaderboard" button navigating
to `/games/leaderboard`, which was previously an orphaned route with no
UI entry point anywhere in the app (confirmed by grep before this pass —
zero navigate() calls to it existed).

**5. `GamesLeaderboardScreen.tsx`** — its `snake`/`emoji` tabs now fetch
real `getLeaderboard()`/`getMyBest()` instead of the shared mock
`getAllScores()` path every other tab still uses (mock tabs are
untouched — this screen's "overall" cross-game tally and every non-real
game remain exactly as fake as before, since there's no real backend to
replace them with). The real leaderboard has no time-window concept
(`gamesRegistry.ts` — always each player's all-time best) — the Today/
This Week/All Time pills are hidden for a real tab (replaced with an
honest "All Time · Real Scores" label) rather than silently no-op'ing.
"Your Rank" for a real tab is matched by real userId within the fetched
top-50 (not display name, which a real leaderboard can have duplicates/
placeholders for); an account outside the top 50 shows its real personal
best with an honest "Not in the Top 50 yet" caption instead of a
fabricated rank.

**6. `GameChallengePicker.tsx` — confirmed the task's own "should need
little to no change, verify rather than assume" premise did NOT hold.**
Investigated first, per instruction: the "My: 850" / "Your best score"
badges were reading `constants/games.ts`'s `AVAILABLE_GAMES.defaultScore`
— a permanently hardcoded literal (580 for snake, 850 for emoji_guess),
never real, and never updated by anything. Fixed: both badges now show
real `getMyBest()` for snake/emoji_guess (an honest "Not played yet" pill
when null), fetched once on mount; every other game keeps its
`defaultScore` unchanged (trusted-as-given, no real backend to check it
against — matches `gameChallengesService.ts`'s own documented boundary
for non-real-backed game types). `handleSend`'s outgoing `score` field
now sends this same real value instead of the hardcoded default —
though, as confirmed by this pass's own live verification below, this
barely matters for snake/emoji_guess specifically: the server computes
`scoreToBeat` from the challenger's real stored best itself and ignores
whatever the client sends for those two game types. It matters more for
what the OPTIMISTIC local message briefly displays before the server's
real response lands.

**7. `ChatThreadScreen.tsx` — real, previously-latent bug found and
fixed while verifying item 6 above.** `handleSendChallenge`'s success
handler updated the outgoing message with `challengeId` once
`createGameChallenge` succeeded, but never updated its `score` field
from the server's real, authoritative `result.challenge.scoreToBeat` —
meaning the sender's own outgoing challenge card could keep showing a
stale/fake value (whatever `GameChallengePicker` happened to show when
the card was composed) even after the real challenge was confirmed
delivered with a different real `scoreToBeat`. Fixed: the message's
`score` is now synced to `result.challenge.scoreToBeat` in that same
success handler. The RECEIVING side (`onGameChallengeEvent`'s
`"game-challenge-received"` case) was already correct before this pass —
it already read `event.challenge.scoreToBeat` from the real push,
confirmed by reading the code, not assumed.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`), confirmed clean baseline first
(345/345 permanent signaling tests, 16 files), then a TEMPORARY test file
(`test/tmp-discover-games-verification.test.ts`, written, run, deleted —
not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server: a full start → submit →
leaderboard → my-best lifecycle (real session token, real coin award,
real Pulse Score, real anti-replay — a repeat submission with the same
session token correctly 409s `SESSION_ALREADY_USED`) with a real LOWER
subsequent score confirmed NOT to overwrite the real personal best or
create a second leaderboard row for the same player; a session forced
into the past correctly 409ing `SESSION_EXPIRED` (the exact "game ran
unusually long" scenario this pass's error handling targets); a score
above the sanity ceiling correctly 400ing; a session submitted under the
wrong game type's route correctly 400ing; another account's session
token correctly 403ing and an unknown token correctly 404ing; and — the
literal proof behind items 6/7 above — a real Game Challenge created with
a deliberately WRONG client-supplied `scoreToBeat` (`1`) confirmed to
come back with the REAL server-computed value (`900`, the challenger's
actual stored best) both in the HTTP response and in a real, live
`"game-challenge-received"` WS push to the opponent's own connection;
real win detection confirmed via the opponent genuinely playing and
submitting a real score that beats it — `challengesWon` correctly
includes the real challenge id, `game_challenges.winner_user_id` is
correctly set in Postgres, and a real, live `"game-challenge-won"` push
correctly reaches the challenger's own connection with the right
`winnerUserId`; and a negative control (a real losing score) confirmed
to NOT win a still-open challenge. All assertions across 6 test cases
passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all
pass in main-app throughout. Files changed: `src/lib/gamesApi.ts` (new),
`src/hooks/useGameScoreSession.ts` (new), `src/screens/NeonSnakeScreen.tsx`,
`src/screens/EmojiGuessScreen.tsx`, `src/components/SkrimGamesSection.tsx`,
`src/screens/GamesLeaderboardScreen.tsx`, `src/components/GameChallengePicker.tsx`,
`src/screens/ChatThreadScreen.tsx`. No signaling-repo files changed
(temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: every other Discover game (Lagori, Kancha, Kabaddi, Tic Tac
Toe, Ludo, Snakes & Ladders, Truth or Dare, Quiz Battle, Mafia, Word
Chain, Bluff Quiz, Bubble Shooter) — `gamesStorage.ts`'s
local/unverified-third-backend `saveGameScore`/`getAllScores` remain
their only score path, unchanged; `GamesLeaderboardScreen.tsx`'s
"overall" cross-game tab and every non-real per-game tab stay on that
same mock data. A Game Challenge for a non-real-backed game type
(tic_tac_toe/quiz_battle/snakes_ladders) still has its `scoreToBeat`
trusted-as-given from the challenger, unchanged — no real backing data
exists to check it against, per `gameChallengesService.ts`'s own
documented boundary. Anti-cheat remains a basic per-game sanity ceiling
(5,000 for snake, 10,000 for emoji_guess), not full server-authoritative
gameplay simulation — stated honestly in `gamesApi.ts`'s own doc comment,
carried over from the server's.

## Fix: real, server-authoritative multiplayer for Tic Tac Toe, Snakes &
## Ladders, Quiz Battle (main-app side, 2026-08-02)
Wires main-app's three "2 Player" Discover games to skrimchat-signaling's
real multiplayer backend (`src/multiplayerGamesRegistry.ts`/
`src/services/multiplayerGamesService.ts` + the three per-game engine
modules — real matchmaking queue, real invite-from-challenge pairing
(Phase 15's `game_challenges` bridged via `POST
/multiplayer/from-challenge/:challengeId`), real move validation/turn
enforcement, real server-rolled dice (`node:crypto randomInt`, never
client-trusted), real per-viewer-redacted Quiz Battle state (a correct
answer is never even present in the payload for an unresolved question,
not just hidden client-side), and real coin/Pulse Score payout on a
genuine game end), already shipped signaling-side ahead of this pass,
confirmed by reading the registry/service/engine/schema source directly.
Confirmed before starting that these three games were previously 100%
local (same-device hotseat "2P"/"Multiplayer" modes, or client-only Pass &
Play) with no real opponent connection of any kind — the pre-existing
"Invite" button (`GameInviteModal.tsx`) was, and remains, a separate,
self-labeled "Simulation mode" feature untouched by this pass.

**1. New `src/lib/multiplayerGamesApi.ts`** — mirrors
`gameChallengesApi.ts`'s/`gamesApi.ts`'s exact conventions
(`getSignalingHttpUrl()`, access-token auth, a typed
`MultiplayerGamesApiError`, no localStorage fallback): `joinQueue`/
`leaveQueue`/`getQueueStatus`/`startFromChallenge`/`getRoomState`/
`submitMove`/`forfeit`, plus `onMultiplayerGameEvent` — the live
`"multiplayer:matched"`/`"multiplayer:state_update"` push, riding the
SAME app-lifetime `callEngine` connection + `"unhandledMessage"`
piggyback `gameChallengesApi.ts`'s `onGameChallengeEvent`/
`signalStore.ts`'s `wireLiveNotifications`/`veilInvitesApi.ts`'s
`onVeilInviteEvent` already established (confirmed this is correct:
`pushToUser` reaches every open WS for a user regardless of room, and
callEngine's is the only genuinely app-lifetime one). Every rejection
(`NOT_YOUR_TURN`/`STATE_OUT_OF_DATE`/`ROOM_NOT_ACTIVE`/invalid-move) is
returned as a typed `{ok:false, reason, message}` result, never thrown —
these are expected, real gameplay outcomes (a race with the opponent's
own move, a missed push), not bugs.

**2. New `src/hooks/useMultiplayerRoom.ts`** — the one shared real-time
wiring layer for all three games: queue-join, the live
matched/state_update subscription, room state, `submitMove`/`giveUp`
(forfeit) wrappers. **The client never computes its own "did I win"
logic** — every screen renders `room.state` exactly as the server sends
it and calls `submitMove()`; win/turn/dice/quiz-resolution are 100%
server-authoritative, per this task's own explicit requirement. Two real
subtleties handled here, not assumed:
  - `"multiplayer:matched"` omits the room's actual board/dice/quiz state
    (confirmed by reading `notifyMatchedFireAndForget` directly — it only
    carries roomId/gameType/opponentUserId/seat/moveVersion/turnUserId) —
    the hook always follows up with a real `getRoomState` fetch before
    rendering anything.
  - `"multiplayer:state_update"` also omits `players`/forfeit flags —
    needed to tell "opponent deliberately left" apart from "opponent lost
    normally" for the required graceful-disconnect UI (item 5 below) — so
    the hook refetches the full room via `getRoomState` once a push
    reports the room leaving `'active'`, rather than trusting the partial
    push payload for that specific judgment.
  - A `refresh()` method (silent re-fetch, no `'connecting'` UI flash) —
    needed because the server only auto-resolves a timed-out Quiz Battle
    round LAZILY, on the next request that touches the room (confirmed in
    `multiplayerQuizBattleEngine.ts`'s own doc comment — no background
    sweep job exists). If the opponent never answers, nothing would ever
    resolve the round without a client proactively asking again shortly
    after its own countdown reaches zero — `QuizBattleScreen.tsx` schedules
    exactly one such nudge per round, timed to `roundDeadline + 700ms`.
  - Unmount-time cleanup: if a player navigates away mid-active-match, the
    hook fires a best-effort real `forfeit()` rather than leaving the
    opponent waiting on a turn that will never come (an outright browser
    close/refresh won't fire this — no `sendBeacon` — same honest,
    already-accepted limitation this app has for other unmount-time
    cleanup elsewhere).

**3. `TicTacToeScreen.tsx`** — the local same-device "2P" hotseat mode is
replaced by a real "Online 1v1" mode (queue -> real board render from
`room.state.board` (`'x'|'o'|null[9]`) -> `submitMove({cellIndex})` on tap,
gated on `isMyTurn && room.status==='active' && cell===null`). "VS AI"
(minimax, unchanged) is completely untouched — this pass never touches
solo/AI logic in any of the three screens. A Forfeit button is real
(`online.giveUp()`); the end-of-match overlay distinguishes a real
win/loss/draw from the real "opponent left" signal
(`useMultiplayerRoom`'s `opponentLeft` flag) with the literal copy this
task asked for ("Your opponent left — you win!").

**4. `SnakesLaddersScreen.tsx`** — **honest scope boundary, not silently
narrowed**: the real backend only supports exactly 2 players (`positions:
[seat0, seat1]` — confirmed in `multiplayerSnakesLaddersEngine.ts`, no
3-4 player concept exists server-side at all). A new "Online 1v1" mode
(alongside the existing "Local"/pass-and-play 2-4 player hotseat and "VS
AI", both entirely unchanged) wires the real 2-player case; 3-4 player
games have no real backend to wire to and stay local, flagged in the
setup screen's own copy rather than silently offered as if real.
**Real, previously-unnoticed visual mismatch found and fixed while
wiring this in**: the client's existing local/AI board's `SNAKES`/
`LADDERS` arrays (used only for decorative rendering) were confirmed, by
reading `multiplayerSnakesLaddersEngine.ts`'s real
`SNAKES_AND_LADDERS_BOARD` directly, to be a COMPLETELY DIFFERENT,
arbitrary layout from the server's real one (e.g. the server's real
ladder is 1->38, not the local board's 2->38) — reusing the local layout
for online rendering would have shown a player's token jumping at the
wrong square relative to the drawn snake/ladder. Fixed with new,
separate `ONLINE_SNAKES`/`ONLINE_LADDERS` constants copied verbatim from
the engine's real board, used only by the online rendering path; the
local/AI board's own (always-fake, decorative) layout is unchanged. Dice
rolls are 100% server-generated (`online.submitMove({action:'roll'})`) —
confirmed genuinely unpredictable to the client via the engine's own
`node:crypto randomInt` (never `Math.random()`), live-verified below
producing real 1-6 values server-side.

**5. Real Quiz Battle UI built from scratch in `QuizBattleScreen.tsx`**
(a new "Online 1v1" mode, alongside the fully-unchanged local "Solo Run"/
"Pass & Play" modes, which have their own separate `QUIZ_CATEGORIES`
question bank — the real backend has its own separate, small, fixed
10-question trivia bank server-side, confirmed via
`multiplayerQuizBattleEngine.ts`, not the client's categories). Renders
`PublicQuizBattleState` exactly as the server redacts it per-viewer —
`correctAnswerIndex`/`opponentAnswer` are `null` for the CURRENT/a future
question regardless of whether the opponent already answered (a "sealed"
model, confirmed live below: a second viewer polling mid-round sees no
sign the first viewer already answered), and only become populated once
`currentQuestionIndex` has advanced past that question, i.e. after the
server itself resolved it (both answered, or the deadline passed) — this
screen never shows a correct answer or the opponent's pick before that
point, per this task's own explicit requirement. A 2.5s "Round Result"
reveal panel renders the just-resolved question (`state.questions[oldIndex]`,
now populated) before advancing to the new current question. The
deadline-nudge `refresh()` call (see #2) is what makes a round actually
resolve in the UI when the opponent never answers, rather than hanging
forever at 0:00.

**6. Game Challenge accept flow (Phase 15) wired to real rooms —
`ChatThreadScreen.tsx`.** `navigateToChallengeGame` (called from
`handleAcceptChallenge`'s success path) now calls real
`startFromChallenge(challengeId)` for the three real multiplayer game
types before navigating, carrying the real `roomId` through
`challengeFlow.ts`'s `ChallengeContext`/`buildChallengeGameUrl`
(additive `roomId?` field) so the game screen attaches directly to the
real room (`useMultiplayerRoom`'s `attachRoom`) instead of going through
anonymous matchmaking. **Both sides are wired to call this
independently, safely** — the server's own idempotency
(`already_converted` for whichever side calls second, same room) is what
makes this correct: the RECIPIENT's own accept already navigates itself
(existing code path); a new branch in the `onGameChallengeEvent`
listener's `"game-challenge-accepted"` case detects when THIS account is
the original challenger (`event.challenge.challengerUserId === myUserId`)
and self-navigates too, since the challenger only learns of the accept
via this live push, not a direct button click. Every other game type
(no real multiplayer backend) is completely unaffected — this branch only
fires for `tic_tac_toe`/`snakes_ladders`/`quiz_battle`.

**Real win/loss reporting back into chat — additive fix to
`challengeFlow.ts`, not a new mechanism.** `reportChallengeResult` gained
an optional `resultKind?: 'won'|'lost'|'draw'` (populated by all three
game screens from the real `room.winnerUserId`, never from a score
comparison for these three games) — `ChatThreadScreen.tsx`'s
`handleFinishGame` now prefers it over the pre-existing
myScore-vs-opponentScore comparison when present, so a real result is
never misreported by whatever placeholder "score" a turn-based/quiz game
happens to carry. `NeonSnakeScreen.tsx`/`EmojiGuessScreen.tsx` (the two
real solo score-verified games) are completely unaffected — they never
pass `resultKind`, so `handleFinishGame` falls back to the exact
pre-existing comparison for them.

`useMultiplayerRoom.ts`'s `applyFullRoom` also dispatches
`skrimchat_coins_updated` (once per room, guarded against duplicate
pushes) whenever a room reaches `completed`/`abandoned` — the same
convention `gamesApi.ts`'s `notifyScoreSubmitted` already established for
the two solo games, so an open Coin Wallet screen (`CoinWalletScreen.tsx`,
which already listens for this event) picks up a real multiplayer win's
coin/Pulse Score payout without needing a manual reload.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-multiplayer-games-verification.test.ts`, written, run, deleted
— not part of the permanent suite; confirmed the sibling repo's test
directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server with real accounts: real
matchmaking producing the exact `JoinQueueOutcome`/`MultiplayerRoom`
shapes this client's code parses, idempotent re-queueing
(`already_in_room`, same room, no duplicate), a full real Tic Tac Toe
game played to completion with real per-move `NOT_YOUR_TURN`/
`STATE_OUT_OF_DATE` rejections (the exact 409 codes/fields
`multiplayerGamesApi.ts`'s `submitMove` parses) and correct real win
detection; a real forfeit correctly ending the room, awarding the win to
the other player, and correctly setting the exact `players[].forfeit` +
`winnerUserId` combination `useMultiplayerRoom.ts`'s `opponentLeft`
derivation depends on, plus a repeat forfeit correctly rejected; real
Snakes & Ladders dice rolls producing genuine 1-6 values with the exact
`lastRoll`/`positions` fields the client renders, and an illegal move
shape correctly 400-rejected; real Quiz Battle confirming the sealed
per-viewer model live (B's own fetch shows no sign A already answered),
a duplicate-answer rejection, and a real round resolving the instant
both answer (`currentQuestionIndex` advancing, the resolved question's
`correctAnswerIndex`/`opponentAnswer` becoming populated for both
viewers, real score increments); `startFromChallenge`'s real idempotency
(first call "created" 201, the OTHER party's independent call
"already_converted" 200 with the identical roomId, an uninvolved third
party 403-forbidden, and a solo-only game type like "snake" correctly
400-rejected as "not a real multiplayer room"); real queue-status/
leave-queue round-tripping; and 401 on every route when unauthenticated.
All assertions across 7 test cases passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all
pass in main-app throughout. Files changed: `src/lib/multiplayerGamesApi.ts`
(new), `src/hooks/useMultiplayerRoom.ts` (new), `src/lib/challengeFlow.ts`
(additive `roomId`/`resultKind` fields), `src/screens/TicTacToeScreen.tsx`,
`src/screens/SnakesLaddersScreen.tsx`, `src/screens/QuizBattleScreen.tsx`,
`src/screens/ChatThreadScreen.tsx`. No signaling-repo files changed
(temporary test only, deleted).

**Deliberately out of scope, confirmed separate before leaving
untouched**: `GameInviteModal.tsx`'s own separate, self-labeled
"Simulation mode" invite-link/chat-invite flow (pre-existing, unrelated to
the real Game Challenge system this pass wires up); every other Discover
game (unaffected, no real backend exists for them, same boundary
`gameChallengesApi.ts`/`gamesApi.ts` already documented); Snakes &
Ladders' 3-4 player local mode (no real backend concept, see #4); and a
true push-while-disconnected mechanism for matchmaking (same "diff-on-
fetch reconciliation only while connected" limitation this app already
accepts elsewhere — `getQueueStatus` exists for a manual reconciliation
check but isn't polled automatically, per this task's own acceptance of
a live-push-primary design).

**Honest, genuinely untestable-without-two-real-devices gap**: the
live-verification above proves the wire contract and server-side game
logic correctness end-to-end (two real accounts, real HTTP calls, real
Postgres-backed state) — it does not exercise two actual separate
browser sessions receiving the live WS push and rendering the React UI in
response (no such environment reachable from this sandbox). Re-verify
with two real logged-in browser sessions per this task's own TESTING
section before fully trusting the push-driven UI transitions (matched/
state_update arriving and updating the screen without a manual refresh)
in production.

## Fix: Promote (ad campaigns) wired to real eligibility/reach/cost/payment
## backend, incl. reusing the existing Razorpay checkout UI (2026-08-03)
Wires `screens/PromoteScreen.tsx` and `components/promote/*` to
skrimchat-signaling's real Promote/Ads backend (`src/promoteRegistry.ts`/
`src/services/promoteService.ts`, `ad_campaigns` table — `GET
/promote/eligibility`, `POST /promote/estimate-reach`, `POST
/promote/calculate-cost`, `POST /ad-campaigns`, `GET /ad-campaigns`, `POST
/ad-campaigns/:id/pay`, `POST /ad-campaigns/:id/{pause,resume}`), already
shipped signaling-side ahead of this pass, confirmed by reading the
registry/service/validator source directly. Reuses the EXISTING real
Razorpay infrastructure (`POST /payments/create-order`+`/verify`,
`purchaseType: "ad_campaign"` — already reserved there) rather than a
second payment system, per the task's own instruction.

**1. New `src/lib/promoteApi.ts`** — mirrors `calendarApi.ts`'s/
`userProfileApi.ts`'s conventions (`getSignalingHttpUrl()`, access-token
auth, a typed `PromoteApiError`, no localStorage fallback):
`checkEligibility`, `estimateReach`, `calculateCost`, `createCampaign`,
`listCampaigns`, `payForCampaign`, `pauseCampaign`, `resumeCampaign`, plus
a shared `buildTargetingFields(AdTargeting)` helper (single source of
truth so the live reach estimate and the final campaign-creation call can
never target something different). `PromoteApiError` distinguishes real
machine-readable server codes — `NOT_ELIGIBLE` (403) and
`INSUFFICIENT_COINS` (402, carries `coinsNeeded`) — from generic
not_found/forbidden/conflict/invalid/network/rate_limited. `AdCost`'s
verbatim (typo'd) `basCostPaise` field name is preserved exactly, not
"corrected", since that's what the real server actually returns.

**2. `signalingPayments.ts`'s `verifyPayment()` widened (additive)** —
was `Promise<void>`, now returns the real parsed response
(`VerifyPaymentResult`, including the optional `campaignActivated`/
`campaign` fields `paymentsRegistry.ts`'s verify handler adds for
`purchaseType: "ad_campaign"`, via `maybeActivateAdCampaignPurchase`,
confirmed to run synchronously as part of the SAME verify call — no
polling needed). Existing callers that ignore the return value are
unaffected.

**3. `SharedPaymentModal.tsx` — two new optional, additive props**,
confirmed to leave its two other real callers (`CoinWalletScreen.tsx`,
`availableMethods=['upi','card']`; a text-only mention in
`MissionClaimReward.tsx`, not an actual usage) unaffected:
`createOrder?: () => Promise<{orderId,amount,currency,keyId}>` (overrides
the default `createPaymentOrder(...)` call — Promote needs its order
created via `POST /ad-campaigns/:id/pay`, which does its own
campaign-specific checks first, not the generic create-order endpoint
directly) and `payWithCoins?: () => Promise<unknown>` (overrides the
default "coins" branch, which otherwise calls the legacy, non-existent
`POST /payments/pay-with-coins` route — Promote passes a function backed
by the real `POST /ad-campaigns/:id/pay {paymentMethod:"skrim_coins"}`).
`onPaymentVerified` widened to receive the real result of whichever path
completed (verify response or coins-payment response), so a caller whose
purchase activates synchronously can read the real outcome instead of
guessing. The "Skrim Coins" method's hardcoded fake `"Balance: 1,240
coins"` description text was also fixed to generic, honest copy — no
other real caller currently exposes the coins method, so this was a safe
default-text fix, not scoped to a new prop.

**4. Real create-then-pay flow (`PromoteScreen.tsx`)** — "Proceed to Pay"
now: (a) resolves a real creative URL (see #6), (b) calls real
`createCampaign()` (status `pending_payment`), showing a "Creating
campaign…" state and a clear inline error if it fails (e.g. a real
`NOT_ELIGIBLE` re-check, or a rejected creative URL) — the payment sheet
never opens on failure; (c) only then opens `SharedPaymentModal`, wired
via `createOrder`/`payWithCoins` to pay for that SPECIFIC real campaign
id. `onPaymentVerified` is the "Active only after real payment
verification" mechanism: it's awaited by `SharedPaymentModal` BEFORE the
success screen renders, so its real work (reading `campaignActivated`/
`campaign` off the verify response, or falling back to one real
`listCampaigns()` re-fetch if that's ever absent) happens entirely inside
the modal's existing "processing" spinner phase — no new UI state was
needed to cover the async verification gap, matching this app's
established payment-flow pattern exactly. `LaunchCeremony.tsx` now
renders real, status-branched copy (`active`/`pending_start`/`paused`/
fallback) instead of an unconditional "Your ad is live!", and shows the
real `campaign.totalPaise`/`durationDays` instead of a client-computed
guess.

**5. Real eligibility gating, distinct ineligible-vs-unreachable states**
— `checkEligibility()` runs once on mount; a real `{eligible:false,
reason}` renders a dedicated "Not eligible yet" screen showing the
server's own real reason text (per this task's own instruction to show a
"clear real message about Creator eligibility requirements" rather than
letting an ineligible account proceed into a flow that would only fail
later, server-side, at `POST /ad-campaigns`). A genuine network/unknown
failure renders a SEPARATE "Couldn't reach Promote" error+Retry state —
kept distinct so a real backend hiccup is never confused with "you're not
eligible."

**6. Real cost + reach, real creative URL — honest gaps flagged, not
silently worked around.** `StepTargeting.tsx`'s `computeReach()` (an
arbitrary multiplier chain off a hardcoded 850,000 base) is replaced by a
400ms-debounced real `POST /promote/estimate-reach` call (loading/error
states, no fabricated fallback range). `StepBudget.tsx`'s cost breakdown
now reads a real, lifted `POST /promote/calculate-cost` result
(base/GST/total) instead of the client-only `computeAdCost()` total — that
function is KEPT for the duration chips' per-day quick-preview text only,
since `SCOPE_PRICE_PER_DAY`/`DURATION_MULTIPLIER` were already confirmed
(by the signaling repo's own doc comments) to mirror the server's real
pricing table exactly, so this specific reuse isn't dishonest. StepBudget's
own separate "Pay with Skrim Coins" redeem toggle (a different mechanism
entirely — local `spendCoins()`/`POST /skrimchat-coins/spend`, unrelated
to campaign payment) is removed, per the task's own "don't build a second
payment UI" instruction — coins are now only ever spent through the
unified `SharedPaymentModal` flow.

**Creative URL — the one place this pass's own investigation found a real
gap it could not close within scope, and chose to route around
honestly rather than paper over.** `createCampaignSchema` requires either
a real, ownership-verified `contentType`+`contentId` (an existing
`pulse_post`/`spark`/`vibe` row) or a `creativeUrl`
(`.url().max(2048)`). `StepCreative.tsx`'s "From your content" picker is
still 100% mock data (`USER_CONTENT`, ids `ct1`-`ct4`, no real backend
id) — sending those as `contentType`+`contentId` would always 404
`content_not_found`. Its "Upload new" media is a raw, unshrunk base64
`data:` URL (never uploaded anywhere before this pass) — far too long for
the 2048-char cap. Neither path was in this task's own named scope
(content selection wasn't listed as something to rewire). Resolved
without fabricating anything: `resolveCreativeUrl()` uploads real
"Upload new" media for real via the same S3 presigned-URL pipeline every
other real upload in this app uses (`uploadToS3`, `'portfolio-media'`
category — no dedicated ad-creative category exists in the real,
server-validated `S3Category` enum, and adding one would mean touching
the signaling repo, out of this pass's scope, so an existing, already-real
category was reused rather than invented); a picked mock "existing
content" item's own real, stable, publicly-fetchable thumbnail URL
(`picsum.photos`, not fabricated) is sent as `creativeUrl` instead of a
content id the server could never verify. `contentType`+`contentId` are
therefore never sent from this screen today — flagged here as a real,
honest scope boundary: a future pass wiring StepCreative.tsx to the
user's actual real Pulse/Spark/Vibe posts (the same real content already
wired elsewhere in this app, e.g. the reshare/Discover-following passes
above) would let per-post ad boosting reference real, ownership-verified
content instead.

**7. `PromoteHome.tsx`/`CampaignDashboard.tsx` — real `listCampaigns()`/
`pauseCampaign()`/`resumeCampaign()`, fabricated analytics removed, not
replaced with different fake numbers.** Confirmed by reading
`promoteService.ts` directly: this backend is real campaign CRUD +
payment ONLY — `AdCampaignRow` has no impressions/engagements/spend/
audience-reached/placement fields at all, no ad-serving/analytics system
exists anywhere. The old mock `Campaign` shape's analytics (a fake "live"
`Math.random()` impressions ticker, fake audience/placement breakdowns, a
fake "Extend Duration" budget editor, a fake "Stop Campaign" action with
no real backend counterpart) are removed rather than kept running against
nothing — `CampaignDashboard.tsx`'s expanded card now shows only real
fields (targeting, cost, real day-elapsed/left computed from the
campaign's own real `startDate`/`endDate`, dates) plus an explicit note
that impression/click analytics aren't available yet. New shared
`components/promote/campaignDisplay.ts` (`STATUS_META` for all 6 real
`AdCampaignStatus` values, `campaignLocationLabel`/`campaignTotalRupees`/
`campaignDayProgress`) keeps the home list and the dashboard from
diverging on how a real campaign is labeled. The old mock-only "rejected"
campaign status/resubmit-with-hardcoded-content flow is gone — the real
backend has no moderation/rejection concept at all (confirmed via
`AdCampaignStatus`'s real 6-value enum), so `onEditResubmit` now just
behaves like "Create Ad" (a fresh draft) rather than pretending to reload
a rejected campaign that can never really exist.

**Verified against the real running signaling server**, not just schema
reading — this repo's own `docker compose up -d postgres redis`
(`POSTGRES_PORT=5442 REDIS_PORT=6390`, already running from a prior
session), confirmed clean baseline first (345/345 permanent signaling
tests, 16 files), then a TEMPORARY test file
(`test/tmp-promote-mainapp-wiring-verification.test.ts`, written, run,
deleted — not part of the permanent suite; confirmed the sibling repo's
test directory is back to its original 16 files and 345/345 afterward)
covering, end-to-end against the real server, the EXACT request/response
shapes this pass's client code sends/parses: real eligibility flipping
false→true after a real Pulse post is created; real reach estimate shape
(min≤max) for both a located and a worldwide scope; real calculate-cost
matching the exact expected paise amounts (900/162/1062 for a 1-day
radius campaign, confirming `SCOPE_PRICE_PER_DAY`'s client-side mirror is
still accurate); a full real create→pay(skrim_coins)→list→pause→resume
lifecycle with the real coin-debit amount matching `rupees × 100,000`
exactly; a real `INSUFFICIENT_COINS` 402 with a real `coinsNeeded` field
for an unfunded account; a real pause-when-already-paused 409 conflict;
and — the specific proof behind "Active only after real payment
verification" — a real `pay(razorpay)` call confirmed to leave the
campaign `pending_payment` in a real subsequent `GET /ad-campaigns`
(order created, NOT yet activated), followed by a real HMAC-SHA256-signed
`POST /payments/verify` (computed the same way `razorpayClient.ts`'s
`verifyPaymentSignature` does, against the real test `RAZORPAY_KEY_SECRET`)
confirmed to return `campaignActivated: true` and a real activated
`campaign` object in that SAME response — exactly what
`handlePaymentVerified()` reads, with no polling required. 401 confirmed
on every route this pass uses when unauthenticated. All assertions across
6 test groups passed.

`npx tsc --noEmit`, `npm run build`, and `npx vitest run` (32/32) all pass
in main-app throughout. Files changed: `src/lib/promoteApi.ts` (new),
`src/lib/signalingPayments.ts` (additive `verifyPayment` return type),
`src/components/SharedPaymentModal.tsx` (additive props),
`src/screens/PromoteScreen.tsx`, `src/components/promote/StepTargeting.tsx`,
`src/components/promote/StepBudget.tsx`,
`src/components/promote/PromoteHome.tsx`,
`src/components/promote/CampaignDashboard.tsx` (rewritten),
`src/components/promote/LaunchCeremony.tsx`,
`src/components/promote/campaignDisplay.ts` (new). No signaling-repo files
changed (temporary test only, deleted).

**Honest, deliberately out-of-scope gaps**: StepCreative.tsx's content
picker remains mock (see #6) — real per-post ad boosting against a
specific, ownership-verified Pulse/Spark/Vibe post is unbuilt.
`StepFormat.tsx` (static format picker) and `StepCreative.tsx`'s
headline/goal/destination fields have no backend validation beyond what
`createCampaignSchema` already enforces server-side — untouched, no
client-side change needed. No live browser/real-Cognito-session/real
Razorpay-test-mode-checkout round trip was performed (none reachable from
this sandbox) — same class of "structurally verified + live-tested
against the real server where feasible, genuinely untestable without a
real browser where not" split every other networked phase in this file
already carries; the HMAC-signature-based verify test above is a
materially stronger substitute than most prior passes had available,
since it exercises the exact same signature-verification code path a real
completed Razorpay checkout would.

## Commands
- `npm install`
- `npx tsc --noEmit` — typecheck (fast)
- `npm run build` — full Vite + esbuild build
- `npx vitest run` — existing test suite (currently 32 tests, all for
  the old `crypto/` library — should still pass unless you touch that folder)

## Ground rules for every phase
- Preserve all existing functionality — this app is real and in use.
- No hardcoded secrets/URLs — env vars only.
- Before modifying `calling/`, `store/callStore.ts`, or any `e2e/` file,
  re-read this file's Architecture section first.
- Commit to git with a clear message after each phase completes.
## Group messages, Part 2 — encrypted group chat (Nov 2026, done)

- **Real groups (`gconv-…`) are end-to-end encrypted.** `ChatThreadScreen.tsx`: `isRealGroup` / `isLegacyGroup`. Every group send goes through `broadcastEncryptedEnvelope` → `sendGroupInner` → `lib/e2e/chatSend.ts` `sendEncryptedToGroup`, which wraps `{t: wsType, p: plaintext, x: extraFields}`, encrypts one copy per member device (+ my other devices) and sends `group-envelopes` frames (≤64 copies, ≤40 KB each). Receiving: `handleGroupEnvelopesFrame` decrypts this device's copy with session `${senderUserId}|${senderDeviceId}` and re-dispatches it into the normal receive branches with a pre-decrypted marker (`GROUP_PRE_DECRYPTED`, `decryptIncoming`). Sender names via `groupSenderFields`; recall/edit in groups only apply to the original sender's message (`isOwnMessageOf`). Recall + edit + reactions + attachments now work in real groups. Read receipts / view-once-opened stay 1:1 only.
- Member list for sending: `groupChatMembership.ts` `getGroupMemberIdsForSend` (15 s cache, invalidated by notices / `GROUPS_CHANGED_EVENT`). Devices: `deviceDirectory.ts` `lookupActiveDeviceIds` (`POST /devices/lookup`, 30 s cache).
- **Notices**: `types.ts` `SystemMessage` (`type: 'system'`), rendered by `MessageList.tsx` `SystemNotice` (glass pill + neon glyph). Built from `GET /groups/:id/events` on open (cursor in localStorage `skrimchat_group_events_cursor_<chatId>`) and live `group-member-event`.
- **Removed / left**: `room-access-revoked` → `handleRoomAccessRevoked` (banner, no reconnect loop).
- **Self-healing sessions** (`lib/e2e/session.ts`, rewritten): AD + pending X3DH header persisted in IndexedDB (`skrimchat-e2e-session-meta`) — sessions used to break after any reload; the X3DH header is attached until the peer replies (offline-at-first-message fix); a logical session keeps up to 4 ratchet states and promotes whichever decrypts (simultaneous-start fix). `x3dh.ts` `completeX3dhAsResponder(header, {deferOneTimePrekeyConsumption})` — the one-time prekey is consumed only after the first message actually decrypts. Tests: `lib/e2e/__tests__/sessionHealing.test.ts`, `groupSend.test.ts`.
- Known leftovers (not touched): `GroupInfoScreen.tsx` polls/announcements are still local-only mock features that write fake "Created by rajani (Admin)" text into the chat history.

## Offline delivery, Part 3 (Nov 2026, done)

- `src/lib/inboxApi.ts`: `fetchInbox(deviceId, roomId)` (all pages), `fetchInboxSummary(deviceId)`, `markInboxDone(id)` (remembers processed ids in localStorage `skrimchat_inbox_seen_v1`, last 2000, and batches `POST /inbox/ack`, retrying), `isInboxSeen(id)`.
- `ChatThreadScreen.tsx`: on the room's `joined` frame → `drainInbox` replays every waiting copy for this device through `handleData` (same path as live). Live 1:1 frames with `inboxId` addressed to THIS device, and group entries with `inboxId`, are skipped if already seen and acked after handling (also when decryption fails). Never ack copies for other devices — the server would delete your other device's copy.
- `ConnectScreen.tsx`: polls `/inbox/summary` (30 s + on focus) and shows the waiting count + "🔒 New messages waiting" on the matching row (1:1 via `deriveChatPairRoomId(me, peerUserId)`, groups by id). Counts include reactions/edits, not just messages.
- `notificationsApi.ts`: group `new_message` reads "sent a message in your group".
- Tests: `src/lib/__tests__/inboxApi.test.ts`. Suite 82/82.

## Group Info polls & announcements — made real (Nov 2026, done)

- The old Group Info polls/announcements were local mock data (seeded "rajani (Admin)" items, fake text injected into chat history). Removed. No backend change.
- **Announcements** = an end-to-end-encrypted group message with `announcement: true` in its (encrypted) extra fields. Only shown as an announcement if the sender is an admin/owner per the current roster (`isGroupAdmin` in ChatThreadScreen — every receiver checks; real groups map owner → 'admin' in groupChatMembership's roster). Rendered by MessageBubble's announcement style. `TextMessage.announcement`.
- **Polls** = the chat's real server polls (`poll-start`, server-counted). Anyone in the group can start one.
- **Hand-off** (`src/lib/groupChatActions.ts`): Group Info queues `{kind:'announcement'|'poll'}` in sessionStorage and opens `/chat/<id>`; ChatThreadScreen runs it once after `joined` + inbox drain (`runQueuedGroupAction`, `handleSendPoll(q, opts, viaSocket)`, `sendAnnouncement`). Group Info lists announcements/polls from this device's chat history (`skrimchat_messages_<id>`, last 100 messages), newest first. Older device-only groups show "not available".
- Tests: `src/lib/__tests__/groupChatActions.test.ts`. Suite 85/85.

## Chat completeness pass (Nov 2026, done)

- **1:1 E2E identity fix**: `ChatThreadScreen` `peerUserId` = `resolvedChat.signalingUserId` (Cognito sub) — it was the @username, so `/devices/:userId` found nothing and sends fell back to a key-bundle lookup by username the server can't resolve. Username is only a fallback for old device-only chats.
- **E2E polls** (`src/lib/e2ePolls.ts`): poll / poll-vote / poll-close travel as encrypted `live-chat-attachment` kinds (votes/closes `silent: true`); every device tallies (`tallyVote`, one vote per person, creator-only close; `poll.e2e`, `poll.creatorId`). Events arriving before their poll wait in `pendingPollEventsRef`. Legacy device-only groups keep the old server `poll-start`.
- **Group "seen by"**: inner type `group-read {upTo}` (silent), sent ≤ every 2.5 s when the chat is visible and read receipts are on; `groupReads` (localStorage `skrimchat_group_reads_<id>`) → `displayMessages` sets `seenBy` + status `read` when all other members saw it; message menu shows "👁 Seen by …".
- **Group view-once**: opening someone's view-once in a group sends `view-once-opened` only to the sender + my devices (`sendGroupInner(..., onlyUserIds)`).
- **History sync** (`src/lib/historySync.ts` + `syncHistoryToMyOtherDevices` / `receiveHistorySync`): after `joined` + inbox drain, sends the last 100 messages (chunks ≤ 9 KB, encrypted per device) to my other active devices not yet in `skrimchat_history_synced_<chatId>`; a device that sent us history counts as synced. Merge = add missing ids, time order.
- **Group Info**: own index `skrimchat_group_items_<id>` (≤200, `rememberGroupItems`) so announcements/polls survive the 100-message history cap; real Media & Files counts and a real "Shared in this group" (post/spark shares) tab; all sample people/groups ("rajani", "Telugu Squad", mock contacts) removed — older device-only groups use your real name; Add members uses your real followers/following.
- **Bundle**: 49 screens are `React.lazy` in `App.tsx` (Auth, Pulse, RetentionSetup stay eager) with a `ScreenLoading` fallback; `vite.config.ts` splits vendor-react / -livekit / -motion / -icons and `data-places` (country-state-city, ~8.7 MB, only loaded by Promote → targeting). Main file 4.4 MB → 1.4 MB. `SkrimDatePicker` type error fixed — `tsc` is clean.
- Tests: `e2ePolls`, `historySync`, `groupChatActions` (index). Suite 93/93.

## Fixes (Nov 2026)
- **Discover → Games crash**: `SkrimGamesSection` only loaded bests for snake/emoji_guess, but checked all 15 games with `!== null`, so the other games' `undefined` passed and `.toLocaleString()` crashed the tab. Now one request `getMyBests()` (`GET /games/my-bests`) loads every game's best, and `bestFor()` only treats finite numbers as scores. `GameChallengePicker` fixed the same way (it showed "My: " blank for 13 games).
- Pulse "Trending" tab icon: 📈 → 🌠 (📈 rendered as a grey box on Windows dark theme).

## Pulse fixes (Nov 2026, done)
- Posts publish ONLY via the server (`publishPulse`); a failed create says so and saves a Draft (no more silent device-only posts). `buildPulseCreateInput` sends `pollOptions`, `unlockAt`, `scheduledFor`, `taggedUserIds` (tags + collab partner). Scheduling is server-side (`scheduleNewPulse` → publish with a time); author sees a "⏰ Scheduled" banner.
- `withServerTruth`: real posts keep the server's reaction / counts / my reaction; saved state from `useSavedStore.hydrate()` (server). Device caches are only for old device-only posts. Reposted originals get saved state too.
- Reposts from `GET /reposts/feed` (`loadFeedReposts`), so followers see them; device copies only as an offline fallback.
- `PollPost` uses `post.serverPoll` + `votePoll`; `SealedTimeCapsuleGate` refetches the real content when it opens (`skrimchat_capsule_opened`).
- Tag / Collab pickers: `useRealPeople()` (following + followers) — the old list was the (now empty) MOCK_USERS. Tags render as "with @x" on every card type.
- Links: `src/lib/shareLinks.ts` (`/post/:id`, `/spark/:id`, `/vibes?id=`). `PostDetailScreen` redirects to `/?id=` which pins that post on top of the feed (also used by notification taps). VibesScreen opens `?id=`/`?v=`.
- `HashtagScreen` rewritten: real posts + Vibes via `?hashtag=`, real counts, no fabricated results.
- Notifications: `mention` type ("tagged/mentioned you"), actor names warmed via `warmAuthorDirectory`.
- Request diet: `getMyProfile` / `getProfileByUsername` cached + de-duplicated (30 s), `warmAuthorDirectory` in-flight de-dupe, presence id lookups share one promise → 22 → 7 profile requests per Pulse load. `savedStore.hydrate` waits for sign-in.
- Share sheet: removed fake "Share in Arattai" and the no-op "your story"; "Send in Connect" lists following + followers (+ added-by-username).
- Device E2E keys are registered right after sign-in (App.tsx), so people can be messaged before ever opening Connect.
- Post "⋯" menu (others' posts): Copy link, Follow/Unfollow, Hide this post, Mute, Block (real `/muted-users`, `/blocked-users`), Report.
- Badges: no celebration the first time an account is seen on a device; keys per account (`skrimchat_badges:<username>`). Daily Missions counter = finished missions, message = rewards ready. Signal badge default 0 (was a fake 8).
- Small: repost message wording, Spark viewer (no duplicate caption on text Sparks, initials instead of broken viewer images, friendly energy label), Escape closes Schedule/Capsule picker only, phone bottom bar fits all 8 tabs.
- Known, not fixed yet: Vibes comments still use sample data.

## Vibes fixes (Nov 2026, done)
- `VibeCard` builds ONE layout (`useIsDesktopLayout`, ≥768px) — both used to render and both videos played with sound.
- ⚡ = real `pulse` reaction (`toggleQuickPulse`, double-tap too); phones: press-and-hold → `ReactionRow` picker. Old device-only like + fake self "liked your vibe" removed.
- Reshare = `createRepost('vibe', id)` with confirm + undo (`listReposts`/`deleteRepost`); feeds merge `loadVibeReshares()` (`listFeedVibeReshares`) labelled "🔁 X reshared"; reshare items keep `serverVibeId` = original (ids `<id>::reshare::<repostId>`), so comments/saves use `serverVibeId || id`.
- Music: composer sends `music` (https url); `vibeViewToLegacyShape` maps `music.url` → `audioUrl`; `getPlayableAudioUrl` no longer picks a random track. Video trim kept via `#t=` on the uploaded URL. Failed create = alert, composer stays open.
- Tabs: Trending/Orbit via server (`sort`/`near`), Fresh newest, For You + reshares; no fake "VIBE: 100%"; per-tab empty states; tab row fades + active tab scrolls into view.
- Shared link `?id=` pinned first (`loadPinnedSharedVibe`). Captions: tappable #tags/@mentions (`Caption`, `TaggedText`). Follow via real `getFollowStatus`/`followUser` by `authorUserId`.
- No fake comments fallback (`vibeComments.ts`). Delete waits for the server; phones get a Delete button. Photo/text Vibes without music hide play/mute/progress; phone text Vibes don't repeat the caption. Plain labels (no "NODES"/"encrypted log"/"LIVE_BROADCAST").
- App-wide: `signalStore.addSignal` is device-only (no POST to a non-existent endpoint); removed fake self-notifications (Spark reply/reshare/mention, challenge accept), World "🧪 Sim" menu, and the fake game-invite "accepted" simulation — `GameInviteModal` now lists real followers/following and sends an E2E chat message with a working `/games/<path>` link.

## Sparks fixes (Nov 2026)
- Spark create is server-first (`PulseScreen` onPost returns false on failure → toast, composer stays open with its content; `SparkCreator` awaits `onPost`, shows Posting…). Sends caption for photo/video, music (https only), real video length (`readVideoDuration`), real Collab partner id.
- Collab picker + mention suggestions use real people (following + followers), not mockUsers. Accept Collab only shows to the invited partner.
- Replies: `SparkViewer` loads/sends real server replies (`/comments/spark/:id`, private). No fake seed replies, no local copies. Creator gets a "replied to your Spark" Signal (`spark_reply`) that opens `/spark/:id?insights=1`.
- Insights: real views via `getSparkViewers` (also feeds the own-Spark footer count). Removed the bogus `POST /sparks/:id/view` call that showed "view ledger is currently offline".
- Re-share to Spark (Share sheets + viewer "your story"): `src/lib/sparkReshare.ts` → real `POST /sparks` with `resharedFrom*`.
- Highlights: server collections (`groupHighlightCollections`, `updateHighlightCollection`, `deleteHighlightCollection`); profile rings, rename/delete, remove-from-highlight all server-backed; other people's profiles show them (`OtherUserProfileScreen`). `skrimchat_highlights` localStorage no longer used.
- `SparkDetailScreen`: no sample-Spark fallback (not found vs. Try again); own delete hits the server. `getSparks` offline fallback = own saved Sparks only.
- Text Sparks have a mood row; Spark mood filter shows "No X Sparks right now". Media composer top button is a real Post. "✦ Actions" button opens the quick-actions menu (was hold-only). Per-Spark reset no longer re-runs on parent re-render (kept closing sheets on the Spark page).

## Orbit fixes (Nov 2026)
- `ReportUserSheet` renders through a portal on `document.body` (inside a card it was clipped and most reasons were unreachable).
- Signal shows `orbit_icebreaker` / `orbit_icebreaker_accepted` by Orbit nickname only (no avatar/real name); taps go to `/orbit?inbox=1` (opens requests sheet) / `/orbit?matches=1`.
- `useOrbit`: `matches` (accepted requests, either direction, with nickname from the server) shown as "Your matches" in `OrbitScreen` with a Message button — reachable even when the person is invisible/expired/away. Daily allowance comes from the server (`remainingToday`), local count is only a fallback. Location consent remembered (`orbit_location_consent`) → auto-locate on later visits unless the browser denies. Removed the client-side "same cell only for ≤5 km" filter (server owns radius); radius options 1/5/10/25 (50 removed — server caps ~18 km; saved 50 → 25). Age filter adds `45+`.
- `OrbitAvatar` (photo or coloured initial) replaces broken `<img>`s. `OrbitProfileSetupSheet` has no default gender (must choose) and an edit mode (`existing`, opened from Settings → "Edit Orbit profile").
- Demo-data banner removed (rooms/events are empty); mood chip opens Settings; bio shown on cards; Settings copy rewritten in plain words.

## Worlds fixes (Nov 2026)
- World page loads a World that isn't in your list via `GET /worlds/:id`: private → lock card + Request to Join; deleted → "This World doesn't exist" (no more endless loading).
- Real comments/likes on World posts (`worldPostsApi` comment/spark calls); fake seed comments removed; real role badges (Owner/Admin/Mod/Member).
- Post photos/videos upload to S3 (`world-media`) at post time; pasted links must be https.
- Members tab = real list with names/roles (owners/admins change roles inline). About tab: rules saved on server, real owner card, real "You might also like". Join requests show names.
- Menu: Report World (real sheet), Paid Access (owner only, `MonetizationSetupScreen` rewritten), My Membership (`MemberSubscriptionScreen` rewritten, real role/date/payment), Notifications (`WorldSignalSettingsScreen` saved on server).
- Prices are one-time and real everywhere (cards, join button, payment sheet; no fake 7-day trial). Share link is `/world/:id`.
- Removed fakes: member-initial bubbles, seeded World activity (now from server notifications), fake people in World search, category stats, random trend arrows, static Live badge, empty location chip, 🎮 for every category. Category pages now match the saved category id. `constants/worldCategories.ts` has category emojis + `formatCount` (no "0.0k").
- `worldsApi` shares in-flight list/status requests.

## Connect fixes (Nov 2026)
- Removed demo behaviour from ChatThreadScreen: fake partner reply/reaction, fake typing, fake delivered/read ticks. Status is now real ("sent" when the server accepts, "read" from receipts, new "failed").
- Chat header: real online status (`getOnlineStatus`, polled 30s); no fake "Last seen". Privacy toggle saves to server (`/users/me/online-status`).
- Contact sharing lists real people you chat with; "View Profile" works. Attach menu: fake Recent Photos/Videos/Files removed.
- Connect list: swipe Mute/Pin/Delete call `setChatPrefs`; preview + time come from this phone's saved last message; server groups shown once; pinned first.
- Group Info: real invite link (copy/share/reset); new `/join/:token` screen (`JoinGroupScreen`).
- New Chat: search anyone (`searchDiscover`); non-mutual -> request sheet with optional hello; Requests show the hello and labelled Accept/Decline.
- Vibe stories saved on server (seen by people you chat with, 24h); replies/reactions sent as real chat messages. "Online" row now shows real stories.
- Keyword filters no longer drop your own messages. Chat energy is computed locally (no dead server). Call bookmarks saved on server.
- `components/ui/UserAvatar.tsx` = photo or letter fallback (no broken images). Composer no longer overflows on phones. Labels on Connect/chat buttons. 1:1 chats wait for the real room before joining (no "Not authorized").

## Veil fixes (Nov 2026)
- Inbox: the 3 made-up chats (Priya/Rahul/Arjun) are gone. Real chats come from `GET /veil-invites/connections` (`getVeilConnections`) and stay after reload. Decoy mode still fetches nothing.
- Invites show real names/photos (`counterpart` on pending/sent rows and on the live pushes; `veilDisplayName`).
- "Remove from Veil" calls `DELETE /veil-invites/connections/:userId` (ends it for both). "Destroy messages" clears the chat screen and keeps the contact (Veil messages are never stored anyway).
- Pin/mute saved on this device (`veil_conversation_prefs`). Locked screen shows the real chat count (was hardcoded 3).
- Invite sheet lists real people (1:1 chats, followers, following) with real ids and calls `sendVeilInvite(userId)` directly (was mock users + username lookup).
- Chat: removed fake "Test Screenshot Protection" and the fake "Activity" status; contact sheet shows real "Veil chat since <date>" (was "June 2025").
- Veil settings now actually save (`src/lib/veilSettings.ts`) and are used: lock on background / tab switch, inactivity timer (Never = off), default destruct timer, auto-cloak on entry, cloak new messages, auto-recloak, signal banners. "After read" removed from the default-timer list (not built).
- Veil signals are real: a new invite fires the banner/badge/history (`VeilSignalManager` listens to `onVeilInviteEvent`).
- Labels on all icon buttons in inbox, rows and chat.

## Veil fixes 2 (Nov 2026)
- `useVeilChatConnection`: fetches missed Veil messages from the server inbox on join (acks them), processes frames in order, keeps messages on this phone encrypted (`src/lib/veilMessageStore.ts`: AES-GCM, non-exportable key in IndexedDB, `veil_msgs_<roomId>`), drops expired ones, `ended` state (VEIL_ENDED / close 4003).
- "After read" works: sender sends `afterRead`; the other person taps "Tap to open once", it burns 5 s later and a `message-read` envelope `{messageId}` makes the sender's copy burn too. Also a choice for the default destruct timer.
- Inbox: unread dots from the inbox summary and `veil-message-waiting`; `veil-connection-removed` removes the chat (and closes it if open). Destroy/Remove delete saved messages. `onVeilServerEvent` in veilInvitesApi.
- Banners for new Veil messages (`VeilSignalManager`, no name/text).
- Clear all Veil data: server first (`DELETE /veil-invites/all`), then local messages, PINs, settings, flags; shows an error instead of faking success if offline.
- PIN / decoy PIN / settings follow you: `src/lib/veilAccountApi.ts`; `veilLock.verifyVeilPin` checks this phone then the account and uploads a PIN the account lacks; `setVeilPin`/`setVeilDecoyPin` save to the account; `veilSettings` saves to the account (debounced) and `applyServerVeilSettings` on Veil open; a new phone with an account PIN skips setup.

## Social Calendar fixes (Nov 2026)
- `calendar_reminder` notifications now show in Signal ("Priya's birthday is today") and open /calendar (were dropped by notificationsApi).
- Removed the fake "+75 Pulse Points" toast and the false "Sent!" label (Wish opens the chat with the message typed in). Not following each other -> the wish goes as the message request's hello.
- Linked person's name/photo come from the server (`linkedProfile`), no "Skrim User #…" or cartoon faces.
- One Wish button per card (birthday/anniversary, or any type on its day). Upcoming includes today. Countdown: days under 2 weeks, then weeks, then months.
- "Phone alert" toggle (in-app only when off) with explanation; bell = reminder on/off. Card shows "3d before + on the day".
- `src/lib/festivals.ts` rewritten: real dates (fixed national days + per-year lunar dates for late 2026 and 2027), shown in Today banner and lists. Add next year's dates before 2028.
- Labels on icon buttons, back falls back to home, less top space.

## Discover fixes (Nov 2026)
- `components/VibeCover.tsx`: a Vibe's own video/image/text cover (never the creator's photo), `vibeReactionTotal` (real reactions; `pulseCount` is always 0), `postedAgo`.
- Trending / Hot Vibe / Top list use the server's real `sort=trending` (reactions + comments, fading, 7 days). "See All" no longer copies Vibes 7× — real list, also for Rising.
- Rising = Vibes from the last 24 h with real reactions/comments, ranked by speed; shows "Posted Xh ago" (no random minutes/counts).
- "Songs in Vibes" plays the real music used in Vibes (only Vibes with a real track); no fake progress or made-up titles.
- "From Your People" = newest Vibes from people you follow (`listVibes({authorIds})`); "Explore Creators" opens Top Creators.
- Surprise Me plays the Vibe, shows the real name/@username, "Open in Vibes". Pull-to-refresh really reloads; no fake 1.5 s delay.
- Search: Vibes come from the server search (all Vibes), not repeated under Posts; People tab only (Creators tab removed); suggestions include real people; @username shown; counts only when real.
- Top Creators: only accounts with ≥1 follower. Games: fake ratings and HOT/NEW badges removed. Leaderboard: no "Player #…"/cartoon faces.
- Labels on icon buttons.

## Signal fixes (Nov 2026)
- Phone access: bell with unread count in the top stats bar (`MobileStatsDashboard`).
- SignalScreen rewritten: list comes straight from the store (no MOCK_MODE gate, no old local Spark/collab/mention/in-app sources), grouped Today / This week / Earlier with live "5m ago", pull-to-refresh + Refresh button, "Load older" (`loadMoreSignals`), delete one / Clear all (`deleteSignal`, `clearAllSignals` → server), follow requests approve/decline inline, message requests open `/connect?tab=requests`, game challenges open the chat.
- Names open a profile only with a real @username (`profileUsername`); avatars are real photos (no generated faces).
- Settings: fake "Simulation tools" and the do-nothing "Pulse reward alerts" / "New vibes in my language" removed; New Vibes, Only milestone likes, Blaze reminder time now save to the server. Device list shows "Chrome on Android". Switches have role/aria labels.
- `simulatePulseReward` is a no-op; reward toast no longer shows a made-up total.
- notificationsApi adapts new types: new_chapter, follow_request, message_request, game_challenge, comment_reply, new_vibe, blaze_reminder.

## Identity fixes (Nov 2026)
- Quick photo/cover change (avatar "+", Edit Cover, checklist) now uploads and saves to the real profile (was this phone only, and didn't even show). A new cover clears the banner theme.
- Personal Details: loads/saves name, username, location (and DOB if picked) via `updateMyProfile`; real username check (`checkUsernameAvailable` → `/users/me/username-available`); email change is real Cognito (`lib/auth/accountEmail.ts`: GetUser / UpdateUserAttributes / VerifyUserAttribute). Fake 14-day cooldown and "123456" OTP removed.
- Banner theme (`store/bannerThemeStore.ts`), Status (Settings → Status) and Portfolio (`store/portfolioStore.ts`) are saved on the server and shown to visitors. `lib/identityExtrasApi.ts` = portfolio, payout UPI, Books PDFs/bookmarks, coin earn-rates.
- Books page: `lib/booksLibrary.ts` (server + media store). `lib/mock/mockBooks.ts` deleted (3 fake sample books). Opening a book downloads the real PDF and reads its text for text mode. Fake "DRM / sandbox / downloads blocked" claims removed.
- Spark Archive = real expired Sparks (`listArchivedSparks`); "New" highlight lists live + archived Sparks.
- Tabs: Vibes = your real server Vibes; Tagged = posts that tagged you (`listPosts({taggedUserId})`); mock posts no longer merged into Posts/Saved. "People you may know" = real `/discover/suggested-creators` (hide is remembered on this phone). Checklist: link check uses real links.
- Visitor profile: real cover photo / banner theme / status, real Vibes and Tagged tabs, real reaction/comment counts on tiles (was "1.2K"/"48"), no made-up bio.
- Share/QR use `lib/profileLink.ts` (`<this site>/profile/<username>`; skrimchat.app isn't live). Scanner accepts any profile link.
- Stat sheets: correct Pulse levels (Spark 0 / Flame 2K / Blaze 5K / Nova 10K), Vibe Rating is 1–5 stars, Profile Views all-time, Blaze Run = opening the app daily (India time); top-bar rank = all-time.
- Coin Wallet "How to earn" uses the server's real numbers. Earnings tab: real UPI payout method (server), statement = real CSV download.
- Data & Storage: Data Saver is real (Vibes/Discover videos don't auto-play or pre-load; remembered). Feed Preferences → Regional Content Boost really reorders For You (`regionalBoost=1`; remembered).
- Privacy: fake Sensitive Content Filter removed. Typing Indicators is real (chat sends `typing`, shows the other person's `typing-update`; nothing sent when off).
- Badges: celebration uses the server's real badges (no fake 9.1 rating / 892 views); fake 7-Day Challenge removed; avatar frame comes from real creator badges (the old one was drawn on everyone's avatar).
- Promote: gender / interests / language targeting removed (no data; server never applied them).
- Devices: app calls `markThisDeviceSeen()` on open (real "Last seen"; unused devices retire after 60 days).
- Spark viewer: default avatar instead of a broken image.
- Coin Wallet: "earned"/"spent" now come from the server's all-time totals (`getCoinsSummary()`), not the history list (Data Retention can delete history, which made a large balance look like "0 earned"). Empty history with real totals explains why.
- Nov 15 2026: prod account rajani09 had 356,337 coins with no purchases and no history (credited by the old uncapped `/skrimchat-coins/earn`, history deleted by a 1-day "Game coins" retention). Balance reset to 0 at the owner's request.

## Feature: Orbit → Love mode (main-app side, done)

Dating inside Orbit ("Compatibility vs Chemistry"; chemistry is called
**Vibe Check**). Every safety rule lives on the server (see the signaling
repo's "Feature: Orbit → Love mode" section) — this app only shows it.

- Entry: "💜 Love" button in `OrbitScreen.tsx`'s header (hidden when the
  account's DOB shows under 18) → route `/orbit/love` (`LoveScreen.tsx`).
- `LoveScreen.tsx`: 18+ gate (no DOB → "Add your date of birth" → Identity),
  consent screen, then tabs Discover (Compatibility first / Vibe Check
  first / Both), Likes (incoming with their note, outgoing), Matches
  (real person shown only here; Chat opens `/chat/dm-<a>:<b>`, The
  Experiment, unmatch/report/block), My profile.
- `components/love/LoveCardView.tsx`: photos, Love Matrix label, both
  scores ("Not enough info" instead of a low number), SoulSync reasons,
  like a photo/prompt/video with an optional note, report/block.
- `components/love/LoveProfileEditor.tsx`: photos (checked before others
  see them), basics, prompts, short video, private Compatibility questions
  with importance, Vibe Check picks, discovery settings, pause, delete my
  dating data.
- `components/love/ExperimentSheet.tsx`: invite → mind / spark / game →
  reveal → private choice.
- `lib/loveApi.ts`: all `/love/*` calls. Uploads go to
  `love-media/{public_id}/…` (`s3Paths.ts`) — the anonymous id, never the
  account id. Video frames are grabbed in the browser for the photo check.
- Signal: `love_like` / `love_match` / `love_experiment` handled in
  `notificationsApi.ts`, `signalStore.ts`, `SignalScreen.tsx`.

Browser-tested with Rajani / Ravi / Priya: Priya (no DOB) blocked; Rajani
consents, builds profile, sees Ravi (Perfect Balance, 96% / 100%), likes;
Ravi's incoming like shows no account id; like back → match → chat opens;
full Experiment through reveal.

## Feature: Vyapora marketplace (main-app side, done)

IndiaMART-style marketplace inside Orbit (see the signaling repo's "Feature:
Orbit → Vyapora" for all rules). Vyapora never handles money.

- Entry (NOT inside Orbit — moved out at the user's request): desktop
  sidebar item "Vyapora" right under Worlds (`DashboardSidebar.tsx`); on
  phones (bottom bar is full, and has no Worlds either) a Vyapora card on
  Discover next to the Worlds card (`PreSearchBentoGrid.tsx`,
  `#vyapora-card`). Orbit keeps only a big "💜 Love" button under its
  header (hidden for known under-18s).
- Route `/vyapora` → `screens/VyaporaScreen.tsx` (old `/orbit/vyapora`
  redirects). Tabs: Browse
  (search, category grid, nearby/newest/lowest price, saved), Buyer
  requests, Group buys, My shop. `?listing=<id>` / `?shop=<userId>` open
  sheets (shareable links). "Your area" (district/state) is kept in
  localStorage (`vyapora_area`) for nearby-first sorting.
- `components/vyapora/`: `ui.tsx` (Sheet, Chip, Btn, SafetyTips,
  ReportSheet, area helpers), `ListingViews.tsx` (card, listing sheet with
  "Get best price" enquiry → chat, call button, save, share, report; shop
  sheet with reviews), `SellerViews.tsx` (shop form, add/edit listing with
  photo upload, My shop dashboard: stats, leads, listings, quotes sent,
  my enquiries), `BuyerViews.tsx` (requirements + quotes, group buys).
- `lib/vyaporaApi.ts`: all `/vyapora/*` calls; errors carry `code` (e.g.
  NO_SHOP, BANNED_ITEM). Photos are shrunk to max 1280px JPEG before upload
  (saves data on slow networks) and go to `vyapora-media/{userId}/listings/`.
- Signal: all `vyapora_*` notifications map to type `vyapora` (🛍️); tap
  opens the chat if there is one, else the right Vyapora tab
  (`vyaporaTab`).

Browser-tested with Rajani / Ravi / Priya: Rajani opens a shop and lists
tomatoes with a photo; Ravi finds them by search, sees bulk price and
phone, enquires → chat; Ravi posts a rice requirement, Rajani quotes →
chat, Ravi accepts; Priya's group buy reaches target when Ravi joins;
Rajani's Signal shows the enquiry.


## Automatic location (India)

`src/lib/geoApi.ts` (`detectArea` with a 24 h cache of the place NAME only,
`lookupPincode`, `getStates`, `placeForCoords`, `areaLabel`) and the shared
`src/components/location/LocationFields.tsx` (Use my location, PIN →
district/state + village suggestions, state pick-list, district
suggestions; auto-detects when empty). Used in Vyapora (area sheet +
first-visit auto-detect, ShopForm, ListingForm, RequirementForm,
GroupBuyForm), PersonalDetailsSettingsSheet (replaced the third-party
bigdatacloud lookup — coordinates no longer leave to an outside service),
IdentityScreen edit profile, and AttachmentPicker (chat location card now
carries a place name). Left alone on purpose: Promote targeting and Worlds
event venue (you choose a place, not your own location). Backend:
`/geo/*` in skrimchat-signaling.
Location fixes come from a fresh high-accuracy fix (`enableHighAccuracy:
true`, `maximumAge: 0`) for place lookups and chat shares — the quick mode
could return a stale Wi-Fi/IP guess km away. `requestCurrentPosition` got
an optional `precise` flag (Orbit still uses the quick default). A PIN
lookup that fails because of the server now says "try again" instead of
"PIN not found".


## Vyapora categories v2

Catalogue comes from `GET /vyapora/catalog?lang=` (61 shared categories,
groups, sub-categories, detail fields, listing types, presets, 13
languages); `getCatalog(lang)` caches per language and `setLanguage`
saves the choice (localStorage `vyapora_lang` + server). New
`src/components/vyapora/CategoryViews.tsx`: `CategorySetupSheet`
(first visit — language, buy/sell/both, presets, pick categories; Skip
shows everything), `MyCategoriesSheet` (show/hide, pin, reorder, separate
buyer/seller, reset), `CategoryBrowser` (grouped, searchable in any
language), `CategorySelect` (form/filter field — replaces the old 24-chip
rows), `FoldersSheet`, `SaveToFolderSheet` (the Folder button on a
listing), `SuggestCategorySheet`. VyaporaScreen home shows the buyer's own
categories (11) + "All 61", sends `personal=1`, and shows listing-type and
sub-category chips once a category is picked. ListingForm: seller's
categories first, listing type, sub-category, detail fields, price label
by type (Wholesale price / Price / Rent / Charge; bulk fields only for
products). Cards show a badge for non-retail types; the listing page shows
category › sub-category and the detail fields. Only category names are
translated — the rest of the Vyapora screens are still English.


## Bubble Shooter — 10,000 levels

`src/lib/bubbleShooter/engine.ts` holds ALL game rules (pure TS):
seeded level generation (`newGame(level, attempt)` — the board depends
only on the level; `attempt` only changes the shooter colour order),
`levelConfig` difficulty curve (colours 3→6, starting rows 3→8, board
drops after 9→3 missed shots, stone blockers from level 30 up to 12%,
8 layout shapes from level 15, breather on levels ending in 5, colour
clumping 0.75→0.25), `traceShot` (straight line,
wall bounces, sticks on touch — the screen animates along the same path
and draws it as the aim guide), `applyShot` (3+ pop, floating bubbles
fall, stones only fall, push-down, win/lose, score), `starsFor`.
Stone rule (found by the test player): stones never in the top two rows,
never against a side wall, never touching another stone — otherwise a
corner bubble can be walled off and the level is impossible.
`autoPlayer.ts` is the automated test player (tries every angle + swap,
greedy). It cleared all 10,000 levels (9,9xx first try); report CSV was
shared with the owner. `engine.test.ts` checks every board's fairness
and plays a spread of levels. `progress.ts` saves progress on the server
(`/games/bubbleshooter/levels`) with a localStorage cache/merge.
`BubbleShooterScreen.tsx`: level map (continue, pages of 100, go-to,
stars, locks) and the game (`?level=N`), drag-to-aim with guide, tap the
next bubble or Swap, "board drops in N misses" chip, danger line,
colour-blind symbols. In dev builds only, `window.__bubble` lets the test
player drive the real screen. Coins key fixed to `bubbleshooter`.
**Tough levels (owner's request: "every 10th level should be tough, not
cleared on the first try")**: every 10th level adds rows, drops sooner,
mixes colours more, adds stones, and has a SHOT LIMIT (`shotLimit`; out of
shots = lose). Every 50th is extra tough (👑). The limits are measured,
not guessed: `toughBudgets.ts` was generated by the test player — each of
the 1,000 tough levels played 10 times with no limit
(`TOUGH_LIMITS_OFF.off = true`), limit = best result +40% (under 50),
+15% (every 50th), +25% (rest). Result over all 10,000 levels: normal
99.9% first try; tough 31% first try / 3.1 tries avg; extra tough 21.5% /
4.1 tries; every level won within 10 tries. **Re-generate toughBudgets.ts
whenever engine rules or level design change** (otherwise limits may make
a level impossible).
**Owner's rule: never show the total number of levels to players.** The
UI only says "Level N", "X levels cleared", "LEVEL UP! You're now on Level
N+1"; the level map only pages up to the player's next level; the Discover
card says "Solo · Level Up". (10,000 is an internal limit only.)

## Auth: email code screen (AuthScreen `step === 'otp'`)
The code screen used to say "Verify Your Number" with a "+91 XXXXXXXX"
placeholder even for email signups. Now: phone login keeps the number
view; email signup / unverified-login shows "Check Your Email", the real
address, and a "Where to find your code" box (sender
no-reply@verificationemail.com — Cognito's default sender — subject "Your
verification code", check Spam/Promotions/Bulk). "A new code was sent…"
and "Your account is not verified yet…" render as green notices, not red
errors. If Cognito is moved to SES with our own domain, update the sender
address in that help box.

## Snake — 10,000 levels, real Indian snakes
Same pattern as Bubble Shooter. `src/lib/snake/engine.ts` holds ALL rules
(pure TS): `levelConfig` (board 12→18, food goal 4→~30, speed 220→~100 ms
per tick, mud-wall maze pieces from level 4, edges wrap until level 11 and
are deadly from 12 (except breathers), mongooses patrolling lanes from
level 60 (1→3, faster from 3000), food that runs away if you're slow from
level 150, power-ups from level 8: 🛡 shield (survive one hit — the snake
stops one tick), 🐢 slow-mo, ✨ double points, ✂ shrink). Every 10th level
is TOUGH (more food, faster, TIME LIMIT in ticks shown as seconds), every
50th extra tough (👑), levels ending in 5 are breathers. `buildBoard` fairness
rules (found by the test player): every open cell reachable, no dead-end
cell, NO one-door pockets (articulation-point check — a long snake gets
trapped in those), clear start runway, mongoose lanes only in open ground
(both side cells open), never on the edge or the start row; food never on
a mongoose lane or a power-up.
Old Snake bugs fixed: moving into the cell the tail is leaving is legal (was
a false death); turns are queued (2), so quick swipes aren't lost; no more
random "passive" score; food/power-ups never overlap; pause button + auto
pause when the app is hidden; React no longer re-renders every tick (HUD
updates only when a number changes); progress/best score saved on the
server (`/games/snake/levels`, `lib/snake/progress.ts` via the shared
`lib/levelProgress.ts` — Bubble Shooter's progress.ts now uses it too).
`autoPlayer.ts` = test player (time-aware BFS that knows when body cells
free up and where mongooses will be, only takes food if it can still reach
its tail or has room to wait). Results over all 10,000 levels: every level
cleared within 10 tries, normal levels 98% first try; `toughBudgets.ts`
GENERATED (10 runs per tough level, limit = best +50% under 50, +10% every
50th, +20% rest): perfect bot beats the clock first try 53.6% (extra tough
25.5%); all 1,000 tough levels re-verified with limits on. CSV report
shared with the owner. **Re-generate toughBudgets.ts whenever engine rules
or level design change.**
Drawing: `lib/snake/draw.ts` (canvas, board pre-rendered once per level,
smooth sliding body between ticks, tapered tail, hood flares when eating).
Snakes (`SKINS`): Indian Cobra (Naag, default), King Cobra (50 levels
cleared), Russell's Viper (100), Indian Rat Snake/Dhaman (200), Green Vine
Snake (300); choice saved in localStorage `snake_skin`. Food: mouse / frog
/ egg. 4 soil themes (change every 25 levels).
`NeonSnakeScreen.tsx`: level map (pages of 100, go-to, stars, snake
picker) + game (`?level=N`; challenge query params are kept): START overlay
explains the level, swipe on board (several swipes per touch), D-pad
(pointerdown), arrow keys/WASD, Space/P/Esc pause. Real coins/leaderboard
still via `useGameScoreSession('snake')` (one session per level attempt;
server ceiling 5,000 per run — a level scores well under 1,000). Dev-only
`window.__snake` (`state`, `press`, `autoplay(true)`, `retry`).
Owner's rule applies: never show the total number of levels.
Also fixed (both games): the level map now jumps to the page with your next
level once server progress arrives (it stayed on 1–100).

## Lagori — 10,000 levels, real Lagori from Level 1, a new look every level
Same pattern as Bubble Shooter / Snake. `src/lib/lagori/engine.ts` = all
rules (pure TS, fixed 1/60 s physics steps, seeded): THROW (drag back from
anywhere, let go; aim guide dots) → SCATTER (stones land on the field, never
on top of each other) → REBUILD (tap stones biggest-first; wrong stone = −1 s)
while the other team's fielder throws the ball at your kid — DODGE (button,
swipe up, Space/↑) at the right moment or lose a life; no lives = OUT →
"LAGORI!". Lose = all balls missed / time up / OUT.
`levelConfig`: 7 stones from level 1 (8 from 100, 9 from 1000; tough +1,
extra tough +2, max 10), smaller stones and closer sizes, stack further away,
stack slides from 20, haystack/wall/bullock cart in the way from 15 (lower
when the stack slides fast), wind from 40, shorter aim guide, no next-stone
highlight after 30, less rebuild time, faster/more frequent throws, 2
fielders from 300, lives 3→2→1. Tough (every 10th): 2 balls, tight rebuild
time, faster throws, shorter dodge window, 1 life fewer; 👑 every 50th even
tighter; breathers on levels ending in 5.
`autoPlayer.ts` = human-like test player (best throw with most room for
error + ~5% power / ~2.5° / few-hundredths timing error; 0.65 s per stone,
sometimes taps the wrong stone, human dodge timing). All 10,000 levels
cleared within 10 tries: normal 92% first try, tough 60%, extra tough 54%.
CSV report shared with the owner.
Looks (`theme.ts` + `draw.ts`, background pre-rendered once per level):
12 places (village, temple, Goa beach, paddy, Rajasthan desert, Munnar tea,
Himalaya, city rooftop, school, Varanasi ghat, forest, old fort) changing
every 10 levels (never the same twice in a row), sky every level (sunrise /
noon / sunset / night / monsoon rain / fog), festivals (Diwali lamps, Holi
colours, Sankranti kites, Onam pookalam), ground per place (mud, sand, grass,
tiles, snow, concrete), new team colours every level, every kid a different
boy/girl (skin, hair, kurta/shorts/lungi/skirt/pants), painted/sandstone/
slate/river stones, tennis/rubber/cloth ball. Looks never change difficulty.
`LagoriGameScreen.tsx`: level map + game (`?level=N`), START card explains
the level, pause (+ auto pause when hidden), progress via
`lib/lagori/progress.ts` (shared levelProgress, server `/games/lagori/
levels`), coins via `useGameScoreSession('lagori')` once per level (fixes
the old "score lost if you quit" + 10,000-point-ceiling problems), back
button goes back (old ✕ went to /games → Pulse). Discover card now "Solo ·
Level Up" (was "vs Bots"). Dev-only `window.__lagori` (`state`, `start`,
`dodge`, `tap`, `autoplay(true)`, `retry`). Never show the total levels.

### Lagori 3D view + keyboard controls (Nov 2026)
- `src/lib/lagori/render3d.ts` (Three.js 0.160, WebGL) DRAWS the same
  engine state in 3D. Rules/physics untouched, so the 10,000-level test
  results still hold. Mapping: throw axis (engine x) → depth, height →
  height, with depth scale = stone scale right around the stack (`zOf`),
  so a 3D touch == an engine hit. The rebuild field (engine x,y) maps to
  the ground around the tower. Camera behind you while throwing, above the
  field while rebuilding. Every place/sky/festival/kid/stone/ball from
  `theme.ts` is built in 3D from code shapes (no model files). Tapping
  stones uses raycasting (+36 px forgiving nearest). Dynamic import →
  its own chunk (~133 KB gzip), downloaded only when 3D is used.
- 3D is the default where WebGL works; otherwise 2D. There's a 2D/3D
  button in the game header (saved in localStorage `lagori_view`). If 3D
  fails to load or crashes, the game switches to 2D automatically.
- Touch in 3D: pull down = power, slide left/right = lower/higher throw
  (aim chip shows angle° · power%). 2D touch unchanged (drag back).
- Keyboard (both views): ↑/↓ (W/S) angle, ←/→ (A/D) power, Space/Enter
  throw; rebuilding: ←/→ pick a stone (blue ring), Enter/E/↓ place it
  (biggest-first rule still applies), Space/↑ dodge; P/Esc pause,
  R restart, Enter/Space start the level and, on the result card, go to
  the next level (or try again). `engine.ts` gained `aimToDrag` /
  `dragToAim` (angle+power ⇄ drag).
- Browser test: desktop played a full level with the keyboard only,
  mobile touch threw in 3D, levels 33/44/50/61 in 3D. Software-GPU fps in
  the sandbox is low (8–13); physics is fixed-step so gameplay timing never
  depends on fps; real phones/PCs use their GPU.
