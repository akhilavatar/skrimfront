import { create } from "zustand";
import { callEngine } from "../lib/e2e/calling/callEngine";
import { getChatByIdAsync } from "../lib/mock/mockChatDirectory";
import { flashToast } from "../lib/flashToast";
import { recordCall, type CallOutcome } from "../lib/calling/callLog";

export interface CallContact {
  id: string;
  name: string;
  avatar?: string | null;
  online?: boolean;
  /**
   * Real skrimchat-signaling userId ("sub"), resolved via "add contact by
   * username" (src/lib/contactResolution.ts) — NOT `id`, which is a mock
   * chatId/username string that means nothing to callEngine.call(). 1:1
   * calling requires this; see startCall's own check below for what
   * happens when it's missing (old/unresolved mock contacts).
   */
  signalingUserId?: string;
}

export interface CallState {
  isActive: boolean;
  type: "audio" | "video";
  state: "idle" | "outgoing" | "connecting" | "incoming" | "active";
  contact: CallContact | null;
  startTime: number | null;
  duration: number;
  isMuted: boolean;
  isSpeaker: boolean;
  showKeypad: boolean;
  addedContacts: CallContact[];
  isMinimized: boolean;

  // Real media, populated by the WebRTC call engine.
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;

  // Video specific state
  isCameraOff: boolean;
  isBlurEnabled: boolean;
  activeFilter: "normal" | "cool" | "neon" | "soft" | "gold" | "ocean";
  pinnedMessage: string | null;
  cameraFacing: "front" | "back";
  networkQuality: "good" | "ok" | "poor";

  // Surfaced when starting/accepting a call fails (e.g. camera/mic
  // permission denied or no device found) so the UI can tell the user why
  // the call screen closed instead of silently doing nothing.
  callError: string | null;
  /** Improvement round 5: who started this 1:1 call. */
  direction: "in" | "out";
  /** Improvement round 5 (CALL-I05): the summary card shown after a 1:1 call ends. */
  lastEndedCall: { contact: CallContact; type: "audio" | "video"; durationSec: number; outcome: CallOutcome; direction: "in" | "out"; endedAt: number } | null;
  dismissEndedCall: () => void;
  /** Improvement round 5 (CALL-I03): the speaker / earpiece / Bluetooth output chosen for this call ("" = phone default). */
  audioOutputId: string;
  audioInputId: string;
  setAudioOutput: (deviceId: string) => void;
  setAudioInput: (deviceId: string) => Promise<boolean>;
  /** Improvement round 5 (CALL-I07): smaller video to save data. */
  lowDataMode: boolean;
  setLowDataMode: (on: boolean) => void;
  /** A group chat's call that rang us and hasn't been answered or dismissed yet. */
  incomingGroupRing: { roomId: string; from: string; type: "audio" | "video"; groupName: string } | null;
  /** Set when someone answers a group ring: the chat screen for that group joins its call once it opens. */
  pendingGroupJoin: { roomId: string; type: "audio" | "video" } | null;

  // ---------------------------------------------------------------------
  // Group/mesh call state (Signaling Phase 3e) + host actions (Phase 3b)
  // + active speaker (Phase 3e). Entirely additive alongside the existing
  // 1:1 fields above — a 1:1 call never touches any of these.
  // ---------------------------------------------------------------------
  isGroupCall: boolean;
  groupRoomId: string | null;
  /** Keyed by userId. Built from groupRemoteStreams changes + participant-mute-changed/removed events — a lightweight local projection, not authoritative (the server is). */
  participants: Record<string, { userId: string; connected: boolean; muted: boolean }>;
  groupRemoteStreams: Map<string, MediaStream>;
  activeSpeakerUserId: string | null;
  /** UX-only — hides host controls for a non-host. Real authorization is enforced server-side (Phase 3b); this never gates anything security-sensitive. */
  isLocalHost: boolean;
  roomLocked: boolean;

