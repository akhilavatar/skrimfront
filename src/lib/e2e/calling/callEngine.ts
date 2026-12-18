// callEngine.ts
//
// Bridges the ported `skrim-calling` WebRTC engine (CallManager) and its
// WebSocket signaling protocol into SkrimChat. This is a plain singleton
// (not a React hook) so it can hold a persistent WebSocket connection for
// the lifetime of the app and be driven from Zustand (see store/callStore.ts).
//
// Usage:
//   callEngine.connect(myUserId)                 // once, e.g. on login
//   callEngine.on('incomingCall', ({ from, type }) => { ... })
//   callEngine.call(targetUserId, 'video')
//   callEngine.accept() / callEngine.decline() / callEngine.hangup()
//   callEngine.setMuted(true) / callEngine.setCameraOff(true)
import { SESSION_ENDED_EVENT } from "../../auth/serverSignOut";
import { CallManager } from "./webrtc";
import { GroupCallManager } from "./groupCall";
import { SfuCallManager, SFU_UNSUPPORTED_MESSAGE, type SfuParticipantCredential } from "./sfuCall";
import { SpeakerLevelMonitor, findActiveSpeaker } from "./activeSpeaker";
import { detectInsertableStreamsCapability } from "../mediaEncryption";
import { getSignalingUrl } from "../../getSignalingUrl";
import { useAuthStore } from "../../../store/authStore";
import { worldVoiceRoomId } from "../../worldVoice/worldVoiceRoomId";

/** The server closes a socket with this code when its login has ended. */
const SESSION_ENDED_CLOSE_CODE = 4001;

export type CallEngineEvent =
  | "selfMutedByHost"
  | "hostStatus"
  | "remoteMediaState"
  | "localStream"
  | "remoteStream"
  | "callStateChange"
  | "incomingCall"
  | "connectionStateChange"
  | "connectedToSignaling"
  | "disconnectedFromSignaling"
  | "callEnded"
  // Group-call additions — see joinGroupCall/leaveGroupCall below. Kept as
  // distinct event names from the 1:1 ones above (rather than overloading
  // "remoteStream" etc. with a different payload shape) so nothing
  // listening to the existing 1:1 events needs to change.
  | "groupRemoteStreamsChanged"
  | "groupParticipantJoined"
  | "groupParticipantLeft"
  | "activeSpeakerChanged"
  | "participantMuteChanged"
  | "participantRemoved"
  | "roomLockChanged"
  // Signaling Phase 10: this device/browser can't do the mandatory
  // Insertable Streams encryption an SFU-routed room requires — either a
  // fresh join never connected at all, or an already-active mesh call had
  // to leave when the room migrated to SFU mid-call. See
  // sfuCall.ts's onJoinBlocked doc comment for the wasAlreadyInCall split.
  | "sfuJoinBlocked"
  // Phase 11: call extras. raiseHandUpdate/reactionReceived flow over the
  // same WS relay this engine already holds open regardless of mesh/SFU
  // (confirmed directly against skrimchat-signaling's messageSchemas.ts —
  // both are room-scoped broadcasts on the existing relay, no topology
  // dependency at all). remoteScreenShareChanged is emitted by whichever
  // manager (1:1 CallManager, mesh GroupCallManager, or SfuCallManager)
  // is currently active — see startScreenShare/stopScreenShare below.
  | "raiseHandUpdate"
  | "reactionReceived"
  | "remoteScreenShareChanged"
  // Phase 16 (worlds voice rooms): a participant's real, server-granted
  // LiveKit publish permission — see sfuCall.ts's
  // onParticipantPermissionsChanged doc comment. Fires for calls too
  // (always canPublish:true there) but nothing needs to act on it in that
  // case.
  | "voiceRoomParticipantPermissionsChanged"
  // Someone started a group chat's call and the server rang us
  // ({ roomId, from, type }). Answering joins that group call.
  | "incomingGroupCall"
  // Phase 16 (worlds voice rooms, main-app side): host/speaker/listener
  // grants and mesh->SFU-style topology are unaffected by this — a
  // world-voice room rides joinWorldVoiceRoom's own startSfuCall call
  // (below), which already emits the SAME groupRemoteStreamsChanged/
  // groupParticipantJoined/groupParticipantLeft events every group call
  // uses. The three world-voice-only actions (approve/demote speaker,
  // transfer host) have no dedicated events here — their broadcasts
  // ("voice-room-speaker-approved"/"-demoted"/"voice-room-host-
  // transferred") ride "unhandledMessage" via a new
  // src/lib/worldVoice/worldVoiceSignaling.ts, mirroring exactly how
  // src/lib/streaming/streamTransport.ts already piggybacks its own
  // room-scoped types on this same connection instead of callEngine
  // needing to know their shapes.
  | "unhandledMessage";

/** Shape of skrimchat-signaling's "media-routing-plan" WS message (see media/mediaServerAdapter.ts's MediaRoutingPlan). */
interface MediaRoutingPlanMessage {
  type: "media-routing-plan";
  roomId: string;
  topology: "mesh" | "sfu";
  peerLinks: ReadonlyArray<readonly [string, string]>;
  mediaServerEndpoint: string | null;
  participantCredential: SfuParticipantCredential | null;
  encryptionGroupId: string | null;
}

type Listener = (payload: any) => void;

// The signaling server relays targeted messages (offer/answer/ice/hangup) by
// looking up `targetId` inside the *sender's own room* (relayToRoomMember —
// confirmed directly in skrimchat-signaling's roomState.ts: it requires the
// target to already be a member of that EXACT room, silently dropping the
// message otherwise, no fallback/queue). Every connected client still joins
// this one shared room at connect()/login time so there's always a room BOTH
// sides of a brand new call are already in — that's what makes it possible
// to ring someone at all before any per-call room exists. GAP1 fix: this is
// now used ONLY to (a) keep a client reachable for a fresh incoming call's
// initial offer, and (b) as the idle room to fall back to once a call ends —
// it is NOT where an active 1:1 call's real signaling happens anymore; see
// derivePairRoomId/call()'s doc comments below.
const GLOBAL_SIGNALING_ROOM = "skrimchat-app";

/**
 * GAP1 fix (private per-1:1-call room, room-authorization/call_invites
 * boundary): deterministic, symmetric per-pair room id — both participants
 * compute the SAME string independently (no exchange needed) from the two
 * REAL signaling userIds involved, sorted so it doesn't matter who's "A" and
 * who's "B".
 *
 * Investigated reusing `chatId` (as this fix's own instructions suggested
 * checking) instead of deriving a fresh id: NOT safe to reuse as-is. This
 * app's chatId for a 1:1 thread is a per-account, often mock/local
 * convention (see mockChatDirectory.ts) — a fixed MOCK_CHATS id ("1".."7")
 * or a "custom_<username>" key built from the CHATTING account's own view of
 * who the other person is — with no guarantee both sides' clients resolve
 * the exact same string for the exact same real conversation (unlike a real
 * chat directory backend, which doesn't exist here yet). The two userIds fed
 * into this function ARE already real, symmetric, signaling-scoped
 * identities (the same ones session.ts/deviceDirectory.ts already use for
 * E2E sessions and device lookups), so deriving from those instead of chatId
 * is the reusable, already-battle-tested value this fix's instructions asked
 * to look for.
 *
 * Room id charset/length verified directly against skrimchat-signaling's
 * ROOM_ID_RE (`/^[A-Za-z0-9_.:-]{1,128}$/`) — userIds are already constrained
 * to that same charset by USER_ID_RE elsewhere on the wire (targetId,
 * inviteeIds), so joining two of them with "_" stays valid; the length cap
 * is enforced by truncation (both sides truncate the same deterministic
 * string identically, so they still agree).
 */
