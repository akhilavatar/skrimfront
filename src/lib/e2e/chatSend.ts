/**
 * src/lib/e2e/chatSend.ts
 *
 * Headless, callable "send one encrypted 1:1 chat message" primitive —
 * extracted from ChatThreadScreen.tsx's `broadcastEncryptedEnvelope` so it
 * can be called from OUTSIDE a mounted chat screen (e.g. PulseSendSheet's
 * "Send in Connect" flow, which shares content without opening the full
 * chat UI — see CLAUDE.md's "Send-to-chat, real delivery" section for why
 * that UX is being preserved rather than routing shares through
 * ChatThreadScreen).
 *
 * Extraction shape: `sendEncryptedEnvelopeToPeer` below is
 * ChatThreadScreen.tsx's broadcastEncryptedEnvelope logic verbatim, pulled
 * out because it never actually depended on any ChatThreadScreen-local
 * component state beyond the four values it now takes as parameters
 * (activeSocket/myUserId/peerUserId/wsType/plaintext/extraFields) — every
 * other input (device lists, session/ratchet material, the per-session
 * send lock) already lived in its own standalone module
 * (deviceDirectory.ts, session.ts, sessionSendLock.ts,
 * deviceRegistration.ts). ChatThreadScreen.tsx now calls this shared
 * function too, instead of keeping a second copy of the same logic.
 *
 * `sendChatMessageHeadless` is the new piece: it opens a connection, joins
 * the deterministic pair room, sends via `sendEncryptedEnvelopeToPeer`,
 * and closes the connection — everything a caller with no mounted chat
 * screen needs.
 *
 * Connection reuse — investigated, not assumed not possible: grepped the
 * whole app for `new WebSocket(` and found exactly three call sites —
 * ChatThreadScreen.tsx (this one), callEngine.ts (calls' own, separate
 * connection/room — a different WS entirely, unrelated to chat), and
 * QrLoginShowSheet.tsx (its own unrelated device-pairing flow). Chat's
 * socket is private `useState` inside ChatThreadScreen's component
 * closure — never exported, never placed in a store, never registered
 * anywhere lookup-able by peer userId. There is therefore no realistic way
 * for this module to detect "is there already an open, joined connection
 * for this exact peer elsewhere in the app" without introducing a new
 * global chat-socket registry — a materially bigger, separately-scoped
 * change (and one with its own correctness questions, e.g. two
 * simultaneous joins to the same pair room racing each other). Out of
 * scope here: this module always opens its own dedicated connection for
 * the send and closes it once done, same as any other one-shot API call.
 *
 * Real-time-delivery-only, same as every other chat send in this app —
 * there is no server-side chat message persistence anywhere in
 * skrimchat-signaling. A recipient who isn't currently connected (chat
 * screen not open, app not running) will not receive this, with no
 * catch-up/retry mechanism — exactly the same limitation every other chat
 * message already has. This module does not paper over that: it returns
 * `false` (never throws past its own boundary) on any failure — including
 * "opened fine but nobody was there to receive it," which is
 * indistinguishable from the outside, same as broadcastEncryptedEnvelope's
 * own contract — so callers can honestly surface "this failed to send"
 * rather than silently claiming success.
 */

import { getSignalingUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import { deriveChatPairRoomId } from '../chatRoomId';
import { withSessionLock } from '../sessionSendLock';
import { initiateSession, encryptMessage } from './session';
import { ensureDeviceRegistered } from './deviceRegistration';
import { getMyDeviceId, getMyOtherActiveDeviceIds, getPeerActiveDeviceIds, lookupActiveDeviceIds } from './deviceDirectory';
import { isSendPaused, announceSendPaused } from './contactKeys';

/**
 * Safety numbers round 3: what a person writes (messages, attachments,
 * shares) waits while a VERIFIED contact has a device the user hasn't
 * checked. Receipts, typing, edits of old messages etc. still go.
 */
const PAUSABLE_TYPES = new Set(['live-chat-message', 'live-chat-attachment', 'content-share']);

// Same magnitude as callEngine.ts's awaitJoined/awaitMediaRoutingPlan
// (3000ms timeout, proceed-anyway-on-timeout shape) — this file's own
// established convention for "wait for a server ack, but don't hang
// forever if it never arrives."
const CONNECT_TIMEOUT_MS = 5000;
const JOIN_ACK_TIMEOUT_MS = 3000;

/**
 * The shared per-device encrypt+send fan-out step. Sends one WS message
 * PER TARGET DEVICE — the peer's active devices AND this account's own
 * OTHER active devices (self-sync) — each individually encrypted under
 * that device's own Double Ratchet session, via the same
 * "encrypt-once-per-recipient-device" model senderKeys.ts uses for
 * groups. See ChatThreadScreen.tsx's call site for the full per-device
 * fan-out reasoning (unchanged by this extraction — this is the same
 * logic, not a rewrite).
 */
function makeFanoutId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export async function sendEncryptedEnvelopeToPeer(
  activeSocket: WebSocket,
  myUserId: string,
  peerUserId: string,
  wsType: string,
  plaintext: string,
  extraFields: Record<string, any> = {}
): Promise<boolean> {
  if (activeSocket.readyState !== WebSocket.OPEN) return false;

  const [peerDeviceIds, myOtherDeviceIds, myDeviceId] = await Promise.all([
    getPeerActiveDeviceIds(peerUserId).catch(err => {
      console.error('[E2E] Failed to fetch peer device list — falling back to the legacy default session:', err);
      return [] as string[];
    }),
    getMyOtherActiveDeviceIds().catch(err => {
      console.error('[E2E] Failed to fetch own device list — self-device sync skipped for this send:', err);
      return [] as string[];
    }),
    getMyDeviceId()
  ]);

  // The device list fetch above just updated the key memory, so a new
  // device on a verified contact is caught before anything is sent to it.
  if (PAUSABLE_TYPES.has(wsType) && await isSendPaused(peerUserId).catch(() => false)) {
    announceSendPaused(peerUserId);
    return false;
  }

  const targets: { userId: string; deviceId: string }[] = peerDeviceIds.length > 0
    ? peerDeviceIds.map(deviceId => ({ userId: peerUserId, deviceId }))
    // Peer has no discoverable active device (never registered, or the
    // lookup failed) — fall back to the legacy no-deviceId session so the
    // message still has a chance to reach them, rather than being
    // silently dropped.
    : [{ userId: peerUserId, deviceId: '' }];
  targets.push(...myOtherDeviceIds.map(deviceId => ({ userId: myUserId, deviceId })));
  // SYS-B01: every per-device copy of this one send carries the same id, so
  // the server counts the whole send once against the chat rate limit.
  const fanoutId = makeFanoutId();

  const results = await Promise.all(targets.map(async target => {
    const sessionKey = target.deviceId ? `${target.userId}|${target.deviceId}` : target.userId;
    try {
      await withSessionLock(sessionKey, async () => {
        await ensureDeviceRegistered();
        const sessionId = await initiateSession(target.userId, target.deviceId || undefined);
        const envelope = await encryptMessage(sessionId, plaintext);
        // The connection can drop while the message is being encrypted;
        // sending then would fail silently, so count it as not sent.
        if (activeSocket.readyState !== WebSocket.OPEN) throw new Error('Connection closed before the message could be sent');
        activeSocket.send(JSON.stringify({
          type: wsType,
          envelope,
          senderDeviceId: myDeviceId,
          ...(target.deviceId ? { targetDeviceId: target.deviceId, fanoutId } : {}),
          // Real Privacy & Safety backend (block enforcement) + the
          // notifications-completeness new_message signal both key off this
          // field server-side (server.ts's isMessageBlockedByRecipient/
          // maybeNotifyNewMessage) — only declared on the schema for these
          // two message types (messageSchemas.ts's recipientRoutingFieldSchema),
          // so it's only ever attached here, never for recall/edit/read/etc.
          ...((wsType === 'live-chat-message' || wsType === 'live-chat-attachment') ? { recipientUserId: peerUserId } : {}),
          ...extraFields
        }));
      });
      return true;
    } catch (err) {
      console.error(`[E2E] Failed to encrypt/send "${wsType}" for target`, target, err);
      return false;
    }
  }));

  return results.some(Boolean);
}

/**
 * Opens a dedicated signaling connection, joins the deterministic 1:1 pair
 * room for (myUserId, peerUserId) (see chatRoomId.ts — the same room a
 * real ChatThreadScreen for this pair would join), sends ONE encrypted
 * message via `sendEncryptedEnvelopeToPeer`, then closes the connection.
 * For callers outside a mounted ChatThreadScreen — see this file's module
 * doc comment for why connection reuse isn't realistically possible today.
 *
 * Waits for the server's "joined" ack (bounded by JOIN_ACK_TIMEOUT_MS,
 * proceeding anyway on timeout rather than hanging forever) before
 * sending — unlike ChatThreadScreen's own connect effect (which can afford
 * to send immediately after `join` because that socket stays open for the
 * whole chat session and any early message would simply queue at the
 * signaling server's connection level), this connection closes right
 * after one send, so it's worth confirming the join actually landed
 * server-side first rather than racing a close against it.
 */
export async function sendChatMessageHeadless(
  myUserId: string,
  peerUserId: string,
  wsType: string,
  plaintext: string,
  extraFields: Record<string, any> = {}
): Promise<boolean> {
  const accessToken = useAuthStore.getState().accessToken || "";
  if (!accessToken) {
    console.error('[E2E] sendChatMessageHeadless: no access token, cannot open a signaling connection.');
    return false;
  }

  const roomId = deriveChatPairRoomId(myUserId, peerUserId);
  const wsUrl = getSignalingUrl(accessToken);

  let ws: WebSocket;
  try {
    ws = new WebSocket(wsUrl);
  } catch (err) {
    console.error('[E2E] sendChatMessageHeadless: failed to construct WebSocket:', err);
    return false;
  }

  try {
    await new Promise<void>((resolve, reject) => {
      const openTimeout = setTimeout(() => reject(new Error('WebSocket open timed out')), CONNECT_TIMEOUT_MS);
      ws.onopen = () => { clearTimeout(openTimeout); resolve(); };
      ws.onerror = () => { clearTimeout(openTimeout); reject(new Error('WebSocket connection error')); };
    });

    await new Promise<void>((resolve) => {
      const joinTimeout = setTimeout(resolve, JOIN_ACK_TIMEOUT_MS);
      const onMessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'joined' && data.roomId === roomId) {
            clearTimeout(joinTimeout);
            ws.removeEventListener('message', onMessage);
            resolve();
          }
        } catch {
          // Ignore malformed frames while waiting for the join ack.
        }
      };
      ws.addEventListener('message', onMessage);
      // If the server closes the connection while joining (e.g. the join
      // was refused), stop waiting; the send below then reports failure.
      ws.addEventListener('close', () => { clearTimeout(joinTimeout); resolve(); }, { once: true });
      // Same P1.1e invite-boundary fix ChatThreadScreen.tsx's own join
      // message needed (see that file's connect effect for the full
      // finding) — a `chat_<a>_<b>` pair room is an ad hoc call room
      // subject to "only the creator is auto-authorized, everyone else
      // needs an invite." Declaring the peer as invitee here (safe
      // regardless of which side's join actually wins the room-creation
      // race — the server only consumes this on the creator's own first
      // join) is what lets the PEER's own join into this same room
      // succeed if main-app's copy of this fix reaches them before this
      // send does; it does not help THIS send if the peer already lost
      // that race on their own connection, which is exactly why
      // ChatThreadScreen.tsx needed the identical fix, not just this file.
      ws.send(JSON.stringify({ type: 'join', roomId, userId: myUserId, token: accessToken, inviteeIds: [peerUserId] }));
    });

    return await sendEncryptedEnvelopeToPeer(ws, myUserId, peerUserId, wsType, plaintext, extraFields);
  } catch (err) {
    console.error('[E2E] sendChatMessageHeadless: failed to open/join signaling connection:', err);
    return false;
  } finally {
    try { ws.close(); } catch {}
  }
}

