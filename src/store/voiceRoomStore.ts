import { create } from 'zustand';
import { callEngine } from '../lib/e2e/calling/callEngine';
import { worldVoiceRoomId } from '../lib/worldVoice/worldVoiceRoomId';
import { useAuthStore } from './authStore';
import {
  startVoiceRoom as restStartVoiceRoom,
  getActiveVoiceRoom as restGetActiveVoiceRoom,
  type VoiceRoomParticipantInfo,
  joinVoiceRoom as restJoinVoiceRoom,
  leaveVoiceRoom as restLeaveVoiceRoom,
  endVoiceRoom as restEndVoiceRoom,
  WorldVoiceApiError,
  type VoiceSessionRow,
  type VoiceParticipantRole as RestVoiceParticipantRole,
  type WorldVoiceRoomFormat,
} from '../lib/worldVoiceApi';

/**
 * Maps main-app's 6 RoomCreationSheet room types onto the real backend's
 * 3-value `roomFormat` enum (campfire/roundtable/stage — see
 * worldVoiceSchemas.ts). This field is purely cosmetic metadata on the
 * server (confirmed in worldVoiceService.ts's own FORMAT INTERPRETATION
 * doc comment: every non-host joiner defaults to listener regardless of
 * format), so the 3 extra client-side vibes (lounge/debate/studio) map to
 * the closest cosmetic match rather than needing a schema change.
 */
function mapRoomTypeToServerFormat(roomType?: string): WorldVoiceRoomFormat {
  switch (roomType) {
    case 'roundtable':
    case 'debate':
      return 'roundtable';
    case 'stage':
    case 'studio':
      return 'stage';
    case 'campfire':
    case 'lounge':
    default:
      return 'campfire';
  }
}

export interface Speaker {
  id: string;
  name: string;
  initial: string;
  role: 'host' | 'speaker';
  muted: boolean;
  speaking: boolean;
  isSpotlight?: boolean;
  isPaid?: boolean;
}

export interface Listener {
  id: string;
  name?: string;
  initial: string;
  handRaised?: boolean;
  isPaid?: boolean;
}

export interface UserRoomState {
  role: 'listener' | 'speaker' | 'host';
  micEnabled: boolean;
  handRaised: boolean;
  volume: number;
  speakerVolumes: Record<string, number>;
  isPaid?: boolean;
  /**
   * Phase 16 (worlds voice rooms): true if this account is a world
   * owner/admin (main-app's `useWorldMembership().level === 'admin'`),
   * INDEPENDENT of `role` — such a user can see/use moderation controls
   * even when they are NOT this session's host, matching
   * authorizationService.ts's `isHostOrModerator` owner/admin override
   * (decision #1). Never set true for a non-World room (Orbit) — there is
   * no "world" for those, so nothing ever calls setIsWorldAdmin for them.
   */
  isWorldAdmin?: boolean;
}

export interface VoiceRoomData {
  id: string;
  title: string;
  community: string;
  atmosphere: string;
  startedAt: number;
  isLive: boolean;
  isLocked: boolean;
  speakers: Speaker[];
  listeners: Listener[];
  totalListeners: number;
  isPaidWorld?: boolean;
  roomType?: string;
  roomEmoji?: string;
  /** Id of the World this room belongs to, when applicable (e.g. worlds' voice rooms). Absent for non-World rooms like Orbit. */
  worldId?: string;
  /**
   * Phase 16: best-effort known host userId — NOT authoritative (see
   * connectWorldVoiceRoom's doc comment: there is no broadcast that tells
   * a joiner who a PRE-EXISTING room's host is). Set optimistically for
   * our own claim, and updated on every real "voice-room-host-transferred"
   * event. Absent/undefined for Orbit rooms and for a world room whose
   * host was never learned this session.
   */
  hostUserId?: string;
  /**
   * Real World Voice Rooms REST layer (worldVoiceApi.ts) — the
   * `world_voice_sessions.id` (a UUID) this device's connection is
   * registered against, distinct from `id` above (the deterministic
   * `world-voice:{worldId}` roomId the WS/LiveKit machinery uses
   * internally). Needed to address leave/end/mute/promote REST calls at
   * the right session. Absent for Orbit rooms, and absent if the REST
   * discovery/start/join call failed for some reason before the WS
   * connect proceeded (see connectWorldVoiceRoom's own comments) — every
   * REST action below is a no-op (or falls back to the pre-existing
   * WS-only behavior) when this is missing, never a hard failure.
   */
  sessionId?: string;
}

interface SessionStats {
  peakListeners: number;
  peakSpeakers: number;
  reactionsCount: number;
}

interface VoiceRoomStore {
  activeRoom: VoiceRoomData | null;
  status: 'idle' | 'pre-entry' | 'active' | 'minimized' | 'ending' | 'summary' | 'starting';
  userState: UserRoomState;
  shouldStartNewRoom: boolean;
  setShouldStartNewRoom: (val: boolean) => void;
  setActiveRoom: (room: VoiceRoomData | null, status?: 'pre-entry' | 'active' | 'minimized' | 'ending' | 'summary' | 'starting') => void;
  setStatus: (status: 'idle' | 'pre-entry' | 'active' | 'minimized' | 'ending' | 'summary' | 'starting') => void;
  setUserState: (update: Partial<UserRoomState>) => void;
  leaveRoom: () => void;
  updateSpeaker: (speakerId: string, updates: Partial<Speaker>) => void;
  updateRoomInfo: (updates: Partial<VoiceRoomData>) => void;
  addListener: (listener: Listener) => void;
  approveHand: (listenerId: string) => void;
  demoteSpeaker: (speakerId: string) => void;

