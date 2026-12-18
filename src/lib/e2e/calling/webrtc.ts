/**
 * ============================================================================
 *                 MANUAL TEST CHECKLIST: WebRTC 1:1 CALLING
 * ============================================================================
 * 
 * 1. PREREQUISITES & SETUP:
 *    - Start the signaling server locally: `npm run dev`
 *    - Boot the coturn (STUN/TURN) background services: `docker-compose up -d`
 *    - Ensure your browser permits camera/microphone access.
 *    - Open two browser tabs:
 *      - Tab A (Local UI): `http://localhost:3000/` (Signaling Console tab)
 *      - Tab B (Standalone Client): `http://localhost:3000/test.html`
 * 
 * 2. ROOM ENTRY & DISCOVERY:
 *    - In Tab A, specify a Room ID (e.g. "secure-room") and click "Join Room". 
 *      Note your assigned peer User ID (e.g., "react-peer-1234").
 *    - In Tab B, enter the exact same Room ID "secure-room" and click "Join Room".
 *    - Check the "Active Room Members" directories in both tabs. Verify that 
 *      each tab correctly discovers the other's user ID.
 * 
 * 3. TRIGGERING CALL HANDSHAKES:
 *    - In Tab A, choose Tab B's peer ID from the "Target Peer to Call" select box, 
 *      then click "Start Video Call".
 *    - Observe the generated logs. Verify the creation of a local RTCPeerConnection,
 *      acquisition of local camera/mic stream, generation of a real SDP Offer,
 *      and relaying of the "offer" payload over WebSocket signaling.
 *    - Verify that Tab B transitions to "RINGING" and displays the incoming call 
 *      Accept/Decline overlay with the proper caller ID.
 * 
 * 4. CALL ACCEPTANCE & REAL-TIME STREAMING:
 *    - In Tab B, click "Accept". Grant permissions in the browser prompt.
 *    - Verify that Tab B generates a real SDP Answer, applies the remote offer description,
 *      sets up ICE candidate exchanges, and relays the "answer" payload.
 *    - Verify that BOTH tabs transition to "CONNECTED".
 *    - Verify that local and remote video elements display active live-streamed camera streams.
 *    - Verify that ICE Connection and RTCPeerConnection states show "CONNECTED" / "COMPLETED".
 * 
 * 5. STREAM MANIPULATIONS & NETWORK FALLBACKS:
 *    - Click "Mute Mic" in Tab A. Verify that the local audio track is disabled and logs confirm.
 *    - Click "Toggle Camera" in Tab B. Verify that the video is paused/cleared.
 *    - (Optional) Simulate network degradation. Confirm that the Stats Monitor 
 *      detects high RTT (>800ms) or packet loss (>20%) and demotes to Audio-Only fallback.
 * 
 * 6. CALL TEARDOWN:
 *    - Click "End Call" in either Tab A or Tab B.
 *    - Verify that both clients send/receive the "hangup" message, tear down their 
 *      respective peer connections, stop all media tracks, clear the video elements,
 *      and gracefully return to the "IDLE" state.
 * ============================================================================
 */

import {
  deriveMediaKeyForContext,
  attachSenderEncryption,
  attachReceiverEncryption,
  type MediaKeyContext,
  type MediaEncryptionHandle,
} from "../mediaEncryption";

export interface CallConfig {
  iceServers?: RTCIceServer[];
  audio: boolean;
  video: boolean;
}

export interface CallCallbacks {
  onLocalStream?: (stream: MediaStream) => void;
  onRemoteStream?: (stream: MediaStream) => void;
  onCallStateChange?: (state: 'idle' | 'acquiring' | 'calling' | 'ringing' | 'connected' | 'ended') => void;
  onSignalingMessage?: (msg: any) => void;
  onConnStateChange?: (state: RTCPeerConnectionState) => void;
  onIceStateChange?: (state: RTCIceConnectionState) => void;
  onSigStateChange?: (state: RTCSignalingState) => void;
  onLog?: (direction: 'in' | 'out' | 'sys', type: string, payload: any) => void;
  /** Phase 11: fired when this peer's screen-share track arrives/ends — see ontrack's screen-share disambiguation below. `null` when the remote side stops sharing. */
  onRemoteScreenShareStream?: (stream: MediaStream | null) => void;
}

/** The TURN-related build settings getIceServers reads (all optional). */
export interface TurnEnv {
  /** A JSON array of RTCIceServer entries, e.g. `[{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]`. */
  VITE_TURN_SERVERS?: string;
  /** Simpler form: one or more TURN addresses, comma-separated (e.g. `turn:turn.example.com:3478,turns:turn.example.com:5349`). */
  VITE_TURN_URL?: string;
  VITE_TURN_USERNAME?: string;
  VITE_TURN_CREDENTIAL?: string;
}

