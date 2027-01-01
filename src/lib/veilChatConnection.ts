/**
 * src/lib/veilChatConnection.ts
 *
 * Real send/receive for Veil messages — rides the EXACT same real 1:1
 * encrypted chat transport ChatThreadScreen.tsx / chatSend.ts already use
 * (X3DH/Double Ratchet sessions via session.ts, per-device fan-out via
 * chatSend.ts's sendEncryptedEnvelopeToPeer, the same "live-chat-message"
 * wire type). This is deliberately NOT a new transport — see this
 * feature's own scoping notes: Veil is a new UI/visibility layer on top
 * of real chat, not a new protocol.
 *
 * The one new piece is a persistent, receive-capable connection a caller
 * can mount outside ChatThreadScreen. chatSend.ts's own doc comment
 * already explains why this can't just reuse ChatThreadScreen's private
 * socket (it's component-local state, never exported or registered
 * anywhere lookup-able) — building a dedicated connection for a second
 * caller is the same scoped choice chatSend.ts itself already made for
 * one-shot sends; this module does the equivalent for a long-lived,
 * receive-capable one, kept intentionally small (1:1 text only — no
 * calling/streaming/group-chat complexity, since Veil is explicitly a
 * 1:1 secret-chat surface).
 *
 * Room derivation uses its OWN "veil-" prefixed deterministic pair id
 * (see deriveVeilPairRoomId below) rather than chatRoomId.ts's "chat_"
 * room — a Veil conversation between two accounts must not collide with
 * (or be inspectable via) that same pair's ordinary chat room, even
 * though both ride the identical underlying mechanism.
 *
 * MUST match skrimchat-signaling's own veilInvitesService.ts::veilRoomId
 * byte-for-byte (`veil-<first>:<second>`, sorted) — that's the room
 * respondToVeilInvite's ensureMutualAdHocRoom actually provisions and
 * grants both parties call_invites access to the moment an invite is
 * accepted (see veilInvitesApi.ts). A mismatched scheme here would mean
 * both sides derive a DIFFERENT room id for the same pair and silently
 * never see each other's messages.
 *
 * `expiresInSeconds` (the destructive-timer field) and `clockModeActive`
 * (the clock-mode snapshot) ride along as additive extraFields on the
 * envelope send, exactly the same pattern `viewOnce` already uses on
 * every 1:1 chat message in this app — see ChatThreadScreen.tsx's
 * handleSendMessage for the precedent. Local expiry enforcement is a
 * client-side decision on both ends of the conversation (see
 * VeilChatThread.tsx), never a server-trusted guarantee — same trust
 * model view-once already has.
 */

