// src/screens/LiveStreamScreen.tsx
//
// Phase 11.5. Before this file, NOTHING in the app mounted the streaming
// module (src/lib/streaming/*) — confirmed by grepping the whole src/ tree
// for every one of its exports before writing this (StreamDiscovery,
// StreamChat, GuestRequestPanel, StreamPoll, ReactionBurst were all
// self-referential within lib/streaming/ only). There is also no prior
// "watch a live stream" screen anywhere to extend — WorldDetailScreen's
// "isLive"/VoiceRoom.tsx is a completely separate, unrelated, purely
// local-mock-state Clubhouse-style audio-room feature (no WebRTC, no
// signaling) that predates and has nothing to do with this module. This is
// a new, real container screen for it.
//
// A live stream's video is, under the hood, the exact same
// callEngine.joinGroupCall/groupRemoteStreams mechanism a group CALL uses
// — streamSignaling.ts's guest-approved handler already assumed this
// (calls callEngine.joinGroupCall once a guest is approved). This screen
// reuses GroupCallGrid (built for group calls, Phase 11.5) for the video
// surface rather than inventing a second one.
//
// Deliberately does NOT go through callStore.ts/startGroupCall — that
// would also pop open VideoCallScreen's full-screen call-control overlay
// (mute/camera/screen-share/end-call, designed for being IN a call, not
// watching a stream), on top of this screen. Instead this drives
// callEngine directly and keeps its own local component state, exactly
// the way callStore.ts itself does but scoped to this screen only.
//
// Honest, load-bearing limitation (see joinRoomOnly's doc comment in
// callEngine.ts): joinGroupCall always acquires real local camera/mic
// unconditionally — fine for a host actually going live, or a guest who
// was just approved onto the stage (Phase 11's existing guest-approved
// fix already calls it for them). Forcing that same permission prompt on
// every passive VIEWER just to watch would be wrong, and no receive-only
// media mode exists anywhere in this app's call engine (mesh and SFU both
// assume a two-way publish). So a passive (non-approved) viewer gets the
// fully real chat/reactions/polls/guest-request experience over the
// relay (via joinRoomOnly), but no live video — flagged clearly in the
// UI below rather than silently showing nothing or faking a feed.
import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { CameraOff, Mic, MicOff, Radio, Smile, Users, Video as VideoIcon, X } from 'lucide-react';
import { useAuthStore } from "../store/authStore";
import { callEngine } from "../lib/e2e/calling/callEngine";
import { GroupCallGrid } from "../components/calling/GroupCallGrid";
import { StreamDiscovery } from "../lib/streaming/StreamDiscovery";
import { StreamChat } from "../lib/streaming/StreamChat";
import { GuestRequestPanel } from "../lib/streaming/GuestRequestPanel";
import { StreamPoll } from "../lib/streaming/StreamPoll";
import { ReactionBurst } from "../lib/streaming/ReactionBurst";
import { StreamSignaling, useStreamStore } from "../lib/streaming/streamSignaling";
import { createCallEngineStreamTransport } from "../lib/streaming/streamTransport";
import { configureStreamApiAuthHeader, configureStreamApiBaseUrl, endStream } from "../lib/streaming/streamApi";
import { getSignalingHttpUrl } from "../lib/getSignalingUrl";
import { flashToast } from "../lib/flashToast";
import type { StreamSummary } from "../lib/streaming/types";
import type { GoLiveChoice } from "../lib/streaming/GoLiveCheck";
import { liveShareLink, liveTitle } from "../lib/streaming/liveCards";
import { IconButton } from "../components/ui/IconButton";
import { BackIcon, Share2 } from "../components/ui/icons";

const REACTION_EMOJIS = ["❤️", "🔥", "😂", "😮", "👏"];

let streamApiConfigured = false;
function ensureStreamApiConfigured() {
  if (streamApiConfigured) return;
  streamApiConfigured = true;
  configureStreamApiBaseUrl(getSignalingHttpUrl());
  // Every skrimchat-signaling stream route requires a real Cognito JWT
  // (streamApi.ts's own doc comment) but doesn't specify which token type
  // server-side (that schema source isn't available from this app). Uses
  // the access token, matching the more rigorously-verified precedent for
  // this signaling server's JWT checks (getSignalingUrl.ts's WS auth, and
  // sfuCall.ts's groupKeyRegistry — both confirmed to require the access
  // token specifically, not the id token) rather than deviceRegistration.ts's
  // idToken usage, which CLAUDE.md itself already flags as a likely bug.
  configureStreamApiAuthHeader(() => {
    const accessToken = useAuthStore.getState().accessToken;
    return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  });
}

