/**
 * src/lib/e2e/calling/sfuCall.ts
 *
 * Signaling Phase 10 (main-app side): the LiveKit SFU call path, used for
 * rooms the server has routed to `topology: "sfu"` via its new
 * "media-routing-plan" WS message (see callEngine.ts's handling of that
 * message type). Mirrors groupCall.ts's `GroupCallManager` shape closely
 * on purpose — same callback names (`onLocalStream`/`onRemoteStreamsChange`/
 * `onParticipantLeft`/`onCallStateChange`) so callEngine.ts can wire this
 * manager into the EXACT SAME events callStore.ts and the existing call
 * screens already consume for mesh group calls. Topology is an
 * implementation detail of "how media gets there" — the store/UI layer
 * stays unaware of which manager is active.
 *
 * E2EE: mandatory, per this phase's own requirement — there is no
 * DTLS-SRTP-only fallback path here the way mesh's mediaEncryption.ts has
 * (see that file's caveat 3). If `detectInsertableStreamsCapability()`
 * comes back "unsupported", this manager refuses to connect at all
 * (`onJoinBlocked`) rather than joining unencrypted.
 *
 * Frame encryption is wired through LiveKit's OWN E2EE system (a
 * `BaseKeyProvider` + a dedicated Worker, `room.setE2EEEnabled(true)`) —
 * NOT this app's `attachSenderEncryption`/`attachReceiverEncryption`
 * (mediaEncryption.ts). Verified directly against livekit-client's shipped
 * type declarations before choosing this: `RemoteTrack.receiver` DOES
 * expose the raw `RTCRtpReceiver`, so attaching this app's own transform
 * there was technically possible — but LiveKit's own FrameCryptor already
 * claims that receiver's transform slot once E2EE is enabled, and only one
 * transform can ever be attached to a given sender/receiver. Fighting
 * LiveKit for that slot would be fragile; using its own KeyProvider hook is
 * the supported integration point. `deriveMediaKeyForContext`
 * (mediaEncryption.ts) is still what supplies the actual key material —
 * this file derives via senderKeys.ts's group Sender Key functions and
 * hands the resulting `CryptoKey` into the KeyProvider, so the key itself
 * still comes from this app's EXISTING Sender Key infrastructure, exactly
 * as this phase requires. No new key exchange/derivation is invented here.
 *
 * `BaseKeyProvider`'s public API is a single SHARED passphrase
 * (`ExternalE2EEKeyProvider.setKey`) — not what Sender Keys needs (each
 * participant's OUTGOING media is encrypted with THEIR OWN distinct key).
 * `BaseKeyProvider` itself does support a per-participant model via its
 * `protected onSetEncryptionKey(key, participantIdentity?, keyIndex?)` —
 * confirmed directly in livekit-client's KeyProvider.d.ts — so
 * `SkrimSenderKeyProvider` below is a thin subclass that exposes that as a
 * public method, one call per participant identity, exactly matching how
 * this app's Sender Keys already work (one key per sender, not one shared
 * secret).
 */

import { Room, RoomEvent, BaseKeyProvider, Track, type Participant, type RemoteParticipant, type RemoteTrack, type RemoteTrackPublication } from "livekit-client";
import type { GroupCallCallbacks } from "./groupCall";
import type { CallConfig } from "./webrtc";
import { detectInsertableStreamsCapability, deriveMediaKeyForContext } from "../mediaEncryption";
import {
  generateSenderKey,
  distributeSenderKey,
  receiveSenderKeys,
  configureGroupApiBaseUrl,
  configureGroupApiHeaders,
  configureLocalUserId,
  type GroupMemberDeviceRef,
} from "../senderKeys";
import { getPeerActiveDeviceIds } from "../deviceDirectory";
import { getSignalingHttpUrl } from "../../getSignalingUrl";
import { useAuthStore } from "../../../store/authStore";

/** Mirrors skrimchat-signaling's `SfuParticipantCredential` (media/mediaServerAdapter.ts) field-for-field. */
export interface SfuParticipantCredential {
  token: string;
  roomName: string;
  identity: string;
}

