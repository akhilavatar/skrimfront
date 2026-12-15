/**
 * src/lib/e2e/calling/ParticipantList.tsx
 *
 * Participant list UI for a group call — highlights the current active
 * speaker (callStore's `activeSpeakerUserId`, fed by activeSpeaker.ts)
 * and, for the local host, exposes mute/remove-participant and room-lock
 * actions (Signaling Phase 3b's host-action message types, sent via
 * callEngine.ts's `hostMuteParticipant`/`hostRemoveParticipant`/
 * `hostLockRoom`/`hostUnlockRoom`).
 *
 * Adapted to this app's REAL `useCallStore` (src/store/callStore.ts) —
 * this component was originally built against a different, standalone
 * store shape before the calling module was reconciled into this repo;
 * every field/action referenced below now matches callStore.ts's actual
 * group-call additions.
 *
 * Purely a consumer of `useCallStore` — never mutates it directly.
 * Host/moderator authorization is enforced server-side (Phase 3b); hiding
 * the mute/remove buttons for a non-host here is a UX nicety, not a
 * security boundary.
 */

import { useCallStore } from "../../../store/callStore";

export function ParticipantList({ nameOf = (id: string) => id }: { nameOf?: (userId: string) => string } = {}) {
  const participants = useCallStore((state) => state.participants);
  const activeSpeakerUserId = useCallStore((state) => state.activeSpeakerUserId);
  const isLocalHost = useCallStore((state) => state.isLocalHost);
  const roomLocked = useCallStore((state) => state.roomLocked);
  const hostMuteParticipant = useCallStore((state) => state.hostMuteParticipant);
  const hostRemoveParticipant = useCallStore((state) => state.hostRemoveParticipant);
  const hostToggleRoomLock = useCallStore((state) => state.hostToggleRoomLock);

  const participantList = Object.values(participants);

  return (
    <div className="flex flex-col gap-2 p-2" data-testid="participant-list">
      <div className="flex items-center justify-between px-1">
        <span className="text-sm font-medium text-neutral-300">Participants ({participantList.length})</span>
        {isLocalHost && (
          <button
            type="button"
            className="text-xs text-neutral-400 hover:text-neutral-200"
            onClick={() => hostToggleRoomLock()}
          >
            {roomLocked ? "🔒 Unlock room" : "🔓 Lock room"}
          </button>
        )}
      </div>

      {participantList.map((participant) => {
        const isSpeaking = participant.userId === activeSpeakerUserId;

        return (
          <div
            key={participant.userId}
            className={`flex items-center justify-between rounded-lg px-3 py-2 transition-colors ${
              isSpeaking ? "bg-neon-purple/20 ring-1 ring-neon-purple" : "bg-neutral-900"
            }`}
            data-testid={`participant-row-${participant.userId}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${participant.connected ? "bg-emerald-400" : "bg-neutral-600"}`}
                title={participant.connected ? "Connected" : "Connecting…"}
              />
              <span className="truncate text-sm text-neutral-100">{nameOf(participant.userId)}</span>
              {participant.muted && <span title="Muted">🔇</span>}
            </div>

            {isLocalHost && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="text-xs text-neutral-400 hover:text-neutral-200"
                  onClick={() => hostMuteParticipant(participant.userId, !participant.muted)}
                >
                  {participant.muted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  className="text-xs text-red-400 hover:text-red-300"
                  onClick={() => hostRemoveParticipant(participant.userId)}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
