/**
 * src/lib/streaming/GuestRequestPanel.tsx
 *
 * Two views in one component, switched on `isLocalHost`:
 *   - Viewer: a single "Request to join" button (disabled once already
 *     requested or already on stage).
 *   - Host/co-host: a list of pending requests with approve/reject
 *     actions, calling Phase 4's "guest-approve"/"guest-reject" (via
 *     streamSignaling.ts) — server-side authorization
 *     (canManageStreamChat) is the actual enforcement; this UI just
 *     doesn't show the controls to a non-host.
 */

import { useStreamStore } from "./streamStore.js";
import type { StreamSignaling } from "./streamSignaling.js";

export interface GuestRequestPanelProps {
  signaling: StreamSignaling;
  /** The current viewer's own userId — used to disable the request button once THEY are on stage or already requested. */
  localUserId: string;
}

export function GuestRequestPanel({ signaling, localUserId }: GuestRequestPanelProps) {
  const isLocalHost = useStreamStore((state) => state.isLocalHost);
  const guestRequests = useStreamStore((state) => state.guestRequests);
  const myGuestRequestId = useStreamStore((state) => state.myGuestRequestId);
  const onStageUserIds = useStreamStore((state) => state.onStageUserIds);

  if (isLocalHost) {
    return (
      <div className="flex flex-col gap-2 p-2" data-testid="guest-request-host-panel">
        <span className="text-sm font-medium text-neutral-300">Requests to join ({guestRequests.length})</span>
        {guestRequests.length === 0 && <span className="text-xs text-neutral-500">No pending requests.</span>}
        {guestRequests.map((request) => (
          <div
            key={request.requestId}
            className="flex items-center justify-between rounded-lg bg-neutral-900 px-3 py-2"
            data-testid={`guest-request-row-${request.requestId}`}
          >
            <span className="truncate text-sm text-neutral-100">
              {request.displayName || (request.username ? `@${request.username}` : "A viewer")}
            </span>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                className="rounded bg-neon-purple px-2 py-1 text-xs font-medium text-white"
                onClick={() => signaling.approveGuest(request.requestId)}
              >
                Approve
              </button>
              <button
                type="button"
                className="rounded bg-neutral-700 px-2 py-1 text-xs text-neutral-200"
                onClick={() => signaling.rejectGuest(request.requestId)}
              >
                Decline
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  const isOnStage = onStageUserIds.has(localUserId);
  const alreadyRequested = myGuestRequestId !== null;

  return (
    <div className="p-2" data-testid="guest-request-viewer-panel">
      <button
        type="button"
        className="w-full rounded-md bg-neon-purple px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        disabled={isOnStage || alreadyRequested}
        onClick={() => signaling.requestGuestSlot()}
      >
        {isOnStage ? "You're on stage" : alreadyRequested ? "Request sent…" : "Request to join"}
      </button>
    </div>
  );
}
