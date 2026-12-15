/**
 * src/lib/streaming/streamSignaling.ts
 *
 * Wires a `StreamSignalingTransport` (the app's real WS client, adapted —
 * see types.ts) to `streamStore.ts`, and exposes the action methods
 * StreamChat.tsx / ReactionBurst.tsx / GuestRequestPanel.tsx call to send
 * messages. This is the ONLY module that should call `transport.send` for
 * anything in this file's scope — components call these methods, never
 * the transport directly, matching the calling module's CallEngine
 * pattern (components call CallEngine methods, not webrtc.ts directly).
 */

import { useStreamStore } from "./streamStore.js";
import type { IncomingStreamMessage, PollOptionInput, StreamSignalingTransport } from "./types.js";
import { callEngine } from "../e2e/calling/callEngine.js";

/**
 * Re-exported (not re-implemented) so any consumer — including a test —
 * importing `useStreamStore` FROM THIS FILE is guaranteed to get the
 * exact same module instance this file's own handlers read/write
 * internally. This guards against a real tsx/Node ESM resolution quirk
 * (a `.ts`-extension import from one location and a `.js`-extension
 * relative import of the SAME file from another can, in some
 * configurations, resolve to two separate module instances with their
 * own separate state) — encountered and root-caused during Encryption
 * Phase E3's testing (see skrimchat-app's README-PHASE-E3.md), fixed
 * there the same way: re-export from the module that owns the call
 * sites you need to stay consistent with, rather than importing the
 * store from its own file directly everywhere.
 */
export { useStreamStore };

/** How long a reaction-burst animation stays in the store before being pruned (matches a typical CSS burst animation's lifetime). */
const REACTION_BURST_LIFETIME_MS = 4000;

export class StreamSignaling {
  private readonly transport: StreamSignalingTransport;
  private readonly unsubscribers: Array<() => void> = [];
  private pruneIntervalHandle: ReturnType<typeof setInterval> | null = null;
  /**
   * This client's own userId — needed ONLY to answer "was I the one who
   * was just approved?" in the guest-approved handler below (that
   * broadcast's payload carries just `targetId`, same identity as
   * anywhere else in the app). Not needed by anything else in this
   * class today. Required (not optional) because nothing currently
   * constructs a StreamSignaling anywhere in the running app — see this
   * module's own history in CLAUDE.md — so widening the constructor
   * here breaks no real caller.
   */
  private readonly localUserId: string;

  constructor(transport: StreamSignalingTransport, localUserId: string) {
    this.transport = transport;
    this.localUserId = localUserId;
    this.subscribe();
    this.pruneIntervalHandle = setInterval(() => {
      useStreamStore.getState().clearOldReactionBursts(REACTION_BURST_LIFETIME_MS);
    }, 1000);
  }

  private subscribe(): void {
    const on = <T extends IncomingStreamMessage["type"]>(
      type: T,
      handler: (msg: Extract<IncomingStreamMessage, { type: T }>) => void,
    ) => this.unsubscribers.push(this.transport.on(type, handler));

    on("stream-chat-message", (msg) => {
      useStreamStore.getState().addChatMessage({
        messageId: msg.messageId,
        userId: msg.userId,
        text: msg.text,
        timestamp: msg.timestamp,
      });
    });

    on("message-pinned", (msg) => useStreamStore.getState().setPinnedMessageId(msg.messageId));
    on("message-unpinned", () => useStreamStore.getState().setPinnedMessageId(null));

    on("slow-mode-changed", (msg) => useStreamStore.getState().setSlowModeSeconds(msg.seconds));

    on("reaction-burst-update", (msg) => {
      for (const [emoji, count] of Object.entries(msg.counts)) {
        useStreamStore.getState().pushReactionBurst(emoji, count);
      }
    });

    on("guest-request-received", (msg) =>
      useStreamStore.getState().addGuestRequest({
        requestId: msg.requestId,
        username: msg.username ?? null,
        displayName: msg.displayName ?? null,
        avatar: msg.avatar ?? null,
      }),
    );
    on("guest-request-sent", (msg) => useStreamStore.getState().setMyGuestRequestId(msg.requestId));
    on("guest-approved", (msg) => {
      useStreamStore.getState().removeGuestRequest(msg.requestId);

      // Hosts get this to drop the row; only the approved guest gets
      // `isMe: true` and joins the call's media.
      if (!msg.isMe) return;
      useStreamStore.getState().setMyGuestRequestId(null);
      useStreamStore.getState().markOnStage(this.localUserId);
      const roomId = useStreamStore.getState().roomId;
      if (!roomId) return;
      // No participant roster is tracked anywhere in streamStore (only a
      // raw viewerCount) — existingParticipantIds is deliberately [].
      // This is safe for the mesh path: every ALREADY-connected
      // participant reacts to the server's own "user-joined" broadcast
      // for this join by meshing out TO the new guest themselves (see
      // callEngine.ts's handleSignal "user-joined" case) — this client
      // doesn't need to also initiate those connections itself. SFU
      // ignores this parameter entirely (LiveKit's Room discovers
      // existing participants on its own). Defaults to "video" — streams
      // are video-first.
      void callEngine.joinGroupCall(roomId, [], "video").catch((err) => {
        console.error("Approved guest failed to join the call's media:", err);
      });
    });
    on("guest-rejected", (msg) => {
      useStreamStore.getState().removeGuestRequest(msg.requestId);
      if (msg.isMe) useStreamStore.getState().setMyGuestRequestId(null);
    });

    on("live-viewer-count-update", (msg) => useStreamStore.getState().setViewerCount(msg.count, msg.paused));

    on("poll-started", (msg) => {
      useStreamStore.getState().setActivePoll({
        pollId: msg.pollId,
        question: msg.question,
        options: msg.options,
        multiSelect: !!msg.multiSelect,
        endsAt: msg.endsAt ?? null,
        startedBy: msg.startedBy,
        startedAt: msg.startedAt,
      });
    });
    on("poll-vote-update", (msg) => useStreamStore.getState().updatePollOptions(msg.pollId, msg.options));
    on("poll-ended", () => {
      // Simple by design: ending a poll removes it immediately, no
      // transient "final results" state. A host who wants viewers to see
      // final numbers should announce them via stream chat before ending.
      useStreamStore.getState().clearActivePoll();
    });

    // Signaling Phase 12: task/checklist sync. "task-list-sync" is sent
    // once, right after "joined" — see server.ts's handleJoin — so it's
    // only received here if this StreamSignaling's transport listener is
    // already subscribed by the time it arrives. Known race, same category
    // as every other "unhandledMessage"-riding stream message: if
    // GroupCollabCallPanel constructs this class AFTER callEngine's join
    // response already came back, this sync (and any task broadcasts in
    // between) is missed with no retry — not fixed here, out of this
    // feature's scope (would need a callEngine-level buffered-relay
    // mechanism, same category as Phase 10's awaitMediaRoutingPlan but
    // generalized to arbitrary message types).
    on("task-list-sync", (msg) => useStreamStore.getState().setTasks(msg.tasks));
    on("task-created", (msg) => useStreamStore.getState().upsertTask(msg.task));
    on("task-updated", (msg) => useStreamStore.getState().upsertTask(msg.task));
    on("task-deleted", (msg) => useStreamStore.getState().removeTask(msg.taskId));

    // Round 12 (CALL-B19, JRN-B53): the server now tells everyone in the
    // room when the host pauses, resumes or ends the stream.
    on("stream-status", (msg) => {
      if (msg.status === "ended") useStreamStore.getState().markEnded();
      else useStreamStore.getState().setPaused(msg.status === "paused");
    });
  }