/**
 * The relay servers WebRTC may use to connect a call. Always includes a
 * public STUN server. A TURN server (needed when either person is on a
 * strict mobile-carrier or office network) comes only from build settings,
 * never hardcoded (DECISIONS.md #2): either `VITE_TURN_SERVERS` (a JSON
 * list) or `VITE_TURN_URL` with `VITE_TURN_USERNAME`/`VITE_TURN_CREDENTIAL`.
 * Both forms may be set; their servers are added together. With neither
 * set, a developer machine (localhost) gets the local docker-compose coturn
 * and anywhere else gets STUN only, with a console warning so a production
 * build missing its TURN setting is easy to spot.
 */
export function getIceServers(
  env: TurnEnv = ((import.meta as any).env ?? {}) as TurnEnv,
  hostname: string = typeof window !== 'undefined' ? window.location.hostname || '127.0.0.1' : '127.0.0.1',
): RTCIceServer[] {
  const iceServers: RTCIceServer[] = [
    {
      urls: 'stun:stun.l.google.com:19302'
    }
  ];

  let turnConfigured = false;

  if (env.VITE_TURN_SERVERS) {
    try {
      const parsed = JSON.parse(env.VITE_TURN_SERVERS);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter((entry) => entry && (typeof entry.urls === 'string' || Array.isArray(entry.urls)));
        iceServers.push(...valid);
        if (valid.length) turnConfigured = true;
      }
    } catch (e) {
      console.warn("Failed to parse VITE_TURN_SERVERS environment variable", e);
    }
  }

  const turnUrls = (env.VITE_TURN_URL || '').split(',').map((u) => u.trim()).filter((u) => /^turns?:/.test(u));
  if (turnUrls.length) {
    iceServers.push({
      urls: turnUrls.length === 1 ? turnUrls[0] : turnUrls,
      ...(env.VITE_TURN_USERNAME ? { username: env.VITE_TURN_USERNAME } : {}),
      ...(env.VITE_TURN_CREDENTIAL ? { credential: env.VITE_TURN_CREDENTIAL } : {}),
    });
    turnConfigured = true;
  }

  if (!turnConfigured) {
    const isLocalDev = hostname === 'localhost' || hostname === '127.0.0.1';
    if (isLocalDev) {
      // The local docker-compose coturn only exists on a developer machine.
      iceServers.push({ urls: `stun:${hostname}:3478` });
      iceServers.push({ urls: `turn:${hostname}:3478`, username: 'skrimuser', credential: 'skrimpassword' });
    } else {
      console.warn("No TURN server configured (VITE_TURN_URL or VITE_TURN_SERVERS); calls between strict networks may not connect.");
    }
  }

  return iceServers;
}

/** CALL-B06: how long the other side can stay unreachable before the call ends. */
const PEER_GONE_MS = 20_000;

export class CallManager {
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private currentCallPeer: string | null = null;
  private roomId: string = "";
  private userId: string = "";
  private isCaller: boolean = false;
  private isMuted: boolean = false;
  private isCameraOff: boolean = false;
  private pendingOffer: RTCSessionDescriptionInit | null = null;
  private pendingIceCandidates: RTCIceCandidateInit[] = [];
  private statsInterval: any = null;
  /** CALL-B06: ends the call if the other side stays unreachable. */
  private peerGoneTimer: ReturnType<typeof setTimeout> | null = null;

  // ---------------------------------------------------------------------
  // Phase 11: screen sharing over the existing peer connection via
  // renegotiation (addTrack + a fresh offer/answer) — no new relay
  // mechanics; "renegotiate-offer"/"renegotiate-answer" already flow
  // through the exact same handleRelay path as offer/answer (confirmed
  // directly against skrimchat-signaling's server.ts RELAY_TYPES set).
  // `screenShareTracks` is only set when THIS instance owns the capture
  // (the 1:1 path); GroupCallManager captures once and shares the same
  // MediaStream across every peer's CallManager, so a peer instance given
  // a shared stream does NOT stop those tracks itself on
  // stopScreenShare — see GroupCallManager.stopScreenShare, which owns
  // that lifecycle instead.
  // ---------------------------------------------------------------------
  private screenShareTracks: MediaStreamTrack[] | null = null;
  private ownsScreenShareCapture = false;
  /** Set right before applying an incoming renegotiate-offer that's tagged as a screen share, so the NEXT ontrack knows to treat that track as remote screen share rather than the peer's camera. */
  private expectingRemoteScreenShareTrack = false;