  // ---------------------------------------------------------------------
  // Phase 11: call extras. All additive, topology-agnostic (mesh/SFU) —
  // reaction/raise-hand ride the same WS relay callEngine already holds
  // open regardless of media topology; screen-share dispatches to
  // whichever manager (mesh GroupCallManager or SfuCallManager) is
  // currently active. See callEngine.ts for the dispatch logic.
  // ---------------------------------------------------------------------
  raisedHandUserIds: Set<string>;
  /** CALL-B09: the other people's mic / camera state, by user id, as they announced it. */
  remoteMediaState: Record<string, { muted: boolean; cameraOff: boolean }>;
  myHandRaised: boolean;
  /** Ephemeral reaction bursts received during this call — pruned by age, same shape/lifetime convention as streaming's reactionBursts (src/lib/streaming/streamStore.ts). */
  reactionEvents: { id: string; userId: string; emoji: string; receivedAt: number }[];
  isScreenSharing: boolean;
  remoteScreenShareStream: MediaStream | null;
  /** Which participant `remoteScreenShareStream` belongs to (null when no one is sharing) — needed in group calls to label/attribute the share; always this.contact.id in a 1:1 call. See callEngine's "remoteScreenShareChanged" doc comment: it always emits `{userId, stream}`. */
  remoteScreenShareUserId: string | null;
  spatialAudioEnabled: boolean;

  /**
   * Phase 12 (layout/composition step): when true AND `isGroupCall` is
   * true, VideoCallScreen/AudioCallScreen bail out and render nothing —
   * ChatThreadScreen's GroupCollabCallPanel owns the call UI instead,
   * inline alongside chat, rather than the call taking over the whole
   * screen. Purely a presentation-layer flag; never affects callEngine or
   * media itself. Always false for 1:1 calls (nothing sets it true for
   * that case), so VideoCallScreen/AudioCallScreen's existing 1:1
   * behavior is completely unaffected.
   */
  collabRoomActive: boolean;
  setCollabRoomActive: (active: boolean) => void;

  toggleRaiseHand: () => void;
  sendCallReaction: (emoji: string) => void;
  clearOldReactionEvents: (olderThanMs: number) => void;
  toggleScreenShare: () => Promise<void>;
  toggleSpatialAudio: () => void;

  startGroupCall: (
    roomId: string,
    existingParticipantIds: string[],
    type: "audio" | "video",
    isLocalHost?: boolean,
    // Room-authorization fix (P1.1e, call_invites): userIds to invite to
    // this ad hoc room if this call ends up provisioning it — see
    // callEngine.ts's joinGroupCall doc comment. Defaults to [] since no
    // caller in this app currently has a real member roster to supply.
    inviteeIds?: string[],
  ) => Promise<void>;
  endGroupCall: () => void;
  registerParticipantDevice: (userId: string, deviceId: string) => void;
  hostMuteParticipant: (targetId: string, muted: boolean) => void;
  hostRemoveParticipant: (targetId: string) => void;
  hostToggleRoomLock: () => void;

  onCallEnded?: (
    duration: number,
    reason: "completed" | "missed",
    type: "audio" | "video",
  ) => void;

  startCall: (
    type: "audio" | "video",
    contact: CallContact,
    isIncoming?: boolean,
    onCallEnded?: (
      duration: number,
      reason: "completed" | "missed",
      type: "audio" | "video",
    ) => void,
  ) => void;
  acceptCall: (type?: "audio" | "video") => void;
  declineCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleSpeaker: () => void;
  toggleKeypad: () => void;
  addContact: (contact: CallContact) => void;
  setMinimized: (min: boolean) => void;
  setDuration: (dur: number) => void;
  setState: (state: CallState["state"]) => void;