  // -------------------------------------------------------------------
  // Phase 16 (worlds voice rooms) — real, signaling-backed actions. Every
  // action above this line is UNCHANGED and still drives OrbitScreen.tsx's
  // fully-mock voice rooms exactly as before (see CLAUDE.md's Orbit
  // section — deliberately out of scope for this pass). Every action
  // below is gated on `activeRoom.worldId` being present, since that's
  // the one field that distinguishes a real World voice room from an
  // Orbit one.
  // -------------------------------------------------------------------
  connectError: string | null;
  isConnecting: boolean;
  sessionStats: SessionStats;
  /**
   * Real cross-device discovery (worldVoiceApi.ts's GET .../voice-rooms/
   * active) — closes Phase 16's own documented gap that `isLive` could
   * only ever reflect THIS device's own connection. Keyed by worldId so a
   * stale fetch for a world the user has since navigated away from is
   * never mistakenly shown. `session: null` legitimately means "no active
   * room for this world" (not an error) — a fetch error clears this to
   * `null` entirely rather than showing stale data.
   */
  remoteSession: { worldId: string; session: VoiceSessionRow | null; participantCount: number; myRole: RestVoiceParticipantRole | null } | null;
  refreshActiveVoiceRoom: (worldId: string) => Promise<void>;
  clearConnectError: () => void;
  /**
   * Fires the real leave (prompt server-side teardown, same as
   * leaveRoom's real branch) WITHOUT touching `status` — lets the
   * "End Room" button's existing local fire-dying animation
   * (MainRoom's `isEnding` effect, 'ending' -> 'summary' after 2s) keep
   * playing while the real disconnect happens promptly underneath it,
   * instead of either blocking the animation on the network round trip
   * or leaving the real connection dangling for its 2s duration.
   * No-op if no real session is active (Orbit, or not yet connected).
   */
  beginRealTeardown: () => void;
  /**
   * Real "force end for everyone" — worldVoiceApi.ts's POST
   * .../voice-rooms/:sessionId/end. Host (or world owner/admin) only,
   * server-enforced. Closes the gap `beginRealTeardown`'s own doc comment
   * documents: previously "End Room" only really ended the session if the
   * ender happened to be the room's last participant; every other
   * participant just saw them leave. Falls back to the pre-existing
   * local-only teardown if no real sessionId is known (e.g. a room
   * connected before this REST layer existed) rather than failing outright.
   */
  endRoomForEveryone: () => Promise<void>;
  setIsWorldAdmin: (isAdmin: boolean) => void;
  /** Builds a real (not mock-seeded) room shell and shows the pre-entry preview — no network call yet. */
  previewJoinWorldRoom: (worldId: string, meta: { title: string; community: string; atmosphere: string; isPaidWorld?: boolean }) => void;
  /** Builds a real room shell and shows the RoomCreationSheet — no network call yet. */
  previewStartWorldRoom: (worldId: string, meta: { title: string; community: string; atmosphere: string; isPaidWorld?: boolean }) => void;
  /** The real join — auto-provisions on first authorized member (world_members-gated), optionally claims host. */
  connectWorldVoiceRoom: (
    worldId: string,
    opts: { claimHost: boolean; title?: string; roomType?: string; roomEmoji?: string },
  ) => Promise<void>;
  raiseHandReal: () => void;
  lowerHandReal: () => void;
  approveSpeakerReal: (targetId: string) => void;
  demoteSpeakerReal: (targetId: string) => void;
  transferHostReal: (targetId: string) => void;
  toggleLockReal: () => void;
  muteParticipantReal: (targetId: string, muted: boolean) => void;
  removeParticipantReal: (targetId: string) => void;
}

export const MOCK_VOICE_ROOM: VoiceRoomData = {
  id: "vr_001",
  title: "Evening Gaming Session",
  community: "SkrimGamers",
  atmosphere: "nebula",
  startedAt: Date.now() - (42 * 60 * 1000),
  isLive: true,
  isLocked: false,
  isPaidWorld: true,
  roomType: "roundtable",
  roomEmoji: "🎙️",
  speakers: [
    {
      id: "s1",
      name: "Rahul",
      initial: "R",
      role: "host",
      muted: false,
      speaking: false,
      isPaid: true
    },
    {
      id: "s2",
      name: "Priya",
      initial: "P",
      role: "speaker",
      muted: false,
      speaking: false,
      isPaid: true
    },
    {
      id: "s3",
      name: "Arjun",
      initial: "A",
      role: "speaker",
      muted: true,
      speaking: false,
      isPaid: false
    }
  ],
  listeners: [
    {id:"l1", name: "Kavya", initial:"K", handRaised: true, isPaid: true},
    {id:"l2", name: "Mohan", initial:"M", handRaised: true},
    {id:"l2b", name: "Rohit", initial:"R", handRaised: true},
    {id:"l3", name:"Suresh", initial:"S"},
    {id:"l4", name:"Tarun", initial:"T", isPaid: true},
    {id:"l5", initial:"V"},
    {id:"l6", initial:"B"},
    {id:"l7", initial:"C"},
    {id:"l8", initial:"Z"},
    {id:"l9", initial:"J"},
    {id:"l10", initial:"L"},
    {id:"l11", initial:"Q"},
  ],
  totalListeners: 12,
};