function derivePairRoomId(userIdA: string, userIdB: string): string {
  const [first, second] = [userIdA, userIdB].sort();
  const raw = `dm_${first}_${second}`;
  return raw.length <= 128 ? raw : raw.slice(0, 128);
}

/** How long an outgoing 1:1 call rings before giving up (matches the server's CALL_RING_TIMEOUT_MS default). */
const RING_TIMEOUT_MS = 45_000;

class CallEngine {
  private ws: WebSocket | null = null;
  private manager: CallManager | null = null;
  private myUserId: string = "";
  private currentRoomId: string = "";
  private nextSeq = Date.now();
  private listeners: Map<CallEngineEvent, Set<Listener>> = new Map();
  private reconnectTimer: any = null;
  private pendingHangup: { targetId: string; at: number } | null = null;
  private localMuted = false;
  private localCameraOff = false;
  /**
   * The 1:1 call we're placing that hasn't been answered yet. Gives up
   * after RING_TIMEOUT_MS (the server's CALL_RING_TIMEOUT_MS default) so a
   * call never rings forever, and lets hangup() tell the other side the
   * call was cancelled rather than just ended.
   */
  private outgoingRing: { peer: string; type: "audio" | "video"; timer: ReturnType<typeof setTimeout> | null } | null = null;

  // ---------------------------------------------------------------------
  // Group/mesh call state — entirely separate from the 1:1 `manager`
  // above, so nothing about the existing 1:1 flow changes when these are
  // unused (the common case today; ChatThreadScreen only ever calls the
  // 1:1 `call`/`accept`/etc. methods below).
  // ---------------------------------------------------------------------
  private groupManager: GroupCallManager | null = null;
  /**
   * Mesh group calls: offers/answers/ICE candidates (and joins) that arrive
   * after we've joined a group room but before our local camera/mic is
   * ready. Other members start connecting to us the moment our join lands,
   * which is usually before getUserMedia finishes, so these are held and
   * replayed once the mesh is ready instead of being lost.
   */
  private pendingGroupSignals: any[] = [];
  private meshReady = false;
  private sfuManager: SfuCallManager | null = null;
  private currentGroupId: string | null = null;
  private speakerLevels: Map<string, number> = new Map();
  private speakerMonitors: Map<string, SpeakerLevelMonitor> = new Map();
  private activeSpeakerWatcherAttached = false;
  /** Resolves an in-flight joinGroupCall's wait for the server's response media-routing-plan — keyed by roomId. */
  private pendingRoutingPlanResolvers: Map<string, (plan: MediaRoutingPlanMessage | null) => void> = new Map();
  /** Phase 16 (worlds voice rooms): resolves an in-flight joinWorldVoiceRoom's wait for the server's "joined" response — keyed by roomId. Calls never needed this (they only cared about media-routing-plan), so this is new, additive state. */
  private pendingJoinResolvers: Map<string, (data: { role: string; members: string[] } | null) => void> = new Map();