  // Video actions
  toggleCamera: () => void;
  toggleBlur: () => void;
  setFilter: (filter: CallState["activeFilter"]) => void;
  setPinnedMessage: (msg: string | null) => void;
  toggleCameraFacing: () => void;
  setNetworkQuality: (quality: CallState["networkQuality"]) => void;
  clearCallError: () => void;
  /**
   * Surfaces a call-related error from OUTSIDE the normal
   * startCall/startGroupCall try/catch paths (e.g. a real-roster fetch
   * failing before startGroupCall is even called — see
   * ChatThreadScreen.tsx's onVoiceCall/onVideoCall) through the SAME
   * callError/CallErrorBanner mechanism those paths already use, so
   * there's exactly one "something about this call went wrong" surface
   * in the app rather than a second, screen-local one.
   */
  setCallError: (message: string) => void;
  answerGroupRing: () => { roomId: string; type: "audio" | "video" } | null;
  dismissGroupRing: () => void;
  takePendingGroupJoin: (roomId: string) => "audio" | "video" | null;
}

/**
 * Starting/accepting a call almost always fails for one of a handful of
 * predictable reasons (permission denied, no camera/mic, device already in
 * use, or the browser blocking media access on an insecure origin). Turn
 * those into a message the person can actually act on instead of the call
 * screen just silently closing.
 */
function describeCallError(err: any): string {
  const name = err?.name || "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera/microphone access was blocked. Please allow access in your browser settings and try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera or microphone was found on this device.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Your camera or microphone is already in use by another app.";
  }
  if (name === "SecurityError") {
    return "Camera/microphone access isn't allowed on this connection.";
  }
  if (
    typeof navigator !== "undefined" &&
    (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
  ) {
    return "This browser doesn't support video/voice calling.";
  }
  return "Couldn't connect the call. Please check your connection and try again.";
}

