// src/components/calling/GroupCollabCallPanel.tsx
//
// Phase 12 (step 2 — layout/composition only, per CLAUDE.md's Phase 12
// research). Renders an active GROUP call inline inside ChatThreadScreen
// (video/audio grid + controls + reactions/raise-hand/polls) instead of
// popping open VideoCallScreen/AudioCallScreen's full-screen overlay.
// ChatThreadScreen sets callStore's `collabRoomActive` flag when starting a
// group call from this mode, which those two screens now check and bail
// out on (see their own early-return conditions) — this panel is what
// replaces them for that case. 1:1 calls are entirely untouched: this
// panel only ever mounts when `isGroupCall` is true.
//
// Reuses GroupCallGrid (Phase 11.5) exactly as-is — topology-agnostic by
// construction (mesh/SFU), same component VideoCallScreen and
// LiveStreamScreen already render group-call video through.
//
// Mute/camera pitfall found while wiring this, deliberately NOT copied:
// VideoCallScreen.tsx's group-call control bar calls `store.toggleMute()`/
// `store.toggleCamera()`, which call `callEngine.setMuted`/`setCameraOff` —
// those only drive `callEngine`'s 1:1 `CallManager` (`this.manager`), which
// is unused/null during a group call (group calls use `groupManager`/
// `sfuManager` instead). So those buttons only toggle `callStore`'s
// cosmetic `isMuted`/`isCameraOff` fields (which do feed GroupCallGrid's
// "muted" tile icon) without ever actually muting the real mic/camera
// track in a group call — a real, pre-existing bug, confirmed by reading
// callEngine.ts directly, left unfixed there since it's outside this
// step's scope (only this new panel was asked for). LiveStreamScreen.tsx
// already worked around the same pitfall the correct way — calling
// `callEngine.groupMuteMic`/`groupToggleCamera` directly and tracking
// mute/camera-off in local component state instead of `callStore`'s
// fields — this panel follows that same proven pattern.
//
// Polls: reuses Phase 11's StreamPoll/StreamSignaling, riding
// callEngine's existing room connection via
// streamTransport.ts's createCallEngineStreamTransport() — exactly
// LiveStreamScreen's own pattern, no new transport/connection. An ad hoc
// group chat call has no formal "host" (same convention
// ChatThreadScreen's onVoiceCall/onVideoCall already established:
// `isLocalHost` is always false for callStore's group-call host actions
// here) — extended the same way for polls: every participant is passed
// as `isLocalHost: true` to streamStore so everyone can start/end a poll,
// matching votePoll's own already-established "any room member may vote,
// no host check" posture. UNVERIFIED: whether skrimchat-signaling's
// server-side `canManageStreamChat` check (which StreamPoll's
// start/end actions are gated by) actually authorizes this for a room
// that was never registered as a real "stream" via POST /streams — an ad
// hoc group-chat-call room never makes that call. No signaling repo
// access from this sandbox to confirm either way; if the server rejects
// poll-start/poll-end here, the vote UI itself is unaffected (voting has
// no host check), only starting/ending a poll would silently no-op.
//
// Tasks (Phase 12 continuation): reuses the SAME StreamSignaling/transport
// as polls above — one WS connection, two independent feature payloads
// riding it. Unlike polls, tasks have NO host gating anywhere (client or
// server) — see StreamTasks.tsx/messageSchemas.ts's Phase 12 doc comments
// for why a checklist isn't treated as a moderation action. Polls and
// Tasks panels are mutually exclusive (opening one closes the other) to
// avoid stacking two scrollable panels in the same limited space.
import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, CameraOff, Hand, ListChecks, Mic, MicOff, PhoneOff, ScreenShare, Smile, BarChart3, Minimize2, Users } from "lucide-react";
import { useCallStore } from "../../store/callStore";
import { callEngine } from "../../lib/e2e/calling/callEngine";
import { GroupCallGrid } from "./GroupCallGrid";
import { StreamSignaling, useStreamStore } from "../../lib/streaming/streamSignaling";
import { createCallEngineStreamTransport } from "../../lib/streaming/streamTransport";
import { StreamPoll } from "../../lib/streaming/StreamPoll";
import { StreamTasks } from "../../lib/streaming/StreamTasks";
import { ParticipantList } from "../../lib/e2e/calling/ParticipantList";
import { callMemberName } from "../../lib/groupChatMembership";

const REACTION_EMOJIS = ["❤️", "🔥", "😂", "😮", "👏"];

export interface GroupCollabCallPanelProps {
  chatId: string;
  myUserId: string;
  myName?: string;
  myAvatar?: string;
}

