import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  PhoneOff,
  Mic,
  MicOff,
  VideoOff,
  Video as VideoIcon,
  CameraOff,
  Sparkles,
  Pin,
  RefreshCw,
  X,
  Lock,
  Check,
  UserPlus,
  Search,
  Hand,
  ScreenShare,
  ScreenShareOff,
  PictureInPicture2,
  Bookmark,
  AudioLines,
  Volume2,
  WifiOff,
} from "lucide-react";
import { useCallStore } from "../store/callStore";
import { useCallBookmarksStore } from "../store/callBookmarksStore";
import { applySpatialAudio, type SpatialAudioHandle } from "../lib/e2e/calling/spatialAudio";
import { mockUsers } from "../lib/mock/mockData";
import { MOCK_CHATS } from "../lib/mock/mockChatDirectory";
import { useAuthStore } from "../store/authStore";
import { GroupCallGrid } from "./calling/GroupCallGrid";
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { useRemoteSpeaking } from '../lib/e2e/calling/useRemoteSpeaking';
import { applyAudioOutput } from '../lib/calling/audioDevices';
import { useWakeLock } from '../lib/calling/useWakeLock';
import { CALL_THEME } from '../lib/calling/callTheme';
import { flashToast } from '../lib/flashToast';
import { CallSoundSheet } from './calling/CallSoundSheet';

// Binds a live MediaStream (from the real WebRTC call engine) to a <video>
// element. Renders nothing (returns null-equivalent empty fragment styling)
// when there's no stream yet, so the existing decorative gradient/avatar
// background still shows through underneath. Forwards a ref to the
// underlying <video> element (Phase 11) so callers can drive the real
// browser Picture-in-Picture API on it.
const StreamVideo = React.forwardRef<
  HTMLVideoElement,
  {
    stream: MediaStream | null;
    muted?: boolean;
    mirrored?: boolean;
    className?: string;
  }
>(({ stream, muted, mirrored, className }, forwardedRef) => {
  const localRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (localRef.current) {
      localRef.current.srcObject = stream || null;
    }
  }, [stream]);

  const hasVideoTrack = !!stream && stream.getVideoTracks().length > 0;

  return (
    <video
      ref={(el) => {
        localRef.current = el;
        if (typeof forwardedRef === "function") forwardedRef(el);
        else if (forwardedRef) forwardedRef.current = el;
      }}
      autoPlay
      playsInline
      muted={muted}
      className={`${className || ""} ${hasVideoTrack ? "opacity-100" : "opacity-0 pointer-events-none"} transition-opacity duration-300 ${mirrored ? "-scale-x-100" : ""}`}
    />
  );
});

const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0)
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};

const filterGradients = {
  normal: "from-neon-purple-2 via-neon-purple to-[#4F46E5]",
  cool: "from-[#0ea5e9] via-[#0284c7] to-[#0369a1]",
  neon: "from-[#84cc16] via-[#eab308] to-skrim-success",
  soft: "from-[#f472b6] via-[#fb7185] to-[#f43f5e]",
  gold: "from-[#facc15] via-[#eab308] to-[#ca8a04]",
  ocean: "from-[#0891b2] via-[#0d9488] to-[#0f766e]",
};

// Particles component
const Particles = () => {
  const [particles, setParticles] = useState<
    { x: number; y: number; d: number; o: number; s: number }[]
  >([]);
  useEffect(() => {
    setParticles(
      Array.from({ length: 30 }).map(() => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        d: Math.random() * 8 + 5,
        o: Math.random() * 0.4 + 0.1,
        s: Math.random() * 2 + 1,
      })),
    );
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      {particles.map((st, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-white rounded-full mix-blend-screen"
          initial={{ x: st.x, y: st.y, opacity: st.o, scale: st.s }}
          animate={{
            y: st.y - 100 - Math.random() * 100,
            opacity: [st.o, Math.random() * 0.8 + 0.2, 0],
          }}
          transition={{ duration: st.d, repeat: Infinity, ease: "linear" }}
        />
      ))}
    </div>
  );
};