const DEFAULT_SESSION_STATS: SessionStats = { peakListeners: 0, peakSpeakers: 0, reactionsCount: 0 };

/** Same fallback chain used throughout this app for the real signaling-scoped identity (deviceRegistration.ts's detectDeviceMetadata, ChatThreadScreen.tsx's self-sync userId) — never the separate main-backend database id some other screens read. Exported so VoiceRoom.tsx can tell "is this row me" for a real World room's participant list without duplicating the fallback chain. */
export function myRealUserId(): string {
  const user = useAuthStore.getState().user as any;
  return user?.id || user?.username || "me";
}

/** Phase 16 placeholder display metadata for a real userId this device has no other way to resolve to a name — mirrors groupChatMembership.ts's `resolveGroupSenderDisplay`'s established "Member #<last 6 chars>" convention for an unresolved real member, rather than inventing a fake name. */
// Medium round 7 (WLD-B25): real names for people in the room, filled from
// the active-room lookup. The "Member #…" label is only a last resort.
const knownNames = new Map<string, string>();
function rememberParticipants(list: VoiceRoomParticipantInfo[]): void {
  for (const p of list) {
    const name = p.displayName || p.username;
    if (name) knownNames.set(p.userId, name);
  }
}
function displayFor(userId: string): { name: string; initial: string } {
  const known = knownNames.get(userId);
  if (known) return { name: known, initial: (known.trim()[0] || "?").toUpperCase() };
  const short = userId.slice(-6) || userId;
  return { name: `Member #${short}`, initial: (short[0] || "?").toUpperCase() };
}

/** True only while a REAL (Phase 16) signaling-backed session is active — distinguishes a World room from an Orbit one more precisely than `activeRoom?.worldId` alone (e.g. once a real session has ended, activeRoom may still be populated for the summary screen). */
let realSessionActive = false;
let currentWorldId: string | null = null;
let currentRole: 'host' | 'speaker' | 'listener' = 'listener';

function moveParticipant(state: VoiceRoomStore, userId: string, toRole: 'host' | 'speaker' | 'listener'): Partial<VoiceRoomStore> {
  const room = state.activeRoom;
  if (!room) return {};
  const { name, initial } = displayFor(userId);
  const existingSpeaker = room.speakers.find((s) => s.id === userId);
  const existingListener = room.listeners.find((l) => l.id === userId);
  const wasPaid = existingSpeaker?.isPaid ?? existingListener?.isPaid;

  const speakersWithout = room.speakers.filter((s) => s.id !== userId);
  const listenersWithout = room.listeners.filter((l) => l.id !== userId);

  if (toRole === 'listener') {
    return {
      activeRoom: {
        ...room,
        speakers: speakersWithout,
        listeners: [...listenersWithout, { id: userId, name, initial, handRaised: false, isPaid: wasPaid }],
        totalListeners: listenersWithout.length + 1,
      },
    };
  }

  const speaker: Speaker = {
    id: userId,
    name: userId === currentSelfId() ? "You" : name,
    initial: userId === currentSelfId() ? "Y" : initial,
    role: toRole,
    muted: existingSpeaker?.muted ?? true,
    speaking: false,
    isPaid: wasPaid,
  };
  return {
    activeRoom: {
      ...room,
      speakers: [...speakersWithout, speaker],
      listeners: listenersWithout,
      totalListeners: listenersWithout.length,
      hostUserId: toRole === 'host' ? userId : room.hostUserId,
    },
  };
}

function currentSelfId(): string {
  return myRealUserId();
}