// -----------------------------------------------------------------------------
// Group messages, Part 2
// -----------------------------------------------------------------------------

/**
 * One group message, end-to-end encrypted: one copy per device of every
 * current member (and this account's other devices), each made with that
 * device's own Double Ratchet session, sent as "group-envelopes" frames.
 * The server only routes each copy to its member; it never learns the
 * content or even what kind of message it is (`innerPlaintext` carries
 * that — see ChatThreadScreen's group wrapper).
 *
 * Frames hold at most 64 copies and ~40 KB (server limits: 64 entries,
 * 64 KB per frame). Returns how many member devices got a copy, and which
 * members had no registered device to send to.
 */
const GROUP_FRAME_MAX_ENTRIES = 64;
const GROUP_FRAME_MAX_BYTES = 40_000;
const GROUP_ENCRYPT_CONCURRENCY = 6;

export interface GroupSendResult {
  ok: boolean;
  devicesReached: number;
  membersWithoutDevices: string[];
}

export async function sendEncryptedToGroup(
  activeSocket: WebSocket,
  myUserId: string,
  memberUserIds: string[],
  innerPlaintext: string,
  options: { silent?: boolean; mentions?: string[] } = {}
): Promise<GroupSendResult> {
  const fail: GroupSendResult = { ok: false, devicesReached: 0, membersWithoutDevices: [] };
  if (activeSocket.readyState !== WebSocket.OPEN) return fail;

  await ensureDeviceRegistered();
  const myDeviceId = await getMyDeviceId();
  const others = Array.from(new Set(memberUserIds.filter(id => id && id !== myUserId)));
  // Round 1 (CON-I27): only the ids of people named with @ go to the server,
  // never the text, so it can show them an @ badge and notify them.
  const mentions = Array.from(new Set((options.mentions || []).filter(id => others.includes(id)))).slice(0, 50);
  let mentionsSent = false;
  const deviceMap = await lookupActiveDeviceIds([...others, myUserId]);

  const targets: { userId: string; deviceId: string }[] = [];
  const membersWithoutDevices: string[] = [];
  for (const userId of others) {
    const ids = deviceMap.get(userId) || [];
    if (ids.length === 0) membersWithoutDevices.push(userId);
    for (const deviceId of ids) targets.push({ userId, deviceId });
  }
  for (const deviceId of deviceMap.get(myUserId) || []) {
    if (deviceId !== myDeviceId) targets.push({ userId: myUserId, deviceId });
  }
  if (targets.length === 0) return { ok: false, devicesReached: 0, membersWithoutDevices };

  // Encrypt (a few at a time — each first contact also fetches a key bundle).
  const entries: { targetUserId: string; targetDeviceId: string; envelope: unknown }[] = [];
  let next = 0;
  const worker = async () => {
    while (next < targets.length) {
      const t = targets[next++];
      const sessionKey = `${t.userId}|${t.deviceId}`;
      try {
        const envelope = await withSessionLock(sessionKey, async () => {
          const sessionId = await initiateSession(t.userId, t.deviceId);
          return encryptMessage(sessionId, innerPlaintext);
        });
        entries.push({ targetUserId: t.userId, targetDeviceId: t.deviceId, envelope });
      } catch (err) {
        console.error('[E2E] Group: could not encrypt for device', t, err);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(GROUP_ENCRYPT_CONCURRENCY, targets.length) }, worker));
  if (entries.length === 0 || activeSocket.readyState !== WebSocket.OPEN) {
    return { ok: false, devicesReached: 0, membersWithoutDevices };
  }

  // Pack into frames.
  let frame: typeof entries = [];
  let frameBytes = 0;
  const flush = () => {
    if (!frame.length) return;
    const withMentions = mentions.length > 0 && !mentionsSent;
    mentionsSent = mentionsSent || withMentions;
    activeSocket.send(JSON.stringify({ type: 'group-envelopes', senderDeviceId: myDeviceId, ...(options.silent ? { silent: true } : {}), ...(withMentions ? { mentions } : {}), envelopes: frame }));
    frame = [];
    frameBytes = 0;
  };
  for (const entry of entries) {
    const size = JSON.stringify(entry).length + 1;
    if (frame.length >= GROUP_FRAME_MAX_ENTRIES || (frame.length > 0 && frameBytes + size > GROUP_FRAME_MAX_BYTES)) flush();
    frame.push(entry);
    frameBytes += size;
  }
  flush();

  const devicesReached = entries.filter(e => e.targetUserId !== myUserId).length;
  return { ok: devicesReached > 0 || others.length === 0, devicesReached, membersWithoutDevices };
}