  public on(event: CallEngineEvent, cb: Listener): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(cb);
    return () => this.listeners.get(event)?.delete(cb);
  }

  private emit(event: CallEngineEvent, payload?: any) {
    this.listeners.get(event)?.forEach((cb) => cb(payload));
  }

  /** Opens (or re-opens) the persistent signaling connection for this user. */
  public connect(userId: string, authToken: string = "skrimchat-session-token") {
    if (this.ws && this.myUserId === userId && this.ws.readyState === WebSocket.OPEN) return;
    this.myUserId = userId;

    if (!this.manager) {
      this.manager = new CallManager(userId, "");
      this.manager.callbacks = {
        onLocalStream: (stream) => this.emit("localStream", stream),
        onRemoteStream: (stream) => this.emit("remoteStream", stream),
        onCallStateChange: (state) => {
          this.emit("callStateChange", state);
          // GAP1 fix: 'idle' is CallManager's single funnel point for "this
          // 1:1 call session is fully torn down" — fired by resetCallState
          // regardless of WHAT triggered it (local hangup/decline, a remote
          // hangup/decline already handled in handleSignal below, an ICE
          // connection actually failing, or a getUserMedia failure inside
          // createCall/acceptCall's own catch blocks). Hooking the rejoin
          // here instead of scattering it across every individual call site
          // means none of those paths can leave this connection stranded in
          // the private per-pair room after the call is actually over.
          if (state === "idle") {
            this.resetMediaState();
            this.rejoinGlobalAfter1to1Call();
          }
          // CALL-B09: once connected, tell the other side if I'm muted or my camera is off.
          if (state === "connected") this.announceMediaState();
          if (state === "idle" || state === "connected") this.clearOutgoingRing();
        },
        onConnStateChange: (state) => this.emit("connectionStateChange", state),
        onSignalingMessage: (msg) => this.sendSignal(msg),
        onLog: () => {},
        onRemoteScreenShareStream: (stream) => this.emit("remoteScreenShareChanged", { userId: this.manager?.getCurrentCallPeer(), stream }),
      };
    }

    this.openSocket();
  }

  private openSocket() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch (e) {}
    }
    if (typeof window === "undefined") return;

    // WS upgrade auth: the signaling server verifies a Cognito ACCESS token
    // from this ?token= query param before ever accepting the connection
    // (see getSignalingUrl's doc comment) — without it, this connection was
    // being rejected with an immediate 401 before any "join" message could
    // ever be sent.
    const accessToken = useAuthStore.getState().accessToken || "";
    const wsUrl = getSignalingUrl(accessToken);
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.emit("connectedToSignaling", undefined);
      this.joinRoom(GLOBAL_SIGNALING_ROOM);
      const pending = this.pendingHangup;
      this.pendingHangup = null;
      if (pending && Date.now() - pending.at < 2 * 60_000) {
        this.sendSignal({ type: "hangup", targetId: pending.targetId });
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleSignal(data);
      } catch (e) {
        // ignore malformed frames
      }
    };

    ws.onclose = (event?: CloseEvent) => {
      this.emit("disconnectedFromSignaling", undefined);
      // Fix round 4 (TRM-B01): 4001 means the server ended this login (signed
      // out elsewhere, or this device was removed). Reconnecting would only
      // be refused, so stop and let the app sign out.
      if (event?.code === SESSION_ENDED_CLOSE_CODE) {
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
        try {
          window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT));
        } catch {}
        return;
      }
      // Best-effort auto-reconnect so incoming calls keep working.
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => {
        if (this.myUserId) this.openSocket();
      }, 2000);
    };

    ws.onerror = () => {
      // onclose will fire right after; reconnect handled there.
    };
  }

  /**
   * Signaling room-authorization fix (P1.1e, call_invites): an ad hoc call
   * room (1:1 global room or a per-chatId group-call room — anything
   * auto-provisioned rather than created via POST /streams) now rejects any
   * non-creator joiner without an active `call_invites` row. The server
   * only ever consumes `inviteeIds` on the join that WINS that room's
   * auto-provisioning race (i.e. the room's creator) — bulk-creating
   * auto-accepted invites for those userIds — and silently ignores it on
   * every other join (a rejoin, a non-creator's join to an already-
   * provisioned room, or a real POST /streams room). So it's always safe to
   * pass `inviteeIds` speculatively; the server decides whether this
   * particular join is the one where it matters. See
   * skrimchat-signaling's authorizationService.ts (canJoinRoom) for the
   * exact rule. NOTE the wire field is `inviteeIds` (server's
   * messageSchemas.ts), not `inviteIds`.
   */
  /**
   * @param asHost Phase 16 (worlds voice rooms): this joiner's claim to be
   * this room's host — see authorizationService.ts's `ensureRoomMembership`
   * for the database-enforced first-claim-wins tie-break that actually
   * decides it; sending `true` here is never a guarantee of winning.
   * Undefined/false for every existing call site (1:1/group calls never
   * claim host today — see this file's own history), so this is purely
   * additive.
   */
  private joinRoom(roomId: string, inviteeIds?: string[], asHost?: boolean, callType?: "audio" | "video", role?: "viewer") {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.currentRoomId = roomId;
    // The server drops any seq not higher than the last one it saw from this
    // device (kept for an hour), so never restart at 1 on a new room or a
    // reload: start from the clock and only ever go up (CALL-B01).
    this.nextSeq = Math.max(this.nextSeq, Date.now());
    this.ws.send(
      JSON.stringify({
        type: "join",
        roomId,
        userId: this.myUserId,
        token: "skrimchat-session-token",
        // Signaling Phase 10: required for the server to let this
        // connection join an SFU-routed room at all (handleJoin rejects
        // otherwise) — harmless/ignored for mesh rooms and the shared 1:1
        // room. Always reflects this device's REAL current capability,
        // not a cached value.
        supportsInsertableStreams: detectInsertableStreamsCapability() !== "unsupported",
        ...(inviteeIds && inviteeIds.length > 0 ? { inviteeIds } : {}),
        ...(asHost ? { asHost: true } : {}),
        ...(callType ? { callType } : {}),
        // CALL-B14: a live-stream watcher joins as a viewer so they're counted.
        ...(role ? { role } : {}),
      }),
    );
    this.manager?.setIdentity(this.myUserId, roomId);
  }

  private sendSignal(msg: any) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      // CALL-B06: a hang-up made while the connection is down is sent again
      // once it's back, so the other side doesn't stay in the call.
      if (msg?.type === "hangup" && msg.targetId) this.pendingHangup = { targetId: msg.targetId, at: Date.now() };
      return;
    }
    this.ws.send(
      JSON.stringify({ ...msg, seq: this.nextSeq++, timestamp: new Date().toISOString() }),
    );
  }

  /**
   * While we're in a mesh group call, every offer/answer/ICE candidate is
   * for the group's per-person connections, never a new 1:1 call. These
   * used to fall through to the 1:1 handlers, which opened a 1:1 call
   * screen stuck on "connecting" and left the group call with no media.
   * Returns true when the message was handled (or held) here.
   */
  private routeGroupSignal(data: any): boolean {
    if (!this.currentGroupId || this.sfuManager) return false;
    if (!this.groupManager || !this.meshReady) {
      if (this.pendingGroupSignals.length < 500) this.pendingGroupSignals.push(data);
      return true;
    }
    switch (data.type) {
      case "offer":
        void this.groupManager.handleIncomingOffer(data.senderId, data.sdp);
        return true;
      case "answer":
        void this.groupManager.handleIncomingAnswer(data.senderId, data.sdp);
        return true;
      case "ice-candidate":
        void this.groupManager.handleIceCandidate(data.senderId, data.candidate);
        return true;
      case "user-joined":
        // A live stream's viewers watch only: never open a call to them,
        // or the host sees a stuck "connecting" tile for each (CALL-B19).
        if (data.role === "viewer") return true;
        if (data.userId !== this.myUserId) {
          void this.groupManager.onParticipantJoined(data.userId);
          this.emit("groupParticipantJoined", { userId: data.userId });
        }
        return true;
      default:
        return false;
    }
  }

  private handleSignal(data: any) {
    switch (data.type) {
      case "joined": {
        // Phase 16 (worlds voice rooms): resolves an in-flight
        // joinWorldVoiceRoom's wait for this response — see that method.
        // Calls never needed this message's contents before (1:1/group call
        // sites only ever cared about the LATER media-routing-plan), so
        // this case was previously absent and every "joined" fell through
        // to "unhandledMessage" — still does, for any room this map has no
        // pending resolver for (e.g. the shared 1:1 room at connect() time).
        // CALL-B14: the server says whether we may use host controls here.
        if (typeof data.canModerate === "boolean" && data.roomId === this.currentGroupId) {
          this.emit("hostStatus", { roomId: data.roomId, canModerate: data.canModerate });
        }
        const resolver = this.pendingJoinResolvers.get(data.roomId);
        if (resolver) {
          this.pendingJoinResolvers.delete(data.roomId);
          resolver({ role: data.role, members: data.members ?? [] });
        } else {
          this.emit("unhandledMessage", data);
        }
        break;
      }
      case "offer": {
        if (this.routeGroupSignal(data)) break;
        // Already in another call (1:1 with someone else, or a group call):
        // tell the caller we're busy instead of dropping their call and
        // leaving them ringing.
        const busyPeer = this.manager?.getCurrentCallPeer();
        if ((busyPeer && busyPeer !== data.senderId) || this.groupManager || this.sfuManager) {
          this.sendSignal({ type: "call-busy", targetId: data.senderId });
          break;
        }
        // Someone is calling us. Figure out whether this looks like a video
        // call from the SDP (has an m=video section) so the UI can show the
        // right ringing screen.
        const isVideo = typeof data.sdp?.sdp === "string" && /m=video/.test(data.sdp.sdp);
        // GAP1 fix: this initial offer necessarily arrived over whatever
        // room we were already sharing with the caller (GLOBAL_SIGNALING_ROOM
        // in practice) — that's the one guaranteed-shared room a callee can
        // be reached on before either side has ever heard of a per-call
        // room. `data.senderId` is server-attached (relayed messages always
        // carry the authenticated sender's real userId, never client-
        // supplied), so we can independently compute the SAME private
        // per-pair room the caller already switched to (see call()'s doc
        // comment) and join it immediately — before the user has even
        // tapped accept/decline — so every message we send from here on
        // (answer, ice candidates, call-decline) lands in that same private
        // room instead of the shared global one.
        const pairRoomId = derivePairRoomId(this.myUserId, data.senderId);
        if (this.currentRoomId !== pairRoomId) {
          this.joinRoom(pairRoomId, [data.senderId]);
        }
        // Media encryption: 1:1 calls use a fixed context label (not a
        // fresh id per call) — both sides derive the same key from their
        // already-established E2E session's root key, which itself
        // evolves naturally as that 1:1 conversation continues; see
        // session.ts's deriveMediaKey doc comment. A no-op fallback to
        // DTLS-SRTP-only if no session exists yet for this peer (this app
        // doesn't wire E2E session establishment into chat yet).
        this.manager?.setMediaEncryptionContext({ kind: "1:1", peerUserId: data.senderId, callId: "1to1" });
        this.manager?.handleIncomingOffer(data.senderId, data.sdp);
        this.emit("incomingCall", { from: data.senderId, type: isVideo ? "video" : "audio" });
        break;
      }
      case "answer":
        if (this.routeGroupSignal(data)) break;
        if (this.outgoingRing?.peer === data.senderId) this.clearOutgoingRing();
        this.manager?.handleIncomingAnswer(data.senderId, data.sdp);
        break;
      case "group-call-ring":
        // Pushed by the server to a group chat's members when someone
        // starts its call. Ignored while we're already in a call.
        if (typeof data.roomId === "string" && data.roomId !== this.currentGroupId && !this.manager?.getCurrentCallPeer()) {
          this.emit("incomingGroupCall", { roomId: data.roomId, from: data.from, type: data.callType === "audio" ? "audio" : "video" });
        }
        break;
      case "call-busy":
        // The person we're calling is on another call.
        if (this.outgoingRing?.peer === data.senderId) this.endOutgoingRing("busy");
        break;
      case "call-unavailable":
        // Sent by the server itself (no senderId): the person we're calling
        // isn't connected, so nothing is ringing on their side. The server
        // has already left them a missed-call notification.
        if (this.outgoingRing && this.outgoingRing.peer === data.targetId) this.endOutgoingRing("unavailable");
        break;
      case "call-timeout":
      case "call-cancel":
        // The caller gave up or cancelled while we were still ringing.
        if (this.manager?.getCurrentCallPeer() === data.senderId && !this.outgoingRing) {
          this.manager.resetCallState();
          this.emit("callEnded", { reason: "missed" });
        }
        break;
      case "ice-candidate":
        if (this.routeGroupSignal(data)) break;
        this.manager?.handleIceCandidate(data.senderId, data.candidate);
        break;
      case "call-decline":
        if (this.manager?.getCurrentCallPeer() === data.senderId) {
          // resetCallState() below fires onCallStateChange('idle'), which
          // already triggers rejoinGlobalAfter1to1Call() — see connect()'s
          // callback wiring and that method's own doc comment.
          this.manager.resetCallState();
          this.emit("callEnded", { reason: "declined" });
        }
        break;
      case "hangup":
        if (this.manager?.getCurrentCallPeer() === data.senderId) {
          this.manager.resetCallState();
          this.emit("callEnded", { reason: "hangup" });
        }
        break;
      // -----------------------------------------------------------------
      // Group-call / host-action messages (Signaling Phase 3e/3b) — only
      // meaningful while `groupManager` is active (see joinGroupCall
      // below); harmless no-ops otherwise (e.g. if the global 1:1 room
      // ever happened to relay one, which it shouldn't in practice).
      // -----------------------------------------------------------------
      case "user-joined":
        if (this.routeGroupSignal(data)) break;
        break;
      case "user-left":
        if (this.groupManager) {
          this.stopSpeakerMonitor(data.userId);
          this.groupManager.removeParticipant(data.userId);
          this.emit("groupParticipantLeft", { userId: data.userId });
        }
        break;
      case "participant-mute-changed":
        this.emit("participantMuteChanged", { targetId: data.targetId, muted: data.muted, changedBy: data.changedBy });
        // CALL-B13: a host mute is enforced here, on the muted person's
        // own phone (the server also re-sends it if they rejoin).
        if (data.targetId === this.myUserId && data.muted === true) {
          if (this.groupManager || this.sfuManager) {
            this.groupMuteMic(true);
            this.localMuted = true;
          } else {
            this.setMuted(true);
          }
          this.emit("selfMutedByHost", { changedBy: data.changedBy });
        }
        break;
      case "participant-removed":
        this.emit("participantRemoved", { targetId: data.targetId, removedBy: data.removedBy });
        if (data.targetId === this.myUserId) {
          // We were removed by a host — leave the group call locally,
          // same cleanup as a normal voluntary leave.
          this.leaveGroupCall();
        } else if (this.groupManager) {
          this.stopSpeakerMonitor(data.targetId);
          this.groupManager.removeParticipant(data.targetId);
        }
        break;
      case "room-lock-changed":
        this.emit("roomLockChanged", { locked: data.locked, changedBy: data.changedBy });
        break;
      case "media-routing-plan":
        this.handleMediaRoutingPlan(data as MediaRoutingPlanMessage);
        break;
      // -----------------------------------------------------------------
      // Phase 11 additions — all room-scoped broadcasts over the SAME
      // relay used above, no topology dependency (see CallEngineEvent's
      // doc comment).
      // -----------------------------------------------------------------
      case "reaction":
        this.emit("reactionReceived", { userId: data.userId, emoji: data.emoji, timestamp: data.timestamp });
        break;
      case "media-state-update":
        if (data.userId !== this.myUserId) {
          this.emit("remoteMediaState", { userId: data.userId, muted: data.muted === true, cameraOff: data.cameraOff === true });
        }
        break;
      case "raise-hand-update":
        this.emit("raiseHandUpdate", { userId: data.userId, raised: data.raised });
        break;
      case "renegotiate-offer":
        if (this.groupManager) {
          void this.groupManager.handleRenegotiateOffer(data.senderId, data.sdp);
        } else {
          void this.manager?.handleRenegotiateOffer(data.senderId, data.sdp);
        }
        break;
      case "renegotiate-answer":
        if (this.groupManager) {
          void this.groupManager.handleRenegotiateAnswer(data.senderId, data.sdp);
        } else {
          void this.manager?.handleRenegotiateAnswer(data.senderId, data.sdp);
        }
        break;
      default:
        this.emit("unhandledMessage", data);
        break;
    }
  }

  /**
   * Signaling Phase 10. Two distinct cases, both handled here:
   *  1. The answer to an in-flight joinGroupCall's own "join" — resolves
   *     the promise that method is awaiting; joinGroupCall itself decides
   *     mesh vs. SFU from there.
   *  2. An UNSOLICITED push for a room we're ALREADY actively in — per
   *     media/mediaServerAdapter.ts's doc comment, this only ever happens
   *     as a mesh->SFU migration (a room crossing the participant
   *     threshold mid-call; the reverse never happens — SFU is
   *     monotonic). Every already-connected mesh participant gets pushed
   *     their own fresh plan when this occurs, and main-app is explicitly
   *     responsible for reacting: migrate if capable, leave gracefully if
   *     not (see migrateToSfu below).
   */
  private handleMediaRoutingPlan(data: MediaRoutingPlanMessage): void {
    const resolver = this.pendingRoutingPlanResolvers.get(data.roomId);
    if (resolver) {
      this.pendingRoutingPlanResolvers.delete(data.roomId);
      resolver(data);
      return;
    }

    if (data.roomId !== this.currentGroupId) return; // not a room we're actively in — ignore (e.g. the shared 1:1 room, which never acts on routing plans at all)
    if (data.topology !== "sfu") return; // defensive: an active room going BACK to mesh shouldn't happen per signaling's monotonic design
    if (this.sfuManager) return; // already on SFU for this room — a redundant push, nothing to do
    void this.migrateToSfu(data);
  }

  private awaitMediaRoutingPlan(roomId: string): Promise<MediaRoutingPlanMessage | null> {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        this.pendingRoutingPlanResolvers.delete(roomId);
        resolve(null);
      }, 3000);
      this.pendingRoutingPlanResolvers.set(roomId, (plan) => {
        clearTimeout(timeout);
        resolve(plan);
      });
    });
  }

  /** Phase 16 (worlds voice rooms): waits for the "joined" response to a just-sent "join" — see the "joined" case in handleSignal above. Same 3s-timeout/null-fallback shape as awaitMediaRoutingPlan. */
  private awaitJoined(roomId: string): Promise<{ role: string; members: string[] } | null> {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        this.pendingJoinResolvers.delete(roomId);
        resolve(null);
      }, 3000);
      this.pendingJoinResolvers.set(roomId, (data) => {
        clearTimeout(timeout);
        resolve(data);
      });
    });
  }

  /**
   * Starts an outgoing call to `targetUserId`. Both users must already be
   * connected (see `connect`), which joins the shared signaling room.
   *
   * GAP1 fix (private per-1:1-call room): previously this whole call's
   * signaling (offer, answer, every ICE candidate, hangup/decline) rode
   * GLOBAL_SIGNALING_ROOM for its entire duration — a room with no real
   * per-call authorization, so the room-authorization fix's `inviteeIds`
   * had nowhere meaningful to attach (everyone's already a member of that
   * shared room regardless of who's calling whom). Now: the INITIAL offer
   * still goes out over whichever room this connection is already in
   * (ensured to be GLOBAL_SIGNALING_ROOM below) — that's unavoidable, since
   * it's the one room BOTH sides are guaranteed to already share before
   * either has ever heard of a per-call room (see relayToRoomMember's own
   * doc comment in skrimchat-signaling: a target must already be a member
   * of the room a message is relayed through, no exception, no queueing).
   * Immediately after, this connection switches to a deterministic private
   * room for this specific pair (derivePairRoomId) with `targetUserId`
   * invited — every subsequent message for this call (ICE candidates,
   * hangup) goes through THAT room instead, so the signaling server's
   * call_invites boundary now actually applies to it. The callee performs
   * the matching switch the moment it receives the offer (see
   * handleSignal's "offer" case) — it doesn't need to be told the room id
   * over the wire; it derives the identical value itself from the caller's
   * (server-attached, unspoofable) senderId.
   *
   * Honest, flagged residual risk: because this connection can only have
   * ONE "current room" for outbound relay purposes at a time (confirmed
   * directly against skrimchat-signaling's `clients` map — joining a new
   * room overwrites, doesn't stack), there's a narrow window right at this
   * handoff where an ICE candidate fired by this side before the callee's
   * own join has landed server-side would be silently dropped (no retry).
   * In practice this is bounded by ordinary signaling round-trip time, the
   * same class of small, accepted timing window this codebase already
   * tolerates elsewhere (see e.g. this same file's 150ms join-then-proceed
   * pattern below, or Phase 6's deliberately uncached device lookups) —
   * WebRTC's trickle-ICE is also resilient to losing a handful of
   * candidates as long as at least one usable pair still gets exchanged
   * after. Not fully eliminable without a formal join-ack handshake before
   * any candidate is allowed to fire, which was judged not worth the added
   * complexity for a narrow, self-healing race. Flagged per this file's own
   * "report genuine mismatches rather than silently paper over them"
   * convention — verify under real network conditions before trusting this
   * completely.
   */
  public async call(targetUserId: string, type: "audio" | "video") {
    this.clearOutgoingRing();
    // Set before the offer goes out, so a "call-unavailable" reply that
    // comes back very quickly still finds the ring it belongs to.
    this.outgoingRing = { peer: targetUserId, type, timer: null };
    if (this.currentRoomId !== GLOBAL_SIGNALING_ROOM || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.joinRoom(GLOBAL_SIGNALING_ROOM);
      await new Promise((r) => setTimeout(r, 150));
    }
    this.manager?.setMediaEncryptionContext({ kind: "1:1", peerUserId: targetUserId, callId: "1to1" });
    try {
      await this.manager?.createCall(targetUserId, { audio: true, video: type === "video" });
    } catch (err) {
      this.clearOutgoingRing();
      throw err;
    }
    if (this.outgoingRing?.peer === targetUserId) {
      this.outgoingRing.timer = setTimeout(() => {
        if (this.outgoingRing?.peer !== targetUserId) return;
        this.sendSignal({ type: "call-timeout", targetId: targetUserId, callType: type });
        this.endOutgoingRing("no-answer");
      }, RING_TIMEOUT_MS);
    }

    // The offer above has already been sent (createCall's callback fires
    // synchronously within it, before this line runs) over the shared
    // global room. Now move this call's remaining signaling into the
    // private per-pair room — see this method's own doc comment above.
    const pairRoomId = derivePairRoomId(this.myUserId, targetUserId);
    this.joinRoom(pairRoomId, [targetUserId]);
  }

  /** Accepts the currently ringing incoming call. */
  public async accept(type: "audio" | "video") {
    await this.manager?.acceptCall({ audio: true, video: type === "video" });
  }

  public decline() {
    this.manager?.declineCall();
  }

  public hangup() {
    const ring = this.outgoingRing;
    if (ring) {
      // Hanging up before they answered: tell them it was cancelled (so
      // they get a missed call rather than a silent stop).
      this.sendSignal({ type: "call-cancel", targetId: ring.peer, callType: ring.type });
      this.clearOutgoingRing();
    }
    this.manager?.endCall();
  }

  private clearOutgoingRing(): void {
    if (this.outgoingRing?.timer) clearTimeout(this.outgoingRing.timer);
    this.outgoingRing = null;
  }

  /** Ends an unanswered outgoing call for `reason` (shown to the caller). */
  private endOutgoingRing(reason: "busy" | "unavailable" | "no-answer"): void {
    this.clearOutgoingRing();
    this.manager?.resetCallState();
    this.emit("callEnded", { reason });
  }

  /**
   * GAP1 fix: a 1:1 call now ends with this connection sitting in a private
   * per-pair room instead of GLOBAL_SIGNALING_ROOM — without this, the next
   * incoming call (from anyone else) would never reach this client, since
   * they'd no longer be reachable in the one room a fresh caller can assume
   * they're already in. Mirrors leaveGroupCall's identical rejoin-after-call
   * pattern. Wired centrally off CallManager's onCallStateChange('idle') —
   * see connect()'s callback wiring above — rather than called individually
   * from decline()/hangup(), since resetCallState() (and therefore 'idle')
   * also fires from paths neither of those methods goes through: an ICE
   * connection actually failing, or a getUserMedia failure inside
   * createCall/acceptCall's own catch blocks. Guarded so it never interferes
   * with an unrelated, actually active group/SFU call room (shouldn't
   * overlap in practice — a 1:1 call and a group call can't both be the
   * "current room" at once — but cheap to guard defensively rather than
   * assume).
   */
  private rejoinGlobalAfter1to1Call(): void {
    if (this.groupManager || this.sfuManager || this.currentGroupId) return;
    if (this.currentRoomId === GLOBAL_SIGNALING_ROOM) return;
    this.joinRoom(GLOBAL_SIGNALING_ROOM);
  }

  public setMuted(muted: boolean) {
    this.manager?.muteMic(muted);
    this.localMuted = muted;
    this.announceMediaState();
  }

  /** CALL-B09: tell the others in the call whether my mic / camera is on. */
  public announceMediaState(muted: boolean = this.localMuted, cameraOff: boolean = this.localCameraOff): void {
    this.localMuted = muted;
    this.localCameraOff = cameraOff;
    this.sendSignal({ type: "media-state", muted, cameraOff });
  }

  /** Called when a call ends, so the next call starts unmuted with the camera on. */
  public resetMediaState(): void {
    this.localMuted = false;
    this.localCameraOff = false;
  }

  public setCameraOff(off: boolean) {
    this.manager?.toggleCamera(!off);
    this.localCameraOff = off;
    this.announceMediaState();
  }

  public getLocalStream(): MediaStream | null {
    return this.manager?.getLocalStream() ?? null;
  }

  /** Improvement round 5 (CALL-I03): switch the microphone in a 1:1 call. */
  public async switchMicrophone(deviceId: string): Promise<void> {
    await this.manager?.switchMicrophone(deviceId);
  }

  /** Improvement round 5 (CALL-I07): smaller outgoing video in a 1:1 call. */
  public async setLowDataMode(on: boolean): Promise<void> {
    await this.manager?.setLowDataMode(on);
  }

  // -------------------------------------------------------------------
  // Group/mesh calls (Signaling Phase 3e) + host actions (Phase 3b) +
  // active speaker detection (Phase 3e). Entirely additive — none of
  // this is used by the existing 1:1 flow above.
  // -------------------------------------------------------------------

  /**
   * Joins (or starts) a group call in its OWN dedicated room — NOT the
   * shared 1:1 signaling room. Because this app's signaling server scopes
   * one WebSocket connection to one room at a time, joining a group call
   * room means this connection temporarily stops receiving new 1:1 call
   * offers for its duration (the same way a phone stops ringing for new
   * calls while you're already in one) — `leaveGroupCall` rejoins the
   * global room afterward so 1:1 calling resumes normally.
   *
   * `inviteeIds` (room-authorization fix, P1.1e): userIds being invited to
   * this specific ad hoc room, forwarded to joinRoom (see its doc comment).
   * Unlike the 1:1 global room, a group-call room IS keyed per-chatId
   * (Phase 11.5's convention), so whichever member's join actually wins the
   * room's auto-provisioning race genuinely is "the call's creator" for
   * that chat, and this DOES take effect in practice, unlike call()'s
   * equivalent case. Safe to pass on EVERY join to this room (not just a
   * detected "first" one) - a non-creator join silently ignores it
   * server-side and instead relies on already having an active invite
   * created by whichever member's join provisioned the room first.
   * Defaults to [] - no call site in this app today has a real member
   * roster (with real signaling userIds) available to populate this, see
   * ChatThreadScreen.tsx's group-call entry point and callStore.ts's
   * startGroupCall for the honest gap this leaves.
   */
  public async joinGroupCall(
    roomId: string,
    existingParticipantIds: string[],
    type: "audio" | "video" = "video",
    inviteeIds: string[] = [],
    asHost = false,
  ): Promise<void> {
    if (!this.manager) return; // connect() must have run first

    this.currentGroupId = roomId;
    this.pendingGroupSignals = [];
    this.meshReady = false;
    // CALL-B14: the person who starts a group call claims host (the server
    // gives it to the first claim only).
    this.joinRoom(roomId, inviteeIds, asHost || undefined, type);

    // Signaling Phase 10: the server answers this SAME "join" with a
    // "media-routing-plan" telling us mesh vs. sfu for this room. If none
    // arrives within the timeout — an older/unconfigured signaling
    // deployment that doesn't send this message at all — fall back to the
    // pre-Phase-10 behavior (immediate mesh) exactly as before, so this
    // change is backward compatible with a signaling backend that hasn't
    // been updated yet.
    const plan = await this.awaitMediaRoutingPlan(roomId);

    if (plan && plan.topology === "sfu" && plan.participantCredential && plan.mediaServerEndpoint && plan.encryptionGroupId) {
      await this.startSfuCall(plan.participantCredential, plan.mediaServerEndpoint, plan.encryptionGroupId, type);
    } else {
      await this.startMeshCall(existingParticipantIds, type);
    }
  }

  /**
   * Phase 16 (worlds voice rooms). Joins `world-voice:{worldId}}` — a
   * deterministic, 1:1-with-the-world roomId (worldVoiceRoomId), never
   * chatId-keyed the way a group call's ad hoc room is. Reuses this SAME
   * group-call state machine (`currentGroupId`/`sfuManager`/`groupManager`)
   * rather than inventing a parallel one — a world voice room IS a group
   * call in every way that matters to this engine (media path, mute,
   * screen share, raise-hand, reactions), it just has its own roomId
   * convention, its own host-claim wire field, and (decision #2) no
   * mandatory frame encryption.
   *
   * Unlike joinGroupCall, this genuinely needs the "joined" response too
   * (not just media-routing-plan): `members` seeds the initial roster
   * (voiceRoomStore derives listeners from LiveKit's own participant
   * events afterward, but needs a starting point for anyone already
   * connected before this join lands), and knowing our OWN granted role
   * is NOT possible from "joined" alone (its `role` field is the unrelated
   * generic normal/streamer/viewer Role, not the world-voice host/speaker/
   * listener concept — see server.ts's resolveVoiceRoomParticipantRole,
   * which is never echoed back to the joiner directly). Callers must
   * already know whether THEY are claiming host (`claimHost`) and must
   * treat "did my claim actually win" as genuinely unknown until an
   * attempted host-only action either succeeds or comes back UNAUTHORIZED
   * — see voiceRoomStore.ts for how that's handled.
   *
   * `role` controls whether local media is ever published: `"listener"`
   * passes `{audio:false,video:false}` to startSfuCall so this device never
   * even attempts `setMicrophoneEnabled(true)` — a listener's minted
   * LiveKit token also carries canPublish:false server-side, so attempting
   * to publish would be rejected anyway; not attempting it is cleaner and
   * avoids an unnecessary mic permission prompt for a role that will never
   * use it. `"host"`/`"speaker"` both publish audio (video is never
   * requested — world voice rooms are audio-only, unlike calls).
   *
   * Server-side, world-voice rooms are pre-committed to SFU at
   * provisioning (Phase 16 step 8) — but if this environment's LiveKit
   * isn't actually configured, selectMediaServerAdapter gracefully
   * degrades the whole room to mesh (see that function's doc comment).
   * Mesh has no per-role publish gate, so in that (non-default,
   * misconfigured-deployment) fallback, every participant — including a
   * "listener" — ends up publishing audio. Documented here rather than
   * silently pretended away: fixing it would mean teaching the mesh path
   * a listener/speaker publish distinction it has never had, which is out
   * of this pass's scope given LiveKit is expected to be configured in any
   * real deployment of this feature.
   */
  public async joinWorldVoiceRoom(
    worldId: string,
    role: "host" | "speaker" | "listener",
    claimHost: boolean,
  ): Promise<{ topology: "mesh" | "sfu"; members: string[] } | null> {
    if (!this.manager) return null; // connect() must have run first

    const roomId = worldVoiceRoomId(worldId);
    this.currentGroupId = roomId;

    const joinedPromise = this.awaitJoined(roomId);
    this.joinRoom(roomId, [], claimHost);
    const joined = await joinedPromise;

    const plan = await this.awaitMediaRoutingPlan(roomId);
    const wantsToPublish = role !== "listener";

    if (plan && plan.topology === "sfu" && plan.participantCredential && plan.mediaServerEndpoint) {
      await this.startSfuCall(plan.participantCredential, plan.mediaServerEndpoint, plan.encryptionGroupId, "audio", {
        audio: wantsToPublish,
        video: false,
      });
      return { topology: "sfu", members: joined?.members ?? [] };
    }

    // Graceful degradation (LiveKit not configured in this environment) —
    // see this method's own doc comment. `existingParticipantIds` from the
    // "joined" response is the best roster we have for meshing out to.
    await this.startMeshCall(joined?.members ?? [], "audio");
    return { topology: "mesh", members: joined?.members ?? [] };
  }

  /**
   * Explicitly tells the server we're leaving this world-voice room's
   * relay (the plain `{type:"leave"}` message — messageSchemas.ts's
   * leaveMessageSchema, needing no roomId of its own since the server
   * already knows which room this connection is in). Unlike
   * leaveGroupCall() (which just joins a new room without ever sending an
   * explicit "leave" for the old one — the established, pre-existing
   * pattern for calls, left untouched here), a world-voice room's
   * real-time teardown (host-claim reset, Redis speaker/raised-hand/lock
   * state clearing — see server.ts's handleLeave + voiceRoomState.ts)
   * should fire PROMPTLY when a user actually leaves, not whenever this
   * socket happens to close or this room's Redis TTL happens to expire —
   * see this file's Phase 16 CLAUDE.md entry, item 7 (teardown).
   */
  public leaveWorldVoiceRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "leave" }));
    }
    this.leaveGroupCall();
  }

  /**
   * Phase 16: re-joins the SAME world-voice room to pick up a freshly
   * minted per-role LiveKit token — the ONLY way to get one, since a
   * server-side role change (voice-room-approve-speaker/-demote-speaker)
   * never retroactively updates an already-connected LiveKit token (see
   * mediaServerAdapter.ts's mintToken doc comment: "this self-heals on the
   * promoted participant's next reconnect... but not instantaneously
   * while already connected" — this method IS that reconnect). Deliberately
   * does NOT send an explicit "leave" first (unlike leaveWorldVoiceRoom) —
   * re-joining the SAME still-active room on the same connection is the
   * same "switch rooms by just joining a new one" pattern leaveGroupCall/
   * joinGroupCall already use for calls; sending "leave" here would risk
   * the FULL session teardown (host-claim reset, Redis state wipe) firing
   * if this device happened to be the room's only current member,
   * defeating the whole point of a same-session reconnect.
   */
  public async reconnectWorldVoiceRoom(
    worldId: string,
    role: "host" | "speaker" | "listener",
  ): Promise<{ topology: "mesh" | "sfu"; members: string[] } | null> {
    this.sfuManager?.endCall();
    this.sfuManager = null;
    this.groupManager?.endCall();
    this.groupManager = null;
    return this.joinWorldVoiceRoom(worldId, role, false);
  }

  /** Phase 16: promotes targetId (a listener with, typically, a raised hand) to speaker — server-authorized (this room's host, OR a world owner/admin — see canTransferVoiceRoomHost). */
  public voiceRoomApproveSpeaker(targetId: string): void {
    this.sendSignal({ type: "voice-room-approve-speaker", targetId });
  }

  /** Phase 16: demotes targetId (a current speaker) back to listener. Same authorization as voiceRoomApproveSpeaker. */
  public voiceRoomDemoteSpeaker(targetId: string): void {
    this.sendSignal({ type: "voice-room-demote-speaker", targetId });
  }

  /** Phase 16: makes targetId this room's host, demoting whoever currently holds it. Same authorization as voiceRoomApproveSpeaker; targetId must already be a participant. */
  public voiceRoomTransferHost(targetId: string): void {
    this.sendSignal({ type: "voice-room-transfer-host", targetId });
  }

  private async startMeshCall(existingParticipantIds: string[], type: "audio" | "video"): Promise<void> {
    if (!this.currentGroupId) return;
    if (!this.groupManager) {
      this.groupManager = new GroupCallManager(this.myUserId, this.currentGroupId);
      this.groupManager.callbacks = {
        onLocalStream: (stream) => this.emit("localStream", stream),
        onRemoteStreamsChange: (streams) => this.emit("groupRemoteStreamsChanged", streams),
        onParticipantLeft: (userId) => {
          this.stopSpeakerMonitor(userId);
          this.emit("groupParticipantLeft", { userId });
        },
        onSignalingMessage: (msg) => this.sendSignal(msg),
        onCallStateChange: (state) => this.emit("callStateChange", state),
        onLog: () => {},
        onRemoteScreenShareChange: (peerId, stream) => this.emit("remoteScreenShareChanged", { userId: peerId, stream }),
      };
    }
    await new Promise((r) => setTimeout(r, 150)); // let the join land before meshing out, same pattern as call()
    await this.groupManager.joinRoom(existingParticipantIds, { audio: true, video: type === "video" });
    this.meshReady = true;
    const held = this.pendingGroupSignals;
    this.pendingGroupSignals = [];
    for (const signal of held) this.routeGroupSignal(signal);
    this.watchForActiveSpeaker();
  }

  private async startSfuCall(
    credential: SfuParticipantCredential,
    mediaServerEndpoint: string,
    encryptionGroupId: string | null,
    type: "audio" | "video",
    /** Phase 16 (worlds voice rooms): overrides the {audio:true, video: type==='video'} default derived from `type` — used to join without publishing (a listener's LiveKit token also carries canPublish:false; see sfuCall.ts's connect doc comment). Every pre-existing call site (calls) omits this and keeps its exact old behavior. */
    configOverride?: { audio: boolean; video: boolean },
  ): Promise<void> {
    if (!this.currentGroupId) return;
    this.sfuManager = new SfuCallManager(this.myUserId, this.currentGroupId, encryptionGroupId);
    this.sfuManager.callbacks = {
      onLocalStream: (stream) => this.emit("localStream", stream),
      onRemoteStreamsChange: (streams) => this.emit("groupRemoteStreamsChanged", streams),
      onParticipantJoined: (userId) => this.emit("groupParticipantJoined", { userId }),
      onParticipantLeft: (userId) => {
        this.stopSpeakerMonitor(userId);
        this.emit("groupParticipantLeft", { userId });
      },
      onCallStateChange: (state) => this.emit("callStateChange", state),
      onRemoteScreenShareChange: (peerId, stream) => this.emit("remoteScreenShareChanged", { userId: peerId, stream }),
      onParticipantPermissionsChanged: (userId, canPublish) => this.emit("voiceRoomParticipantPermissionsChanged", { userId, canPublish }),
      onJoinBlocked: (reason, wasAlreadyInCall) => {
        this.emit("sfuJoinBlocked", { reason, wasAlreadyInCall });
        if (wasAlreadyInCall) {
          this.leaveGroupCall();
        } else {
          this.sfuManager = null;
          this.currentGroupId = null;
          this.joinRoom(GLOBAL_SIGNALING_ROOM);
        }
      },
    };
    await this.sfuManager.connect(credential, mediaServerEndpoint, configOverride ?? { audio: true, video: type === "video" });
    this.watchForActiveSpeaker();
  }

  /**
   * Mid-call mesh->SFU migration, triggered only by handleMediaRoutingPlan
   * above. Tears down the mesh transport WITHOUT touching overall call
   * state (currentGroupId stays set — this is a topology change, not a
   * hangup), then connects via SFU exactly as a fresh SFU join would.
   * Capability-blocked here means LEAVING gracefully (the call was already
   * joined), not just declining to join — see sfuCall.ts's onJoinBlocked
   * doc comment on why wasAlreadyInCall matters.
   */
  private async migrateToSfu(plan: MediaRoutingPlanMessage): Promise<void> {
    if (
      detectInsertableStreamsCapability() === "unsupported" ||
      !plan.participantCredential ||
      !plan.mediaServerEndpoint ||
      !plan.encryptionGroupId
    ) {
      this.emit("sfuJoinBlocked", { reason: SFU_UNSUPPORTED_MESSAGE, wasAlreadyInCall: true });
      this.leaveGroupCall();
      return;
    }

    const hadVideo = (this.groupManager?.getLocalStream()?.getVideoTracks().length ?? 0) > 0;
    if (this.groupManager) {
      for (const userId of this.groupManager.getParticipantIds()) this.stopSpeakerMonitor(userId);
      this.groupManager.endCall();
      this.groupManager = null;
    }

    await this.startSfuCall(
      plan.participantCredential,
      plan.mediaServerEndpoint,
      plan.encryptionGroupId,
      hadVideo ? "video" : "audio",
    );
  }

  /** Supply a participant's deviceId when known, so their incoming media can be decrypted — see groupCall.ts's own doc comment. Forwarded to whichever manager (mesh or SFU) is currently active. */
  public registerParticipantDevice(userId: string, deviceId: string): void {
    this.groupManager?.registerParticipantDevice(userId, deviceId);
    this.sfuManager?.registerParticipantDevice(userId, deviceId);
  }

  /** Ends the group call (mesh or SFU, whichever is active) and rejoins the global 1:1 signaling room. */
  public leaveGroupCall(): void {
    this.resetMediaState();
    this.pendingGroupSignals = [];
    this.meshReady = false;
    if (!this.groupManager && !this.sfuManager) {
      // Left before the call finished starting: still drop the group room.
      if (this.currentGroupId) {
        this.currentGroupId = null;
        this.joinRoom(GLOBAL_SIGNALING_ROOM);
      }
      return;
    }
    for (const userId of this.speakerMonitors.keys()) this.stopSpeakerMonitor(userId);
    this.groupManager?.endCall();
    this.groupManager = null;
    this.sfuManager?.endCall();
    this.sfuManager = null;
    this.currentGroupId = null;
    this.joinRoom(GLOBAL_SIGNALING_ROOM);
  }

  public groupMuteMic(muted?: boolean): void {
    this.groupManager?.muteMic(muted);
    this.sfuManager?.muteMic(muted);
  }

  public groupToggleCamera(enabled?: boolean): void {
    this.groupManager?.toggleCamera(enabled);
    this.sfuManager?.toggleCamera(enabled);
  }

  public getGroupRemoteStreams(): Map<string, MediaStream> {
    return this.groupManager?.getRemoteStreams() ?? this.sfuManager?.getRemoteStreams() ?? new Map();
  }

  /**
   * Phase 11: raise/lower hand — a plain room-scoped broadcast
   * (skrimchat-signaling's "raise-hand" -> "raise-hand-update", relayed
   * to every room member INCLUDING the sender, per that handler's own
   * doc comment) over whichever room this connection currently has
   * joined (1:1 global room or a group/SFU room) — works identically
   * either way since it never touches the media path.
   */
  public raiseHand(raised: boolean): void {
    this.sendSignal({ type: "raise-hand", raised });
  }

  /**
   * Phase 11: emoji/gesture reaction — the existing plain "reaction"
   * message (Signaling Phase 1), already broadcasting to every room
   * member with no stream-only gating in its handler (confirmed by
   * reading server.ts's handleReaction directly) — so this already works
   * unmodified in 1:1/group call rooms, mesh or SFU, no signaling change
   * needed.
   */
  public sendReaction(emoji: string): void {
    this.sendSignal({ type: "reaction", emoji });
  }

  /**
   * Phase 11.5: generic escape hatch so other modules can send their own
   * room-scoped message types (e.g. src/lib/streaming/streamTransport.ts's
   * stream-chat-message/poll-start/reaction-burst/etc.) over this SAME
   * relay, without callEngine needing to know anything about their shapes.
   * Goes through the same sendSignal path raiseHand/sendReaction already
   * use — the outer relay envelope has no `.passthrough()` restriction
   * against the extra `seq`/`timestamp` fields that adds, so this is safe
   * for message types whose own schema doesn't expect them either.
   */
  public sendRelayMessage(msg: Record<string, unknown>): void {
    this.sendSignal(msg);
  }

  /** The roomId this connection currently has joined (see joinRoom) — needed by other modules (streamTransport.ts) that ride this same connection to know which room their own messages are currently scoped to. */
  public getCurrentRoomId(): string {
    return this.currentRoomId;
  }

  /**
   * Phase 11.5: joins a room's relay WITHOUT starting a group call — no
   * media is acquired, no groupManager/sfuManager is created. For a live
   * stream VIEWER who wants to receive stream-chat/poll/reaction/viewer-
   * count broadcasts (all room-scoped relay messages, same as raise-hand/
   * reactions) without being forced through a camera/mic permission
   * prompt just to watch. `joinGroupCall` always acquires real local media
   * unconditionally (see its own doc comment) — appropriate for an
   * approved on-stage guest or a host actually going live, not for a
   * passive viewer. See LiveStreamScreen.tsx's own doc comment for the
   * honest limitation this implies: a passive (non-approved) viewer gets
   * no video today, only the relay-driven parts of a stream.
   */
  public joinRoomOnly(roomId: string, role?: "viewer"): void {
    this.currentGroupId = roomId;
    this.joinRoom(roomId, undefined, undefined, undefined, role);
  }

  /** The receive-only counterpart to leaveGroupCall() — rejoins the shared 1:1 room. A no-op if an actual call is active (leaveGroupCall is the correct method there; this never tears down a real media session). */
  public leaveRoomOnly(): void {
    if (this.groupManager || this.sfuManager) return;
    this.currentGroupId = null;
    this.joinRoom(GLOBAL_SIGNALING_ROOM);
  }

  /**
   * Phase 11: screen sharing, dispatched to whichever call path is
   * currently active. SFU publishes natively via LiveKit; mesh (both 1:1
   * and group) renegotiates the existing peer connection(s) — see
   * webrtc.ts's startScreenShare/renegotiate and groupCall.ts's shared-
   * capture variant for why those are genuinely different code paths,
   * unlike raiseHand/sendReaction above.
   */
  public async startScreenShare(): Promise<void> {
    if (this.sfuManager) {
      await this.sfuManager.startScreenShare();
    } else if (this.groupManager) {
      await this.groupManager.startScreenShare();
    } else {
      await this.manager?.startScreenShare();
    }
  }

  public stopScreenShare(): void {
    if (this.sfuManager) {
      void this.sfuManager.stopScreenShare();
    } else if (this.groupManager) {
      void this.groupManager.stopScreenShare();
    } else {
      void this.manager?.stopScreenShare();
    }
  }

  /** Host action (requires host/moderator role — enforced server-side; this just sends the request). */
  public hostMuteParticipant(targetId: string, muted: boolean): void {
    this.sendSignal({ type: "host-mute-participant", targetId, muted });
  }

  /** Host action (requires host/moderator role — enforced server-side). */
  public hostRemoveParticipant(targetId: string): void {
    this.sendSignal({ type: "host-remove-participant", targetId });
  }

  /** Host action (requires host/moderator role — enforced server-side). */
  public hostLockRoom(): void {
    this.sendSignal({ type: "host-lock-room" });
  }

  /** Host action (requires host/moderator role — enforced server-side). */
  public hostUnlockRoom(): void {
    this.sendSignal({ type: "host-unlock-room" });
  }

  /**
   * Attaches a SpeakerLevelMonitor to every remote participant's audio
   * once the group call's remote streams start arriving, and emits
   * "activeSpeakerChanged" whenever the loudest participant changes.
   * Re-fires each time the remote-stream set changes (participants
   * joining/leaving) so a monitor always exists for every current stream.
   *
   * Listens on this engine's OWN "groupRemoteStreamsChanged" event rather
   * than monkey-patching `groupManager.callbacks.onRemoteStreamsChange`
   * directly (the pre-Signaling-Phase-10 approach) — both
   * startMeshCall/startSfuCall already emit that SAME event for either
   * topology, so subscribing here works uniformly for whichever manager
   * is actually active, with no topology-specific code. Attached once,
   * ever, per app session (the `attached` guard) rather than re-wrapped
   * on every joinGroupCall call — speakerMonitors/speakerLevels are
   * already correctly cleared per-participant (stopSpeakerMonitor) and
   * per-call (leaveGroupCall), so one persistent subscription is
   * sufficient and avoids accumulating nested wrappers across repeat
   * calls in the same session.
   */
  private watchForActiveSpeaker(): void {
    if (this.activeSpeakerWatcherAttached) return;
    this.activeSpeakerWatcherAttached = true;
    this.on("groupRemoteStreamsChanged", (streams: Map<string, MediaStream>) => {
      for (const [userId, stream] of streams) {
        if (this.speakerMonitors.has(userId)) continue;
        if (stream.getAudioTracks().length === 0) continue;
        const monitor = new SpeakerLevelMonitor(stream, (level) => {
          this.speakerLevels.set(userId, level);
          const loudest = findActiveSpeaker(this.speakerLevels);
          this.emit("activeSpeakerChanged", { userId: loudest });
        });
        this.speakerMonitors.set(userId, monitor);
      }
      for (const userId of [...this.speakerMonitors.keys()]) {
        if (!streams.has(userId)) this.stopSpeakerMonitor(userId);
      }
    });
  }

  private stopSpeakerMonitor(userId: string): void {
    this.speakerMonitors.get(userId)?.dispose();
    this.speakerMonitors.delete(userId);
    this.speakerLevels.delete(userId);
  }
}

export const callEngine = new CallEngine();
