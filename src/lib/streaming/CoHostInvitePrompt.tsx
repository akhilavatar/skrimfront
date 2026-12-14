/**
 * src/lib/streaming/CoHostInvitePrompt.tsx
 *
 * Multi-host join flow: a simple prompt shown to a user who's been
 * invited as a co-host (skrimchat-signaling's
 * POST /streams/:id/co-hosts/invite), letting them accept
 * (POST /streams/:id/co-hosts/accept) before joining the stream as a
 * host. This is a REST-only flow (no WS involvement) — the invite itself
 * arrives however the app already notifies users of things (push
 * notification, in-app inbox, etc.); this component only handles the
 * "accept" action once the user has seen it and decided to join.
 */

import { useState } from "react";
import { acceptCoHostInvite } from "./streamApi.js";

export interface CoHostInvitePromptProps {
  roomId: string;
  streamTitle?: string;
  invitedBy: string;
  onAccepted?: () => void;
  onDismiss?: () => void;
}

export function CoHostInvitePrompt({
  roomId,
  streamTitle,
  invitedBy,
  onAccepted,
  onDismiss,
}: CoHostInvitePromptProps) {
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept(): Promise<void> {
    setAccepting(true);
    setError(null);
    try {
      await acceptCoHostInvite(roomId);
      onAccepted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAccepting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-neutral-900 p-4" data-testid="co-host-invite-prompt">
      <span className="text-sm text-neutral-100">
        <span className="font-medium text-neon-blue">{invitedBy}</span> invited you to co-host
        {streamTitle ? ` "${streamTitle}"` : " their stream"}.
      </span>
      {error && <span className="text-xs text-red-300">{error}</span>}
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-md bg-neon-purple px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
          onClick={handleAccept}
          disabled={accepting}
        >
          {accepting ? "Joining…" : "Accept & join as co-host"}
        </button>
        <button type="button" className="rounded-md bg-neutral-700 px-3 py-2 text-sm text-neutral-200" onClick={onDismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}
