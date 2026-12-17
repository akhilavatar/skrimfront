import { COLORS } from '../constants/colors';
import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Phone, PhoneOff, Mic, MicOff, Volume2, LayoutGrid, UserPlus, X, Lock, MessageSquare, Search, Check, Hand, Bookmark, AudioLines, Smile, Pencil } from 'lucide-react';
import { useCallStore, CallContact } from "../store/callStore";
import { useCallBookmarksStore } from "../store/callBookmarksStore";
import { applySpatialAudio, type SpatialAudioHandle } from "../lib/e2e/calling/spatialAudio";
import { mockUsers } from "../lib/mock/mockData";
import { MOCK_CHATS } from "../lib/mock/mockChatDirectory";
import { useAuthStore } from "../store/authStore";
import { GroupCallGrid } from "./calling/GroupCallGrid";
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { sendChatMessageHeadless } from '../lib/e2e/chatSend';
import { resolveMyUserId } from '../lib/notificationsApi';
import { flashToast } from '../lib/flashToast';
import { useRemoteSpeaking } from '../lib/e2e/calling/useRemoteSpeaking';
import { applyAudioOutput } from '../lib/calling/audioDevices';
import { useWakeLock } from '../lib/calling/useWakeLock';
import { CALL_THEME } from '../lib/calling/callTheme';
import { CallSoundSheet } from './calling/CallSoundSheet';

// Plays the remote peer's live audio track from the real WebRTC call engine.
// Renders no visible UI.
const RemoteAudio: React.FC<{ stream: MediaStream | null; outputId?: string }> = ({ stream, outputId = "" }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream || null;
    }
  }, [stream]);
  // Round 5 (CALL-I03): play through the speaker / Bluetooth picked in the Sound sheet.
  useEffect(() => { applyAudioOutput(ref.current, outputId); }, [outputId, stream]);
  return <audio ref={ref} autoPlay className="hidden" />;
};

const REACTION_EMOJIS = ["❤️", "🔥", "😂", "😮", "👏"];

const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0)
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
};

const DriftingStars = () => {
  // Uses deterministic-like randomness on mount so it's stable
  const [stars, setStars] = useState<
    { x: number; y: number; d: number; o: number; s: number }[]
  >([]);
  useEffect(() => {
    setStars(
      Array.from({ length: 50 }).map(() => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        d: Math.random() * 10 + 10,
        o: Math.random() * 0.5 + 0.1,
        s: Math.random() * 1.5 + 0.5,
      })),
    );
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      {stars.map((st, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-white rounded-full"
          initial={{ x: st.x, y: st.y, opacity: st.o, scale: st.s }}
          animate={{
            x: st.x + (Math.random() > 0.5 ? 50 : -50),
            y: st.y + (Math.random() > 0.5 ? 50 : -50),
            opacity: [st.o, Math.random() * 0.8 + 0.2, st.o],
          }}
          transition={{
            duration: st.d,
            repeat: Infinity,
            ease: "linear",
            repeatType: "reverse",
          }}
        />
      ))}
    </div>
  );
};

const SoundUniverseRing = ({
  isSpeaking,
  isMuted,
  isSpeaker,
}: {
  isSpeaking: boolean;
  isMuted: boolean;
  isSpeaker: boolean;
}) => {
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    let animationFrameId: number;
    let time = 0;
    const TOTAL_POINTS = 32;
    const BASE_RADIUS = 120;

    const animate = () => {
      time += isSpeaking ? 0.08 : 0.03;

      let d = "";
      for (let i = 0; i <= TOTAL_POINTS; i++) {
        const angle = (i / TOTAL_POINTS) * Math.PI * 2;
        const amplitude = isMuted
          ? 0
          : (isSpeaking ? 30 : 8) * (isSpeaker ? 1.5 : 1);
        const noise =
          Math.sin(angle * 5 + time * 2) *
          Math.cos(angle * 3 - time) *
          amplitude;
        const r = BASE_RADIUS + noise;
        const x = 200 + Math.cos(angle) * r;
        const y = 200 + Math.sin(angle) * r;

        if (i === 0) d += `M ${x} ${y}`;
        else d += ` L ${x} ${y}`;
      }

      if (pathRef.current) {
        pathRef.current.setAttribute("d", d);
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();
    return () => cancelAnimationFrame(animationFrameId);
  }, [isSpeaking, isMuted, isSpeaker]);

  return (
    <svg
      width="400"
      height="400"
      viewBox="0 0 400 400"
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-visible z-10 pointer-events-none"
    >
      <defs>
        <linearGradient id="wave-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={COLORS.primary.neonPurple} />
          <stop offset="100%" stopColor="#8A2BE2" />
        </linearGradient>
      </defs>
      <path
        ref={pathRef}
        stroke="url(#wave-grad)"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-all duration-300 shadow-[0_0_15px_var(--color-neon-purple)]"
      />
    </svg>
  );
};