export interface SfuCallCallbacks extends GroupCallCallbacks {
  /**
   * Fired instead of ever connecting when this device/browser can't do
   * mandatory Insertable Streams encryption. `wasAlreadyInCall` — false for
   * a fresh join attempt (never connects at all); true for the mid-call
   * mesh->SFU migration case (callEngine.ts must then leave the call
   * gracefully, not just decline to join it — see that file's handling).
   */
  onJoinBlocked?: (reason: string, wasAlreadyInCall: boolean) => void;
  /** SFU-only: LiveKit tells us directly when a participant connects — mesh instead relies on the server's separate "user-joined" WS message. */
  onParticipantJoined?: (userId: string) => void;
  /** Phase 11: which peer is (or just stopped) sharing their screen — matches groupCall.ts's GroupCallCallbacks.onRemoteScreenShareChange exactly so callEngine.ts can wire both through the one shared engine event. */
  onRemoteScreenShareChange?: (userId: string, stream: MediaStream | null) => void;
  /**
   * Phase 16 (worlds voice rooms): a participant's real, server-granted
   * `canPublish` permission — the ONLY reliable way for a freshly-joined
   * client to learn which of the room's PRE-EXISTING participants are
   * currently speakers/host vs. listeners (mediaServerAdapter.ts's
   * mintToken sets this per-role at token-mint time; there is no other
   * message that echoes a whole room's role roster back to a new joiner —
   * see callEngine.ts's joinWorldVoiceRoom doc comment). Fired once per
   * already-present participant right after connect, once more for every
   * newly-connected participant, and again whenever LiveKit reports a
   * permission change for someone already here. Irrelevant for a CALL
   * (every call participant's grant is always canPublish:true — see
   * mediaServerAdapter.ts's mintToken — so this fires but nothing needs to
   * act on it there).
   */
  onParticipantPermissionsChanged?: (userId: string, canPublish: boolean) => void;
}

export const SFU_UNSUPPORTED_MESSAGE =
  "This call now requires end-to-end encrypted group calling, which your browser or app version doesn't support yet. Please update to join.";

/**
 * senderKeys.ts's group-key HTTP calls (`configureGroupApiBaseUrl`/
 * `configureGroupApiHeaders`/`configureLocalUserId`) are never configured
 * anywhere else in this app today — Phase 3's chat E2EE wiring hasn't
 * happened yet either, so this SFU path is the FIRST real caller of any of
 * senderKeys.ts's group functions. Mirrors deviceRegistration.ts's exact
 * pattern for session.ts's equivalent one-time configuration. Access token,
 * not ID token — groupKeyRegistry.ts's own doc comment confirms every
 * route there requires a real verified Cognito JWT via requireJwtAuth,
 * same `client_id`-only verifier as everything else in this repo.
 */
let groupKeyApiConfigured = false;
function ensureGroupKeyApiConfigured(myUserId: string): void {
  if (groupKeyApiConfigured) return;
  configureGroupApiBaseUrl(getSignalingHttpUrl());
  configureGroupApiHeaders(() => {
    const accessToken = useAuthStore.getState().accessToken;
    return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  });
  configureLocalUserId(myUserId);
  groupKeyApiConfigured = true;
}

/**
 * @experimental — per livekit-client's own KeyProvider.d.ts annotation on
 * BaseKeyProvider/ExternalE2EEKeyProvider alike; this is LiveKit's current
 * real API, not a workaround.
 */
class SkrimSenderKeyProvider extends BaseKeyProvider {
  constructor() {
    super({ sharedKey: false, keySize: 256 });
  }

  /** One call per participant identity — this device's own identity for its outgoing key, each remote participant's identity for theirs. */
  setParticipantKey(key: CryptoKey, participantIdentity: string): void {
    this.onSetEncryptionKey(key, participantIdentity);
  }
}

