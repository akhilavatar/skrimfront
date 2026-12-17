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

/**
 * Improvement round 5 (CALL-I08): who "Mute all" would mute — everyone else
 * in the call who isn't muted yet (never yourself).
 */
export function idsToMuteAll(
  participants: Record<string, { userId: string; muted: boolean }>,
  myUserId: string,
): string[] {
  return Object.values(participants)
    .filter((p) => p.userId !== myUserId && !p.muted)
    .map((p) => p.userId);
}

/** People sheet order: hands up first, then the person talking, then by name. */
export function sortPeople<T extends { userId: string }>(
  list: T[],
  raised: Set<string>,
  speaking: string | null,
  nameOf: (id: string) => string,
): T[] {
  const rank = (p: T) => (raised.has(p.userId) ? 0 : p.userId === speaking ? 1 : 2);
  return [...list].sort((a, b) => rank(a) - rank(b) || nameOf(a.userId).localeCompare(nameOf(b.userId)));
}

export function ParticipantList({ nameOf = (id: string) => id, myUserId = "" }: { nameOf?: (userId: string) => string; myUserId?: string } = {}) {
  const participants = useCallStore((state) => state.participants);
  const activeSpeakerUserId = useCallStore((state) => state.activeSpeakerUserId);
  const raised = useCallStore((state) => state.raisedHandUserIds);
  const isLocalHost = useCallStore((state) => state.isLocalHost);
  const roomLocked = useCallStore((state) => state.roomLocked);
  const hostMuteParticipant = useCallStore((state) => state.hostMuteParticipant);
  const hostRemoveParticipant = useCallStore((state) => state.hostRemoveParticipant);
  const hostToggleRoomLock = useCallStore((state) => state.hostToggleRoomLock);

  const participantList = sortPeople(Object.values(participants), raised, activeSpeakerUserId, nameOf);
  const toMute = idsToMuteAll(participants, myUserId);
  const handsUp = participantList.filter((p) => raised.has(p.userId)).length;

  return (
    <div className="flex flex-col gap-2 p-2" data-testid="participant-list">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-sm font-semibold text-white">
          People ({participantList.length}){handsUp > 0 ? ` · ✋ ${handsUp}` : ""}
        </span>
        {isLocalHost && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={toMute.length === 0}
              className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-40"
              onClick={() => toMute.forEach((id) => hostMuteParticipant(id, true))}
              data-testid="mute-all"
            >
              Mute all
            </button>
            <button
              type="button"
              className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-white/20"
              onClick={() => hostToggleRoomLock()}
            >
              {roomLocked ? "🔒 Unlock" : "🔓 Lock"}
            </button>
          </div>
        )}
      </div>

      {participantList.map((participant) => {
        const isSpeaking = participant.userId === activeSpeakerUserId;
        const handUp = raised.has(participant.userId);

        return (
          <div
            key={participant.userId}
            className={`flex items-center justify-between rounded-xl px-3 py-2 transition-colors ${
              isSpeaking ? "bg-neon-purple/20 ring-1 ring-neon-purple" : "bg-white/[0.04]"
            }`}
            data-testid={`participant-row-${participant.userId}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${participant.connected ? "bg-emerald-400" : "bg-neutral-600"}`}
                title={participant.connected ? "Connected" : "Connecting…"}
              />
              <span className="truncate text-sm text-neutral-100">{nameOf(participant.userId)}</span>
              {handUp && <span title="Hand up" aria-label="Hand up">✋</span>}
              {participant.muted && <span title="Muted" aria-label="Muted">🔇</span>}
            </div>

            {isLocalHost && participant.userId !== myUserId && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="min-h-9 px-2 text-xs text-white/70 hover:text-white"
                  onClick={() => hostMuteParticipant(participant.userId, !participant.muted)}
                >
                  {participant.muted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  className="min-h-9 px-2 text-xs text-red-400 hover:text-red-300"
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