  // ---------------------------------------------------------------------
  // Media frame encryption (Insertable Streams), layered on top of —
  // never replacing — this connection's native DTLS-SRTP transport
  // encryption. `mediaEncryptionContext` is set via
  // `setMediaEncryptionContext` by whoever creates this CallManager (the
  // 1:1 CallEngine, or GroupCallManager for a mesh peer) — if it's never
  // set, encryption attachment is skipped entirely and the call proceeds
  // exactly as it always has (DTLS-SRTP only). If it IS set but key
  // derivation fails (e.g. no established E2E session/Sender Key exists
  // yet for this peer — this app doesn't currently wire E2E key exchange
  // into chat, so this is the common case today), attachment is skipped
  // the same way: a missing encryption layer never blocks or drops a
  // call, it only means that specific connection falls back to
  // DTLS-SRTP-only, logged once via onLog.
  private mediaEncryptionContext: MediaKeyContext | null = null;
  private encryptionHandles: MediaEncryptionHandle[] = [];

  public callbacks: CallCallbacks = {};

  constructor(userId?: string, roomId?: string) {
    if (userId) this.userId = userId;
    if (roomId) this.roomId = roomId;
  }

  /**
   * Sets the current client identity and active room context
   */
  public setIdentity(userId: string, roomId: string): void {
    this.userId = userId;
    this.roomId = roomId;
  }

  /**
   * Configures this connection's media encryption context — call BEFORE
   * `createPeerConnection` for it to take effect. Leave unset (the
   * default) to skip media encryption entirely and use DTLS-SRTP only,
   * exactly as this class already did before this capability existed.
   */
  public setMediaEncryptionContext(context: MediaKeyContext): void {
    this.mediaEncryptionContext = context;
  }

  /**
   * Attaches the encrypting transform to every current local sender on
   * this connection. Call AFTER adding local tracks via `pc.addTrack(...)`
   * (senders don't exist before that) — every call site that adds tracks
   * in this file and in groupCall.ts calls this right after doing so.
   * A no-op if no media encryption context was configured, or if key
   * derivation fails for any reason (no established session/Sender Key
   * yet, or the browser lacks Insertable Streams support) — either way,
   * the call proceeds normally via DTLS-SRTP only.
   */
  public async attachSenderMediaEncryption(pc: RTCPeerConnection): Promise<void> {
    if (!this.mediaEncryptionContext) return;
    try {
      const keyMaterial = await deriveMediaKeyForContext(this.mediaEncryptionContext);
      const callId = this.mediaEncryptionContext.callId;
      for (const sender of pc.getSenders()) {
        if (!sender.track) continue;
        const handle = attachSenderEncryption(sender, keyMaterial, callId);
        if (handle) this.encryptionHandles.push(handle);
      }
    } catch (err: any) {
      this.callbacks.onLog?.(
        'sys',
        'webrtc',
        `Media encryption unavailable for outgoing media (falling back to DTLS-SRTP only): ${err?.message || err}`,
      );
    }
  }

  /**
   * Attaches the decrypting transform to one newly-arrived remote
   * receiver — called from `pc.ontrack` below. `remoteContext` lets a
   * group call supply a DIFFERENT context per remote peer (their own
   * Sender Key, not ours); the 1:1 path just reuses
   * `mediaEncryptionContext` since that key is already shared
   * symmetrically between exactly two parties.
   */
  private async attachReceiverMediaEncryption(
    receiver: RTCRtpReceiver,
    remoteContext: MediaKeyContext | null,
  ): Promise<void> {
    const context = remoteContext ?? this.mediaEncryptionContext;
    if (!context) return;
    try {
      const keyMaterial = await deriveMediaKeyForContext(context);
      const handle = attachReceiverEncryption(receiver, keyMaterial, context.callId);
      if (handle) this.encryptionHandles.push(handle);
    } catch (err: any) {
      this.callbacks.onLog?.(
        'sys',
        'webrtc',
        `Media encryption unavailable for incoming media (falling back to DTLS-SRTP only): ${err?.message || err}`,
      );
    }
  }

  /**
   * Overridable per-connection hook for a group call to supply the
   * REMOTE peer's own media-key context (different from `this.
   * mediaEncryptionContext`, which — when set by GroupCallManager — is
   * OUR OWN outgoing context). Set by GroupCallManager.createManagerFor;
   * left null for the 1:1 path (which correctly reuses the shared 1:1
   * context for both directions).
   */
  public remoteMediaEncryptionContext: MediaKeyContext | null = null;