import { formatClock } from './timeFormat';
import { isVeilPhotoRef, type VeilPhotoRef } from './veil/veilPhotos';
import { useEffect, useRef, useState, useCallback } from 'react';
import { getSignalingUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { sendEncryptedEnvelopeToPeer } from './e2e/chatSend';
import { decryptMessage } from './e2e/session';
import { ensureDeviceRegistered } from './e2e/deviceRegistration';
import { getMyDeviceId } from './e2e/deviceDirectory';
import type { VeilMessage, DestructConfig } from '../components/VeilMessageBubble';
import { fetchInbox, isInboxSeen, markInboxDone } from './inboxApi';
import { loadVeilMessages, saveVeilMessages } from './veilMessageStore';
import { onVeilServerEvent } from './veilInvitesApi';

const CONNECT_TIMEOUT_MS = 5000;

/** Deterministic, symmetric per-pair room id for Veil's real-time relay —
 *  MUST match skrimchat-signaling's veilInvitesService.ts::veilRoomId
 *  exactly (`veil-<first>:<second>`, sorted) — see this file's module doc
 *  comment above. */
export function deriveVeilPairRoomId(userIdA: string, userIdB: string): string {
  const [first, second] = [userIdA, userIdB].sort();
  const raw = `veil-${first}:${second}`;
  return raw.length <= 128 ? raw : raw.slice(0, 128);
}

export type VeilConnectionState = 'idle' | 'connecting' | 'open' | 'error';

/** The Veil chat open on this screen right now (so its own "new message" signal can be skipped). */
let openVeilRoomId: string | null = null;
export function getOpenVeilRoomId(): string | null {
  return openVeilRoomId;
}

interface IncomingVeilPayload {
  text: string;
  /** Connect & Veil round 6: an encrypted photo (url + file key, see lib/veil/veilPhotos.ts). */
  photo?: VeilPhotoRef;
  expiresInSeconds?: number;
  clockModeActive?: boolean;
  /** "After read": disappears a few seconds after the other person opens it. */
  afterRead?: boolean;
}

/** Seconds an "after read" message stays once it's opened. */
export const AFTER_READ_SECONDS = 5;

export type VeilConnectionEnded = boolean;

function buildDestructConfig(expiresInSeconds: number | undefined, computedAtMs: number, afterRead?: boolean): DestructConfig | null {
  if (afterRead) return { type: 'after_read', duration: AFTER_READ_SECONDS, read: false, readAt: null };
  if (!expiresInSeconds || expiresInSeconds <= 0) return null;
  return {
    type: 'timed',
    duration: expiresInSeconds,
    startedAt: computedAtMs,
    expiresAt: computedAtMs + expiresInSeconds * 1000,
  };
}

/**
 * Opens (and keeps open) a dedicated real signaling connection for one
 * Veil conversation, joined to that pair's real "veil_" room. Decrypts
 * incoming "live-chat-message" envelopes with the real Double Ratchet
 * session (transparent X3DH-as-responder bootstrap on first contact,
 * exactly like any other first message from a new peer — see session.ts)
 * and appends them as VeilMessage objects the existing VeilMessageBubble
 * UI already knows how to render (destruct/countdown/burn animation
 * unchanged — see that component).
 *
 * `peerSignalingUserId` is required (a real, previously-resolved
 * contact — see contactResolution.ts) — a Veil conversation with no real
 * backend identity has nothing this hook can connect to; callers must
 * gate on this being present before mounting.
 */
export function useVeilChatConnection(myUserId: string, peerSignalingUserId: string | null | undefined) {
  const [messages, setMessages] = useState<VeilMessage[]>([]);
  const [connectionState, setConnectionState] = useState<VeilConnectionState>('idle');
  /** True once this Veil chat was ended (removed by either person). */
  const [ended, setEnded] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const loadedRoomRef = useRef<string | null>(null);
  const reviveRef = useRef<(() => void) | null>(null);

  // Saved on this phone (encrypted) whenever the list changes — only after
  // the saved list for this chat has been loaded, so it's never overwritten
  // with an empty list.
  useEffect(() => {
    const roomId = roomIdRef.current;
    if (!roomId || loadedRoomRef.current !== roomId) return;
    void saveVeilMessages(roomId, messages);
  }, [messages]);

  useEffect(() => {
    setMessages([]);
    setEnded(false);
    loadedRoomRef.current = null;
    if (!peerSignalingUserId) {
      setConnectionState('idle');
      return;
    }

    let cancelled = false;
    /** Set once this chat has ended, so it stops trying to reconnect. */
    let endedHere = false;
    if (!useAuthStore.getState().accessToken) {
      setConnectionState('error');
      return;
    }

    const roomId = deriveVeilPairRoomId(myUserId, peerSignalingUserId);
    roomIdRef.current = roomId;
    openVeilRoomId = roomId;
    setConnectionState('connecting');

    // Messages saved on this phone come first.
    void loadVeilMessages(roomId).then((saved) => {
      if (cancelled) return;
      setMessages((prev) => {
        const ids = new Set(saved.map((m) => m.id));
        return [...saved, ...prev.filter((m) => !ids.has(m.id))];
      });
      loadedRoomRef.current = roomId;
    });

    const onCleared = (e: Event) => {
      if ((e as CustomEvent).detail?.roomId === roomId) setMessages([]);
    };
    window.addEventListener('veil_messages_cleared', onCleared);

    // One frame at a time, in order (each decrypt advances the ratchet).
    let queue: Promise<void> = Promise.resolve();
    const enqueue = (data: any) => { queue = queue.then(() => handleFrame(data)).catch(() => {}); return queue; };

    const handleFrame = async (data: any): Promise<void> => {
      if (cancelled) return;
      if (data.type !== 'live-chat-message' && data.type !== 'message-read') return;
      if (!data.envelope) return;
      const myDeviceId = await getMyDeviceId();
      if (data.targetDeviceId && data.targetDeviceId !== myDeviceId) return; // meant for a different device of ours
      const inboxId: string | null = data.inboxId ? String(data.inboxId) : null;
      if (inboxId && isInboxSeen(inboxId)) return;
      try {
        const fromSelf = data.userId === myUserId;
        const senderDeviceId: string | undefined = data.senderDeviceId;
        if (fromSelf && (!senderDeviceId || senderDeviceId === myDeviceId)) return; // echo of our own send

        const sessionId = fromSelf
          ? (senderDeviceId ? `${myUserId}|${senderDeviceId}` : myUserId)
          : (senderDeviceId ? `${peerSignalingUserId}|${senderDeviceId}` : peerSignalingUserId);

        await ensureDeviceRegistered();
        const plaintext = await decryptMessage(sessionId, data.envelope);

        if (data.type === 'message-read') {
          // The other person (or another phone of ours) opened an "after read" message.
          let messageId = '';
          try { messageId = String(JSON.parse(plaintext).messageId || ''); } catch { /* ignore */ }
          if (messageId) {
            const readAt = Date.now();
            setMessages(prev => prev.map(m => (m.id === messageId && m.destruct?.type === 'after_read' && !m.destruct.read)
              ? { ...m, destruct: { ...m.destruct, read: true, readAt } }
              : m));
          }
          return;
        }

        let payload: IncomingVeilPayload;
        try {
          payload = JSON.parse(plaintext);
        } catch {
          payload = { text: plaintext };
        }

        const receivedAt = Date.now();
        const sentAt = data.timestamp ? Date.parse(data.timestamp) || receivedAt : receivedAt;
        const newMessage: VeilMessage = {
          id: data.id || `veil_${receivedAt}_${Math.random().toString(36).slice(2)}`,
          text: typeof payload.text === 'string' ? payload.text : '',
          ...(isVeilPhotoRef(payload.photo) ? { photo: payload.photo } : {}),
          sender: fromSelf ? 'me' : 'them',
          time: formatClock(new Date(sentAt)),
          encrypted: true,
          // A timed message counts from when it was sent, even if it was waiting offline.
          destruct: buildDestructConfig(payload.expiresInSeconds, sentAt, payload.afterRead),
        };
        (newMessage as any).clockModeActive = !!payload.clockModeActive;
        if (newMessage.destruct?.expiresAt && newMessage.destruct.expiresAt <= receivedAt) return; // already expired

        setMessages(prev => (prev.some(m => m.id === newMessage.id) ? prev : [...prev, newMessage]));
      } catch (err) {
        console.error('[Veil] Failed to decrypt incoming message:', err);
      } finally {
        if (inboxId) markInboxDone(inboxId);
      }
    };

    // Offline delivery: whatever arrived while this chat was closed.
    const drainInbox = async () => {
      try {
        await ensureDeviceRegistered();
        const entries = await fetchInbox(await getMyDeviceId(), roomId);
        for (const { inboxId, frame } of entries) {
          if (cancelled) return;
          if (!frame || typeof frame !== 'object' || isInboxSeen(inboxId)) { markInboxDone(inboxId); continue; }
          await enqueue({ ...frame, inboxId });
        }
      } catch (err) {
        console.warn('[Veil] Could not load missed messages:', err);
      }
    };

    // The connection reconnects by itself (1 s, 2 s, 4 s … up to 30 s),
    // and right away when the tab comes back or the phone is online again,
    // so a chat left open in the background can still send and receive.
    let ws: WebSocket | null = null;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleReconnect = () => {
      if (cancelled || endedHere || retryTimer) return;
      const delay = Math.min(30_000, 1000 * 2 ** attempt);
      attempt += 1;
      retryTimer = setTimeout(() => { retryTimer = null; connect(); }, delay);
    };

    const connect = () => {
      if (cancelled || endedHere) return;
      const token = useAuthStore.getState().accessToken || '';
      if (!token) { setConnectionState('error'); return; }
      let sock: WebSocket;
      try {
        sock = new WebSocket(getSignalingUrl(token));
      } catch {
        setConnectionState('error');
        scheduleReconnect();
        return;
      }
      ws = sock;
      socketRef.current = sock;
      setConnectionState('connecting');

      const openTimeout = setTimeout(() => {
        if (!cancelled && ws === sock && sock.readyState !== WebSocket.OPEN) {
          setConnectionState('error');
          try { sock.close(); } catch { /* ignore */ }
        }
      }, CONNECT_TIMEOUT_MS);

      sock.onopen = () => {
        clearTimeout(openTimeout);
        if (cancelled || ws !== sock) return;
        // Same P1.1e invite-boundary fix chatSend.ts/ChatThreadScreen.tsx
        // already need for their own ad hoc pair rooms.
        sock.send(JSON.stringify({ type: 'join', roomId, userId: myUserId, token, inviteeIds: [peerSignalingUserId] }));
      };

      sock.onmessage = async (event: MessageEvent) => {
        if (cancelled || ws !== sock) return;
        let data: any;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        if (data.type === 'joined' && data.roomId === roomId) {
          attempt = 0;
          setConnectionState('open');
          void drainInbox();
          return;
        }
        if (data.type === 'error' && (data.code === 'VEIL_ENDED' || /Veil chat has ended/i.test(String(data.message || data.error || '')))) {
          endedHere = true;
          setEnded(true);
          return;
        }
        void enqueue(data);
      };

      sock.onerror = () => {
        if (!cancelled && ws === sock) setConnectionState('error');
      };
      sock.onclose = (ev: CloseEvent) => {
        clearTimeout(openTimeout);
        if (cancelled || ws !== sock) return;
        if (ev.code === 4003) { endedHere = true; setEnded(true); }
        setConnectionState('idle');
        scheduleReconnect();
      };
    };

    /** Reconnects now if the connection is down; otherwise picks up anything missed. */
    const revive = () => {
      if (cancelled || endedHere) return;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        if (ws.readyState === WebSocket.OPEN) void drainInbox();
        return;
      }
      if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
      attempt = 0;
      connect();
    };
    reviveRef.current = revive;

    const onVisible = () => { if (document.visibilityState === 'visible') revive(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', revive);
    // The server says a message is waiting for this chat (it only says so
    // when it thinks this chat isn't connected), so fetch it now.
    const offServerEvent = onVeilServerEvent((event) => {
      if (event.type === 'veil-message-waiting' && event.roomId === roomId) revive();
    });

    connect();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (openVeilRoomId === roomId) openVeilRoomId = null;
      reviveRef.current = null;
      window.removeEventListener('veil_messages_cleared', onCleared);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', revive);
      offServerEvent();
      try { ws?.close(); } catch { /* ignore */ }
      socketRef.current = null;
    };
  }, [myUserId, peerSignalingUserId]);

  /**
   * Sends one real, E2E-encrypted Veil message. `expiresInSeconds`,
   * `afterRead` and `clockModeActive` ride inside the encrypted payload.
   * The sender's own bubble is shown right away.
   */
  const sendMessage = useCallback(async (
    text: string,
    opts: { expiresInSeconds?: number; clockModeActive?: boolean; afterRead?: boolean; photo?: VeilPhotoRef } = {}
  ): Promise<boolean> => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !peerSignalingUserId) {
      reviveRef.current?.();
      return false;
    }

    const sentAt = Date.now();
    const localId = `veil_${sentAt}_${Math.random().toString(36).slice(2)}`;
    const optimistic: VeilMessage = {
      id: localId,
      text,
      ...(opts.photo ? { photo: opts.photo } : {}),
      sender: 'me',
      time: formatClock(new Date(sentAt)),
      encrypted: true,
      destruct: buildDestructConfig(opts.expiresInSeconds, sentAt, opts.afterRead),
    };
    (optimistic as any).clockModeActive = !!opts.clockModeActive;
    setMessages(prev => [...prev, optimistic]);

    const payload: IncomingVeilPayload = {
      text,
      ...(opts.photo ? { photo: opts.photo } : {}),
      ...(opts.afterRead ? { afterRead: true } : opts.expiresInSeconds ? { expiresInSeconds: opts.expiresInSeconds } : {}),
      ...(opts.clockModeActive ? { clockModeActive: true } : {}),
    };

    const ok = await sendEncryptedEnvelopeToPeer(ws, myUserId, peerSignalingUserId, 'live-chat-message', JSON.stringify(payload), { id: localId });
    if (!ok) {
      console.error('[Veil] Failed to encrypt/send message — it was not delivered to any device');
    }
    return ok;
  }, [myUserId, peerSignalingUserId]);

  /** "After read": you opened their message — start its short timer here and tell their phone(s) so their copy goes too. */
  const markRead = useCallback(async (id: string) => {
    const readAt = Date.now();
    setMessages(prev => prev.map(m => (m.id === id && m.destruct?.type === 'after_read' && !m.destruct.read)
      ? { ...m, destruct: { ...m.destruct, read: true, readAt } }
      : m));
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !peerSignalingUserId) return;
    await sendEncryptedEnvelopeToPeer(ws, myUserId, peerSignalingUserId, 'message-read', JSON.stringify({ messageId: id }));
  }, [myUserId, peerSignalingUserId]);

  /** Purges an expired (or manually destroyed) message. */
  const removeMessage = useCallback((id: string) => {
    setMessages(prev => prev.filter(m => m.id !== id));
  }, []);

  return { messages, connectionState, ended, sendMessage, markRead, removeMessage, setMessages };
}