export const useVoiceRoomStore = create<VoiceRoomStore>((set, get) => ({
  activeRoom: null,
  status: 'idle',
  userState: {
    role: 'host', // Mocking as host for testing
    micEnabled: true,
    handRaised: false,
    volume: 75,
    speakerVolumes: {
      s1: 80,
      s2: 90,
      s3: 40
    }
  },
  shouldStartNewRoom: false,
  connectError: null,
  isConnecting: false,
  sessionStats: { ...DEFAULT_SESSION_STATS },
  remoteSession: null,
  refreshActiveVoiceRoom: async (worldId) => {
    try {
      const result = await restGetActiveVoiceRoom(worldId);
      rememberParticipants(result.participants);
      set({ remoteSession: { worldId, session: result.session, participantCount: result.participantCount, myRole: result.myRole } });
    } catch {
      // Best-effort background discovery — a failed fetch (network,
      // not-yet-a-member, rate-limited) just clears any stale reading
      // rather than surfacing an error toast for a passive poll.
      set((state) => (state.remoteSession?.worldId === worldId ? { remoteSession: null } : state));
    }
  },
  setShouldStartNewRoom: (val) => set({ shouldStartNewRoom: val }),
  setActiveRoom: (room, status = 'pre-entry') => set({ activeRoom: room, status }),
  setStatus: (status) => set({ status }),
  setUserState: (update) => set((state) => ({ userState: { ...state.userState, ...update } })),
  leaveRoom: () => {
    const room = get().activeRoom;
    if (room?.worldId && realSessionActive) {
      // Real REST leave bookkeeping (worldVoiceApi.ts) — best-effort,
      // fire-and-forget: keeps the REST layer's own Postgres room-
      // membership/session state (and therefore other members'
      // getActiveVoiceRoom participant counts) accurate. The actual,
      // load-bearing teardown is still the existing WS "leave" below —
      // this call must never block or fail that.
      if (room.sessionId) {
        void restLeaveVoiceRoom(room.sessionId).catch(() => {});
      }
      // Phase 16 real teardown — see callEngine.ts's leaveWorldVoiceRoom
      // doc comment: sends an explicit "leave" (prompt server-side
      // teardown if we're the last member) rather than relying on this
      // room's Redis TTL or this socket eventually closing.
      callEngine.leaveWorldVoiceRoom();
      realSessionActive = false;
      currentWorldId = null;
      // activeRoom/sessionStats stay populated — RoomSummary (status
      // 'summary') reads them for the real duration/stats display; the
      // user's own "Back to World" tap is what finally clears activeRoom.
      set({ status: 'summary' });
      return;
    }
    // Orbit / non-World / never-actually-connected fallback — exact
    // pre-existing behavior, unchanged.
    set({
      activeRoom: null,
      status: 'idle',
      userState: {
        role: 'host',
        micEnabled: true,
        handRaised: false,
        volume: 75,
        speakerVolumes: {}
      }
    });
  },
  updateSpeaker: (speakerId, updates) => set((state) => {
    if (!state.activeRoom) return state;
    return {
      activeRoom: {
        ...state.activeRoom,
        speakers: state.activeRoom.speakers.map(s => s.id === speakerId ? { ...s, ...updates } : s)
      }
    };
  }),
  updateRoomInfo: (updates) => set((state) => {
    if (!state.activeRoom) return state;
    return { activeRoom: { ...state.activeRoom, ...updates } };
  }),
  addListener: (listener) => set((state) => {
    if (!state.activeRoom) return state;
    return {
      activeRoom: {
        ...state.activeRoom,
        listeners: [...state.activeRoom.listeners, listener],
        totalListeners: state.activeRoom.totalListeners + 1
      }
    };
  }),
  approveHand: (listenerId) => set((state) => {
    if (!state.activeRoom) return state;
    const listener = state.activeRoom.listeners.find(l => l.id === listenerId);
    if (!listener) return state;
    const newSpeaker: Speaker = {
      id: listener.id,
      name: listener.name || `User ${listener.initial}`,
      initial: listener.initial,
      role: 'speaker',
      muted: false,
      speaking: false
    };
    return {
      activeRoom: {
        ...state.activeRoom,
        listeners: state.activeRoom.listeners.filter(l => l.id !== listenerId),
        totalListeners: state.activeRoom.totalListeners - 1,
        speakers: [...state.activeRoom.speakers, newSpeaker]
      }
    };
  }),
  demoteSpeaker: (speakerId) => set((state) => {
    if (!state.activeRoom) return state;
    const speaker = state.activeRoom.speakers.find(s => s.id === speakerId);
    if (!speaker) return state;
    const newListener: Listener = {
      id: speaker.id,
      initial: speaker.initial,
      handRaised: false
    };
    return {
      activeRoom: {
        ...state.activeRoom,
        speakers: state.activeRoom.speakers.filter(s => s.id !== speakerId),
        listeners: [...state.activeRoom.listeners, newListener],
        totalListeners: state.activeRoom.totalListeners + 1
      }
    };
  }),

  // ---------------------------------------------------------------------
  // Phase 16 real actions
  // ---------------------------------------------------------------------
  clearConnectError: () => set({ connectError: null }),
  setIsWorldAdmin: (isAdmin) => set((state) => ({ userState: { ...state.userState, isWorldAdmin: isAdmin } })),
  beginRealTeardown: () => {
    if (get().activeRoom?.worldId && realSessionActive) {
      callEngine.leaveWorldVoiceRoom();
      realSessionActive = false;
      currentWorldId = null;
    }
  },

  endRoomForEveryone: async () => {
    const room = get().activeRoom;
    if (!room?.worldId || !realSessionActive) return;
    if (room.sessionId) {
      try {
        await restEndVoiceRoom(room.sessionId);
      } catch (err: any) {
        // Surface the failure (e.g. server disagrees we're still host —
        // a real, meaningful rejection) but still tear down THIS device's
        // own connection below regardless, matching "Leave Quietly"'s own
        // guarantee that the local Leave/End button always actually
        // disconnects this device.
        set({ connectError: err instanceof WorldVoiceApiError ? err.message : "Couldn't end the room for everyone, but you've left." });
      }
    }
    callEngine.leaveWorldVoiceRoom();
    realSessionActive = false;
    currentWorldId = null;
  },

  previewJoinWorldRoom: (worldId, meta) => {
    set({
      connectError: null,
      activeRoom: {
        id: worldVoiceRoomId(worldId),
        title: meta.title,
        community: meta.community,
        atmosphere: meta.atmosphere,
        startedAt: Date.now(),
        isLive: true,
        isLocked: false,
        isPaidWorld: meta.isPaidWorld,
        speakers: [],
        listeners: [],
        totalListeners: 0,
        worldId,
      },
      status: 'pre-entry',
      userState: { role: 'listener', micEnabled: false, handRaised: false, volume: 75, speakerVolumes: {} },
    });
  },

  previewStartWorldRoom: (worldId, meta) => {
    set({
      connectError: null,
      activeRoom: {
        id: worldVoiceRoomId(worldId),
        title: meta.title,
        community: meta.community,
        atmosphere: meta.atmosphere,
        startedAt: Date.now(),
        isLive: true,
        isLocked: false,
        isPaidWorld: meta.isPaidWorld,
        speakers: [],
        listeners: [],
        totalListeners: 0,
        worldId,
      },
      status: 'starting',
      userState: { role: 'host', micEnabled: true, handRaised: false, volume: 75, speakerVolumes: {} },
    });
  },

  connectWorldVoiceRoom: async (worldId, opts) => {
    const role: 'host' | 'speaker' | 'listener' = opts.claimHost ? 'host' : 'listener';
    set({ isConnecting: true, connectError: null });

    // Real REST session start/discovery (worldVoiceApi.ts) BEFORE the
    // actual WS+LiveKit connect below — registers/finds the real,
    // persisted world_voice_sessions row and surfaces real, specific
    // authorization errors (not a world member / room locked / LiveKit
    // not configured in this environment) up front, rather than only
    // learning about them from a generic WS join failure. The actual
    // audio connection is still made via the existing, already-working
    // callEngine.joinWorldVoiceRoom call below — see worldVoiceApi.ts's
    // module doc comment for why this REST call's own token isn't used
    // directly.
    let sessionId: string | undefined;
    let liveParticipants: VoiceRoomParticipantInfo[] = [];
    try {
      if (opts.claimHost) {
        const started = await restStartVoiceRoom(worldId, mapRoomTypeToServerFormat(opts.roomType), opts.title);
        sessionId = started.session.id;
      } else {
        const active = await restGetActiveVoiceRoom(worldId);
        liveParticipants = active.participants;
        rememberParticipants(active.participants);
        if (active.session) {
          const joined = await restJoinVoiceRoom(active.session.id);
          sessionId = active.session.id;
          void joined; // token/mediaServerEndpoint intentionally unused — see module doc comment
        }
        // No active REST session found: fall through and let the
        // existing WS join attempt proceed anyway (never block a
        // previously-working join path on this discovery layer alone —
        // see this store's own module comments).
      }
    } catch (err: any) {
      if (err instanceof WorldVoiceApiError && (err.code === 'forbidden' || err.code === 'conflict' || err.code === 'unavailable')) {
        // A real, meaningful rejection (not a world member / room locked
        // / voice rooms not configured here) — block before attempting
        // the WS connect, since it would very likely fail for the exact
        // same underlying reason anyway.
        set({ isConnecting: false, connectError: err.message });
        return;
      }
      // Network/unknown/not_found — don't block a real-time path that
      // might still work on a transient REST hiccup; proceed to the
      // existing WS join below without a sessionId.
    }

    try {
      const result = await callEngine.joinWorldVoiceRoom(worldId, role, opts.claimHost);
      if (!result) {
        set({ isConnecting: false, connectError: "Couldn't reach this voice room — check your connection and try again." });
        return;
      }

      realSessionActive = true;
      currentWorldId = worldId;
      currentRole = role;
      wireVoiceRoomEngineOnce();

      const myId = myRealUserId();
      // Someone who joins late sees the host and speakers on stage, not
      // everyone as a listener (Medium round 7, WLD-B25).
      const roleOf = new Map(liveParticipants.map((p) => [p.userId, p.role]));
      const others = result.members.filter((id) => id !== myId);
      const initialStage: Speaker[] = others
        .filter((id) => roleOf.get(id) === 'host' || roleOf.get(id) === 'speaker')
        .map((id) => ({ id, ...displayFor(id), role: roleOf.get(id) as 'host' | 'speaker', muted: true, speaking: false }));
      const initialListeners: Listener[] = others
        .filter((id) => !initialStage.some((sp) => sp.id === id))
        .map((id) => ({ id, ...displayFor(id), handRaised: false }));
      const hostFromRoster = initialStage.find((sp) => sp.role === 'host')?.id;

      set((state) => {
        const base = state.activeRoom ?? {
          id: worldVoiceRoomId(worldId),
          title: opts.title || 'Voice Room',
          community: '',
          atmosphere: 'nebula',
          startedAt: Date.now(),
          isLive: true,
          isLocked: false,
          speakers: [],
          listeners: [],
          totalListeners: 0,
          worldId,
        };
        const mySpeaker: Speaker | null =
          role === 'listener'
            ? null
            : { id: myId, name: 'You', initial: 'Y', role, muted: true, speaking: false };

        return {
          isConnecting: false,
          status: 'active',
          activeRoom: {
            ...base,
            title: opts.title || base.title,
            roomType: opts.roomType ?? base.roomType,
            roomEmoji: opts.roomEmoji ?? base.roomEmoji,
            startedAt: Date.now(),
            speakers: mySpeaker ? [mySpeaker, ...initialStage] : initialStage,
            listeners: initialListeners,
            totalListeners: initialListeners.length,
            worldId,
            hostUserId: opts.claimHost ? myId : hostFromRoster ?? base.hostUserId,
            sessionId: sessionId ?? base.sessionId,
          },
          userState: {
            ...state.userState,
            role,
            micEnabled: role !== 'listener',
            handRaised: false,
          },
          sessionStats: { ...DEFAULT_SESSION_STATS, peakListeners: initialListeners.length, peakSpeakers: initialStage.length + (mySpeaker ? 1 : 0) },
        };
      });
    } catch (err: any) {
      set({ isConnecting: false, connectError: err?.message || "Couldn't join this voice room." });
    }
  },

  raiseHandReal: () => {
    callEngine.raiseHand(true);
    set((state) => ({ userState: { ...state.userState, handRaised: true } }));
  },
  lowerHandReal: () => {
    callEngine.raiseHand(false);
    set((state) => ({ userState: { ...state.userState, handRaised: false } }));
  },
  approveSpeakerReal: (targetId) => callEngine.voiceRoomApproveSpeaker(targetId),
  demoteSpeakerReal: (targetId) => callEngine.voiceRoomDemoteSpeaker(targetId),
  transferHostReal: (targetId) => callEngine.voiceRoomTransferHost(targetId),
  toggleLockReal: () => {
    const locked = get().activeRoom?.isLocked ?? false;
    if (locked) callEngine.hostUnlockRoom();
    else callEngine.hostLockRoom();
  },
  muteParticipantReal: (targetId, muted) => callEngine.hostMuteParticipant(targetId, muted),
  removeParticipantReal: (targetId) => callEngine.hostRemoveParticipant(targetId),
}));