  /**
   * Returns the active local MediaStream
   */
  public getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  /**
   * Returns the remote peer's ID currently connected in the call
   */
  public getCurrentCallPeer(): string | null {
    return this.currentCallPeer;
  }

  /**
   * Initializes local media streams (microphone & camera)
   */
  public async initializeLocalStream(config: CallConfig): Promise<MediaStream> {
    this.callbacks.onCallStateChange?.('acquiring');
    this.callbacks.onLog?.('sys', 'webrtc', `Acquiring local media stream (Audio: ${config.audio}, Video: ${config.video})...`);
    
    try {
      const constraints: MediaStreamConstraints = {
        audio: config.audio,
        video: config.video ? { facingMode: 'user' } : false
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.localStream = stream;
      this.callbacks.onLocalStream?.(stream);
      this.callbacks.onCallStateChange?.('idle');
      this.callbacks.onLog?.('sys', 'webrtc', 'Local media stream successfully captured.');
      return stream;
    } catch (e: any) {
      this.callbacks.onLog?.('sys', 'webrtc', `Media Stream capture failed: ${e.message}`);
      this.callbacks.onCallStateChange?.('idle');
      throw e;
    }
  }

  /**
   * Initiates an RTCPeerConnection and triggers a real SDP offer
   */
  public async createCall(targetUserId: string, constraints?: MediaStreamConstraints): Promise<void> {
    this.isCaller = true;
    this.currentCallPeer = targetUserId;
    this.callbacks.onCallStateChange?.('acquiring');

    try {
      this.callbacks.onLog?.('sys', 'webrtc', 'Acquiring microphone and camera stream for call...');
      const streamConstraints = constraints || { audio: true, video: true };
      const stream = await navigator.mediaDevices.getUserMedia(streamConstraints);
      this.localStream = stream;
      this.callbacks.onLocalStream?.(stream);
      this.callbacks.onCallStateChange?.('calling');

      const pc = this.createPeerConnection(targetUserId);

      // Attach tracks
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
      await this.attachSenderMediaEncryption(pc);

      this.callbacks.onLog?.('sys', 'webrtc', `Constructing real SDP Offer for "${targetUserId}"...`);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const offerPayload = {
        type: 'offer',
        roomId: this.roomId,
        targetId: targetUserId,
        sdp: pc.localDescription
      };

      this.callbacks.onSignalingMessage?.(offerPayload);
      this.callbacks.onLog?.('out', 'offer', offerPayload);
    } catch (err: any) {
      this.callbacks.onLog?.('sys', 'webrtc', `Failed to create call: ${err.message}`);
      // CALL-B23: nothing reached the other person yet (no offer went out),
      // so don't send them a hang-up either — just clean up here.
      if (this.peerConnection?.localDescription) this.endCall();
      else this.resetCallState();
      throw err;
    }
  }

  /**
   * Creates an RTCPeerConnection for a remote peer (retains original name signature)
   */
  public createPeerConnection(peerId: string, onIceCandidate?: (candidate: RTCIceCandidate) => void): RTCPeerConnection {
    this.callbacks.onLog?.('sys', 'webrtc', `Initializing native RTCPeerConnection for peer "${peerId}"...`);
    
    const pc = new RTCPeerConnection({
      iceServers: getIceServers(),
      iceTransportPolicy: 'all'
    });

    this.peerConnection = pc;
    this.currentCallPeer = peerId;

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        if (onIceCandidate) {
          onIceCandidate(event.candidate);
        }
        
        const candidatePayload = {
          type: 'ice-candidate',
          roomId: this.roomId,
          targetId: peerId,
          candidate: event.candidate
        };
        this.callbacks.onSignalingMessage?.(candidatePayload);
        this.callbacks.onLog?.('out', 'ice-candidate', { targetId: peerId });
      }
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      this.callbacks.onConnStateChange?.(state);
      this.callbacks.onLog?.('sys', 'webrtc', `RTCPeerConnection connectionState is: "${state}"`);
      
      if (state === 'connected') {
        this.startStatsMonitoring();
        this.callbacks.onCallStateChange?.('connected');
      } else if (state === 'failed') {
        this.callbacks.onLog?.('sys', 'webrtc', 'WebRTC connection failed. Closing.');
        this.endCall();
      } else if (state === 'closed' || state === 'disconnected') {
        this.stopStatsMonitoring();
      }
      // CALL-B06: if the other side stays unreachable (their hang-up may
      // have been lost while the connection dropped), end the call here
      // instead of leaving the timer running.
      if (this.peerGoneTimer) { clearTimeout(this.peerGoneTimer); this.peerGoneTimer = null; }
      if (state === 'disconnected') {
        this.peerGoneTimer = setTimeout(() => {
          this.peerGoneTimer = null;
          if (this.peerConnection === pc && pc.connectionState === 'disconnected') {
            this.callbacks.onLog?.('sys', 'webrtc', 'Other side unreachable for too long. Ending the call.');
            this.endCall();
          }
        }, PEER_GONE_MS);
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      this.callbacks.onIceStateChange?.(state);
      this.callbacks.onLog?.('sys', 'webrtc', `WebRTC ICE ConnectionState changed to: "${state}"`);
    };

    pc.onsignalingstatechange = () => {
      const state = pc.signalingState;
      this.callbacks.onSigStateChange?.(state);
      this.callbacks.onLog?.('sys', 'webrtc', `WebRTC signalingState changed to: "${state}"`);
    };

    pc.ontrack = (event) => {
      this.callbacks.onLog?.('sys', 'webrtc', `Remote media track received: kind="${event.track.kind}"`);

      if (this.expectingRemoteScreenShareTrack && event.track.kind === 'video') {
        this.expectingRemoteScreenShareTrack = false;
        if (event.streams && event.streams[0]) {
          this.callbacks.onRemoteScreenShareStream?.(event.streams[0]);
        }
        event.track.addEventListener('ended', () => {
          this.callbacks.onRemoteScreenShareStream?.(null);
        });
      } else if (event.streams && event.streams[0]) {
        this.callbacks.onRemoteStream?.(event.streams[0]);
      }
      void this.attachReceiverMediaEncryption(event.receiver, this.remoteMediaEncryptionContext);
    };

    return pc;
  }