export function GroupCollabCallPanel({ chatId, myUserId, myName, myAvatar }: GroupCollabCallPanelProps) {
  const store = useCallStore();
  // CALL-B13: mic state lives in the store, so a host mute shows here too.
  const isMuted = store.isMuted;
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [signaling, setSignaling] = useState<StreamSignaling | null>(null);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showPolls, setShowPolls] = useState(false);
  const [showTasks, setShowTasks] = useState(false);

  useEffect(() => {
    useStreamStore.getState().reset();
    useStreamStore.getState().setRoomId(chatId, true);
    const instance = new StreamSignaling(createCallEngineStreamTransport(), myUserId);
    setSignaling(instance);
    return () => {
      instance.dispose();
      useStreamStore.getState().reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, myUserId]);

  const activePoll = useStreamStore((s) => s.activePoll);
  const tasks = useStreamStore((s) => s.tasks);
  const participantUserIds = Object.keys(store.participants).filter((id) => id !== myUserId);

  const handleReaction = (emoji: string) => {
    store.sendCallReaction(emoji);
    setShowReactionPicker(false);
  };

  return (
    <div className="relative z-30 shrink-0 border-b border-white/10 bg-skrim-surface-6 flex flex-col">
      <div className="relative h-[200px] sm:h-[240px] lg:h-[360px] bg-black">
        <GroupCallGrid
          mode={store.type}
          myUserId={myUserId}
          myName={myName}
          myAvatar={myAvatar}
          localStream={store.localStream}
          isCameraOff={isCameraOff}
          isMuted={isMuted}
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
          compact
        />

        <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => useCallStore.getState().setCollabRoomActive(false)}
            title="Switch to full-screen call"
            aria-label="Switch to full-screen call"
            className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white/70 hover:text-white hover:bg-black/70 transition-colors"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>

      </div>

      <div className="flex items-center justify-center gap-2 px-2 py-2 border-t border-white/10 bg-skrim-surface-6 lg:py-3">
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                const next = !isMuted;
                callEngine.groupMuteMic(next);
                useCallStore.setState({ isMuted: next });
                callEngine.announceMediaState(next, isCameraOff);
              }}
              title={isMuted ? "Unmute" : "Mute"}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${isMuted ? "bg-white text-black" : "bg-black/50 text-white hover:bg-black/70"}`}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {store.type === "video" && (
              <button
                type="button"
                onClick={() => {
                  const next = !isCameraOff;
                  callEngine.groupToggleCamera(!next);
                  setIsCameraOff(next);
                  callEngine.announceMediaState(isMuted, next);
                }}
                title={isCameraOff ? "Turn camera on" : "Turn camera off"}
                aria-label={isCameraOff ? "Turn camera on" : "Turn camera off"}
                className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${isCameraOff ? "bg-white text-black" : "bg-black/50 text-white hover:bg-black/70"}`}
              >
                {isCameraOff ? <CameraOff className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => store.toggleRaiseHand()}
              title={store.myHandRaised ? "Lower hand" : "Raise hand"}
              aria-label={store.myHandRaised ? "Lower hand" : "Raise hand"}
              className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${store.myHandRaised ? "bg-yellow-400 text-black" : "bg-black/50 text-white hover:bg-black/70"}`}
            >
              <Hand className="w-5 h-5" />
            </button>

            {store.type === "video" && (
              <button
                type="button"
                onClick={() => void store.toggleScreenShare()}
                title={store.isScreenSharing ? "Stop sharing" : "Share screen"}
                aria-label={store.isScreenSharing ? "Stop sharing" : "Share screen"}
                className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${store.isScreenSharing ? "bg-neon-blue text-black" : "bg-black/50 text-white hover:bg-black/70"}`}
              >
                <ScreenShare className="w-5 h-5" />
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReactionPicker((v) => !v)}
                title="Send a reaction"
                aria-label="Send a reaction"
                className="w-11 h-11 shrink-0 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/70 transition-colors"
              >
                <Smile className="w-5 h-5" />
              </button>
              <AnimatePresence>
                {showReactionPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute bottom-full mb-2 left-0 bg-black/80 backdrop-blur-xl rounded-full border border-white/10 px-3 py-2 flex items-center gap-2 z-20"
                  >
                    {REACTION_EMOJIS.map((emoji) => (
                      <button key={emoji} type="button" onClick={() => handleReaction(emoji)} aria-label={`React ${emoji}`} className="text-xl min-w-11 min-h-11 hover:scale-125 transition-transform">
                        {emoji}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowPolls((v) => !v);
                setShowTasks(false);
                setShowPeople(false);
              }}
              title="Polls"
              aria-label="Polls"
              className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors relative ${showPolls ? "bg-neon-purple text-white" : "bg-black/50 text-white hover:bg-black/70"}`}
            >
              <BarChart3 className="w-5 h-5" />
              {activePoll && !showPolls && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-skrim-success border border-black" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowTasks((v) => !v);
                setShowPolls(false);
                setShowPeople(false);
              }}
              title="Tasks"
              aria-label="Tasks"
              className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors relative ${showTasks ? "bg-neon-purple text-white" : "bg-black/50 text-white hover:bg-black/70"}`}
            >
              <ListChecks className="w-5 h-5" />
              {tasks.some((t) => !t.completed) && !showTasks && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-skrim-success border border-black" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPeople((v) => !v);
                setShowPolls(false);
                setShowTasks(false);
              }}
              title="People in the call"
              aria-label="People in the call"
              className={`w-11 h-11 shrink-0 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${showPeople ? "bg-neon-purple text-white" : "bg-black/50 text-white hover:bg-black/70"}`}
            >
              <Users className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => useCallStore.getState().endGroupCall()}
            title="Leave call"
            aria-label="Leave call"
            className="w-11 h-11 shrink-0 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white transition-colors"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
      </div>

      {showPolls && signaling && (
        <div className="relative z-30 max-h-[240px] overflow-y-auto border-t border-white/5 p-2 bg-skrim-surface-6">
          <StreamPoll signaling={signaling} localUserId={myUserId} />
        </div>
      )}

      {showTasks && signaling && (
        <div className="relative z-30 max-h-[240px] overflow-y-auto border-t border-white/5 bg-skrim-surface-6">
          <StreamTasks signaling={signaling} localUserId={myUserId} participantUserIds={participantUserIds} nameOf={callMemberName} />
        </div>
      )}

      {showPeople && (
        <div className="relative z-30 max-h-[240px] overflow-y-auto border-t border-white/5 bg-skrim-surface-6">
          <ParticipantList nameOf={(id) => (id === myUserId ? "You" : callMemberName(id))} />
        </div>
      )}
    </div>
  );
}