// ---------------------------------------------------------------------
// Wire the call engine's world-voice-relevant events into this store.
// Lives at module scope (not inside a component), same convention as
// callStore.ts's wireCallEngineOnce — stays active for the app session.
// Every handler bails out via `realSessionActive` when no real Phase 16
// session is active, so an Orbit room (or no room at all) is completely
// unaffected by any of this.
// ---------------------------------------------------------------------
// Medium round 7 (WLD-B25): when someone new joins, look their name up once
// (batched) and swap out the "Member #…" placeholder.
let nameRefreshTimer: ReturnType<typeof setTimeout> | null = null;
function refreshNamesSoon(): void {
  if (nameRefreshTimer || !currentWorldId) return;
  const worldId = currentWorldId;
  nameRefreshTimer = setTimeout(async () => {
    nameRefreshTimer = null;
    try {
      const active = await restGetActiveVoiceRoom(worldId);
      rememberParticipants(active.participants);
    } catch {
      return;
    }
    useVoiceRoomStore.setState((state) => {
      const room = state.activeRoom;
      if (!room || room.worldId !== worldId) return state;
      const myId = myRealUserId();
      const rename = <T extends { id: string; name?: string; initial: string }>(p: T): T =>
        p.id === myId || !knownNames.has(p.id) ? p : { ...p, ...displayFor(p.id) };
      return { activeRoom: { ...room, speakers: room.speakers.map(rename), listeners: room.listeners.map(rename) } };
    });
  }, 1500);
}