  // ---------------------------------------------------------------------
  // Actions — components call these, never `transport` directly.
  // ---------------------------------------------------------------------

  sendChatMessage(text: string): void {
    const state = useStreamStore.getState();
    if (state.slowModeSeconds > 0 && Date.now() < state.nextChatAllowedAt) {
      // Client-side courtesy check only — the server enforces slow mode
      // authoritatively (skrimchat-signaling's handleStreamChatMessage);
      // this just avoids sending a message the server would reject anyway.
      return;
    }
    this.transport.send({ type: "stream-chat-message", text });
    if (state.slowModeSeconds > 0) {
      useStreamStore.getState().setNextChatAllowedAt(Date.now() + state.slowModeSeconds * 1000);
    }
  }

  pinMessage(messageId: string): void {
    this.transport.send({ type: "pin-message", messageId });
  }

  unpinMessage(): void {
    this.transport.send({ type: "unpin-message" });
  }

  setSlowMode(seconds: number): void {
    this.transport.send({ type: "set-slow-mode", seconds });
  }

  sendReaction(emoji: string): void {
    this.transport.send({ type: "reaction-burst", emoji });
  }

  requestGuestSlot(): void {
    this.transport.send({ type: "guest-request" });
  }

  approveGuest(requestId: string): void {
    this.transport.send({ type: "guest-approve", requestId });
  }

  rejectGuest(requestId: string): void {
    this.transport.send({ type: "guest-reject", requestId });
  }

  rejoinStream(roomId: string): void {
    this.transport.send({ type: "rejoin-stream", roomId });
  }

  /**
   * Host/co-host/moderator-only server-side (canManageStreamChat) — this
   * class doesn't duplicate that check client-side beyond what
   * StreamPoll.tsx already gates on `useStreamStore.isLocalHost`, same
   * posture as pinMessage/setSlowMode above. Option ids are generated
   * here (not left to the caller) so they always satisfy skrimchat-
   * signaling's `POLL_OPTION_ID_RE` (`^[A-Za-z0-9_.:-]{1,128}$`).
   */
  startPoll(question: string, optionTexts: string[], multiSelect?: boolean, endsAt?: string): void {
    const options: PollOptionInput[] = optionTexts.map((text, i) => ({
      id: `opt-${Date.now()}-${i}`,
      text,
    }));
    this.transport.send({ type: "poll-start", question, options, multiSelect, endsAt });
  }

  /** Any room member may vote — no host check, same authorization posture as sendReaction. */
  votePoll(pollId: string, optionId: string): void {
    this.transport.send({ type: "poll-vote", pollId, optionId });
  }

  /** Host/co-host/moderator-only server-side, same check as startPoll. */
  endPoll(pollId: string): void {
    this.transport.send({ type: "poll-end", pollId });
  }

  /** No host check, server-side or here — any room member may add a task. See messageSchemas.ts's Phase 12 doc comment on why this deliberately doesn't reuse canManageStreamChat the way polls do. */
  createTask(text: string, assigneeId?: string): void {
    this.transport.send({ type: "task-create", text, assigneeId });
  }

  /** No host check — any room member may toggle any task, same posture as votePoll. */
  toggleTask(taskId: string, completed: boolean): void {
    this.transport.send({ type: "task-toggle", taskId, completed });
  }

  /** No host check — any room member may delete any task. */
  deleteTask(taskId: string): void {
    this.transport.send({ type: "task-delete", taskId });
  }

  dispose(): void {
    if (this.pruneIntervalHandle) clearInterval(this.pruneIntervalHandle);
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }
}