  /**
   * Handles an incoming Call SDP Offer message
   */
  public handleIncomingOffer(senderId: string, offer: RTCSessionDescriptionInit): void {
    this.currentCallPeer = senderId;
    this.pendingOffer = offer;
    this.callbacks.onCallStateChange?.('ringing');
    this.callbacks.onLog?.('sys', 'webrtc', `Incoming call request detected from peer "${senderId}".`);
  }

  /**
   * Accepts an incoming call offer, activates local devices, and returns an Answer SDP
   */
  public async acceptCall(constraints?: MediaStreamConstraints): Promise<void> {
    if (!this.currentCallPeer || !this.pendingOffer) {
      throw new Error("No pending incoming call to accept.");
    }
    const peerId = this.currentCallPeer;
    const offer = this.pendingOffer;
    this.pendingOffer = null;

    this.callbacks.onCallStateChange?.('acquiring');

    try {
      this.callbacks.onLog?.('sys', 'webrtc', 'Acquiring local media stream to accept incoming call...');
      const streamConstraints = constraints || { audio: true, video: true };
      const stream = await navigator.mediaDevices.getUserMedia(streamConstraints);
      this.localStream = stream;
      this.callbacks.onLocalStream?.(stream);
      this.callbacks.onCallStateChange?.('calling');

      const pc = this.createPeerConnection(peerId);

      // Add local tracks
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
      await this.attachSenderMediaEncryption(pc);

      this.callbacks.onLog?.('sys', 'webrtc', "Applying caller's remote SDP configuration offer...");
      await pc.setRemoteDescription(new RTCSessionDescription(offer));

      // Flush early candidates
      await this.flushPendingIceCandidates();

      this.callbacks.onLog?.('sys', 'webrtc', "Constructing real SDP Answer...");
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const answerPayload = {
        type: 'answer',
        roomId: this.roomId,
        targetId: peerId,
        sdp: pc.localDescription
      };

      this.callbacks.onSignalingMessage?.(answerPayload);
      this.callbacks.onLog?.('out', 'answer', answerPayload);
    } catch (err: any) {
      this.callbacks.onLog?.('sys', 'webrtc', `Failed to answer incoming call: ${err.message}`);
      this.endCall();
      throw err;
    }
  }

  /**
   * Handles a call decline signal
   */
  public declineCall(): void {
    if (this.currentCallPeer) {
      this.callbacks.onLog?.('sys', 'webrtc', `Declining incoming call request from "${this.currentCallPeer}".`);
      const declinePayload = {
        type: 'call-decline',
        roomId: this.roomId,
        targetId: this.currentCallPeer,
        reason: 'declined'
      };
      this.callbacks.onSignalingMessage?.(declinePayload);
      this.callbacks.onLog?.('out', 'call-decline', declinePayload);
    }
    this.resetCallState();
  }