// Configure at module load, not in an effect: child components (the stream
// list) fetch in their own effects, which run BEFORE this screen's effect,
// so on a fresh page load the first request used to go to the app's own
// address and the list showed "No live streams right now".
ensureStreamApiConfigured();

export default function LiveStreamScreen() {
  const navigate = useNavigate();
  const authUser = useAuthStore((s) => s.user);
  const myUserId = authUser?.id || authUser?.username || "me";
  const myDisplayName = (authUser as any)?.displayName || authUser?.username || "You";
  const myAvatar = (authUser as any)?.avatar as string | undefined;

  useEffect(() => {
    ensureStreamApiConfigured();
  }, []);

  const [activeStream, setActiveStream] = useState<StreamSummary | null>(null);
  const [goLiveChoice, setGoLiveChoice] = useState<GoLiveChoice | undefined>(undefined);
  const [searchParams] = useSearchParams();
  const sharedRoomId = searchParams.get("room");

  if (!activeStream) {
    return (
      <div className="min-h-screen bg-[#0A0A14] pb-24">
        <header className="sticky top-0 z-20 bg-[#0A0A14]/80 backdrop-blur-xl flex items-center gap-3 px-4 py-3 border-b border-white/5">
          <IconButton icon={BackIcon} label="Back" onClick={() => navigate(-1)} iconClassName="w-6 h-6" />
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-neon-blue" /> Live
          </h1>
        </header>
        <StreamDiscovery
          myUserId={myUserId}
          initialRoomId={sharedRoomId}
          onSelectStream={(stream, choice) => {
            setGoLiveChoice(choice);
            setActiveStream(stream);
          }}
        />
      </div>
    );
  }

  return (
    <StreamWatchView
      stream={activeStream}
      myUserId={myUserId}
      myDisplayName={myDisplayName}
      myAvatar={myAvatar}
      startChoice={goLiveChoice}
      onLeave={() => {
        setGoLiveChoice(undefined);
        setActiveStream(null);
      }}
    />
  );
}