export default function VideoCallScreen() {
  const store = useCallStore();

  // Phase 11.5: identity for the local tile in a group call's grid — same
  // userId fallback chain established by Phase 6's self-sync code
  // (ChatThreadScreen.tsx) and Phase 7's deviceRegistration.ts, so this
  // matches whatever id the signaling server/other participants already
  // know this account by.
  const authUser = useAuthStore((s) => s.user);
  const myUserId = authUser?.id || authUser?.username || "me";
  const myDisplayName = authUser?.displayName || authUser?.username || "You";
  const myAvatar = authUser?.avatar as string | undefined;

  // Bugfix (Phase 11.5): every "end call" button below previously called
  // store.endCall directly, which is 1:1-only (see the unmount effect's
  // doc comment above for why that's wrong for a group call).
  const handleEndCall = () => {
    if (store.isGroupCall) store.endGroupCall();
    else store.endCall();
  };

  // Stop media tracks and end call immediately if the component unmounts
  useEffect(() => {
    return () => {
      const s = useCallStore.getState();
      if (s.isActive) {
        // Bugfix (Phase 11.5): a group call must be torn down via
        // endGroupCall() — it calls callEngine.leaveGroupCall() (which
        // tears down the mesh/SFU group session and rejoins the shared 1:1
        // room) and clears isGroupCall/groupRoomId/participants. endCall()
        // only calls callEngine.hangup(), which acts on the separate 1:1
        // `manager` and never touches a group session at all.
        if (s.isGroupCall) s.endGroupCall();
        else s.endCall();
      }
    };
  }, []);

  const [showEncryptTooltip, setShowEncryptTooltip] = useState(false);
  // CALL-B09: real "they're talking" from their audio, plus their mic / camera state.
  const peerId = store.contact?.signalingUserId || store.contact?.id || '';
  const peerMedia = store.remoteMediaState[peerId];
  const peerMuted = !!peerMedia?.muted;
  const peerCameraOff = !!peerMedia?.cameraOff;
  const isSpeaking = useRemoteSpeaking(store.state === 'active' ? store.remoteStream : null, peerMuted);
  const [showControls, setShowControls] = useState(true);

  const [showFilters, setShowFilters] = useState(false);
  const [showPinInput, setShowPinInput] = useState(false);
  const [pinText, setPinText] = useState("");

  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [asyncFollowers, setAsyncFollowers] = useState<string[]>([]);
  const [asyncFollowing, setAsyncFollowing] = useState<string[]>([]);

  // Phase 11: call extras.
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const spatialHandleRef = useRef<SpatialAudioHandle | null>(null);
  const [spatializedRemoteStream, setSpatializedRemoteStream] = useState<MediaStream | null>(null);

  // Prune old incoming reaction bursts periodically — same lifetime
  // convention as streaming's ReactionBurst.tsx.
  useEffect(() => {
    const interval = setInterval(() => store.clearOldReactionEvents(4000), 1000);
    return () => clearInterval(interval);
  }, []);

  // Render an incoming reaction from another participant as the SAME
  // floating-emoji burst the local tap gesture already produces, at a
  // random position so multiple simultaneous reactions don't stack
  // exactly on top of each other.
  const lastRenderedReactionId = useRef<string | null>(null);
  useEffect(() => {
    const latest = store.reactionEvents[store.reactionEvents.length - 1];
    if (!latest || latest.id === lastRenderedReactionId.current) return;
    lastRenderedReactionId.current = latest.id;
    const newEmoji = {
      id: emojiIdCounter.current++,
      emoji: latest.emoji,
      x: Math.random() * window.innerWidth,
      y: window.innerHeight * 0.4 + Math.random() * window.innerHeight * 0.3,
    };
    setEmojis((prev) => [...prev, newEmoji]);
    setTimeout(() => {
      setEmojis((prev) => prev.filter((em) => em.id !== newEmoji.id));
    }, 2000);
  }, [store.reactionEvents]);

  // Spatial audio: re-pan whenever the toggle or the underlying remote
  // stream changes. Purely client-side (Web Audio API) — see
  // spatialAudio.ts's module doc comment on why this is topology-agnostic.
  useEffect(() => {
    spatialHandleRef.current?.dispose();
    spatialHandleRef.current = null;

    if (!store.spatialAudioEnabled || !store.remoteStream) {
      setSpatializedRemoteStream(null);
      return;
    }
    const handle = applySpatialAudio(store.remoteStream, 0); // 1:1 call — centered; see this component's own doc note on group-call UI not existing yet
    spatialHandleRef.current = handle;
    setSpatializedRemoteStream(handle.outputStream);

    return () => {
      handle.dispose();
    };
  }, [store.spatialAudioEnabled, store.remoteStream]);

  const handleTogglePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (remoteVideoRef.current && document.pictureInPictureEnabled) {
        await remoteVideoRef.current.requestPictureInPicture();
      }
    } catch (err) {
      console.warn("Picture-in-Picture failed:", err);
    }
  };

  const handleBookmarkCall = () => {
    if (!store.contact) return;
    // CALL-B15: say "bookmarked" only once the server saved it.
    void useCallBookmarksStore.getState().addBookmark({
      // CALL-B22: the real user id, so "Saved calls" can open the chat.
      contactId: store.contact.signalingUserId || store.contact.id,
      contactName: store.contact.name,
      contactAvatar: store.contact.avatar,
      type: store.type,
      isGroupCall: store.isGroupCall,
      durationAtBookmark: store.duration,
    }).then(ok => {
      setBookmarkToast(ok ? "Call bookmarked 🔖" : "Couldn't save this call. Try again.");
      setTimeout(() => setBookmarkToast(null), 2500);
    });
  };

  useEffect(() => {
    if (showAddUserModal) {
      let active = true;
      setLoadingParticipants(true);
      const load = async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (active) {
          // Real people only (no sample names).
          let f: string[] = [];
          let fol: string[] = [];
          try {
            const dataF = localStorage.getItem("skrimchat_followers");
            if (dataF) {
              const parsed = JSON.parse(dataF);
              if (Array.isArray(parsed)) f = parsed;
            }
            const dataFol = localStorage.getItem("skrimchat_following");
            if (dataFol) {
              const parsed = JSON.parse(dataFol);
              if (Array.isArray(parsed)) fol = parsed;
            }
          } catch (e) {}
          setAsyncFollowers(f);
          setAsyncFollowing(fol);
          setLoadingParticipants(false);
        }
      };
      load();
      return () => { active = false; };
    }
  }, [showAddUserModal]);

  const [activeTab, setActiveTab] = useState<"connect" | "followers" | "following">("connect");
  const [searchQuery, setSearchQuery] = useState("");
  const [addedToast, setAddedToast] = useState<string | null>(null);

  const [emojis, setEmojis] = useState<
    { id: number; emoji: string; x: number; y: number }[]
  >([]);
  let emojiIdCounter = useRef(0);

  const [controlsTimeout, setControlsTimeout] = useState<any>(null);
  const [isSwapped, setIsSwapped] = useState(false);

  // NOTE: state transitions (outgoing -> connecting -> active) are now driven
  // by the real WebRTC call engine (see store/callStore.ts), not a demo timer.

  // Duration timer
  useEffect(() => {
    if (store.state === "active") {
      const interval = setInterval(() => {
        if (store.startTime) {
          store.setDuration(Math.floor((Date.now() - store.startTime) / 1000));
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [store.state, store.startTime]);


  // NOTE: networkQuality is now driven by the real RTCPeerConnection state
  // (see store/callStore.ts wiring to callEngine's connectionStateChange).

  // Auto-hide controls
  const lastMouseShowRef = useRef(0);
  const resetControlsTimeout = () => {
    setShowControls(true);
    if (controlsTimeout) clearTimeout(controlsTimeout);
    if (store.state === "active") {
      const t = setTimeout(() => {
        setShowControls(false);
      }, 3000);
      setControlsTimeout(t);
    }
  };

  useEffect(() => {
    if (store.state === "active") {
      resetControlsTimeout();
    } else {
      setShowControls(true);
      if (controlsTimeout) clearTimeout(controlsTimeout);
    }
    return () => {
      if (controlsTimeout) clearTimeout(controlsTimeout);
    };
  }, [store.state]);

  // Phase 12: a group call started from ChatThreadScreen's inline
  // collaboration room (GroupCollabCallPanel) owns the call UI itself —
  // don't also pop open this full-screen overlay on top of it. Never true
  // for a 1:1 call (nothing sets collabRoomActive in that path), so this
  // has no effect there.
  // Round 5 (CALL-I07): keep the screen on during the call, and offer audio
  // only when the signal is poor instead of blurring the picture.
  useWakeLock(store.isActive && store.type === "video" && store.state === "active");
  const [showSound, setShowSound] = useState(false);
  const [audioOnlyDismissed, setAudioOnlyDismissed] = useState(false);
  useEffect(() => {
    if (store.networkQuality === "good") setAudioOnlyDismissed(false);
  }, [store.networkQuality]);
  // Round 5 (CALL-I03): play through the output picked in the Sound sheet.
  useEffect(() => {
    applyAudioOutput(remoteVideoRef.current, store.audioOutputId);
  }, [store.audioOutputId, store.remoteStream, spatializedRemoteStream]);
  // Low-data mode carries over from the last call once this one is live.
  useEffect(() => {
    if (store.state === "active" && store.lowDataMode && !store.isGroupCall) store.setLowDataMode(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.state]);

  if (!store.isActive || store.type !== "video" || (store.isGroupCall && store.collabRoomActive)) return null;

  const handleScreenTap = (e: React.MouseEvent) => {
    resetControlsTimeout();

    if (store.state === "active") {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Don't burst if tapping controls or modals (basic y check)
      if (y > window.innerHeight - 150) return;

      const possibleEmojis = ["❤️", "🔥", "😂", "😮", "👏"];
      const burstEmoji =
        possibleEmojis[Math.floor(Math.random() * possibleEmojis.length)];

      const newEmoji = {
        id: emojiIdCounter.current++,
        emoji: burstEmoji,
        x,
        y,
      };
      setEmojis((prev) => [...prev, newEmoji]);
      setTimeout(() => {
        setEmojis((prev) => prev.filter((em) => em.id !== newEmoji.id));
      }, 2000);
      // Phase 11: this tap gesture now sends a REAL reaction (the existing
      // plain "reaction" WS message, already working unmodified in call
      // rooms) rather than only animating locally.
      store.sendCallReaction(burstEmoji);
    }
  };

  const handlePinSubmit = () => {
    if (pinText.trim() && store.setPinnedMessage) {
      store.setPinnedMessage(pinText.trim());
      setShowPinInput(false);
      setPinText("");
      setTimeout(() => {
        store.setPinnedMessage(null);
      }, 5000);
    }
  };

  const currentGradient = store.activeFilter
    ? filterGradients[store.activeFilter as keyof typeof filterGradients] ||
      filterGradients.normal
    : filterGradients.normal;

  // Render minimized state
  if (store.isMinimized) {
    return (
      <motion.div
        drag
        dragMomentum={false}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        className="fixed bottom-24 right-4 z-[9999] w-[160px] h-[240px] rounded-2xl overflow-hidden shadow-2xl border border-white/20 cursor-move"
      >
        <div
          className={`w-full h-full bg-gradient-to-br ${currentGradient} animate-pulse flex flex-col justify-end p-3 relative`}
        >
          <div className="absolute inset-0 bg-black/20" />
          <div className="relative z-10">
            <div className="text-white text-xs font-bold truncate">
              {store.contact?.name}
            </div>
            <div className="text-white/80 text-[10px]">
              {formatTime(store.duration)}
            </div>
            <div className="flex justify-between mt-2">
              <button
                onClick={() => store.setMinimized(false)}
                className="bg-white/20 hover:bg-white/30 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-white"
              >
                Full
              </button>
              <button
                onClick={handleEndCall}
                className="bg-red-500/80 hover:bg-red-500 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-white"
              >
                End
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0, borderRadius: "100%" }}
      animate={{ scale: 1, opacity: 1, borderRadius: "0%" }}
      exit={{ scale: 0, opacity: 0, borderRadius: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className={`fixed inset-0 z-[9999] ${CALL_THEME.screen} flex flex-col overflow-hidden font-sans`}
      onClick={handleScreenTap}
      onMouseMove={() => {
        // On a computer, moving the mouse brings the hidden controls back.
        const now = Date.now();
        if (now - lastMouseShowRef.current < 500) return;
        lastMouseShowRef.current = now;
        resetControlsTimeout();
      }}
    >
      {/* 
        =============================================
        BACKGROUNDS & LAYOUTS
        =============================================
      */}
      {store.state === "active" && store.isGroupCall ? (
        <GroupCallGrid
          mode="video"
          myUserId={myUserId}
          myName={myDisplayName}
          myAvatar={myAvatar}
          localStream={store.localStream}
          isCameraOff={store.isCameraOff}
          isMuted={store.isMuted}
          cameraFacing={store.cameraFacing}
          participants={store.participants}
          remoteStreams={store.groupRemoteStreams}
          raisedHandUserIds={store.raisedHandUserIds}
          myHandRaised={store.myHandRaised}
          activeSpeakerUserId={store.activeSpeakerUserId}
          reactionEvents={store.reactionEvents}
          remoteScreenShareStream={store.remoteScreenShareStream}
          remoteScreenShareUserId={store.remoteScreenShareUserId}
          spatialAudioEnabled={store.spatialAudioEnabled}
        />
      ) : store.state === "active" ? (
        <div className="absolute inset-0 flex flex-col lg:flex-row lg:p-6 lg:pb-32 gap-4 lg:gap-6 bg-black">
          {/* Their Video — or their screen share, when active (Phase 11: takes over the main viewport, matching typical screen-share UX; their camera is de-emphasized while a share is live). */}
          <div
            className={`relative flex-1 rounded-none lg:rounded-3xl overflow-hidden transition-all duration-1000 ${CALL_THEME.videoStage}`}
          >
            <Particles />
            {store.remoteScreenShareStream ? (
              <StreamVideo
                stream={store.remoteScreenShareStream}
                className="absolute inset-0 w-full h-full object-contain bg-black z-[1]"
              />
            ) : (
              <StreamVideo
                ref={remoteVideoRef}
                stream={spatializedRemoteStream ?? store.remoteStream}
                className={`absolute inset-0 w-full h-full object-cover z-[1] ${peerCameraOff ? "invisible" : ""}`}
              />
            )}
            {peerCameraOff && !store.remoteScreenShareStream && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5 border border-white/10">
                <VideoOff className="w-3.5 h-3.5" /> Camera off
              </div>
            )}
            {store.remoteScreenShareStream && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5 border border-white/10">
                <ScreenShare className="w-3.5 h-3.5" /> {store.contact?.name} is sharing their screen
              </div>
            )}
            {isSpeaking && !store.remoteScreenShareStream && (
              <div className="absolute inset-0 border-[6px] border-skrim-success/50 rounded-none lg:rounded-3xl shadow-[inset_0_0_50px_rgba(34,197,94,0.3)] animate-pulse" />
            )}
            <div className="absolute inset-0 flex items-center justify-center">
              {store.contact?.avatar ? (
                <img
                  src={store.contact.avatar || null}
                  className="w-24 h-24 lg:w-32 lg:h-32 rounded-full shadow-[0_0_30px_rgba(255,255,255,0.2)]"
                />
              ) : (
                <div className="w-24 h-24 lg:w-32 lg:h-32 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white text-3xl lg:text-5xl font-bold shadow-[0_0_30px_rgba(255,255,255,0.2)] border border-white/20">
                  {store.contact?.name.charAt(0)}
                </div>
              )}
            </div>
            <div className="absolute bottom-6 lg:bottom-8 left-6 z-10 flex flex-col gap-2">
              <div className="bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full text-white text-sm font-medium border border-white/10 shadow-lg flex items-center gap-2">
                {store.contact?.name}
                {peerMuted && <MicOff className="w-4 h-4 text-red-400" aria-label="Muted" />}
                {store.contact && (store.raisedHandUserIds.has(store.contact.id) || (!!store.contact.signalingUserId && store.raisedHandUserIds.has(store.contact.signalingUserId))) && (
                  <Hand className="w-4 h-4 text-yellow-400" />
                )}
              </div>
            </div>
          </div>

          {/* Your Video (PiP on mobile, Side by side on desktop) */}
          {/* Desktop view */}
          <div className="hidden lg:block relative flex-1 rounded-3xl overflow-hidden shadow-2xl border border-white/20">
            <div
              className={`w-full h-full bg-gradient-to-br ${currentGradient} relative ${store.isCameraOff ? "bg-black bg-none" : ""} ${store.isBlurEnabled ? "backdrop-blur-xl" : ""}`}
            >
              <div className="absolute inset-0 opacity-[0.03] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,#fff_2px,#fff_4px)] pointer-events-none" />
              <StreamVideo
                stream={store.isCameraOff ? null : store.localStream}
                muted
                mirrored={store.cameraFacing === "front"}
                className="absolute inset-0 w-full h-full object-cover z-[1]"
              />
              <div
                className={`absolute inset-0 flex items-center justify-center text-white font-bold text-6xl opacity-50 ${store.cameraFacing === "back" ? "-scale-x-100" : ""} transition-transform duration-500`}
              >
                {store.isCameraOff ? (
                  <CameraOff className="w-16 h-16 opacity-50" />
                ) : (
                  "R"
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Outgoing/Incoming background: Your Camera Mock */
        <div
          className={`absolute inset-0 transition-colors duration-[3000ms] bg-gradient-to-br ${currentGradient} ${store.isBlurEnabled ? "backdrop-blur-xl" : ""}`}
        >
          <div className="absolute inset-0 opacity-[0.03] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,#fff_2px,#fff_4px)] pointer-events-none" />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              className={`text-white text-9xl font-bold opacity-30 ${store.cameraFacing === "back" ? "-scale-x-100" : ""} transition-transform duration-500`}
            >
              R
            </div>
          </div>
        </div>
      )}

      {/* 
        =============================================
        TOP BAR 
        =============================================
      */}
      {store.state === "active" && !store.isGroupCall && store.networkQuality === "poor" && !store.isCameraOff && !audioOnlyDismissed && (
        <div
          className="absolute top-20 left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,22rem)] rounded-2xl bg-black/70 backdrop-blur-xl border border-white/10 p-3 flex items-center gap-3"
          role="status"
          data-testid="audio-only-offer"
          onClick={(e) => e.stopPropagation()}
        >
          <WifiOff className="w-5 h-5 text-yellow-400 shrink-0" />
          <p className="flex-1 text-white text-[13px] leading-snug">The signal is weak. Audio only keeps the call clear.</p>
          <button
            type="button"
            onClick={() => { store.toggleCamera(); flashToast("Switched to audio only. Turn your camera back on any time."); }}
            className="min-h-11 px-3 rounded-full bg-white text-black text-xs font-bold"
          >
            Audio only
          </button>
          <button type="button" onClick={() => setAudioOnlyDismissed(true)} aria-label="Keep video" className="w-11 h-11 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <CallSoundSheet open={showSound} onClose={() => setShowSound(false)} video={!store.isGroupCall} />

      <div
        className={`absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-50 transition-opacity duration-500 ${showControls || store.state !== "active" ? "opacity-100" : "opacity-30"}`}
      >
        <div className="text-white text-lg font-medium drop-shadow-md tracking-wider">
          {store.state === "active"
            ? formatTime(store.duration)
            : "SkrimVision"}
        </div>

        <div className="flex items-center gap-4">
          {store.networkQuality !== "good" && store.state === "active" && (
            <div
              className={`px-2 py-1 rounded bg-black/40 backdrop-blur-md text-xs font-bold ${store.networkQuality === "poor" ? "text-red-500" : "text-yellow-500"}`}
            >
              {store.networkQuality === "poor" ? "Poor Signal" : "Weak Signal"}
            </div>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); setShowSound(true); }}
            aria-label="Sound: speaker, Bluetooth, microphone and data"
            aria-haspopup="dialog"
            className="w-11 h-11 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white/90 hover:bg-black/40 transition-colors border border-white/10"
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowEncryptTooltip(true)}
            aria-label="Encryption info"
            className="w-11 h-11 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white/90 hover:bg-black/40 transition-colors border border-white/10"
          >
            <Lock className="w-5 h-5" />
          </button>
          <button
            onClick={() => store.setMinimized(true)}
            aria-label="Minimise call"
            className="w-11 h-11 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white/90 hover:bg-black/40 transition-colors border border-white/10"
          >
            <VideoIcon className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 
        =============================================
        OUTGOING STATE
        =============================================
      */}
      {store.state === "connecting" && (
        <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
          <p className="text-white/80 text-lg font-medium animate-pulse">Connecting…</p>
        </div>
      )}

      {store.state === "outgoing" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-white/20 rounded-2xl blur-xl animate-pulse" />
            <div className="bg-white/10 backdrop-blur-xl border border-white/20 p-6 rounded-2xl flex flex-col items-center shadow-2xl relative z-10 w-64">
              {/* CALL-B10: a real picture (theirs, or the default one) instead of a big letter. */}
              <img
                src={store.contact?.avatar || DEFAULT_AVATAR}
                alt=""
                className="w-20 h-20 rounded-full object-cover shadow-lg border-2 border-white/50 mb-4"
              />
              <h2 className="text-white text-xl font-bold text-center mb-1 drop-shadow-md break-words max-w-full">
                {store.contact?.name}
              </h2>
              <p className="text-white/80 animate-pulse">Ringing...</p>
            </div>
          </div>

          <div className="flex gap-2 mb-20">
            <span
              className="w-2 h-2 rounded-full bg-white/50 animate-bounce"
              style={{ animationDelay: "0ms" }}
            />
            <span
              className="w-2 h-2 rounded-full bg-white/50 animate-bounce"
              style={{ animationDelay: "150ms" }}
            />
            <span
              className="w-2 h-2 rounded-full bg-white/50 animate-bounce"
              style={{ animationDelay: "300ms" }}
            />
            <span
              className="w-2 h-2 rounded-full bg-white/50 animate-bounce"
              style={{ animationDelay: "450ms" }}
            />
            <span
              className="w-2 h-2 rounded-full bg-white/50 animate-bounce"
              style={{ animationDelay: "600ms" }}
            />
          </div>

          <button
            onClick={handleEndCall}
            aria-label="Cancel call"
            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-lg pointer-events-auto transition-transform hover:scale-105 active:scale-95"
          >
            <PhoneOff className="w-6 h-6 text-white" />
          </button>
        </div>
      )}

      {/* 
        =============================================
        INCOMING STATE
        =============================================
      */}
      {store.state === "incoming" && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 sm:p-8 overflow-y-auto bg-gradient-to-b from-[#1a0b2e]/90 via-[#12081f]/90 to-black/90 backdrop-blur-xl">
          <div className="flex-1 flex flex-col items-center justify-center">
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-black/20 backdrop-blur-md p-6 sm:p-8 rounded-3xl border border-white/20 flex flex-col items-center mb-8 sm:mb-12 shadow-2xl"
            >
              <img
                src={store.contact?.avatar || DEFAULT_AVATAR}
                alt=""
                className="w-24 h-24 rounded-full object-cover shadow-lg border-2 border-white/50 mb-6"
              />
              <h1 className="text-white text-2xl font-bold mb-2 text-center break-words max-w-[16rem]">
                {store.contact?.name}
              </h1>
              <div className="text-white/80 text-sm flex items-center gap-2">
                <Lock className="w-3.5 h-3.5" /> Video call · end-to-end encrypted
              </div>
            </motion.div>

            <div className="flex w-full max-w-sm justify-between gap-6 px-4">
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={store.declineCall}
                  aria-label="Decline call"
                  className="w-20 h-20 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center shadow-[0_0_30px_rgba(239,68,68,0.4)] transition-transform hover:scale-105"
                >
                  <PhoneOff className="w-8 h-8 text-white" />
                </button>
                <span className="text-white font-medium">Decline</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={() => store.acceptCall("video")}
                  aria-label="Answer with video"
                  className="w-20 h-20 rounded-full bg-gradient-to-br from-neon-purple to-neon-blue flex items-center justify-center shadow-[0_0_30px_rgba(157,78,221,0.45)] transition-transform hover:scale-105"
                >
                  <VideoIcon className="w-8 h-8 text-white" />
                </button>
                <span className="text-white font-medium">Answer</span>
              </div>
            </div>

            <button
              onClick={() => store.acceptCall("audio")}
              className="mt-12 min-h-11 px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-medium whitespace-nowrap inline-flex items-center gap-2 transition-colors border border-white/15"
            >
              <Mic className="w-4 h-4" /> Answer with audio only
            </button>
          </div>
        </div>
      )}

      {/* 
        =============================================
        ACTIVE STATE PIP
        =============================================
      */}
      {store.state === "active" && (
        <motion.div
          drag
          dragMomentum={false}
          dragElastic={0}
          className="fixed bottom-40 sm:bottom-28 right-4 sm:right-6 w-[120px] h-[160px] lg:hidden rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20 z-40 cursor-move"
        >
          <div
            className={`w-full h-full bg-gradient-to-br ${currentGradient} relative ${store.isCameraOff ? "bg-black bg-none" : ""} ${store.isBlurEnabled ? "backdrop-blur-xl" : ""}`}
          >
            <StreamVideo
              stream={store.isCameraOff ? null : store.localStream}
              muted
              mirrored={store.cameraFacing === "front"}
              className="absolute inset-0 w-full h-full object-cover z-[1]"
            />
            <div
              className={`absolute inset-0 flex items-center justify-center text-white font-bold text-4xl opacity-50 ${store.cameraFacing === "back" ? "-scale-x-100" : ""} transition-transform duration-500`}
            >
              {store.isCameraOff ? (
                <CameraOff className="w-8 h-8 opacity-50" />
              ) : (
                "R"
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* 
        =============================================
        EMOJI BURSTS
        =============================================
      */}
      <AnimatePresence>
        {emojis.map((em) => (
          <motion.div
            key={em.id}
            initial={{ opacity: 1, y: em.y, x: em.x, scale: 0.5 }}
            animate={{
              opacity: 0,
              y: em.y - 150,
              x: em.x + (Math.random() * 40 - 20),
              scale: 2,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className="fixed z-[9999] pointer-events-none text-4xl drop-shadow-md"
          >
            {em.emoji}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* 
        =============================================
        PINNED MESSAGE
        =============================================
      */}
      <AnimatePresence>
        {store.pinnedMessage && (
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-50 bg-black/50 backdrop-blur-md border border-yellow-500/50 px-4 py-2 rounded-xl"
          >
            <p className="text-white text-lg font-medium flex items-center gap-2">
              <Pin className="w-4 h-4 text-yellow-500" /> {store.pinnedMessage}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 
        =============================================
        CONTROLS (BOTTOM)
        =============================================
      */}
      <AnimatePresence>
        {/* Shown while connecting too, so hang-up, mute and camera are
            always reachable (a call stuck connecting used to have no way
            out). The bar wraps onto a second row on narrow phones instead
            of running off the screen, and sits above the phone's home bar. */}
        {(store.state === "active" || store.state === "connecting") && showControls && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            data-testid="video-call-controls"
            className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-2 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none"
            onClick={(e) => e.stopPropagation()}
          >
          <div className="pointer-events-auto max-w-full bg-black/60 backdrop-blur-xl border border-white/10 rounded-3xl px-2 py-2 sm:px-6 sm:py-4 flex flex-wrap items-center justify-center gap-1 sm:gap-4 shadow-2xl">
            <button
              onClick={() => {
                store.toggleMute();
                resetControlsTimeout();
              }}
              aria-label={store.isMuted ? "Unmute" : "Mute"}
              aria-pressed={store.isMuted}
              className={`p-3 rounded-full flex flex-col items-center gap-1 transition-colors ${store.isMuted ? "bg-white text-black" : "text-white hover:bg-white/10"}`}
            >
              {store.isMuted ? (
                <MicOff className="w-6 h-6" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </button>

            <button
              onClick={() => {
                store.toggleCamera();
                resetControlsTimeout();
              }}
              aria-label={store.isCameraOff ? "Turn camera on" : "Turn camera off"}
              aria-pressed={store.isCameraOff}
              className={`p-3 rounded-full flex flex-col items-center gap-1 transition-colors ${store.isCameraOff ? "bg-white text-black" : "text-white hover:bg-white/10"}`}
            >
              {store.isCameraOff ? (
                <CameraOff className="w-6 h-6" />
              ) : (
                <VideoIcon className="w-6 h-6" />
              )}
            </button>

            <button
              onClick={() => {
                store.toggleCameraFacing();
                resetControlsTimeout();
              }}
              aria-label="Switch camera"
              className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <RefreshCw className="w-6 h-6" />
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setShowFilters(!showFilters);
                  resetControlsTimeout();
                }}
                aria-label="Visual effects"
                aria-expanded={showFilters}
                className={`p-3 rounded-full transition-colors ${store.isBlurEnabled || store.activeFilter !== "normal" ? "bg-neon-purple/20 text-neon-purple" : "text-white hover:bg-white/10"}`}
              >
                <Sparkles className="w-6 h-6" />
              </button>

              {/* Visual Effects Menu */}
              <AnimatePresence>
                {showFilters && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4 p-4 bg-black/80 backdrop-blur-xl rounded-2xl border border-white/10 w-64"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-white font-medium">
                        Visual Effects
                      </span>
                      <button
                        onClick={() => setShowFilters(false)}
                        aria-label="Close"
                        className="text-white/60 hover:text-white hit-44 relative"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {Object.keys(filterGradients).map((key) => (
                        <button
                          key={key}
                          onClick={() => {
                            if (store.setFilter) store.setFilter(key as any);
                            setShowFilters(false);
                          }}
                          className={`px-3 py-2 rounded-lg text-sm font-medium capitalize text-center border transition-all ${store.activeFilter === key ? "border-neon-purple text-neon-purple bg-neon-purple/10" : "border-white/10 text-white/80 hover:bg-white/5"}`}
                        >
                          {key}
                        </button>
                      ))}
                    </div>

                    <div className="mt-4 pt-4 border-t border-white/10">
                      <button
                        onClick={() => {
                          if (store.toggleBlur) store.toggleBlur();
                        }}
                        className={`w-full py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-all border ${store.isBlurEnabled ? "border-neon-purple bg-neon-purple/10 text-neon-purple" : "border-white/10 text-white hover:bg-white/5"}`}
                      >
                        {store.isBlurEnabled ? <Check size={16} /> : null}{" "}
                        Background Blur
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setShowPinInput(!showPinInput);
                  resetControlsTimeout();
                }}
                aria-label="Post a note"
                aria-expanded={showPinInput}
                className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
              >
                <Pin className="w-6 h-6" />
              </button>

              {showPinInput && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4 p-3 bg-black/80 backdrop-blur-xl rounded-xl border border-white/10 flex items-center gap-2 w-64">
                  <input
                    type="text"
                    value={pinText}
                    onChange={(e) => setPinText(e.target.value)}
                    placeholder="Send a note..."
                    className="bg-white/10 text-white placeholder-white/50 px-3 py-1.5 rounded-lg flex-1 outline-none text-sm"
                    autoFocus
                  />
                  <button
                    onClick={handlePinSubmit}
                    className="bg-neon-purple text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-[#901BE8]"
                  >
                    Post
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                void store.toggleScreenShare();
                resetControlsTimeout();
              }}
              className={`p-3 rounded-full transition-colors ${store.isScreenSharing ? "bg-neon-blue/20 text-neon-blue" : "text-white hover:bg-white/10"}`}
              title={store.isScreenSharing ? "Stop sharing screen" : "Share screen"}
              aria-label={store.isScreenSharing ? "Stop sharing screen" : "Share screen"}
            >
              {store.isScreenSharing ? <ScreenShareOff className="w-6 h-6" /> : <ScreenShare className="w-6 h-6" />}
            </button>

            <button
              onClick={() => {
                store.toggleRaiseHand();
                resetControlsTimeout();
              }}
              className={`p-3 rounded-full transition-colors ${store.myHandRaised ? "bg-yellow-400/20 text-yellow-400" : "text-white hover:bg-white/10"}`}
              title={store.myHandRaised ? "Lower hand" : "Raise hand"}
              aria-label={store.myHandRaised ? "Lower hand" : "Raise hand"}
            >
              <Hand className="w-6 h-6" />
            </button>

            {!store.isGroupCall && (
              <button
                onClick={() => {
                  void handleTogglePiP();
                  resetControlsTimeout();
                }}
                className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
                title="Picture-in-Picture"
                aria-label="Picture-in-picture"
              >
                <PictureInPicture2 className="w-6 h-6" />
              </button>
            )}

            <button
              onClick={() => {
                store.toggleSpatialAudio();
                resetControlsTimeout();
              }}
              className={`p-3 rounded-full transition-colors ${store.spatialAudioEnabled ? "bg-neon-purple/20 text-neon-purple" : "text-white hover:bg-white/10"}`}
              title={store.spatialAudioEnabled ? "Spatial audio on" : "Spatial audio off"}
              aria-label={store.spatialAudioEnabled ? "Turn spatial audio off" : "Turn spatial audio on"}
            >
              <AudioLines className="w-6 h-6" />
            </button>

            <button
              onClick={() => {
                handleBookmarkCall();
                resetControlsTimeout();
              }}
              className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
              title="Bookmark this call"
              aria-label="Bookmark this call"
            >
              <Bookmark className="w-6 h-6" />
            </button>

            <button
              onClick={() => {
                setShowAddUserModal(true);
                resetControlsTimeout();
              }}
              className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
              title="Add user to call"
              aria-label="Add someone to the call"
            >
              <UserPlus className="w-6 h-6" />
            </button>

            <button
              onClick={handleEndCall}
              aria-label="End call"
              className="p-4 rounded-full bg-red-500 hover:bg-red-600 shadow-[0_0_20px_rgba(239,68,68,0.4)] transition-all hover:scale-105 ml-2"
            >
              <PhoneOff className="w-6 h-6 text-white" />
            </button>
          </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 
        =============================================
        ENCRYPT TOOLTIP
        =============================================
      */}
      <AnimatePresence>
        {showEncryptTooltip && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6"
            onClick={() => setShowEncryptTooltip(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-[#111] border border-white/10 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/5">
                <h3 className="text-white font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-green-400" /> SkrimVision
                  Encrypted
                </h3>
                <button aria-label="Close"
                  onClick={() => setShowEncryptTooltip(false)}
                  className="text-white/60 hover:text-white"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="p-6">
                <p className="text-white/80 text-sm mb-6 leading-relaxed">
                  Video + Audio secured with{" "}
                  <span className="text-white font-medium">AES-256-GCM</span>{" "}
                  end-to-end encryption.
                </p>
                <ul className="space-y-3">
                  {[
                    "Video stream encrypted",
                    "Audio stream encrypted",
                    "No recording possible",
                    "Zero server storage",
                  ].map((item, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-3 text-white text-sm"
                    >
                      <span className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center text-green-400">
                        <Check size={12} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Added Participants Overlay */}
      {store.state === "active" && store.addedContacts.length > 0 && (
        <div className="absolute top-24 right-6 z-40 flex flex-col gap-2">
          <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest text-right mr-1">In Call</p>
          <div className="flex flex-col gap-2 items-end">
            {store.addedContacts.map((contact) => (
              <motion.div
                initial={{ opacity: 0, x: 20, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                key={contact.id}
                className="flex items-center gap-2.5 bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-lg"
              >
                <div className="relative">
                  <img src={contact.avatar || null} className="w-8 h-8 rounded-full border border-white/20 object-cover" />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border border-black" />
                </div>
                <span className="text-white text-xs font-semibold pr-1">{contact.name}</span>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <AnimatePresence>
        {showAddUserModal && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setShowAddUserModal(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-[#0D0D19]/95 border border-white/10 rounded-3xl w-full max-w-md overflow-hidden shadow-[0_0_50px_rgba(176,38,255,0.15)] max-h-[80vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="p-5 border-b border-white/10 flex justify-between items-center bg-white/[0.02]">
                <div>
                  <h3 className="text-white font-bold text-lg flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-neon-purple" /> Add to Call
                  </h3>
                  <p className="text-xs text-white/50 mt-0.5">Select a user to add to this SkrimCall</p>
                </div>
                <button aria-label="Close"
                  onClick={() => {
                    setShowAddUserModal(false);
                    setSearchQuery("");
                  }}
                  className="text-white/60 hover:text-white p-1 rounded-full hover:bg-white/5 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Search Bar */}
              <div className="p-4 border-b border-white/5 bg-white/[0.01]">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name or username..."
                    className="w-full bg-white/5 hover:bg-white/10 focus:bg-white/10 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-white placeholder-white/40 text-sm outline-none transition-all focus:border-neon-purple/50"
                  />
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-white/5 text-sm font-semibold bg-white/[0.01]">
                <button
                  onClick={() => setActiveTab("connect")}
                  className={`flex-1 py-3 text-center transition-colors border-b-2 ${
                    activeTab === "connect"
                      ? "border-neon-purple text-white"
                      : "border-transparent text-white/50 hover:text-white/80"
                  }`}
                >
                  Connect
                </button>
                <button
                  onClick={() => setActiveTab("followers")}
                  className={`flex-1 py-3 text-center transition-colors border-b-2 ${
                    activeTab === "followers"
                      ? "border-neon-purple text-white"
                      : "border-transparent text-white/50 hover:text-white/80"
                  }`}
                >
                  Followers
                </button>
                <button
                  onClick={() => setActiveTab("following")}
                  className={`flex-1 py-3 text-center transition-colors border-b-2 ${
                    activeTab === "following"
                      ? "border-neon-purple text-white"
                      : "border-transparent text-white/50 hover:text-white/80"
                  }`}
                >
                  Following
                </button>
              </div>

              {/* User List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-[250px] max-h-[400px]">
                {loadingParticipants ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin mb-3" />
                    <p className="text-[11px] text-gray-500 font-mono tracking-wider">RETRIEVING USERS...</p>
                  </div>
                ) : (
                  (() => {
                    let list: any[] = [];
                    if (activeTab === "connect") {
                      list = MOCK_CHATS.filter(c => !c.isGroup).map(c => ({
                        id: c.id,
                        name: c.name,
                        username: c.username || "",
                        avatar: c.avatar,
                      }));
                    } else if (activeTab === "followers") {
                      list = asyncFollowers.map(uname => {
                        const mu = mockUsers.find(u => u.username === uname);
                        return mu ? {
                          id: mu.id,
                          name: mu.displayName,
                          username: mu.username,
                          avatar: mu.avatar,
                        } : {
                          id: uname,
                          name: uname,
                          username: uname,
                          avatar: DEFAULT_AVATAR,
                        };
                      });
                    } else if (activeTab === "following") {
                      list = asyncFollowing.map(uname => {
                        const mu = mockUsers.find(u => u.username === uname);
                        return mu ? {
                          id: mu.id,
                          name: mu.displayName,
                          username: mu.username,
                          avatar: mu.avatar,
                        } : {
                          id: uname,
                          name: uname,
                          username: uname,
                          avatar: DEFAULT_AVATAR,
                        };
                      });
                    }

                    // Filter by Search Query
                    if (searchQuery.trim()) {
                      const q = searchQuery.toLowerCase();
                      list = list.filter(u => 
                        u.name.toLowerCase().includes(q) || 
                        u.username.toLowerCase().includes(q)
                      );
                    }

                    if (list.length === 0) {
                      return (
                        <div className="h-full flex flex-col items-center justify-center text-center py-8">
                          <p className="text-white/40 text-sm">No users found</p>
                        </div>
                      );
                    }

                    return list.map((user) => {
                      const isAlreadyAdded = store.addedContacts.some(c => c.id === user.id || c.name === user.name);
                      const isMainParticipant = store.contact?.id === user.id || store.contact?.name === user.name;
                      
                      return (
                        <button
                          key={user.id}
                          disabled={isAlreadyAdded || isMainParticipant}
                          onClick={() => {
                            store.addContact({
                              id: user.id,
                              name: user.name,
                              avatar: user.avatar,
                            });
                            setAddedToast(`${user.name} added to call ⚡`);
                            setTimeout(() => setAddedToast(null), 3000);
                          }}
                          className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all border text-left ${
                            isAlreadyAdded || isMainParticipant
                              ? "bg-white/[0.01] border-transparent opacity-50 cursor-not-allowed"
                              : "bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10 active:scale-[0.98]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={user.avatar || null}
                              alt={user.name}
                              className="w-10 h-10 rounded-full object-cover border border-white/10"
                            />
                            <div className="min-w-0">
                              <div className="text-white font-semibold text-sm truncate">{user.name}</div>
                              <div className="text-white/40 text-xs truncate">@{user.username}</div>
                            </div>
                          </div>

                          {isMainParticipant ? (
                            <span className="text-xs text-neon-purple font-medium bg-neon-purple/10 px-2.5 py-1 rounded-full border border-neon-purple/20">
                              Host/Active
                            </span>
                          ) : isAlreadyAdded ? (
                            <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center text-green-400">
                              <Check size={14} />
                            </div>
                          ) : (
                            <span className="text-xs text-white/60 font-semibold bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 rounded-full transition-all">
                              Add
                            </span>
                          )}
                        </button>
                      );
                    });
                  })()
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Alert */}
      <AnimatePresence>
        {addedToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 20, x: "-50%" }}
            className="fixed bottom-32 left-1/2 z-[10050] bg-zinc-900 border border-neon-purple/30 text-white text-sm font-semibold px-5 py-3 rounded-full shadow-[0_0_20px_rgba(176,38,255,0.25)] flex items-center gap-2"
          >
            <span>{addedToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bookmark Toast */}
      <AnimatePresence>
        {bookmarkToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 20, x: "-50%" }}
            className="fixed bottom-32 left-1/2 z-[10050] bg-zinc-900 border border-neon-blue/30 text-white text-sm font-semibold px-5 py-3 rounded-full shadow-[0_0_20px_rgba(0,240,255,0.25)] flex items-center gap-2"
          >
            <span>{bookmarkToast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