let engineWired = false;
function wireVoiceRoomEngineOnce() {
  if (engineWired) return;
  engineWired = true;

  callEngine.on('groupParticipantJoined', ({ userId }: { userId: string }) => {
    if (!realSessionActive) return;
    const myId = myRealUserId();
    if (userId === myId) return;
    useVoiceRoomStore.setState((state) => {
      if (!state.activeRoom) return state;
      if (state.activeRoom.speakers.some((s) => s.id === userId) || state.activeRoom.listeners.some((l) => l.id === userId)) {
        return state; // already tracked (e.g. seeded from the initial roster)
      }
      if (!knownNames.has(userId)) refreshNamesSoon();
      const listeners = [...state.activeRoom.listeners, { id: userId, ...displayFor(userId), handRaised: false }];
      return {
        activeRoom: { ...state.activeRoom, listeners, totalListeners: listeners.length },
        sessionStats: { ...state.sessionStats, peakListeners: Math.max(state.sessionStats.peakListeners, listeners.length) },
      };
    });
  });

  callEngine.on('groupParticipantLeft', ({ userId }: { userId: string }) => {
    if (!realSessionActive) return;
    useVoiceRoomStore.setState((state) => {
      if (!state.activeRoom) return state;
      const speakers = state.activeRoom.speakers.filter((s) => s.id !== userId);
      const listeners = state.activeRoom.listeners.filter((l) => l.id !== userId);
      return { activeRoom: { ...state.activeRoom, speakers, listeners, totalListeners: listeners.length } };
    });
  });

  callEngine.on('voiceRoomParticipantPermissionsChanged', ({ userId, canPublish }: { userId: string; canPublish: boolean }) => {
    if (!realSessionActive) return;
    const myId = myRealUserId();
    if (userId === myId) return; // our own role/mic state is driven by connectWorldVoiceRoom/reconnect directly, not this
    useVoiceRoomStore.setState((state) => {
      if (!state.activeRoom) return state;
      const isHost = state.activeRoom.hostUserId === userId;
      const patch = moveParticipant(
        state as VoiceRoomStore,
        userId,
        canPublish ? (isHost ? 'host' : 'speaker') : 'listener',
      );
      const nextRoom = (patch.activeRoom as VoiceRoomData) ?? state.activeRoom;
      return {
        ...patch,
        sessionStats: {
          ...state.sessionStats,
          peakListeners: Math.max(state.sessionStats.peakListeners, nextRoom.listeners.length),
          peakSpeakers: Math.max(state.sessionStats.peakSpeakers, nextRoom.speakers.length),
        },
      };
    });
  });

  callEngine.on('raiseHandUpdate', ({ userId, raised }: { userId: string; raised: boolean }) => {
    if (!realSessionActive) return;
    const myId = myRealUserId();
    if (userId === myId) return; // our own handRaised is set directly by raiseHandReal/lowerHandReal
    useVoiceRoomStore.setState((state) => {
      if (!state.activeRoom) return state;
      return {
        activeRoom: {
          ...state.activeRoom,
          listeners: state.activeRoom.listeners.map((l) => (l.id === userId ? { ...l, handRaised: raised } : l)),
        },
      };
    });
  });

  callEngine.on('participantMuteChanged', ({ targetId, muted }: { targetId: string; muted: boolean }) => {
    if (!realSessionActive) return;
    const myId = myRealUserId();
    if (targetId === myId) {
      useVoiceRoomStore.setState((state) => ({ userState: { ...state.userState, micEnabled: !muted } }));
    }
    useVoiceRoomStore.getState().updateSpeaker(targetId, { muted });
  });

  callEngine.on('participantRemoved', ({ targetId }: { targetId: string }) => {
    if (!realSessionActive) return;
    const myId = myRealUserId();
    if (targetId === myId) {
      // Defensive only — confirmed by a live verification test against the
      // real running server that this branch does NOT actually fire in
      // practice: server.ts's handleHostRemoveParticipant force-disconnects
      // the target's own socket BEFORE broadcasting "participant-removed"
      // (removeRoomMember -> disconnectAllConnectionsForUser ->
      // broadcastToRoom, in that exact order), so the removed participant's
      // own client never receives this message about itself — only OTHER
      // remaining room members do. The REAL signal a kicked participant's
      // own client gets is its signaling WS closing — see the
      // "disconnectedFromSignaling" handler below, which is what actually
      // handles this case. Kept here only in case a future server change
      // ever reorders those two calls.
      realSessionActive = false;
      currentWorldId = null;
      useVoiceRoomStore.setState({ status: 'summary' });
      return;
    }
    useVoiceRoomStore.setState((state) => {
      if (!state.activeRoom) return state;
      const speakers = state.activeRoom.speakers.filter((s) => s.id !== targetId);
      const listeners = state.activeRoom.listeners.filter((l) => l.id !== targetId);
      return { activeRoom: { ...state.activeRoom, speakers, listeners, totalListeners: listeners.length } };
    });
  });

  // Fix (found via a live verification test against the real signaling
  // server, not assumed): a kicked participant's OWN client never receives
  // "participant-removed" targeting itself (see that handler's doc comment
  // above) — the server force-closes their socket first. This is the REAL
  // signal such a client gets. It's also the only signal for an ordinary
  // network blip. Either way, a real Phase 16 session left with a stale
  // sfuManager/groupManager while a fresh socket silently reconnects to the
  // unrelated global room underneath it (callEngine.ts's own auto-reconnect,
  // Phase 3e) would leak the LiveKit connection — this is what actually
  // tears it down.
  callEngine.on('disconnectedFromSignaling', () => {
    if (!realSessionActive) return;
    realSessionActive = false;
    currentWorldId = null;
    callEngine.leaveWorldVoiceRoom(); // ends the real SFU/mesh connection; the "leave" send itself is a safe no-op (socket already closed)
    useVoiceRoomStore.setState({ status: 'summary' });
  });

  callEngine.on('roomLockChanged', ({ locked }: { locked: boolean }) => {
    if (!realSessionActive) return;
    useVoiceRoomStore.getState().updateRoomInfo({ isLocked: locked });
  });

  callEngine.on('activeSpeakerChanged', ({ userId }: { userId: string | null }) => {
    if (!realSessionActive) return;
    useVoiceRoomStore.setState((state) => {
      if (!state.activeRoom) return state;
      return {
        activeRoom: {
          ...state.activeRoom,
          speakers: state.activeRoom.speakers.map((s) => ({ ...s, speaking: s.id === userId })),
        },
      };
    });
  });

  callEngine.on('reactionReceived', () => {
    if (!realSessionActive) return;
    useVoiceRoomStore.setState((state) => ({ sessionStats: { ...state.sessionStats, reactionsCount: state.sessionStats.reactionsCount + 1 } }));
  });

  callEngine.on('unhandledMessage', (data: any) => {
    if (!realSessionActive) return;
    const myId = myRealUserId();

    if (data?.type === 'voice-room-speaker-approved') {
      const targetId: string = data.targetId;
      useVoiceRoomStore.setState((state) => {
        if (!state.activeRoom) return state;
        const patch = moveParticipant(state as VoiceRoomStore, targetId, 'speaker');
        return patch;
      });
      if (targetId === myId) {
        // Own promotion — see callEngine.ts's reconnectWorldVoiceRoom doc
        // comment (mediaServerAdapter.ts's mintToken limitation: an
        // already-open LiveKit connection never retroactively gains
        // publish permission). Auto-trigger the reconnect rather than
        // just prompting, since we already know exactly what to do.
        currentRole = 'speaker';
        useVoiceRoomStore.setState((state) => ({ userState: { ...state.userState, role: 'speaker', micEnabled: false, handRaised: false } }));
        if (currentWorldId) {
          void callEngine.reconnectWorldVoiceRoom(currentWorldId, 'speaker').catch((err) => {
            console.error('Failed to reconnect after speaker promotion:', err);
            useVoiceRoomStore.setState({ connectError: "You were approved to speak, but reconnecting to publish audio failed. Try leaving and rejoining." });
          });
        }
      }
      return;
    }

    if (data?.type === 'voice-room-speaker-demoted') {
      const targetId: string = data.targetId;
      useVoiceRoomStore.setState((state) => {
        if (!state.activeRoom) return state;
        return moveParticipant(state as VoiceRoomStore, targetId, 'listener');
      });
      if (targetId === myId) {
        currentRole = 'listener';
        useVoiceRoomStore.setState((state) => ({ userState: { ...state.userState, role: 'listener', micEnabled: false, handRaised: false } }));
        // Correctness (not just UX): force-mute immediately, then reconnect
        // to shed real publish permission — a demoted speaker's OLD token
        // still technically has canPublish:true until this happens.
        callEngine.groupMuteMic(true);
        if (currentWorldId) {
          void callEngine.reconnectWorldVoiceRoom(currentWorldId, 'listener').catch((err) => {
            console.error('Failed to reconnect after speaker demotion:', err);
          });
        }
      }
      return;
    }

    if (data?.type === 'voice-room-host-transferred') {
      const targetId: string = data.targetId;
      useVoiceRoomStore.setState((state) => {
        if (!state.activeRoom) return state;
        const patch = moveParticipant(state as VoiceRoomStore, targetId, 'host');
        // Whoever previously held host (if tracked) is now a plain speaker,
        // not removed from the room — moveParticipant already leaves them
        // as a Speaker when they're the ONE being moved; a different
        // previous host isn't touched here since the server doesn't name
        // them, only the new one.
        return patch;
      });
      if (targetId === myId) {
        currentRole = 'host';
        useVoiceRoomStore.setState((state) => ({ userState: { ...state.userState, role: 'host' } }));
      } else if (useVoiceRoomStore.getState().userState.role === 'host') {
        // We held host and it was just transferred away from us.
        currentRole = 'speaker';
        useVoiceRoomStore.setState((state) => ({ userState: { ...state.userState, role: 'speaker' } }));
      }
      return;
    }

    if (data?.type === 'voice-room-session-ended') {
      // Real "force end for everyone" (worldVoiceApi.ts's REST
      // endVoiceRoom, broadcast by the server to every OTHER connected
      // participant — the ender's own device already tears itself down
      // synchronously inside endRoomForEveryone and never needs this).
      // Without this handler, an End Room by the host would leave every
      // other participant's client showing a "live" room UI over a
      // connection the server has already torn down server-side.
      realSessionActive = false;
      currentWorldId = null;
      callEngine.leaveWorldVoiceRoom();
      useVoiceRoomStore.setState({ status: 'summary' });
      return;
    }

    if (data?.type === 'error') {
      // A host-only action we attempted (lock/mute/remove/approve/demote/
      // transfer) was rejected — most likely because we assumed we were
      // host but actually lost the first-claim-wins race (see
      // callEngine.ts's joinWorldVoiceRoom doc comment: there is no direct
      // "did my host claim win" confirmation, so this is the only real
      // correction signal available). Downgrade our optimistic role
      // rather than continuing to show host controls that will keep
      // failing.
      if (typeof data.code === 'string' && data.code === 'UNAUTHORIZED' && useVoiceRoomStore.getState().userState.role === 'host') {
        currentRole = 'speaker';
        useVoiceRoomStore.setState((state) => ({ userState: { ...state.userState, role: 'speaker' } }));
      }
      useVoiceRoomStore.setState({ connectError: typeof data.message === 'string' ? data.message : 'That action was rejected by the server.' });
    }
  });
}