function StreamWatchView({
  stream,
  myUserId,
  myDisplayName,
  myAvatar,
  startChoice,
  onLeave,
}: {
  stream: StreamSummary;
  myUserId: string;
  myDisplayName: string;
  myAvatar?: string;
  /** Improvement round 5: the host's mic/camera choice from the "Ready?" check. */
  startChoice?: GoLiveChoice;
  onLeave: () => void;
}) {
  const isHost = stream.created_by === myUserId;
  const roomId = stream.room_id;

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [participants, setParticipants] = useState<Record<string, { userId: string; connected: boolean; muted: boolean }>>({});
  const [inCall, setInCall] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  // Only meaningful once `inCall` (host, or an approved on-stage guest) —
  // reuses callEngine's existing group-call mute/camera controls
  // (groupMuteMic/groupToggleCamera, already built for group calls).
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);

  // Real state, not a ref: GuestRequestPanel/StreamPoll/StreamChat below
  // need a re-render once this exists so they receive the real instance as
  // a prop — a ref's mutation alone wouldn't trigger that re-render.
  const [signaling, setSignaling] = useState<StreamSignaling | null>(null);

  useEffect(() => {
    useStreamStore.getState().reset();
    useStreamStore.getState().setRoomId(roomId, isHost);

    const transport = createCallEngineStreamTransport();
    const signalingInstance = new StreamSignaling(transport, myUserId);
    setSignaling(signalingInstance);

    const offLocal = callEngine.on("localStream", (s: MediaStream) => setLocalStream(s));
    // Mirrors callStore.ts's own "groupRemoteStreamsChanged" handler
    // exactly: also seeds `participants` for any userId that shows up in
    // the streams map before its own "groupParticipantJoined" event has
    // (or ever) fired — GroupCallGrid renders tiles from `participants`,
    // not from the streams map directly, so skipping this would silently
    // drop a tile for a real connected participant.
    const offRemote = callEngine.on("groupRemoteStreamsChanged", (s: Map<string, MediaStream>) => {
      setParticipants((p) => {
        const next = { ...p };
        for (const userId of s.keys()) {
          next[userId] = { ...(next[userId] ?? { userId, muted: false }), connected: true };
        }
        return next;
      });
      setRemoteStreams(new Map(s));
    });
    const offJoined = callEngine.on("groupParticipantJoined", ({ userId }: { userId: string }) =>
      setParticipants((p) => (p[userId] ? p : { ...p, [userId]: { userId, connected: false, muted: false } })),
    );
    const offLeft = callEngine.on("groupParticipantLeft", ({ userId }: { userId: string }) =>
      setParticipants((p) => {
        const next = { ...p };
        delete next[userId];
        return next;
      }),
    );

    let cancelled = false;
    if (isHost) {
      callEngine
        .joinGroupCall(roomId, [], "video")
        .then(() => {
          if (!cancelled) setInCall(true);
        })
        .catch((err) => {
          if (!cancelled) setJoinError(err instanceof Error ? err.message : "Couldn't go live.");
        });
    } else {
      callEngine.joinRoomOnly(roomId, "viewer");
    }

    return () => {
      cancelled = true;
      offLocal();
      offRemote();
      offJoined();
      offLeft();
      signalingInstance.dispose();
      // leaveGroupCall also covers a viewer (it just drops the room) and an
      // approved guest who is on stage (leaveRoomOnly left their call running).
      callEngine.leaveGroupCall();
      useStreamStore.getState().reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, isHost, myUserId]);

  // Covers BOTH the host's own explicit join above AND a viewer who gets
  // silently promoted mid-watch by streamSignaling's existing guest-
  // approved handler (Phase 11) calling callEngine.joinGroupCall for them
  // — either way, once real media exists we have everything GroupCallGrid
  // needs, without this screen needing to duplicate that approval logic.
  useEffect(() => {
    if (localStream) setInCall(true);
  }, [localStream]);

  // Improvement round 5 (CALL-I06): honour the mic/camera choice made on
  // the "Ready?" check once the host's media is up.
  const [appliedChoice, setAppliedChoice] = useState(false);
  useEffect(() => {
    if (!isHost || !inCall || appliedChoice || !startChoice) return;
    setAppliedChoice(true);
    if (!startChoice.micOn) {
      callEngine.groupMuteMic(true);
      setIsMuted(true);
    }
    if (!startChoice.cameraOn) {
      callEngine.groupToggleCamera(false);
      setIsCameraOff(true);
    }
  }, [isHost, inCall, appliedChoice, startChoice]);

  const handleShare = async () => {
    const link = liveShareLink(window.location.origin, roomId);
    const title = liveTitle(stream);
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `Watch ${title} on Skrim`, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      flashToast("Link copied");
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      flashToast("Couldn't copy the link");
    }
  };

  const viewerCount = useStreamStore((s) => s.viewerCount);
  const streamEnded = useStreamStore((s) => s.ended);

  // Round 12 (CALL-B19): when the host ends the stream, close it for
  // everyone watching or on stage, instead of leaving LIVE on screen.
  useEffect(() => {
    if (!streamEnded || isHost) return;
    flashToast("The live stream has ended.");
    onLeave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamEnded, isHost]);
  const onStageUserIds = useStreamStore((s) => s.onStageUserIds);

  const handleEndOrLeave = async () => {
    if (isHost) {
      setEnding(true);
      try {
        await endStream(roomId);
      } catch (err) {
        console.warn("Failed to end stream via API (leaving anyway):", err);
      }
    }
    onLeave();
  };

  const handleSendReaction = (emoji: string) => {
    signaling?.sendReaction(emoji);
    setShowReactionPicker(false);
  };

  return (
    <div className="fixed inset-0 z-[9000] bg-black flex flex-col lg:flex-row overflow-hidden">
      {/* Video area */}
      <div className="relative flex-1 min-h-[45vh] lg:min-h-0 bg-[#0A0A14]">
        {inCall ? (
          <GroupCallGrid
            mode="video"
            myUserId={myUserId}
            myName={myDisplayName}
            myAvatar={myAvatar}
            localStream={localStream}
            isCameraOff={isCameraOff}
            isMuted={isMuted}
            cameraFacing="front"
            participants={participants}
            remoteStreams={remoteStreams}
            raisedHandUserIds={new Set()}
            myHandRaised={false}
            activeSpeakerUserId={null}
            reactionEvents={[]}
            remoteScreenShareStream={null}
            remoteScreenShareUserId={null}
            // No spatial-audio toggle exists in this screen (out of this
            // fix's scope — only the two call screens' pre-existing
            // toggle button was wired). Explicit false, not a default, so
            // this doesn't silently start doing something unrequested if
            // GroupCallGridProps' shape changes later.
            spatialAudioEnabled={false}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
            <Radio className="w-10 h-10 text-white/20" />
            <p className="text-white/50 text-sm max-w-xs">
              {joinError
                ? joinError
                : "You're in. Video shows here for people on stage. Watching viewers can chat, react and vote now, and can ask to join the stage to be seen and heard."}
            </p>
          </div>
        )}

        <ReactionBurst />

        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20">
          <div className="flex items-center gap-2">
            <span className="bg-red-500 text-white text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full flex items-center gap-1">
              <Radio className="w-3 h-3" /> Live
            </span>
            <span className="bg-black/50 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
              <Users className="w-3 h-3" /> {viewerCount}
            </span>
          </div>
          <div className="flex items-center gap-2">
          <IconButton icon={Share2} label="Share this live" variant="glass" onClick={() => void handleShare()} className="!bg-black/50" iconClassName="w-4 h-4" />
          <button
            onClick={() => void handleEndOrLeave()}
            disabled={ending}
            className="bg-black/50 backdrop-blur-md hover:bg-black/70 text-white text-sm font-semibold min-h-11 px-4 py-2 rounded-full flex items-center gap-1.5 disabled:opacity-50"
          >
            <X className="w-3.5 h-3.5" /> {isHost ? (ending ? "Ending…" : "End stream") : "Leave"}
          </button>
          </div>
        </div>

        <div className="absolute bottom-4 left-4 z-20 flex items-end gap-2">
          {inCall && (
            <>
              <button
                onClick={() => {
                  const next = !isMuted;
                  callEngine.groupMuteMic(next);
                  setIsMuted(next);
                }}
                className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${isMuted ? "bg-white text-black" : "bg-black/50 text-white hover:bg-black/70"}`}
                title={isMuted ? "Unmute" : "Mute"}
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  const next = !isCameraOff;
                  callEngine.groupToggleCamera(!next);
                  setIsCameraOff(next);
                }}
                className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${isCameraOff ? "bg-white text-black" : "bg-black/50 text-white hover:bg-black/70"}`}
                title={isCameraOff ? "Turn camera on" : "Turn camera off"}
                aria-label={isCameraOff ? "Turn camera on" : "Turn camera off"}
              >
                {isCameraOff ? <CameraOff className="w-4 h-4" /> : <VideoIcon className="w-4 h-4" />}
              </button>
            </>
          )}
          <div className="relative">
            <button
              onClick={() => setShowReactionPicker((v) => !v)}
              aria-label="Send a reaction"
              className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/70 transition-colors"
            >
              <Smile className="w-4 h-4" />
            </button>
            <AnimatePresence>
              {showReactionPicker && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute bottom-full mb-2 left-0 bg-black/80 backdrop-blur-xl rounded-full border border-white/10 px-3 py-2 flex items-center gap-2"
                >
                  {REACTION_EMOJIS.map((emoji) => (
                    <button key={emoji} onClick={() => handleSendReaction(emoji)} aria-label={`React ${emoji}`} className="text-2xl min-w-11 min-h-11 hover:scale-125 transition-transform">
                      {emoji}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Sidebar: chat, polls, guest requests */}
      <div className="w-full lg:w-[360px] shrink-0 flex flex-col border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0A0A14] min-h-0">
        <div className="p-3 border-b border-white/5 shrink-0">
          <h2 className="text-white font-bold text-sm truncate">{liveTitle(stream)}</h2>
          {onStageUserIds.size > 0 && (
            <p className="text-white/40 text-[11px] mt-0.5">{onStageUserIds.size} on stage</p>
          )}
        </div>

        {signaling && (
          <>
            <div className="shrink-0 border-b border-white/5">
              <GuestRequestPanel signaling={signaling} localUserId={myUserId} />
            </div>

            <div className="shrink-0 border-b border-white/5">
              <StreamPoll signaling={signaling} localUserId={myUserId} />
            </div>

            <div className="flex-1 min-h-[200px]">
              <StreamChat signaling={signaling} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