const OrbitingParticles = ({ isSpeaking, isSpeaker, addedContacts }: any) => {
  const particles = Array.from({ length: 12 }).map((_, i) => ({
    id: i,
    distance: 140 + Math.random() * 80 + (isSpeaker ? 40 : 0),
    speed: (isSpeaking ? 3 : 8) + Math.random() * 5,
    size: Math.random() * 4 + 2,
    color: [COLORS.primary.neonPurple, "#fff", "#FF6B35", "#1E90FF"][
      Math.floor(Math.random() * 4)
    ],
  }));

  return (
    <div className="absolute top-1/2 left-1/2 z-20 pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute origin-left"
          initial={{ rotate: Math.random() * 360 }}
          animate={{ rotate: "+=360" }}
          transition={{ duration: p.speed, ease: "linear", repeat: Infinity }}
          style={{ width: p.distance }}
        >
          <div
            className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full shadow-[0_0_10px_currentColor]"
            style={{
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              color: p.color,
            }}
          />
        </motion.div>
      ))}

      {/* Orbiting added contacts */}
      {addedContacts.map((c: any, i: number) => (
        <motion.div
          key={c.id}
          className="absolute origin-left"
          initial={{ rotate: i * 90 }}
          animate={{ rotate: "+=360" }}
          transition={{ duration: 15, ease: "linear", repeat: Infinity }}
          style={{ width: 180 + (isSpeaker ? 40 : 0) }}
        >
          <div
            className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full border-2 border-white shadow-[0_0_15px_var(--color-neon-purple)] overflow-hidden -mt-5 -mr-5 bg-black"
            style={{ transform: "rotate(-" + i * 90 + "deg)" }}
          >
            {c.avatar ? (
              <img
                src={c.avatar || null}
                alt={c.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-neon-purple flex items-center justify-center text-white text-xs font-bold">
                {c.name.charAt(0)}
              </div>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
};

const AvatarRipples = ({
  avatar,
  name,
}: {
  avatar?: string | null;
  name: string;
}) => {
  return (
    <div className="relative flex justify-center items-center z-10 my-10">
      {/* Outward ripples */}
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="absolute w-[120px] h-[120px] rounded-full border-2 border-neon-purple"
          initial={{ scale: 1, opacity: 1 }}
          animate={{ scale: 2.5, opacity: 0 }}
          transition={{
            duration: 2.4,
            repeat: Infinity,
            delay: i * 0.8,
            ease: "easeOut",
          }}
        />
      ))}
      {/* Core Avatar */}
      <div className="relative w-[120px] h-[120px] rounded-full overflow-hidden shadow-[0_0_30px_rgba(176,38,255,0.6)] bg-[#111] z-10">
        {avatar ? (
          <img
            src={avatar || null}
            alt="avatar"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-tr from-neon-purple to-skrim-info flex items-center justify-center text-white text-4xl font-bold">
            {name.charAt(0)}
          </div>
        )}
      </div>
    </div>
  );
};

const AudioCallScreen = () => {
  const store = useCallStore();

  // Phase 11.5: identity for the local tile in a group call's grid — same
  // fallback chain VideoCallScreen.tsx uses (Phase 6/7's established
  // userId convention).
  const authUser = useAuthStore((s) => s.user);
  const myUserId = authUser?.id || authUser?.username || "me";
  const myDisplayName = authUser?.displayName || authUser?.username || "You";
  const myAvatar = authUser?.avatar as string | undefined;

  // Bugfix (Phase 11.5): a group call must be torn down via endGroupCall()
  // (tears down the mesh/SFU session, clears isGroupCall/groupRoomId/
  // participants) — endCall() only calls callEngine.hangup(), which acts
  // on the separate 1:1 `manager` and never touches a group session.
  const handleEndCall = () => {
    if (useCallStore.getState().isGroupCall) useCallStore.getState().endGroupCall();
    else useCallStore.getState().endCall();
  };

  // Stop media tracks and end call immediately if the component unmounts
  useEffect(() => {
    return () => {
      const s = useCallStore.getState();
      if (s.isActive) {
        if (s.isGroupCall) s.endGroupCall();
        else s.endCall();
      }
    };
  }, []);

  const [showEncryptTooltip, setShowEncryptTooltip] = useState(false);
  // CALL-B08: a quick reply declines the call AND sends the text to the caller's chat.
  const [customReply, setCustomReply] = useState<string | null>(null);
  const replyAndDecline = (text: string) => {
    const callerId = store.contact?.signalingUserId || store.contact?.id;
    const me = resolveMyUserId();
    store.declineCall();
    const clean = text.trim();
    if (!callerId || !me || !clean) return;
    void sendChatMessageHeadless(me, callerId, 'live-chat-message', clean, { id: `callreply_${Date.now()}` })
      .then(ok => flashToast(ok ? 'Message sent.' : "Couldn't send your message. Try again from the chat."))
      .catch(() => flashToast("Couldn't send your message. Try again from the chat."));
  };
  // CALL-B09: real "they're talking" from their audio, and their mute state.
  const peerId = store.contact?.signalingUserId || store.contact?.id || '';
  const peerMedia = store.remoteMediaState[peerId];
  const peerMuted = !!peerMedia?.muted;
  const isSpeaking = useRemoteSpeaking(store.state === 'active' ? store.remoteStream : null, peerMuted);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [asyncFollowers, setAsyncFollowers] = useState<string[]>([]);
  const [asyncFollowing, setAsyncFollowing] = useState<string[]>([]);

  // Phase 11: call extras.
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<{ id: number; emoji: string }[]>([]);
  const floatingReactionIdCounter = useRef(0);
  const lastRenderedReactionId = useRef<string | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const spatialHandleRef = useRef<SpatialAudioHandle | null>(null);
  const [spatializedRemoteStream, setSpatializedRemoteStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    const interval = setInterval(() => store.clearOldReactionEvents(4000), 1000);
    return () => clearInterval(interval);
  }, []);

  // Audio calls have no existing tap-to-react gesture (unlike
  // VideoCallScreen) to make real — this screen had zero reaction code at
  // all before this phase, so both sending (the picker below) and
  // receiving (this effect) are new.
  useEffect(() => {
    const latest = store.reactionEvents[store.reactionEvents.length - 1];
    if (!latest || latest.id === lastRenderedReactionId.current) return;
    lastRenderedReactionId.current = latest.id;
    const entry = { id: floatingReactionIdCounter.current++, emoji: latest.emoji };
    setFloatingReactions((prev) => [...prev, entry]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== entry.id));
    }, 2000);
  }, [store.reactionEvents]);

  const handleSendReaction = (emoji: string) => {
    store.sendCallReaction(emoji);
    const entry = { id: floatingReactionIdCounter.current++, emoji };
    setFloatingReactions((prev) => [...prev, entry]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== entry.id));
    }, 2000);
    setShowReactionPicker(false);
  };

  useEffect(() => {
    spatialHandleRef.current?.dispose();
    spatialHandleRef.current = null;

    if (!store.spatialAudioEnabled || !store.remoteStream) {
      setSpatializedRemoteStream(null);
      return;
    }
    const handle = applySpatialAudio(store.remoteStream, 0); // 1:1 call — centered
    spatialHandleRef.current = handle;
    setSpatializedRemoteStream(handle.outputStream);

    return () => {
      handle.dispose();
    };
  }, [store.spatialAudioEnabled, store.remoteStream]);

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


  // NOTE: state transitions (outgoing -> connecting -> active) are now driven
  // by the real WebRTC call engine (see store/callStore.ts), not a demo timer.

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

  // Phase 12: a group call started from ChatThreadScreen's inline
  // collaboration room (GroupCollabCallPanel) owns the call UI itself —
  // don't also pop open this full-screen overlay on top of it. Never true
  // for a 1:1 call (nothing sets collabRoomActive in that path), so this
  // has no effect there.
  // Round 5 (CALL-I07): keep the screen on while talking.
  useWakeLock(store.isActive && store.type === "audio" && store.state === "active");
  const [showSound, setShowSound] = useState(false);

  if (!store.isActive || store.type === "video" || (store.isGroupCall && store.collabRoomActive)) return null;

  if (store.isMinimized) {
    return (
      <motion.div
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -100, opacity: 0 }}
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] bg-[#111]/90 backdrop-blur-md border-l-4 border-l-skrim-success border border-white/10 rounded-full px-5 py-2.5 flex items-center gap-4 shadow-[0_4px_20px_rgba(34,197,94,0.2)]"
      >
        {/* Keep hearing the other person while the call is minimized. */}
        <RemoteAudio stream={spatializedRemoteStream ?? store.remoteStream} outputId={store.audioOutputId} />
        <span className="text-white text-sm font-medium flex items-center gap-2">
          <Phone className="w-4 h-4 text-skrim-success" />
          {store.contact?.name} · {formatTime(store.duration)}
        </span>
        <button
          onClick={() => store.setMinimized(false)}
          className="text-neon-purple-text text-xs font-bold min-h-11 px-2 hover:text-white transition-colors"
        >
          Return
        </button>
        <button
          onClick={handleEndCall}
          aria-label="End call"
          className="bg-red-500/20 text-red-500 rounded-full p-1 hit-44 relative hover:bg-red-500 hover:text-white transition-colors"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </motion.div>
    );
  }

  const renderTopBar = () => (
    <div className="absolute top-12 left-0 right-0 flex justify-between items-center px-8 z-50">
      <button
        onClick={() => store.setMinimized(true)}
        aria-label="Minimise call"
        className="text-white/80 hover:text-white transition-colors p-2.5 rounded-full bg-white/5 backdrop-blur-sm"
      >
        <X className="w-6 h-6" />
      </button>
      <div className="relative">
        <button
          onClick={() => setShowEncryptTooltip(true)}
          aria-label="Encryption info"
          className="text-white/80 hover:text-white transition-colors p-3 rounded-full bg-white/5 backdrop-blur-sm flex items-center gap-2"
        >
          <Lock className="w-5 h-5" />
        </button>
        <AnimatePresence>
          {showEncryptTooltip && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.95 }}
              className="absolute top-full right-0 mt-2 w-56 bg-skrim-surface-2/95 backdrop-blur-md border border-neon-purple/50 shadow-[0_0_15px_rgba(176,38,255,0.3)] rounded-xl py-3 px-4 text-sm text-left z-50 origin-top-right whitespace-normal leading-relaxed"
            >
              <div className="font-bold text-white mb-1">
                🔐 SkrimCall Encrypted
              </div>
              <div className="text-white/80 text-xs">
                This SkrimCall is secured with AES-256. No one can listen in.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <motion.div
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%", opacity: 0 }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className={`fixed inset-0 z-[9999] ${CALL_THEME.screen} flex flex-col justify-between font-sans ${store.state === "incoming" ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden"}`}
    >
      <RemoteAudio stream={spatializedRemoteStream ?? store.remoteStream} outputId={store.audioOutputId} />
      <CallSoundSheet open={showSound} onClose={() => setShowSound(false)} video={false} />
      <DriftingStars />

      {/* BACKGROUND EFFECTS */}
      {store.state === "incoming" && (
        <motion.div
          className="absolute inset-0 z-0 bg-gradient-to-br from-[#1c0a3d] via-[#0b1a3a] to-[#1c0a3d]"
          animate={{ backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"] }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          style={{ backgroundSize: "200% 200%" }}
        />
      )}

      {renderTopBar()}

      {/* Added Participants Overlay */}
      {store.state === "active" && store.addedContacts.length > 0 && (
        <div className="absolute top-24 right-6 z-40 flex flex-col gap-2">
          <p className="text-white/70 text-xs font-bold uppercase tracking-widest text-right mr-1">In call</p>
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

      {/* CALL-B10: while ringing, the page scrolls on short screens instead of the name and buttons overlapping. */}
      <div className={`flex-1 flex flex-col items-center justify-center relative z-10 w-full ${store.state === "incoming" ? "pt-24 pb-6 min-h-0" : "h-full pb-32"}`}>
        {/* OUTGOING / CONNECTING STATE */}
        {(store.state === "outgoing" || store.state === "connecting") && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center"
          >
            <AvatarRipples
              name={store.contact?.name || ""}
              avatar={store.contact?.avatar}
            />
            <div className="mt-8 text-center flex flex-col items-center gap-2">
              <h2 className="text-3xl font-bold text-white mb-2">
                {store.contact?.name}
              </h2>
              <div className="text-neon-purple flex items-center gap-1.5 font-medium text-sm">
                SkrimCall <Lock className="w-3.5 h-3.5" /> Encrypted
              </div>
              <div className="flex items-center gap-3 mt-6">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    animate={{
                      y: [0, -10, 0],
                      backgroundColor: [COLORS.primary.neonPurple, "#FFF", COLORS.primary.neonPurple],
                    }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.2,
                    }}
                    className="w-2 h-2 rounded-full bg-neon-purple"
                  />
                ))}
                <span className="text-white/60 text-lg uppercase tracking-widest">
                  {store.state === "connecting"
                    ? "Connecting..."
                    : "Calling..."}
                </span>
                {[3, 4, 5].map((i) => (
                  <motion.div
                    key={i}
                    animate={{
                      y: [0, -10, 0],
                      backgroundColor: [COLORS.primary.neonPurple, "#FFF", COLORS.primary.neonPurple],
                    }}
                    transition={{
                      duration: 1,
                      repeat: Infinity,
                      delay: i * 0.2,
                    }}
                    className="w-2 h-2 rounded-full bg-neon-purple"
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* INCOMING STATE */}
        {store.state === "incoming" && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center"
          >
            <motion.div
              animate={{ scale: [1, 1.08, 1] }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="relative w-[120px] h-[120px] sm:w-[140px] sm:h-[140px] rounded-full overflow-hidden shadow-[0_0_40px_rgba(176,38,255,0.8)] border-4 border-white/20 z-10 bg-[#111]"
            >
              {store.contact?.avatar ? (
                <img
                  src={store.contact.avatar || null}
                  alt="avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-neon-purple to-skrim-info flex items-center justify-center text-white text-5xl font-bold">
                  {store.contact?.name.charAt(0)}
                </div>
              )}
            </motion.div>

            <div className="mt-8 text-center">
              <h2 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight px-6 break-words">
                {store.contact?.name}
              </h2>
              <p className="text-white/70 text-xl font-light mb-6">
                is SkrimCalling you...
              </p>
              <motion.div
                className="inline-flex items-center gap-3 px-6 py-2.5 rounded-full bg-white/5 border border-white/10 backdrop-blur text-neon-purple font-medium"
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Phone className="w-4 h-4" /> Incoming SkrimCall
              </motion.div>
            </div>
          </motion.div>
        )}

        {/* ACTIVE STATE — group call: multi-participant grid (Phase 11.5) */}
        {store.state === "active" && store.isGroupCall && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center justify-center w-full h-full relative"
          >
            <div className="absolute top-10 flex flex-col items-center z-10">
              <div className="text-white text-4xl font-mono tracking-wider shadow-[0_0_15px_rgba(176,38,255,0.5)] bg-black/30 px-6 py-2 rounded-2xl border border-neon-purple/20">
                {formatTime(store.duration)}
              </div>
              <div className="text-neon-purple mt-3 font-medium text-sm flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> End-to-End Encrypted
              </div>
            </div>
            <div className="absolute inset-0 top-32 bottom-24 px-6">
              <GroupCallGrid
                mode="audio"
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
                remoteScreenShareStream={null}
                remoteScreenShareUserId={null}
                spatialAudioEnabled={store.spatialAudioEnabled}
              />
            </div>
          </motion.div>
        )}

        {/* ACTIVE STATE (Sound Universe) — 1:1 only, unchanged */}
        {store.state === "active" && !store.isGroupCall && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center justify-center w-full h-full relative"
          >
            <div className="absolute top-10 flex flex-col items-center">
              <div className="text-white text-4xl font-mono tracking-wider shadow-[0_0_15px_rgba(176,38,255,0.5)] bg-black/30 px-6 py-2 rounded-2xl border border-neon-purple/20">
                {formatTime(store.duration)}
              </div>
              <div className="text-neon-purple mt-3 font-medium text-sm flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> End-to-End Encrypted
              </div>
            </div>

            <div className="relative w-full h-[400px] flex items-center justify-center">
              <SoundUniverseRing
                isSpeaking={isSpeaking}
                isMuted={store.isMuted}
                isSpeaker={store.isSpeaker}
              />
              <OrbitingParticles
                isSpeaking={isSpeaking}
                isSpeaker={store.isSpeaker}
                addedContacts={store.addedContacts}
              />

              <div className="relative z-30 flex flex-col items-center drop-shadow-2xl">
                <div className="w-[100px] h-[100px] rounded-full overflow-hidden border-2 border-white shadow-[0_0_30px_var(--color-neon-purple)] bg-[#111]">
                  {store.contact?.avatar ? (
                    <img
                      src={store.contact.avatar || null}
                      alt="avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-neon-purple to-skrim-info flex items-center justify-center text-white text-3xl font-bold">
                      {store.contact?.name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="mt-6 text-white font-bold text-xl tracking-wide flex items-center gap-2">
                  {store.contact?.name}
                  {store.contact && (store.raisedHandUserIds.has(store.contact.id) || (!!store.contact.signalingUserId && store.raisedHandUserIds.has(store.contact.signalingUserId))) && (
                    <Hand className="w-4 h-4 text-yellow-400" />
                  )}
                </div>

                {peerMuted && (
                  <div className="absolute -right-4 -bottom-2 bg-black rounded-full p-2 border border-red-500" title={`${store.contact?.name ?? 'They'} muted their mic`}>
                    <MicOff className="w-4 h-4 text-red-400" />
                  </div>
                )}
                {isSpeaking && !peerMuted && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="absolute -right-4 -bottom-2 bg-black rounded-full p-2 border border-neon-purple"
                  >
                    <Mic className="w-4 h-4 text-neon-purple" />
                  </motion.div>
                )}
                {store.isMuted && (
                  <div className="text-red-400 text-xs mt-2 font-bold uppercase tracking-widest bg-red-500/20 px-3 py-1 rounded-full backdrop-blur-sm border border-red-500/30">
                    Muted
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* BOTTOM CONTROLS */}
      <div className={`${store.state === "incoming" ? "relative pt-4" : "absolute bottom-0 left-0 right-0 pt-24"} p-8 bg-gradient-to-t from-black via-black/80 to-transparent z-50`}>
        {(store.state === "outgoing" || store.state === "connecting") && (
          <div className="flex justify-center">
            <button
              onClick={handleEndCall}
              aria-label="Cancel call"
              className="bg-red-500 text-white p-6 rounded-full shadow-[0_0_30px_rgba(239,68,68,0.6)] hover:bg-red-600 transition-all hover:scale-105"
            >
              <PhoneOff className="w-8 h-8" />
            </button>
          </div>
        )}

        {store.state === "incoming" && (
          <div className="w-full flex-col flex items-center gap-8">
            <div className="flex justify-around w-full max-w-md px-4">
              <div className="flex flex-col items-center gap-3">
                <button
                  onClick={store.declineCall}
                  aria-label="Decline call"
                  className="bg-red-500 text-white p-6 rounded-full shadow-[0_0_30px_rgba(239,68,68,0.6)] hover:bg-red-600 transition-all hover:scale-105 active:scale-95"
                >
                  <PhoneOff className="w-8 h-8" />
                </button>
                <span className="text-red-400 font-medium">Decline</span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <motion.button
                  onClick={() => store.acceptCall()}
                  aria-label="Accept call"
                  animate={{
                    boxShadow: [
                      "0 0 0px rgba(157,78,221,0.5)",
                      "0 0 30px rgba(157,78,221,0.5)",
                      "0 0 0px rgba(157,78,221,0.5)",
                    ],
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="bg-gradient-to-br from-neon-purple to-neon-blue text-white p-6 rounded-full transition-all hover:scale-105 active:scale-95 relative"
                >
                  <Phone className="w-8 h-8" />
                </motion.button>
                <span className="text-white font-medium">Accept</span>
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 w-full max-w-md flex flex-wrap gap-2 justify-center backdrop-blur-md">
              <div className="w-full text-center text-white/50 text-xs font-bold uppercase tracking-widest mb-2 flex items-center justify-center gap-2">
                <MessageSquare className="w-4 h-4" /> Reply with message
              </div>
              {customReply === null ? (
                <>
                  {[
                    { label: "Can't talk now", text: "Can't talk now." },
                    { label: "Call me later", text: "Call me later." },
                    { label: "In a game, brb", text: "In a game, brb." },
                  ].map((r) => (
                    <button
                      key={r.label}
                      onClick={() => replyAndDecline(r.text)}
                      className="bg-white/10 hover:bg-white/20 text-white/90 text-sm min-h-11 py-2 px-4 rounded-full transition-colors whitespace-nowrap"
                    >
                      {r.label}
                    </button>
                  ))}
                  <button
                    onClick={() => setCustomReply("")}
                    className="bg-white/10 hover:bg-white/20 text-white/90 text-sm min-h-11 py-2 px-4 rounded-full transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-4 h-4" /> Custom message
                  </button>
                </>
              ) : (
                <form
                  className="w-full flex gap-2"
                  onSubmit={(e) => { e.preventDefault(); if (customReply.trim()) replyAndDecline(customReply); }}
                >
                  <input
                    autoFocus
                    value={customReply}
                    maxLength={500}
                    onChange={(e) => setCustomReply(e.target.value)}
                    placeholder="Type a message"
                    className="flex-1 bg-white/10 text-white text-sm rounded-full px-4 py-2 outline-none"
                  />
                  <button type="submit" disabled={!customReply.trim()} className="bg-white/20 disabled:opacity-40 text-white text-sm min-h-11 px-4 py-2 rounded-full">Send</button>
                  <button type="button" onClick={() => setCustomReply(null)} className="text-white/70 text-sm min-h-11 px-3">Cancel</button>
                </form>
              )}
            </div>
          </div>
        )}

        {store.state === "active" && (
          <div className="flex justify-center items-center gap-3 mb-4 relative">
            <button
              onClick={() => setShowReactionPicker((v) => !v)}
              aria-label="Send a reaction"
              aria-expanded={showReactionPicker}
              className={`p-3 rounded-full transition-all ${showReactionPicker ? "bg-white/20 text-white" : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"}`}
              title="Send a reaction"
            >
              <Smile className="w-5 h-5" />
            </button>
            <button
              onClick={store.toggleRaiseHand}
              aria-label={store.myHandRaised ? "Lower hand" : "Raise hand"}
              className={`p-3 rounded-full transition-all ${store.myHandRaised ? "bg-yellow-400/20 text-yellow-400" : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"}`}
              title={store.myHandRaised ? "Lower hand" : "Raise hand"}
            >
              <Hand className="w-5 h-5" />
            </button>
            <button
              onClick={store.toggleSpatialAudio}
              aria-label={store.spatialAudioEnabled ? "Turn spatial audio off" : "Turn spatial audio on"}
              className={`p-3 rounded-full transition-all ${store.spatialAudioEnabled ? "bg-neon-purple/20 text-neon-purple" : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"}`}
              title={store.spatialAudioEnabled ? "Spatial audio on" : "Spatial audio off"}
            >
              <AudioLines className="w-5 h-5" />
            </button>
            <button
              onClick={handleBookmarkCall}
              aria-label="Bookmark this call"
              className="p-3 rounded-full bg-white/5 text-white/70 hover:bg-white/10 hover:text-white transition-all"
              title="Bookmark this call"
            >
              <Bookmark className="w-5 h-5" />
            </button>

            <AnimatePresence>
              {showReactionPicker && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute bottom-full mb-3 bg-black/80 backdrop-blur-xl rounded-full border border-white/10 px-3 py-2 flex items-center gap-2"
                >
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => handleSendReaction(emoji)}
                      aria-label={`React ${emoji}`}
                      className="text-2xl min-w-11 min-h-11 hover:scale-125 transition-transform"
                    >
                      {emoji}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {floatingReactions.map((r) => (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 1, y: 0, scale: 0.5 }}
                  animate={{ opacity: 0, y: -80, scale: 1.5 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  className="absolute bottom-full text-3xl pointer-events-none"
                >
                  {r.emoji}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {store.state === "active" && (
          <div className="bg-[#111]/80 backdrop-blur-xl border border-white/10 rounded-[40px] p-4 flex justify-between items-center max-w-md mx-auto shadow-2xl">
            <button
              onClick={store.toggleMute}
              aria-label={store.isMuted ? "Unmute" : "Mute"}
              aria-pressed={store.isMuted}
              className={`p-4 rounded-full transition-all flex flex-col items-center gap-1 ${store.isMuted ? "bg-white/20 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              {store.isMuted ? (
                <MicOff className="w-6 h-6" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </button>

            <button
              onClick={() => setShowSound(true)}
              aria-label="Sound: speaker, Bluetooth or microphone"
              aria-haspopup="dialog"
              aria-pressed={store.isSpeaker}
              className={`p-4 rounded-full transition-all flex flex-col items-center gap-1 ${store.isSpeaker ? "text-neon-blue shadow-[0_0_20px_rgba(0,212,255,0.3)] bg-neon-blue/10" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              <Volume2 className="w-6 h-6" />
            </button>

            <button
              onClick={handleEndCall}
              aria-label="End call"
              className="bg-red-500 text-white p-5 rounded-full shadow-[0_0_25px_rgba(239,68,68,0.5)] hover:bg-red-600 transition-all hover:scale-110 active:scale-95 z-10 transform -translate-y-4 border-4 border-[#0A0A16]"
            >
              <PhoneOff className="w-7 h-7" />
            </button>

            <button
              onClick={store.toggleKeypad}
              aria-label={store.showKeypad ? "Hide keypad" : "Show keypad"}
              aria-pressed={store.showKeypad}
              className={`p-4 rounded-full transition-all flex flex-col items-center gap-1 ${store.showKeypad ? "bg-white/20 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              <LayoutGrid className="w-6 h-6" />
            </button>

            <button
              onClick={() => setShowAddUserModal(true)}
              aria-label="Add someone to the call"
              className="p-4 rounded-full transition-all flex flex-col items-center gap-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <UserPlus className="w-6 h-6" />
            </button>
          </div>
        )}

        {/* ABSOLUTE SLIDE UP KEYPAD */}
        <AnimatePresence>
          {store.state === "active" && store.showKeypad && (
            <motion.div
              initial={{ y: 300, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 300, opacity: 0 }}
              className="absolute bottom-32 left-1/2 -translate-x-1/2 w-full max-w-sm bg-skrim-surface-2/95 backdrop-blur-3xl border border-white/10 p-6 rounded-3xl shadow-2xl z-40"
            >
              <div className="grid grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, "*", 0, "#"].map((n) => (
                  <button
                    key={n}
                    className="bg-white/5 hover:bg-white/20 text-white text-2xl font-semibold py-4 rounded-2xl transition-colors min-h-[70px] flex items-center justify-center active:scale-95"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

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
                  <button
                    onClick={() => {
                      setShowAddUserModal(false);
                      setSearchQuery("");
                    }}
                    aria-label="Close"
                    className="text-white/60 hover:text-white p-1 rounded-full hover:bg-white/5 transition-colors hit-44 relative"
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
      </div>
    </motion.div>
  );
};

export default AudioCallScreen;
