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
import { Camera, CameraOff, Hand, ListChecks, Mic, MicOff, MoreHorizontal, PhoneOff, ScreenShare, BarChart3, Minimize2, Users } from "../ui/icons";
import { CALL_THEME } from "../../lib/calling/callTheme";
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
  const [showMore, setShowMore] = useState(false);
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

      {/* Round 5 (CALL-I08): four main buttons with labels; the rest live in More. */}
      <div className="grid grid-cols-5 gap-1 px-2 pt-2 pb-2 border-t border-white/10 bg-skrim-surface-6" data-testid="group-call-controls">
        <ControlButton
          label={isMuted ? "Unmute" : "Mute"}
          on={isMuted}
          onClick={() => {
            const next = !isMuted;
            callEngine.groupMuteMic(next);
            useCallStore.setState({ isMuted: next });
            callEngine.announceMediaState(next, isCameraOff);
          }}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </ControlButton>

        {store.type === "video" ? (
          <ControlButton
            label={isCameraOff ? "Camera on" : "Camera off"}
            on={isCameraOff}
            onClick={() => {
              const next = !isCameraOff;
              callEngine.groupToggleCamera(!next);
              setIsCameraOff(next);
              callEngine.announceMediaState(isMuted, next);
            }}
          >
            {isCameraOff ? <CameraOff className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
          </ControlButton>
        ) : (
          <ControlButton label={store.myHandRaised ? "Lower hand" : "Raise hand"} on={store.myHandRaised} onClick={() => store.toggleRaiseHand()}>
            <Hand className="w-5 h-5" />
          </ControlButton>
        )}

        <ControlButton
          label="People"
          on={showPeople}
          badge={store.raisedHandUserIds.size > 0 ? String(store.raisedHandUserIds.size) : undefined}
          onClick={() => {
            setShowPeople((v) => !v);
            setShowPolls(false);
            setShowTasks(false);
          }}
        >
          <Users className="w-5 h-5" />
        </ControlButton>

        <ControlButton label="More" on={showMore} dot={!!activePoll || tasks.some((t) => !t.completed)} onClick={() => setShowMore((v) => !v)}>
          <MoreHorizontal className="w-5 h-5" />
        </ControlButton>

        <ControlButton label="Leave" danger onClick={() => useCallStore.getState().endGroupCall()}>
          <PhoneOff className="w-5 h-5" />
        </ControlButton>
      </div>

      <AnimatePresence>
        {showMore && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-white/5 bg-skrim-surface-6"
            data-testid="group-call-more"
          >
            <div className="grid grid-cols-3 gap-2 p-3">
              {store.type === "video" && (
                <MoreItem label={store.myHandRaised ? "Lower hand" : "Raise hand"} active={store.myHandRaised} onClick={() => store.toggleRaiseHand()}>
                  <Hand className="w-5 h-5" />
                </MoreItem>
              )}
              {store.type === "video" && (
                <MoreItem label={store.isScreenSharing ? "Stop sharing" : "Share screen"} active={store.isScreenSharing} onClick={() => void store.toggleScreenShare()}>
                  <ScreenShare className="w-5 h-5" />
                </MoreItem>
              )}
              <MoreItem
                label="Polls"
                active={showPolls}
                dot={!!activePoll && !showPolls}
                onClick={() => { setShowPolls((v) => !v); setShowTasks(false); setShowPeople(false); setShowMore(false); }}
              >
                <BarChart3 className="w-5 h-5" />
              </MoreItem>
              <MoreItem
                label="Tasks"
                active={showTasks}
                dot={tasks.some((t) => !t.completed) && !showTasks}
                onClick={() => { setShowTasks((v) => !v); setShowPolls(false); setShowPeople(false); setShowMore(false); }}
              >
                <ListChecks className="w-5 h-5" />
              </MoreItem>
              <MoreItem label="Full screen" onClick={() => useCallStore.getState().setCollabRoomActive(false)}>
                <Minimize2 className="w-5 h-5" />
              </MoreItem>
            </div>
            <div className="flex items-center justify-center gap-1 px-3 pb-3" role="group" aria-label="Send a reaction">
              {REACTION_EMOJIS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => handleReaction(emoji)} aria-label={`React ${emoji}`} className="text-xl min-w-11 min-h-11 rounded-full hover:bg-white/10 hover:scale-110 transition-transform">
                  {emoji}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
          <ParticipantList myUserId={myUserId} nameOf={(id) => (id === myUserId ? "You" : callMemberName(id))} />
        </div>
      )}
    </div>
  );
}

/** A main call button with its name under it. */
function ControlButton({ label, on, danger, dot, badge, onClick, children }: {
  label: string;
  on?: boolean;
  danger?: boolean;
  dot?: boolean;
  badge?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={danger ? undefined : !!on}
      className="flex flex-col items-center gap-1 min-h-11 py-1 rounded-2xl text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue"
    >
      <span className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors ${danger ? CALL_THEME.end : on ? CALL_THEME.controlOn : CALL_THEME.control}`}>
        {children}
        {dot && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-skrim-success border border-black" />}
        {badge && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-yellow-400 text-black text-[11px] font-bold flex items-center justify-center">{badge}</span>}
      </span>
      <span className="text-[11px] leading-none text-white/75">{label}</span>
    </button>
  );
}

/** A labelled tile in the More sheet. */
function MoreItem({ label, active, dot, onClick, children }: { label: string; active?: boolean; dot?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!active}
      className={`relative min-h-16 rounded-2xl flex flex-col items-center justify-center gap-1 text-white text-xs font-medium border transition-colors ${active ? "bg-neon-purple/25 border-neon-purple/50" : "bg-white/[0.05] border-white/10 hover:bg-white/10"}`}
    >
      {children}
      {label}
      {dot && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-skrim-success" />}
    </button>
  );
}