export class SfuCallManager {
  private room: Room | null = null;
  private keyProvider: SkrimSenderKeyProvider | null = null;
  private remoteStreams: Map<string, MediaStream> = new Map();
  private knownDeviceIds: Map<string, string> = new Map();
  private userId: string;
  private roomId: string;
  /**
   * `null` for a world-voice room (Phase 16 decision #2 — see
   * media/mediaServerAdapter.ts's MediaRoutingPlan.encryptionGroupId doc
   * comment): world voice rooms are deliberately unencrypted audio, so this
   * manager skips the mandatory Insertable Streams capability gate and the
   * whole Sender Key distribution/E2EE setup below whenever this is null.
   * A CALL always supplies a real string here and is completely unaffected —
   * every branch below that changes behavior is gated on `!== null`.
   */
  private encryptionGroupId: string | null;

  public callbacks: SfuCallCallbacks = {};

  constructor(userId: string, roomId: string, encryptionGroupId: string | null) {
    this.userId = userId;
    this.roomId = roomId;
    this.encryptionGroupId = encryptionGroupId;
  }

  public getRemoteStreams(): Map<string, MediaStream> {
    return new Map(this.remoteStreams);
  }

  public getParticipantIds(): string[] {
    return this.room ? Array.from(this.room.remoteParticipants.keys()) : [];
  }

  /** Lets a caller supply a participant's deviceId directly (mirrors GroupCallManager.registerParticipantDevice's same escape hatch) instead of relying on this manager's own deviceDirectory lookup. */
  public registerParticipantDevice(userId: string, deviceId: string): void {
    this.knownDeviceIds.set(userId, deviceId);
    void this.resolveAndKeyParticipant(userId);
  }