const LOW_DATA_KEY = "skrim_call_low_data";
function readLowData(): boolean {
  try {
    return localStorage.getItem(LOW_DATA_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Improvement round 5 (CALL-I05): keep the call in this chat's history and,
 * for a call that was answered or that I started, show the summary card.
 */
function logEndedCall(
  s: Pick<CallState, "contact" | "type" | "duration" | "direction" | "isGroupCall">,
  outcome: CallOutcome,
  showCard: boolean,
): CallState["lastEndedCall"] {
  if (!s.contact || s.isGroupCall) return null;
  const peerId = s.contact.signalingUserId || s.contact.id;
  const endedAt = Date.now();
  const durationSec = outcome === "completed" ? s.duration : 0;
  recordCall({ peerId, direction: s.direction, type: s.type, outcome, durationSec, endedAt });
  return showCard ? { contact: s.contact, type: s.type, durationSec, outcome, direction: s.direction, endedAt } : null;
}

export const useCallStore = create<CallState>((set, get) => ({
  isActive: false,
  type: "audio",
  state: "idle",
  contact: null,
  startTime: null,
  duration: 0,
  isMuted: false,
  isSpeaker: false,
  showKeypad: false,
  addedContacts: [],
  isMinimized: false,

  localStream: null,
  remoteStream: null,

  isCameraOff: false,
  isBlurEnabled: false,
  activeFilter: "normal",
  pinnedMessage: null,
  cameraFacing: "front",
  networkQuality: "good",
  callError: null,
  incomingGroupRing: null,
  pendingGroupJoin: null,
  direction: "out",
  lastEndedCall: null,
  dismissEndedCall: () => set({ lastEndedCall: null }),
  audioOutputId: "",
  audioInputId: "",
  setAudioOutput: (deviceId) => set({ audioOutputId: deviceId, isSpeaker: deviceId !== "" }),
  setAudioInput: async (deviceId) => {
    try {
      await callEngine.switchMicrophone(deviceId);
      set({ audioInputId: deviceId });
      return true;
    } catch {
      return false;
    }
  },
  lowDataMode: readLowData(),
  setLowDataMode: (on) => {
    try {
      localStorage.setItem(LOW_DATA_KEY, on ? "1" : "0");
    } catch {
      // keeps working for this call
    }
    set({ lowDataMode: on });
    void callEngine.setLowDataMode(on).catch(() => {});
  },

  isGroupCall: false,
  groupRoomId: null,
  participants: {},
  groupRemoteStreams: new Map(),
  activeSpeakerUserId: null,
  isLocalHost: false,
  roomLocked: false,

  raisedHandUserIds: new Set(),

  remoteMediaState: {},
  myHandRaised: false,
  reactionEvents: [],
  isScreenSharing: false,
  remoteScreenShareStream: null,
  remoteScreenShareUserId: null,
  spatialAudioEnabled: false,

  collabRoomActive: false,
  setCollabRoomActive: (active) => set({ collabRoomActive: active }),

  onCallEnded: undefined,

  startCall: (type, contact, isIncoming = false, onCallEnded) => {
    set({
      isActive: true,
      type,
      state: isIncoming ? "incoming" : "outgoing",
      contact,
      direction: isIncoming ? "in" : "out",
      lastEndedCall: null,
      audioOutputId: "",
      audioInputId: "",
      startTime: null,
      duration: 0,
      isMuted: false,
      isSpeaker: type === "video", // auto-speaker for video
      showKeypad: false,
      addedContacts: [],
      isMinimized: false,
      isCameraOff: false,
      isBlurEnabled: false,
      activeFilter: "normal",
      pinnedMessage: null,
      cameraFacing: "front",
      networkQuality: "good",
      onCallEnded,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
      spatialAudioEnabled: false,
    });

    if (!isIncoming) {
      if (!contact.signalingUserId) {
        // Known-limitation case, not a new bug to hide: `contact.id` here
        // is a mock chatId/username, never a real signaling userId, and
        // callEngine.call() requires the latter (see derivePairRoomId's
        // doc comment in callEngine.ts). Rather than silently dialing a
        // meaningless id (which would either no-op or, worse, ring the
        // wrong/nonexistent user), fail clearly so the UI can tell the
        // person why. Resolve this contact via "add contact by username"
        // (src/lib/contactResolution.ts) to get a real signalingUserId.
        set({
          callError:
            "Can't call this contact yet — they haven't been added by username, so this app doesn't know their real account. Add them via \"Add Contact by Username\" first.",
        });
        get().endCall();
        return;
      }
      // Kick off the real WebRTC offer in the background. If media
      // acquisition or signaling fails, fall back to ending the call so the
      // UI doesn't hang on a call that will never connect.
      callEngine.call(contact.signalingUserId, type).catch((err) => {
        set({ callError: describeCallError(err) });
        get().endCall();
      });
    }
  },

  acceptCall: (typeOverride) => {
    const type = typeOverride || get().type;
    set((s) => ({
      state: "active",
      type,
      startTime: Date.now(),
      isSpeaker: type === "video" ? true : s.isSpeaker,
    }));
    callEngine.accept(type).catch((err) => {
      set({ callError: describeCallError(err) });
      get().endCall();
    });
  },

  declineCall: () => {
    const { onCallEnded, type } = get();
    callEngine.decline();
    if (onCallEnded) onCallEnded(0, "missed", type);
    logEndedCall(get(), "declined", false);
    set({
      isActive: false,
      state: "idle",
      duration: 0,
      localStream: null,
      remoteStream: null,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
    });
  },

  endCall: () => {
    const { onCallEnded, duration, state, type, isActive, direction } = get();
    callEngine.hangup();
    if (onCallEnded)
      onCallEnded(duration, state === "active" ? "completed" : "missed", type);
    const outcome: CallOutcome = state === "active" ? "completed" : direction === "in" ? "missed" : "no-answer";
    const card = isActive ? logEndedCall(get(), outcome, true) : null;
    set({
      lastEndedCall: card,
      isActive: false,
      state: "idle",
      duration: 0,
      startTime: null,
      localStream: null,
      remoteStream: null,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
    });
  },

  toggleMute: () =>
    set((s) => {
      const next = !s.isMuted;
      callEngine.setMuted(next);
      return { isMuted: next };
    }),
  toggleSpeaker: () => set((s) => ({ isSpeaker: !s.isSpeaker })),
  toggleKeypad: () => set((s) => ({ showKeypad: !s.showKeypad })),
  addContact: (contact) =>
    set((s) => ({ addedContacts: [...s.addedContacts, contact] })),
  setMinimized: (min) => set({ isMinimized: min }),
  setDuration: (dur) => set({ duration: dur }),
  setState: (state) => set({ state }),

  toggleCamera: () =>
    set((s) => {
      const next = !s.isCameraOff;
      callEngine.setCameraOff(next);
      return { isCameraOff: next };
    }),
  toggleBlur: () => set((s) => ({ isBlurEnabled: !s.isBlurEnabled })),
  setFilter: (activeFilter) => set({ activeFilter }),
  setPinnedMessage: (pinnedMessage) => set({ pinnedMessage }),
  toggleCameraFacing: () =>
    set((s) => ({
      cameraFacing: s.cameraFacing === "front" ? "back" : "front",
    })),
  setNetworkQuality: (networkQuality) => set({ networkQuality }),
  clearCallError: () => set({ callError: null }),
  answerGroupRing: () => {
    const ring = get().incomingGroupRing;
    if (!ring) return null;
    set({ incomingGroupRing: null, pendingGroupJoin: { roomId: ring.roomId, type: ring.type } });
    return { roomId: ring.roomId, type: ring.type };
  },
  dismissGroupRing: () => set({ incomingGroupRing: null }),
  takePendingGroupJoin: (roomId) => {
    const pending = get().pendingGroupJoin;
    if (!pending || pending.roomId !== roomId) return null;
    set({ pendingGroupJoin: null });
    return pending.type;
  },
  setCallError: (message) => set({ callError: message }),

  startGroupCall: async (roomId, existingParticipantIds, type, isLocalHost = false, inviteeIds = []) => {
    set({
      isActive: true,
      isGroupCall: true,
      groupRoomId: roomId,
      type,
      state: "connecting",
      participants: Object.fromEntries(
        existingParticipantIds.map((userId) => [userId, { userId, connected: false, muted: false }]),
      ),
      groupRemoteStreams: new Map(),
      activeSpeakerUserId: null,
      isLocalHost,
      roomLocked: false,
      isMuted: false,
      isCameraOff: false,
      isMinimized: false,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
    });

    // CALL-B23: joining with invitees rings them, so make sure the mic (and
    // camera) really work first. If they don't, nobody gets rung.
    if (inviteeIds.length > 0) {
      try {
        const probe = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === "video" });
        probe.getTracks().forEach((t) => t.stop());
      } catch (err) {
        set({ callError: describeCallError(err) });
        get().endGroupCall();
        return;
      }
    }
    try {
      await callEngine.joinGroupCall(roomId, existingParticipantIds, type, inviteeIds, isLocalHost);
      set({ state: "active", startTime: Date.now() });
    } catch (err) {
      set({ callError: describeCallError(err) });
      get().endGroupCall();
    }
  },

  endGroupCall: () => {
    callEngine.leaveGroupCall();
    set({
      isActive: false,
      isGroupCall: false,
      groupRoomId: null,
      state: "idle",
      duration: 0,
      startTime: null,
      localStream: null,
      remoteStream: null,
      participants: {},
      groupRemoteStreams: new Map(),
      activeSpeakerUserId: null,
      isLocalHost: false,
      roomLocked: false,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
      collabRoomActive: false,
    });
  },

  registerParticipantDevice: (userId, deviceId) => callEngine.registerParticipantDevice(userId, deviceId),
  hostMuteParticipant: (targetId, muted) => callEngine.hostMuteParticipant(targetId, muted),
  hostRemoveParticipant: (targetId) => callEngine.hostRemoveParticipant(targetId),
  hostToggleRoomLock: () => {
    const { roomLocked } = get();
    if (roomLocked) callEngine.hostUnlockRoom();
    else callEngine.hostLockRoom();
  },

  toggleRaiseHand: () =>
    set((s) => {
      const next = !s.myHandRaised;
      callEngine.raiseHand(next);
      return { myHandRaised: next };
    }),

  sendCallReaction: (emoji) => callEngine.sendReaction(emoji),

  clearOldReactionEvents: (olderThanMs) => {
    const cutoff = Date.now() - olderThanMs;
    set((s) => ({ reactionEvents: s.reactionEvents.filter((r) => r.receivedAt >= cutoff) }));
  },

  toggleScreenShare: async () => {
    const { isScreenSharing } = get();
    try {
      if (isScreenSharing) {
        callEngine.stopScreenShare();
        set({ isScreenSharing: false });
      } else {
        await callEngine.startScreenShare();
        set({ isScreenSharing: true });
      }
    } catch (err) {
      // User cancelled the browser's screen-picker, or capture failed —
      // not a call-ending error, just don't flip the toggle.
      console.warn("Screen share toggle failed:", err);
    }
  },

  toggleSpatialAudio: () => set((s) => ({ spatialAudioEnabled: !s.spatialAudioEnabled })),
}));

// ---------------------------------------------------------------------------
// Wire the call engine's events into the store. This subscription lives at
// module scope (not inside a component) so it stays active for the whole
// app session regardless of which screens are mounted.
// ---------------------------------------------------------------------------
let engineWired = false;
function wireCallEngineOnce() {
  if (engineWired) return;
  engineWired = true;

  callEngine.on("localStream", (stream: MediaStream) => {
    useCallStore.setState({ localStream: stream });
  });

  callEngine.on("remoteStream", (stream: MediaStream) => {
    useCallStore.setState({ remoteStream: stream });
  });

  callEngine.on("callStateChange", (rtcState: string) => {
    const s = useCallStore.getState();
    if (!s.isActive) return;
    if (rtcState === "acquiring") {
      useCallStore.setState({ state: s.state === "incoming" ? "incoming" : "connecting" });
    } else if (rtcState === "connected") {
      useCallStore.setState({ state: "active", startTime: s.startTime || Date.now() });
    }
  });

  callEngine.on("connectionStateChange", (pcState: RTCPeerConnectionState) => {
    if (pcState === "connected") useCallStore.setState({ networkQuality: "good" });
    else if (pcState === "disconnected") useCallStore.setState({ networkQuality: "poor" });
    else if (pcState === "failed") useCallStore.setState({ networkQuality: "poor" });
  });

  callEngine.on("callEnded", (payload?: { reason?: string }) => {
    // The remote side hung up or declined; mirror that locally without
    // re-sending a hangup signal (callEngine already tore down the peer
    // connection at this point).
    const s = useCallStore.getState();
    if (!s.isActive) return;
    const who = s.contact?.name || "They";
    const endedNote: Record<string, string> = {
      busy: `${who} is on another call. Try again in a bit.`,
      unavailable: `${who} isn't available right now. They'll see a missed call.`,
      "no-answer": `No answer from ${who}. They'll see a missed call.`,
      missed: `Missed call from ${who}.`,
    };
    const note = payload?.reason ? endedNote[payload.reason] : undefined;
    if (note) flashToast(note);
    if (s.onCallEnded) {
      s.onCallEnded(s.duration, s.state === "active" ? "completed" : "missed", s.type);
    }
    const outcome: CallOutcome =
      s.state === "active" ? "completed"
        : s.direction === "in" ? "missed"
        : payload?.reason === "declined" ? "declined"
        : "no-answer";
    // An unanswered call that rang me needs no card: the toast and the chat row say it.
    const card = logEndedCall(s, outcome, s.state === "active" || s.direction === "out");
    useCallStore.setState({
      lastEndedCall: card,
      isActive: false,
      state: "idle",
      duration: 0,
      startTime: null,
      localStream: null,
      remoteStream: null,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
    });
  });

  callEngine.on("incomingGroupCall", async ({ roomId, from, type }: { roomId: string; from: string; type: "audio" | "video" }) => {
    const s = useCallStore.getState();
    if (s.isActive || s.incomingGroupRing) return;
    let groupName = "Your group";
    try {
      const chat = await getChatByIdAsync(roomId);
      if (chat?.displayName) groupName = chat.displayName;
    } catch {
      // Name lookup is best-effort; the ring still shows.
    }
    useCallStore.setState({ incomingGroupRing: { roomId, from, type, groupName } });
  });

  callEngine.on("incomingCall", async ({ from, type }: { from: string; type: "audio" | "video" }) => {
    const s = useCallStore.getState();
    if (s.isActive) return; // already on a call (callEngine has already told the caller we're busy)
    try {
      const chat = await getChatByIdAsync(from);
      s.startCall(
        type,
        { id: from, name: chat.displayName, avatar: chat.avatar, online: true, signalingUserId: from },
        true,
      );
    } catch (err) {
      console.error("Failed to load chat lookup for incoming call:", err);
    }
  });

  // -----------------------------------------------------------------------
  // Group-call event wiring — additive; none of this fires during a 1:1
  // call (callEngine only emits these while a group call is active via
  // joinGroupCall).
  // -----------------------------------------------------------------------

  callEngine.on("groupRemoteStreamsChanged", (streams: Map<string, MediaStream>) => {
    const s = useCallStore.getState();
    if (!s.isGroupCall) return;
    const nextParticipants = { ...s.participants };
    for (const userId of streams.keys()) {
      nextParticipants[userId] = { ...(nextParticipants[userId] ?? { userId, muted: false }), connected: true };
    }
    useCallStore.setState({ groupRemoteStreams: new Map(streams), participants: nextParticipants });
  });

  callEngine.on("groupParticipantJoined", ({ userId }: { userId: string }) => {
    const s = useCallStore.getState();
    if (!s.isGroupCall) return;
    if (s.participants[userId]) return;
    useCallStore.setState({
      participants: { ...s.participants, [userId]: { userId, connected: false, muted: false } },
    });
  });

  callEngine.on("groupParticipantLeft", ({ userId }: { userId: string }) => {
    const s = useCallStore.getState();
    if (!s.isGroupCall) return;
    const nextParticipants = { ...s.participants };
    delete nextParticipants[userId];
    const nextStreams = new Map(s.groupRemoteStreams);
    nextStreams.delete(userId);
    useCallStore.setState({
      participants: nextParticipants,
      groupRemoteStreams: nextStreams,
      activeSpeakerUserId: s.activeSpeakerUserId === userId ? null : s.activeSpeakerUserId,
    });
  });

  callEngine.on("activeSpeakerChanged", ({ userId }: { userId: string | null }) => {
    useCallStore.setState({ activeSpeakerUserId: userId });
  });

  callEngine.on(
    "participantMuteChanged",
    ({ targetId, muted }: { targetId: string; muted: boolean; changedBy: string }) => {
      const s = useCallStore.getState();
      if (!s.participants[targetId]) return;
      useCallStore.setState({
        participants: { ...s.participants, [targetId]: { ...s.participants[targetId], muted } },
      });
    },
  );

  callEngine.on("remoteMediaState", ({ userId, muted, cameraOff }: { userId: string; muted: boolean; cameraOff: boolean }) => {
    const s = useCallStore.getState();
    const participants = s.participants[userId]
      ? { ...s.participants, [userId]: { ...s.participants[userId], muted } }
      : s.participants;
    useCallStore.setState({ remoteMediaState: { ...s.remoteMediaState, [userId]: { muted, cameraOff } }, participants });
  });

  callEngine.on("hostStatus", ({ roomId, canModerate }: { roomId: string; canModerate: boolean }) => {
    if (useCallStore.getState().groupRoomId === roomId) useCallStore.setState({ isLocalHost: canModerate });
  });

  callEngine.on("selfMutedByHost", () => {
    if (!useCallStore.getState().isMuted) flashToast("The host muted you.");
    useCallStore.setState({ isMuted: true });
  });

  callEngine.on("participantRemoved", ({ targetId }: { targetId: string; removedBy: string }) => {
    const s = useCallStore.getState();
    if (!s.isGroupCall) return;
    const nextParticipants = { ...s.participants };
    delete nextParticipants[targetId];
    useCallStore.setState({ participants: nextParticipants });
  });

  callEngine.on("roomLockChanged", ({ locked }: { locked: boolean; changedBy: string }) => {
    useCallStore.setState({ roomLocked: locked });
  });

  // -----------------------------------------------------------------------
  // Phase 11 event wiring — additive. raise-hand/reaction fire over the
  // same WS relay regardless of mesh/SFU (see callEngine.ts); screen-share
  // dispatches per-topology inside callEngine but reports back through
  // this one shared event either way.
  // -----------------------------------------------------------------------

  callEngine.on("raiseHandUpdate", ({ userId, raised }: { userId: string; raised: boolean }) => {
    const s = useCallStore.getState();
    const next = new Set(s.raisedHandUserIds);
    if (raised) next.add(userId);
    else next.delete(userId);
    useCallStore.setState({ raisedHandUserIds: next });
  });

  callEngine.on("reactionReceived", ({ userId, emoji }: { userId: string; emoji: string; timestamp: string }) => {
    const s = useCallStore.getState();
    useCallStore.setState({
      reactionEvents: [
        ...s.reactionEvents,
        { id: `${Date.now()}-${emoji}-${Math.random().toString(36).slice(2, 8)}`, userId, emoji, receivedAt: Date.now() },
      ],
    });
  });

  // Bugfix (Phase 11.5): callEngine ALWAYS emits this as `{ userId, stream }`
  // (confirmed across all three call paths — 1:1, mesh, SFU — see
  // callEngine.ts's own emit sites) — this listener previously destructured
  // it as if the payload itself WAS the stream, so `remoteScreenShareStream`
  // was actually being set to that whole `{userId, stream}` object rather
  // than a real MediaStream, which would throw when handed to a <video>
  // element's `srcObject`. Also now tracks WHO is sharing (needed to
  // attribute/label a share in a group call with more than one other
  // participant).
  callEngine.on("remoteScreenShareChanged", ({ userId, stream }: { userId: string; stream: MediaStream | null }) => {
    useCallStore.setState({ remoteScreenShareStream: stream, remoteScreenShareUserId: stream ? userId : null });
  });

  // Signaling Phase 10: reuses the EXACT SAME callError/CallErrorBanner
  // mechanism startCall/startGroupCall already use for "couldn't connect"
  // reasons (permission denied, no device, etc.) — this is just another
  // reason a call couldn't proceed, not a new UI surface. If this device
  // was already mid-call when a room migrated to SFU and turned out to be
  // unsupported, the call has already been left by callEngine at this
  // point (see sfuCall.ts's onJoinBlocked handling) — this just surfaces
  // why, the same way any other call-ending error does.
  callEngine.on("sfuJoinBlocked", ({ reason }: { reason: string; wasAlreadyInCall: boolean }) => {
    const s = useCallStore.getState();
    useCallStore.setState({
      callError: reason,
      isActive: false,
      isGroupCall: false,
      groupRoomId: null,
      state: "idle",
      duration: 0,
      startTime: null,
      localStream: null,
      remoteStream: null,
      participants: {},
      groupRemoteStreams: new Map(),
      activeSpeakerUserId: null,
      isLocalHost: false,
      roomLocked: false,
      raisedHandUserIds: new Set(),
      remoteMediaState: {},
      myHandRaised: false,
      reactionEvents: [],
      isScreenSharing: false,
      remoteScreenShareStream: null,
      remoteScreenShareUserId: null,
      collabRoomActive: false,
    });
    if (s.onCallEnded) s.onCallEnded(s.duration, "missed", s.type);
  });
}

/**
 * Connects the signaling client for the given (logged-in) user id and wires
 * its events into this store. Safe to call multiple times; only the first
 * call sets up the event bridge, subsequent calls just (re)connect the
 * socket (e.g. after switching accounts).
 */
export function initCallEngine(userId: string) {
  wireCallEngineOnce();
  callEngine.connect(userId);
}
