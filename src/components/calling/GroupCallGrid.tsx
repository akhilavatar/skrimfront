// src/components/calling/GroupCallGrid.tsx
//
// Phase 11.5: the multi-participant rendering VideoCallScreen/AudioCallScreen
// never had — both screens only ever rendered `store.contact`/
// `store.remoteStream`, a single 1:1 participant, even though callStore.ts
// has carried real group-call state (`groupRemoteStreams`, `participants`,
// raise-hand, reactions, screen-share) since Phase 3e/Phase 11. This
// component renders ALL of it: a responsive tile grid for `mode="video"`
// (real <video> elements) or a simpler avatar/speaking-ring list for
// `mode="audio"`, shared by both call screens AND the new live-stream
// watch screen (src/screens/LiveStreamScreen.tsx) — a live stream's video
// is, under the hood, the exact same callEngine.joinGroupCall/
// groupRemoteStreams mechanism a group call uses (see streamSignaling.ts's
// guest-approved handler), so one grid component serves both.
//
// Topology-agnostic by construction: every prop here comes from
// callStore.ts's plain state, which is populated identically regardless of
// whether callEngine chose mesh or SFU under the hood (Phase 10) — this
// component never checks or cares which.
import React, { useEffect, useRef, useState } from "react";
import { CameraOff, Hand, MicOff, ScreenShare } from "lucide-react";
import { resolveParticipantDisplay } from "../../lib/callParticipantDisplay";
import { applySpatialAudio, computeStereoPositions, type SpatialAudioHandle } from "../../lib/e2e/calling/spatialAudio";

const GridVideo: React.FC<{
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  className?: string;
}> = ({ stream, muted, mirrored, className }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream || null;
  }, [stream]);
  const hasVideo = !!stream && stream.getVideoTracks().length > 0;
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`${className || ""} ${hasVideo ? "opacity-100" : "opacity-0"} transition-opacity duration-300 ${mirrored ? "-scale-x-100" : ""}`}
    />
  );
};

/** Plays a remote participant's audio in `mode="audio"` tiles, which (unlike `mode="video"`'s <video> element) had no audio-output element at all before spatial audio wiring needed one — see this file's own note on that pre-existing gap. Hidden; renders nothing visible. */
const GridAudio: React.FC<{ stream: MediaStream | null }> = ({ stream }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream || null;
  }, [stream]);
  return <audio ref={ref} autoPlay className="hidden" />;
};

/**
 * Routes a remote participant's stream through spatialAudio.ts's
 * applySpatialAudio when `enabled`, re-panning live (no audio-graph
 * rebuild, so no glitch/reconnect) whenever `pan` changes on its own —
 * e.g. the grid reflowing as participants join/leave shifts everyone's
 * computed pan position without their underlying stream changing.
 * Passthrough (returns `stream` unchanged) when disabled or there's no
 * stream, matching applySpatialAudio's own no-op behavior for a stream
 * with no audio track.
 */