  /**
   * Capability-gates BEFORE ever connecting to LiveKit — no plan is
   * consulted, no room joined, if Insertable Streams isn't available.
   */
  public async connect(
    credential: SfuParticipantCredential,
    mediaServerEndpoint: string,
    config: CallConfig,
  ): Promise<void> {
    const requiresE2ee = this.encryptionGroupId !== null;

    if (requiresE2ee && detectInsertableStreamsCapability() === "unsupported") {
      this.callbacks.onJoinBlocked?.(SFU_UNSUPPORTED_MESSAGE, false);
      return;
    }

    let room: Room;
    if (requiresE2ee) {
      ensureGroupKeyApiConfigured(this.userId);
      this.keyProvider = new SkrimSenderKeyProvider();
      const worker = new Worker(new URL("livekit-client/e2ee-worker", import.meta.url), { type: "module" });
      room = new Room({ e2ee: { keyProvider: this.keyProvider, worker } });
    } else {
      room = new Room();
    }
    this.room = room;

    room.on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
      this.callbacks.onParticipantJoined?.(participant.identity);
      this.callbacks.onParticipantPermissionsChanged?.(participant.identity, participant.permissions?.canPublish ?? true);
      void this.handleParticipantConnected(participant.identity);
    });
    room.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
      this.remoteStreams.delete(participant.identity);
      this.callbacks.onRemoteStreamsChange?.(new Map(this.remoteStreams));
      this.callbacks.onParticipantLeft?.(participant.identity);
    });
    room.on(RoomEvent.ParticipantPermissionsChanged, (_prevPermissions, participant: Participant) => {
      this.callbacks.onParticipantPermissionsChanged?.(participant.identity, participant.permissions?.canPublish ?? true);
    });
    room.on(RoomEvent.TrackSubscribed, (_track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
      if (pub.source === Track.Source.ScreenShare) {
        void this.refreshParticipantScreenShare(participant.identity);
        return;
      }
      void this.handleTrackSubscribed(participant.identity);
    });
    room.on(RoomEvent.TrackUnsubscribed, (_track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
      if (pub.source === Track.Source.ScreenShare) {
        this.callbacks.onRemoteScreenShareChange?.(participant.identity, null);
        return;
      }
      void this.refreshParticipantStream(participant.identity);
    });
    room.on(RoomEvent.Disconnected, () => {
      this.callbacks.onCallStateChange?.("ended");
    });

    this.callbacks.onCallStateChange?.("acquiring");

    if (requiresE2ee) await room.setE2EEEnabled(true);
    await room.connect(mediaServerEndpoint, credential.token);

    if (requiresE2ee) {
      // Own Sender Key + derived media key, installed under our OWN identity
      // before publishing anything — mirrors groupCall.ts's "group-own"
      // context for the mesh path exactly (same deriveMediaKeyForContext).
      await generateSenderKey(this.encryptionGroupId!);
      const ownKey = await deriveMediaKeyForContext({
        kind: "group-own",
        groupId: this.encryptionGroupId!,
        callId: this.roomId,
      });
      this.keyProvider!.setParticipantKey(ownKey.key, this.userId);
    }

    // LiveKit owns local media acquisition/publishing for the SFU path
    // (simulcast, adaptive stream) — unlike mesh's raw getUserMedia +
    // manual pc.addTrack. `config.audio` is false for a world-voice listener
    // (see callEngine.ts's joinWorldVoiceRoom) — that participant's LiveKit
    // token also carries canPublish:false server-side, so this deliberately
    // never even attempts to acquire/publish a mic track for that role.
    if (config.audio) await room.localParticipant.setMicrophoneEnabled(true);
    if (config.video) await room.localParticipant.setCameraEnabled(true);
    this.emitLocalStream();

    // Report the current publish permission of every participant already in
    // the room BEFORE this connect — the only way a freshly-joined
    // world-voice client learns who's already a speaker/host vs. listener
    // (see onParticipantPermissionsChanged's doc comment). Runs regardless
    // of requiresE2ee.
    for (const participant of room.remoteParticipants.values()) {
      this.callbacks.onParticipantPermissionsChanged?.(participant.identity, participant.permissions?.canPublish ?? true);
    }

    if (requiresE2ee) {
      // Mesh out our key to whoever's already here, and adopt theirs —
      // same "mesh out to every existing participant on join" shape as
      // GroupCallManager.joinRoom, just over Sender Keys instead of SDP.
      const alreadyPresent = Array.from(room.remoteParticipants.values()).map((p) => p.identity);
      await this.distributeToParticipants(alreadyPresent);
      await this.adoptAvailableKeys();
      for (const identity of alreadyPresent) {
        await this.resolveAndKeyParticipant(identity);
      }
    }

    this.callbacks.onCallStateChange?.("connected");
  }

  private async handleParticipantConnected(identity: string): Promise<void> {
    await this.distributeToParticipants([identity]);
    await this.resolveAndKeyParticipant(identity); // in case they'd already distributed to us first
    // They may not have received OUR distribution yet at the moment they
    // connected — give it a beat, then poll again. No push mechanism
    // exists for this (groupKeyRegistry.ts's GET route is poll/consume
    // only), so this is a best-effort retry, not a guarantee.
    setTimeout(() => {
      void this.adoptAvailableKeys().then(() => this.resolveAndKeyParticipant(identity));
    }, 1500);
  }

  private async handleTrackSubscribed(identity: string): Promise<void> {
    await this.resolveAndKeyParticipant(identity);
    await this.refreshParticipantStream(identity);
  }

  private async distributeToParticipants(userIds: string[]): Promise<void> {
    if (this.encryptionGroupId === null) return; // world-voice room: no key to distribute (decision #2)
    const memberList: GroupMemberDeviceRef[] = [];
    for (const userId of userIds) {
      if (userId === this.userId) continue;
      const deviceId = await this.resolveDeviceId(userId);
      if (deviceId) memberList.push({ userId, deviceId });
    }
    if (memberList.length === 0) return;
    try {
      await distributeSenderKey(this.encryptionGroupId, memberList);
    } catch {
      // Best-effort — per this call's mandatory-E2EE design there's no
      // plaintext fallback if this never succeeds; that participant's
      // media simply stays undecryptable on our end until a retry works.
    }
  }

  private async adoptAvailableKeys(): Promise<void> {
    if (this.encryptionGroupId === null) return; // world-voice room: nothing to adopt
    try {
      await receiveSenderKeys(this.encryptionGroupId);
    } catch {
      // No pending distributions, or a transient fetch failure — safe to
      // ignore, the next poll (new participant join, or a future manual
      // retry) tries again.
    }
  }

  private async resolveDeviceId(userId: string): Promise<string | undefined> {
    const known = this.knownDeviceIds.get(userId);
    if (known) return known;
    try {
      const deviceIds = await getPeerActiveDeviceIds(userId);
      const deviceId = deviceIds[0];
      if (deviceId) this.knownDeviceIds.set(userId, deviceId);
      return deviceId;
    } catch {
      return undefined;
    }
  }

  private async resolveAndKeyParticipant(userId: string): Promise<void> {
    if (!this.keyProvider) return;
    const deviceId = await this.resolveDeviceId(userId);
    if (!deviceId) return;
    try {
      const remoteKey = await deriveMediaKeyForContext({
        kind: "group-remote",
        groupId: this.encryptionGroupId,
        senderUserId: userId,
        senderDeviceId: deviceId,
        callId: this.roomId,
      });
      this.keyProvider.setParticipantKey(remoteKey.key, userId);
      await this.refreshParticipantStream(userId);
    } catch {
      // No adopted Sender Key yet for this participant — retried by the
      // next adoptAvailableKeys()/track-subscribed pass.
    }
  }

  private async refreshParticipantStream(identity: string): Promise<void> {
    const participant = this.room?.remoteParticipants.get(identity);
    if (!participant) return;
    const tracks: MediaStreamTrack[] = [];
    for (const pub of participant.trackPublications.values()) {
      // Screen share is handled entirely separately (refreshParticipantScreenShare)
      // — merging it into this same MediaStream would silently break camera
      // rendering, since a <video> element only ever plays ONE video track
      // per stream even when several are attached.
      if (pub.source === Track.Source.ScreenShare) continue;
      if (pub.track?.mediaStreamTrack) tracks.push(pub.track.mediaStreamTrack);
    }
    if (tracks.length > 0) {
      this.remoteStreams.set(identity, new MediaStream(tracks));
    } else {
      this.remoteStreams.delete(identity);
    }
    this.callbacks.onRemoteStreamsChange?.(new Map(this.remoteStreams));
  }

  private async refreshParticipantScreenShare(identity: string): Promise<void> {
    const participant = this.room?.remoteParticipants.get(identity);
    if (!participant) return;
    for (const pub of participant.trackPublications.values()) {
      if (pub.source === Track.Source.ScreenShare && pub.track?.mediaStreamTrack) {
        this.callbacks.onRemoteScreenShareChange?.(identity, new MediaStream([pub.track.mediaStreamTrack]));
        return;
      }
    }
    this.callbacks.onRemoteScreenShareChange?.(identity, null);
  }

  /** Real LiveKit native screen-share publishing — no manual getDisplayMedia/track/renegotiation plumbing needed here, unlike the mesh path (webrtc.ts), since LiveKit owns capture+publish end to end. */
  public async startScreenShare(): Promise<void> {
    const lp = this.room?.localParticipant;
    if (!lp) return;
    await lp.setScreenShareEnabled(true, { audio: true });
  }

  public async stopScreenShare(): Promise<void> {
    const lp = this.room?.localParticipant;
    if (!lp) return;
    await lp.setScreenShareEnabled(false);
  }

  private emitLocalStream(): void {
    if (!this.room) return;
    const tracks: MediaStreamTrack[] = [];
    for (const pub of this.room.localParticipant.trackPublications.values()) {
      if (pub.track?.mediaStreamTrack) tracks.push(pub.track.mediaStreamTrack);
    }
    if (tracks.length > 0) this.callbacks.onLocalStream?.(new MediaStream(tracks));
  }

  public muteMic(muted?: boolean): void {
    const lp = this.room?.localParticipant;
    if (!lp) return;
    void lp.setMicrophoneEnabled(muted !== undefined ? !muted : !lp.isMicrophoneEnabled);
  }

  public toggleCamera(enabled?: boolean): void {
    const lp = this.room?.localParticipant;
    if (!lp) return;
    void lp.setCameraEnabled(enabled !== undefined ? enabled : !lp.isCameraEnabled);
  }

  public endCall(): void {
    this.remoteStreams.clear();
    this.knownDeviceIds.clear();
    const room = this.room;
    this.room = null;
    this.keyProvider = null;
    if (room) void room.disconnect();
  }
}
