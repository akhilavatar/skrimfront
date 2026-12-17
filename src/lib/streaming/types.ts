/**
 * src/lib/streaming/types.ts
 *
 * Signaling Phase 4 (client side). skrimchat-app's actual repo — including
 * any existing Worlds/voiceRoomStore code this phase's instructions asked
 * to check for reusable patterns first — wasn't part of the uploaded
 * material for this work (same situation as the Phase 3c-3f calling
 * module delivered earlier), so there was nothing to check. This is a
 * fresh, cohesive module at `src/lib/streaming/`, following the SAME
 * conventions already established in that calling module (a
 * dependency-injected `SignalingTransport`, a Zustand store, small
 * focused React components) rather than inventing a new pattern.
 *
 * Wire message shapes mirror skrimchat-signaling's
 * src/validators/messageSchemas.ts (Signaling Phase 4 section) exactly.
 */

// -----------------------------------------------------------------------------
// Signaling transport (dependency-injected — same shape/reasoning as the
// calling module's SignalingTransport; adapt your app's real WS client to
// this interface, or share one instance across both modules).
// -----------------------------------------------------------------------------

/** An option as SUBMITTED when starting a poll — no `votes` here, see skrimchat-signaling's pollOptionInputSchema doc comment (a fresh poll always starts at zero votes; accepting client-supplied votes would let a poll be seeded with fake ones). */
export interface PollOptionInput {
  id: string;
  text: string;
}

/** An option as BROADCAST (poll-started/poll-vote-update/poll-ended) — matches main-app's existing chat PollMessage['poll']['options'] shape (src/types.ts) exactly, per skrimchat-signaling's own stated design goal of reusing that data-shape convention. */
export interface PollOptionState {
  id: string;
  text: string;
  votes: string[]; // userIds
}

/** A task/checklist item as broadcast by skrimchat-signaling (task-created/task-updated/task-list-sync) — mirrors the server's TaskRecord shape exactly (see messageSchemas.ts's Phase 12 doc comment). */
export interface TaskState {
  id: string;
  text: string;
  completed: boolean;
  assigneeId?: string;
  createdBy: string;
  createdAt: string;
}

export type OutgoingStreamMessage =
  | { type: "stream-chat-message"; text: string; messageId?: string }
  | { type: "pin-message"; messageId: string }
  | { type: "unpin-message" }
  | { type: "set-slow-mode"; seconds: number }
  | { type: "reaction-burst"; emoji: string }
  | { type: "guest-request" }
  | { type: "guest-approve"; requestId: string }
  | { type: "guest-reject"; requestId: string }
  | { type: "rejoin-stream"; roomId: string }
  | { type: "poll-start"; question: string; options: PollOptionInput[]; multiSelect?: boolean; endsAt?: string }
  | { type: "poll-vote"; pollId: string; optionId: string }
  | { type: "poll-end"; pollId: string }
  | { type: "task-create"; text: string; assigneeId?: string }
  | { type: "task-toggle"; taskId: string; completed: boolean }
  | { type: "task-delete"; taskId: string };

export type IncomingStreamMessage =
  | { type: "stream-chat-message"; userId: string; text: string; messageId: string; timestamp: string }
  | { type: "message-pinned"; messageId: string; pinnedBy: string }
  | { type: "message-unpinned"; unpinnedBy: string }
  | { type: "slow-mode-changed"; seconds: number; changedBy: string }
  | { type: "reaction-burst-update"; counts: Record<string, number> }
  // Guest requests carry a one-time requestId and the requester's public
  // profile, never their account id. Only hosts get "received"; the
  // requester gets "sent", and `isMe` on approved/rejected.
  | { type: "guest-request-received"; requestId: string; username: string | null; displayName: string | null; avatar: string | null }
  | { type: "guest-request-sent"; requestId: string }
  | { type: "guest-approved"; requestId: string; isMe?: boolean }
  | { type: "guest-rejected"; requestId: string; isMe?: boolean }
  | { type: "live-viewer-count-update"; roomId: string; count: number; paused?: boolean }
  | {
      type: "poll-started";
      pollId: string;
      question: string;
      options: PollOptionState[];
      multiSelect?: boolean;
      endsAt?: string;
      startedBy: string;
      startedAt: string;
    }
  | { type: "poll-vote-update"; pollId: string; options: PollOptionState[]; votedBy: string }
  | { type: "poll-ended"; pollId: string; options: PollOptionState[]; endedBy: string }
  /** Sent once, right after "joined" — the room's FULL current task list (possibly empty), not a delta. See server.ts's Phase 12 handleJoin addition. */
  | { type: "task-list-sync"; tasks: TaskState[] }
  | { type: "task-created"; task: TaskState }
  | { type: "task-updated"; task: TaskState }
  | { type: "task-deleted"; taskId: string }
  | { type: "stream-status"; roomId: string; status: StreamStatus };

export interface StreamSignalingTransport {
  send(message: OutgoingStreamMessage): void;
  on<T extends IncomingStreamMessage["type"]>(
    type: T,
    handler: (message: Extract<IncomingStreamMessage, { type: T }>) => void,
  ): () => void;
}

// -----------------------------------------------------------------------------
// REST API types (mirroring skrimchat-signaling's src/validators/streamSchemas.ts)
// -----------------------------------------------------------------------------

export type StreamStatus = "scheduled" | "live" | "paused" | "ended";
export type StreamVisibility = "public" | "followers_only" | "subscribers" | "private_invite" | "community";
export type StreamRoomType = "public_stream" | "private_stream" | "community_stream";

export interface StreamSummary {
  room_id: string;
  created_by: string;
  created_at: string;
  room_type: string;
  status: StreamStatus;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  category: string | null;
  visibility: StreamVisibility;
  min_age: number | null;
  metadata: { title?: string } & Record<string, unknown>;
  /** The host's public name, from the server's stream list (round 12). */
  host_name?: string | null;
  /** Improvement round 5: the host's photo and how many are watching now. */
  host_avatar?: string | null;
  viewer_count?: number;
}

export interface CreateStreamInput {
  roomId?: string;
  title?: string;
  category?: string;
  visibility?: StreamVisibility;
  roomType?: StreamRoomType;
  scheduledAt?: string;
  minAge?: number;
}

export interface ListStreamsParams {
  category?: string;
  status?: StreamStatus;
  sort?: "trending" | "recent";
  page?: number;
  pageSize?: number;
  /** Pre-resolved by the app (follows/subscriptions/community membership) — see streamApi.ts's doc comment. */
  authorizedCreatorIds?: string[];
}

// -----------------------------------------------------------------------------
// Client-side state
// -----------------------------------------------------------------------------

export interface ChatMessageState {
  messageId: string;
  userId: string;
  text: string;
  timestamp: string;
}

export interface GuestRequestState {
  requestId: string;
  username: string | null;
  displayName: string | null;
  avatar: string | null;
  requestedAt: number;
}

export interface ReactionBurstEvent {
  id: string;
  emoji: string;
  count: number;
  receivedAt: number;
}

export interface ActivePollState {
  pollId: string;
  question: string;
  options: PollOptionState[];
  multiSelect: boolean;
  endsAt: string | null;
  startedBy: string;
  startedAt: string;
}