function useSpatializedStream(stream: MediaStream | null, pan: number, enabled: boolean): MediaStream | null {
  const [output, setOutput] = useState<MediaStream | null>(stream);
  const handleRef = useRef<SpatialAudioHandle | null>(null);

  useEffect(() => {
    handleRef.current?.dispose();
    handleRef.current = null;

    if (!enabled || !stream) {
      setOutput(stream);
      return;
    }
    const handle = applySpatialAudio(stream, pan);
    handleRef.current = handle;
    setOutput(handle.outputStream);
    return () => {
      handle.dispose();
    };
    // Deliberately excludes `pan` — see the effect below, which re-pans an
    // ALREADY-connected graph in place instead of tearing it down here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stream, enabled]);

  useEffect(() => {
    handleRef.current?.setPan(pan);
  }, [pan]);

  return output;
}

interface Tile {
  userId: string;
  isSelf: boolean;
  stream: MediaStream | null;
  connected: boolean;
  muted: boolean;
  handRaised: boolean;
  isActiveSpeaker: boolean;
  isSharingScreen: boolean;
  reactionEmoji?: string;
  /** -1 (full left) to 1 (full right) — see computeStereoPositions. Always 0 for the self tile (never actually applied — you don't play back your own mic). */
  pan: number;
}

export interface GroupCallGridProps {
  mode: "video" | "audio";
  myUserId: string;
  localStream: MediaStream | null;
  isCameraOff: boolean;
  isMuted: boolean;
  cameraFacing: "front" | "back";
  participants: Record<string, { userId: string; connected: boolean; muted: boolean }>;
  remoteStreams: Map<string, MediaStream>;
  raisedHandUserIds: Set<string>;
  myHandRaised: boolean;
  activeSpeakerUserId: string | null;
  reactionEvents: { id: string; userId: string; emoji: string; receivedAt: number }[];
  remoteScreenShareStream: MediaStream | null;
  remoteScreenShareUserId: string | null;
  myName?: string;
  myAvatar?: string;
  /** Phase 11.5 follow-up: the existing spatial-audio toggle (callStore.ts's `spatialAudioEnabled`/`toggleSpatialAudio`, surfaced via a button already present in both VideoCallScreen's and AudioCallScreen's control bars) — previously read only by those screens' own 1:1-only effect, a no-op during a group call since `store.remoteStream` is never populated there. This wires it into the grid instead. */
  spatialAudioEnabled: boolean;
  /** In-chat panel: controls sit below the grid, so no bottom padding is reserved for them. */
  compact?: boolean;
}

/** Roughly-square grid column count for a given tile count — the standard Zoom/Meet-style tiling heuristic. */
function columnsFor(count: number): number {
  if (count <= 1) return 1;
  if (count <= 2) return 2;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  if (count <= 9) return 3;
  return 4;
}

function ParticipantTile({
  tile,
  mode,
  cameraFacing,
  myName,
  myAvatar,
  spatialAudioEnabled,
}: {
  tile: Tile;
  mode: "video" | "audio";
  cameraFacing: "front" | "back";
  myName?: string;
  myAvatar?: string;
  spatialAudioEnabled: boolean;
}) {
  const display = tile.isSelf ? null : resolveParticipantDisplay(tile.userId);
  const label = tile.isSelf ? myName || "You" : display!.name;
  const avatar = tile.isSelf ? myAvatar : display!.avatar;
  const hasVideo = mode === "video" && !!tile.stream && tile.stream.getVideoTracks().length > 0;

  // Never pan the self tile — you don't play back your own mic (video mode
  // already mutes it via GridVideo's `muted={tile.isSelf}` below; audio
  // mode simply never renders an output element for self at all).
  const spatializedStream = useSpatializedStream(tile.stream, tile.pan, spatialAudioEnabled && !tile.isSelf);

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#1a0a2e] to-[#0d0d19] border transition-all ${
        tile.isActiveSpeaker ? "border-skrim-success shadow-[0_0_20px_rgba(34,197,94,0.35)]" : "border-white/10"
      }`}
    >
      {mode === "video" ? (
        <>
          <GridVideo
            stream={tile.isSelf ? tile.stream : spatializedStream}
            muted={tile.isSelf}
            mirrored={tile.isSelf && cameraFacing === "front"}
            className="absolute inset-0 w-full h-full object-cover"
          />
          {!hasVideo && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {avatar ? (
                <img src={avatar} className="w-14 h-14 rounded-full opacity-80" />
              ) : (
                <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center text-white text-xl font-bold">
                  {label.charAt(0)}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="aspect-square flex items-center justify-center">
          {/* Bugfix, found while wiring spatial audio: mode="audio" tiles
              never had ANY audio-output element for remote participants —
              a group audio call played back literally nobody until now,
              since only mode="video"'s <video> element happened to carry
              audio along with it. Self never gets one (no self-playback). */}
          {!tile.isSelf && <GridAudio stream={spatializedStream} />}
          <div
            className={`relative w-[62%] h-[62%] rounded-full overflow-hidden border-2 ${
              tile.isActiveSpeaker ? "border-skrim-success" : "border-white/20"
            }`}
          >
            {avatar ? (
              <img src={avatar} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-neon-purple to-skrim-info flex items-center justify-center text-white text-2xl font-bold">
                {label.charAt(0)}
              </div>
            )}
          </div>
        </div>
      )}

      {!tile.isSelf && !tile.connected && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <span className="text-white/60 text-[11px] font-mono uppercase tracking-widest">Connecting…</span>
        </div>
      )}

      {tile.isSharingScreen && (
        <div className="absolute top-2 left-2 bg-neon-blue/20 text-neon-blue rounded-full p-1">
          <ScreenShare className="w-3 h-3" />
        </div>
      )}

      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1">
        <span className="text-white text-[11px] font-semibold bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full truncate">
          {label}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {tile.handRaised && (
            <span className="bg-yellow-400/20 text-yellow-400 rounded-full p-1">
              <Hand className="w-3 h-3" />
            </span>
          )}
          {tile.muted && (
            <span className="bg-black/40 text-white/70 rounded-full p-1">
              <MicOff className="w-3 h-3" />
            </span>
          )}
          {mode === "video" && tile.isSelf && (
            <span className="bg-black/40 text-white/70 rounded-full p-1">
              {tile.stream === null ? <CameraOff className="w-3 h-3" /> : null}
            </span>
          )}
        </div>
      </div>

      {/* Reaction burst near this tile — same 2s float used for 1:1 calls (VideoCallScreen/AudioCallScreen), scoped per-participant here instead of screen-wide. */}
      {tile.reactionEmoji && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 text-3xl animate-[skrim-tile-reaction_2s_ease-out_forwards] pointer-events-none">
          {tile.reactionEmoji}
        </div>
      )}
    </div>
  );
}

export function GroupCallGrid({
  mode,
  myUserId,
  localStream,
  isCameraOff,
  isMuted,
  cameraFacing,
  participants,
  remoteStreams,
  raisedHandUserIds,
  myHandRaised,
  activeSpeakerUserId,
  reactionEvents,
  remoteScreenShareStream,
  remoteScreenShareUserId,
  myName,
  myAvatar,
  spatialAudioEnabled,
  compact = false,
}: GroupCallGridProps) {
  // Most recent reaction per userId, only if received in the last 2s — a
  // lightweight per-tile version of what VideoCallScreen/AudioCallScreen
  // already do screen-wide for 1:1 calls.
  const latestReactionByUser = new Map<string, string>();
  const now = Date.now();
  for (const event of reactionEvents) {
    if (now - event.receivedAt < 2000) latestReactionByUser.set(event.userId, event.emoji);
  }

  // Sorted (not insertion/join order) so grid tile position is
  // deterministic and — critically — matches computeStereoPositions' own
  // internal sort exactly, so "leftmost tile" and "leftmost pan position"
  // are always the same participant. Recomputed every render, so a
  // participant joining/leaving immediately reflows both the grid AND
  // everyone else's pan position together, in step.
  const remoteIds = Object.keys(participants).sort();
  const panPositions = spatialAudioEnabled ? computeStereoPositions(remoteIds) : new Map<string, number>();

  const tiles: Tile[] = [
    {
      userId: myUserId,
      isSelf: true,
      stream: mode === "video" ? (isCameraOff ? null : localStream) : localStream,
      connected: true,
      muted: isMuted,
      handRaised: myHandRaised,
      isActiveSpeaker: activeSpeakerUserId === myUserId,
      isSharingScreen: false,
      reactionEmoji: latestReactionByUser.get(myUserId),
      pan: 0,
    },
    ...remoteIds.map((id) => ({
      userId: id,
      isSelf: false,
      stream: remoteStreams.get(id) || null,
      connected: participants[id]?.connected ?? false,
      muted: participants[id]?.muted ?? false,
      handRaised: raisedHandUserIds.has(id),
      isActiveSpeaker: activeSpeakerUserId === id,
      isSharingScreen: remoteScreenShareUserId === id,
      reactionEmoji: latestReactionByUser.get(id),
      pan: panPositions.get(id) ?? 0,
    })),
  ];

  const cols = columnsFor(tiles.length);

  // Screen-share takes over: large view + a participant strip, same UX
  // convention 1:1 VideoCallScreen already uses for its own screen-share
  // takeover, just generalized to N participants instead of one contact.
  if (mode === "video" && remoteScreenShareStream) {
    const sharerDisplay = remoteScreenShareUserId ? resolveParticipantDisplay(remoteScreenShareUserId) : null;
    return (
      <div className="absolute inset-0 flex flex-col gap-3 p-3 lg:p-6 bg-black">
        <div className="relative flex-1 rounded-2xl lg:rounded-3xl overflow-hidden bg-black">
          <GridVideo stream={remoteScreenShareStream} className="absolute inset-0 w-full h-full object-contain" />
          {sharerDisplay && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5 border border-white/10">
              <ScreenShare className="w-3.5 h-3.5" /> {sharerDisplay.name} is sharing their screen
            </div>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 shrink-0">
          {tiles.map((tile) => (
            <div key={tile.userId} className="w-28 h-20 shrink-0">
              <ParticipantTile tile={tile} mode={mode} cameraFacing={cameraFacing} myName={myName} myAvatar={myAvatar} spatialAudioEnabled={spatialAudioEnabled} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`absolute inset-0 bg-black ${compact ? "p-2 lg:p-3" : "p-3 lg:p-6 lg:pb-32"}`}>
      <style>{`@keyframes skrim-tile-reaction { 0% { opacity: 1; transform: translate(-50%, 0) scale(0.6); } 100% { opacity: 0; transform: translate(-50%, -60px) scale(1.4); } }`}</style>
      <div
        className="grid h-full w-full mx-auto gap-2 lg:gap-3"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          // Keep tiles a sensible size on wide screens instead of one tile stretching edge to edge.
          maxWidth: cols === 1 ? "48rem" : cols === 2 ? "72rem" : "90rem",
        }}
      >
        {tiles.map((tile) => (
          <ParticipantTile key={tile.userId} tile={tile} mode={mode} cameraFacing={cameraFacing} myName={myName} myAvatar={myAvatar} spatialAudioEnabled={spatialAudioEnabled} />
        ))}
      </div>
    </div>
  );
}