  /**
   * Handles an incoming SDP Answer message from the peer
   */
  public async handleIncomingAnswer(senderId: string, answerSdp: RTCSessionDescriptionInit): Promise<void> {
    if (this.peerConnection && this.currentCallPeer === senderId) {
      this.callbacks.onLog?.('sys', 'webrtc', `SDP Answer from "${senderId}" received. Setting remote description.`);
      try {
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answerSdp));
        this.callbacks.onLog?.('sys', 'webrtc', 'Remote SDP session configuration applied successfully.');
        await this.flushPendingIceCandidates();
      } catch (err: any) {
        this.callbacks.onLog?.('sys', 'webrtc', `Failed to apply SDP answer: ${err.message}`);
      }
    }
  }

  /**
   * Handles an incoming ICE candidate from the remote peer
   */
  public async handleIceCandidate(senderId: string, candidate: RTCIceCandidateInit): Promise<void> {
    if (this.peerConnection && this.currentCallPeer === senderId) {
      if (this.peerConnection.remoteDescription && this.peerConnection.remoteDescription.type) {
        try {
          await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
          this.callbacks.onLog?.('sys', 'webrtc', `Remote ICE candidate applied from "${senderId}".`);
        } catch (e: any) {
          // Suppress minor ICE Candidate warnings
        }
      } else {
        this.callbacks.onLog?.('sys', 'webrtc', `Queuing ICE candidate from "${senderId}" (Remote description not set yet).`);
        this.pendingIceCandidates.push(candidate);
      }
    }
  }

  /**
   * Mutes or unmutes the local microphone track
   */
  public muteMic(muted?: boolean): void {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        if (muted !== undefined) {
          audioTrack.enabled = !muted;
          this.isMuted = muted;
        } else {
          audioTrack.enabled = !audioTrack.enabled;
          this.isMuted = !audioTrack.enabled;
        }
        this.callbacks.onLog?.('sys', 'webrtc', `Microphone ${this.isMuted ? 'muted' : 'unmuted'} locally.`);
      }
    }
  }

  /**
   * Enables or disables the local camera track
   */
  public toggleCamera(enabled?: boolean): void {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        if (enabled !== undefined) {
          videoTrack.enabled = enabled;
          this.isCameraOff = !enabled;
        } else {
          videoTrack.enabled = !videoTrack.enabled;
          this.isCameraOff = !videoTrack.enabled;
        }
        this.callbacks.onLog?.('sys', 'webrtc', `Camera ${this.isCameraOff ? 'disabled' : 'enabled'} locally.`);
      }
    }
  }

  /**
   * Improvement round 5 (CALL-I03): use another microphone mid-call. Opens
   * the chosen mic, swaps it into the outgoing audio (no renegotiation —
   * replaceTrack keeps the same sender and its encryption), and stops the
   * old one. Keeps the current mute state.
   */
  public async switchMicrophone(deviceId: string): Promise<void> {
    if (!this.localStream) return;
    const fresh = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } });
    const next = fresh.getAudioTracks()[0];
    if (!next) return;
    const old = this.localStream.getAudioTracks()[0];
    next.enabled = !this.isMuted;
    const sender = this.peerConnection?.getSenders().find((x) => x.track && x.track.kind === 'audio');
    if (sender) await sender.replaceTrack(next);
    if (old) {
      this.localStream.removeTrack(old);
      old.stop();
    }
    this.localStream.addTrack(next);
  }

  /**
   * Improvement round 5 (CALL-I07): low-data mode caps outgoing video at a
   * small bitrate and half size; turning it off lifts the cap again.
   */
  public async setLowDataMode(on: boolean): Promise<void> {
    const sender = this.peerConnection?.getSenders().find((x) => x.track && x.track.kind === 'video');
    if (!sender || typeof sender.getParameters !== 'function') return;
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) params.encodings = [{}];
    for (const enc of params.encodings) {
      if (on) {
        enc.maxBitrate = 250_000;
        enc.scaleResolutionDownBy = 2;
      } else {
        delete enc.maxBitrate;
        delete enc.scaleResolutionDownBy;
      }
    }
    try {
      await sender.setParameters(params);
    } catch (err: any) {
      this.callbacks.onLog?.('sys', 'webrtc', `Low-data mode not applied: ${err?.message || err}`);
    }
  }

  /**
   * Starts sharing this device's screen over the ALREADY-established peer
   * connection via renegotiation — no new RTCPeerConnection, no call
   * restart. If `sharedStream` is supplied (GroupCallManager captures
   * once and shares it across every peer), tracks are added but NOT
   * separately captured or later stopped by this instance — see
   * GroupCallManager.startScreenShare/stopScreenShare, which own that
   * shared capture's lifecycle. Returns the captured/shared stream so a
   * 1:1 caller can render its own local screen-share preview.
   */
  public async startScreenShare(sharedStream?: MediaStream): Promise<MediaStream> {
    if (!this.peerConnection) throw new Error('No active call to share a screen into.');

    let stream: MediaStream;
    if (sharedStream) {
      stream = sharedStream;
      this.ownsScreenShareCapture = false;
    } else {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      this.ownsScreenShareCapture = true;
    }
    this.screenShareTracks = stream.getTracks();

    for (const track of stream.getTracks()) {
      this.peerConnection.addTrack(track, stream);
      if (this.ownsScreenShareCapture) {
        // The browser's own native "Stop sharing" bar/button ends the
        // track directly — react to that the same as calling
        // stopScreenShare() ourselves, so the remote side's view of our
        // screen share cleans up either way.
        track.addEventListener('ended', () => {
          void this.stopScreenShare();
        });
      }
    }

    await this.renegotiate(true);
    return stream;
  }

  /** Stops this device's own screen share (owned capture only — see startScreenShare's sharedStream doc comment) and renegotiates so the remote side's display clears. */
  public async stopScreenShare(): Promise<void> {
    if (!this.peerConnection || !this.screenShareTracks) return;

    for (const track of this.screenShareTracks) {
      const sender = this.peerConnection.getSenders().find((s) => s.track === track);
      if (sender) {
        try {
          this.peerConnection.removeTrack(sender);
        } catch (e) {}
      }
      if (this.ownsScreenShareCapture) track.stop();
    }
    this.screenShareTracks = null;
    this.ownsScreenShareCapture = false;

    await this.renegotiate(false);
  }

  /** Creates a fresh offer reflecting the peer connection's current senders (after addTrack/removeTrack) and sends it as "renegotiate-offer" — same relay path as the initial offer, just a different message type. */
  private async renegotiate(isScreenShare: boolean): Promise<void> {
    if (!this.peerConnection || !this.currentCallPeer) return;
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);

    this.callbacks.onSignalingMessage?.({
      type: 'renegotiate-offer',
      roomId: this.roomId,
      targetId: this.currentCallPeer,
      // isScreenShare rides INSIDE the sdp object deliberately — verified
      // against skrimchat-signaling's messageSchemas.ts directly: the
      // outer relay envelope schema has no passthrough (unknown top-level
      // fields are silently stripped), but the sdp sub-schema is
      // `.passthrough()`, so a field placed here survives the relay
      // untouched. This is what lets the receiving side's ontrack tell a
      // screen-share track apart from an ordinary renegotiation.
      sdp: { type: this.peerConnection.localDescription!.type, sdp: this.peerConnection.localDescription!.sdp, isScreenShare },
    });
  }

  /** Handles an incoming "renegotiate-offer" (the remote peer added or removed a track, e.g. started/stopped screen share). */
  public async handleRenegotiateOffer(senderId: string, offer: RTCSessionDescriptionInit & { isScreenShare?: boolean }): Promise<void> {
    if (!this.peerConnection || this.currentCallPeer !== senderId) return;

    if (offer.isScreenShare) this.expectingRemoteScreenShareTrack = true;

    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.peerConnection.createAnswer();
    await this.peerConnection.setLocalDescription(answer);

    this.callbacks.onSignalingMessage?.({
      type: 'renegotiate-answer',
      roomId: this.roomId,
      targetId: senderId,
      sdp: { type: this.peerConnection.localDescription!.type, sdp: this.peerConnection.localDescription!.sdp },
    });
  }

  /** Handles the answer to OUR OWN renegotiate-offer. */
  public async handleRenegotiateAnswer(senderId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.peerConnection || this.currentCallPeer !== senderId) return;
    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
  }

  /**
   * Sends a hangup signal to the remote peer and cleans up local connections
   */
  public endCall(): void {
    if (this.currentCallPeer) {
      this.callbacks.onLog?.('sys', 'webrtc', `Sending hangup signal to peer "${this.currentCallPeer}"...`);
      const hangupPayload = {
        type: 'hangup',
        roomId: this.roomId,
        targetId: this.currentCallPeer
      };
      try {
        this.callbacks.onSignalingMessage?.(hangupPayload);
        this.callbacks.onLog?.('out', 'hangup', hangupPayload);
      } catch (e) {}
    }
    this.resetCallState();
  }

  /**
   * Disposes of RTCPeerConnections and releases device tracks (retains original name signature)
   */
  public terminateAllCalls(): void {
    this.resetCallState();
  }

  /**
   * Local connection state cleaner
   */
  public resetCallState(): void {
    this.callbacks.onLog?.('sys', 'webrtc', 'Tearing down RTCPeerConnection and closing media tracks.');

    this.stopStatsMonitoring();
    if (this.peerGoneTimer) { clearTimeout(this.peerGoneTimer); this.peerGoneTimer = null; }

    for (const handle of this.encryptionHandles) {
      handle.dispose();
    }
    this.encryptionHandles = [];

    if (this.peerConnection) {
      try {
        this.peerConnection.close();
      } catch (e) {}
      this.peerConnection = null;
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    if (this.screenShareTracks && this.ownsScreenShareCapture) {
      for (const track of this.screenShareTracks) track.stop();
    }
    this.screenShareTracks = null;
    this.ownsScreenShareCapture = false;
    this.expectingRemoteScreenShareTrack = false;

    this.currentCallPeer = null;
    this.pendingOffer = null;
    this.pendingIceCandidates = [];
    this.isCaller = false;
    this.isMuted = false;
    this.isCameraOff = false;

    // Clear streams via callbacks
    this.callbacks.onLocalStream?.(new MediaStream());
    this.callbacks.onRemoteStream?.(new MediaStream());
    this.callbacks.onCallStateChange?.('idle');
  }

  /**
   * Flushes all queued remote ICE candidates after a remote description has been set
   */
  private async flushPendingIceCandidates(): Promise<void> {
    if (!this.peerConnection) return;
    if (this.pendingIceCandidates.length === 0) return;

    this.callbacks.onLog?.('sys', 'webrtc', `Applying ${this.pendingIceCandidates.length} queued remote ICE candidates...`);
    for (const candidate of this.pendingIceCandidates) {
      try {
        await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {}
    }
    this.pendingIceCandidates = [];
  }

  /**
   * Activates automated real-time quality and packet loss stats monitoring
   */
  private startStatsMonitoring(): void {
    if (this.statsInterval) clearInterval(this.statsInterval);
    let lastPacketsReceived = 0;
    let lastPacketsLost = 0;
    let isFallbackAudioOnly = false;

    this.statsInterval = setInterval(async () => {
      if (!this.peerConnection || this.peerConnection.connectionState !== 'connected') return;

      try {
        const stats = await this.peerConnection.getStats();
        let inboundVideoStats: any = null;
        let activeCandidatePair: any = null;

        stats.forEach((report) => {
          if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
            inboundVideoStats = report;
          }
          if (report.type === 'candidate-pair' && report.state === 'succeeded') {
            activeCandidatePair = report;
          }
        });

        if (inboundVideoStats) {
          const currentLost = inboundVideoStats.packetsLost || 0;
          const currentReceived = inboundVideoStats.packetsReceived || 0;

          const deltaLost = currentLost - lastPacketsLost;
          const deltaReceived = currentReceived - lastPacketsReceived;
          const totalDelta = deltaLost + deltaReceived;

          if (totalDelta > 20) {
            const lossRatio = deltaLost / totalDelta;
            this.callbacks.onLog?.('sys', 'webrtc', `[Stats Monitor] Video Packet Loss Ratio: ${(lossRatio * 100).toFixed(1)}%`);
            
            if (lossRatio > 0.20 && !isFallbackAudioOnly) {
              isFallbackAudioOnly = true;
              this.callbacks.onLog?.('sys', 'webrtc', '[QUALITY FALLBACK] Heavy packet loss (>20%) detected. Demoting to Audio-Only.');
              this.toggleCamera(false);
            }
          }

          lastPacketsLost = currentLost;
          lastPacketsReceived = currentReceived;
        }

        if (activeCandidatePair && activeCandidatePair.currentRoundTripTime) {
          const rtt = activeCandidatePair.currentRoundTripTime * 1000;
          this.callbacks.onLog?.('sys', 'webrtc', `[Stats Monitor] Network Round-Trip Time (RTT): ${rtt.toFixed(0)}ms`);
          if (rtt > 800 && !isFallbackAudioOnly) {
            isFallbackAudioOnly = true;
            this.callbacks.onLog?.('sys', 'webrtc', '[QUALITY FALLBACK] High latency (>800ms) detected. Demoting to Audio-Only.');
            this.toggleCamera(false);
          }
        }
      } catch (e) {
        // Stats are not ready
      }
    }, 3000);
  }

  /**
   * Cleans up the quality stats monitor timer
   */
  private stopStatsMonitoring(): void {
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = null;
    }
  }
}
