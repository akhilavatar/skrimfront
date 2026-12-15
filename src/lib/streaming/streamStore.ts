/**
 * src/lib/streaming/streamStore.ts
 *
 * Reactive stream state for the UI, using Zustand — matching the same
 * stack used by the calling module's callStore.ts. streamSignaling.ts is
 * the only writer; React components (StreamChat.tsx, ReactionBurst.tsx,
 * GuestRequestPanel.tsx) only ever READ from here and call
 * streamSignaling.ts's action methods to trigger sends.
 */

import { create } from "zustand";
import type { ActivePollState, ChatMessageState, GuestRequestState, PollOptionState, ReactionBurstEvent, TaskState } from "./types.js";

interface StreamStoreState {
  roomId: string | null;
  isLocalHost: boolean;
  viewerCount: number;
  isPaused: boolean;
  /** True once the host has ended the stream (server's "stream-status" push). */
  ended: boolean;

  chatMessages: ChatMessageState[];
  pinnedMessageId: string | null;
  slowModeSeconds: number;
  /** Epoch ms this client can next send a chat message — drives the slow-mode countdown UI. */
  nextChatAllowedAt: number;

  guestRequests: GuestRequestState[];
  /** The requestId of this viewer's own open request to join the stage, if any. */
  myGuestRequestId: string | null;
  onStageUserIds: Set<string>;

  reactionBursts: ReactionBurstEvent[];

  /** At most one active poll per room at a time — mirrors skrimchat-signaling's own singular-per-room Redis state (see server.ts's poll handlers). */
  activePoll: ActivePollState | null;

  /** Unlike polls, a room can have any number of tasks — mirrors skrimchat-signaling's Redis HASH (no singular-state constraint). Populated from "task-list-sync" on join, then kept current by "task-created"/"task-updated"/"task-deleted". */
  tasks: TaskState[];

  reset(): void;
  setRoomId(roomId: string, isLocalHost: boolean): void;
  setViewerCount(count: number, paused?: boolean): void;
  markEnded(): void;
  setPaused(paused: boolean): void;
  addChatMessage(message: ChatMessageState): void;
  setPinnedMessageId(messageId: string | null): void;
  setSlowModeSeconds(seconds: number): void;
  setNextChatAllowedAt(epochMs: number): void;
  addGuestRequest(request: Omit<GuestRequestState, "requestedAt">): void;
  removeGuestRequest(requestId: string): void;
  setMyGuestRequestId(requestId: string | null): void;
  markOnStage(userId: string): void;
  removeFromStage(userId: string): void;
  pushReactionBurst(emoji: string, count: number): void;
  clearOldReactionBursts(olderThanMs: number): void;
  setActivePoll(poll: ActivePollState): void;
  updatePollOptions(pollId: string, options: PollOptionState[]): void;
  clearActivePoll(): void;

  setTasks(tasks: TaskState[]): void;
  upsertTask(task: TaskState): void;
  removeTask(taskId: string): void;
}

const MAX_CHAT_HISTORY = 500;

export const useStreamStore = create<StreamStoreState>((set, get) => ({
  roomId: null,
  isLocalHost: false,
  viewerCount: 0,
  isPaused: false,
  ended: false,

  chatMessages: [],
  pinnedMessageId: null,
  slowModeSeconds: 0,
  nextChatAllowedAt: 0,

  guestRequests: [],
  myGuestRequestId: null,
  onStageUserIds: new Set(),

  reactionBursts: [],

  activePoll: null,

  tasks: [],

  reset: () =>
    set({
      viewerCount: 0,
      isPaused: false,
      ended: false,
      chatMessages: [],
      pinnedMessageId: null,
      slowModeSeconds: 0,
      nextChatAllowedAt: 0,
      guestRequests: [],
      myGuestRequestId: null,
      onStageUserIds: new Set(),
      reactionBursts: [],
      activePoll: null,
      tasks: [],
    }),

  setRoomId: (roomId, isLocalHost) => set({ roomId, isLocalHost }),

  setViewerCount: (count, paused = false) => set({ viewerCount: count, isPaused: paused }),
  markEnded: () => set({ ended: true, activePoll: null, myGuestRequestId: null, guestRequests: [], onStageUserIds: new Set() }),
  setPaused: (paused) => set({ isPaused: paused }),

  addChatMessage: (message) =>
    set((state) => ({
      chatMessages: [...state.chatMessages, message].slice(-MAX_CHAT_HISTORY),
    })),

  setPinnedMessageId: (messageId) => set({ pinnedMessageId: messageId }),

  setSlowModeSeconds: (seconds) => set({ slowModeSeconds: seconds }),

  setNextChatAllowedAt: (epochMs) => set({ nextChatAllowedAt: epochMs }),

  addGuestRequest: (request) =>
    set((state) => ({
      guestRequests: state.guestRequests.some((r) => r.requestId === request.requestId)
        ? state.guestRequests
        : [...state.guestRequests, { ...request, requestedAt: Date.now() }],
    })),

  removeGuestRequest: (requestId) =>
    set((state) => ({ guestRequests: state.guestRequests.filter((r) => r.requestId !== requestId) })),

  setMyGuestRequestId: (requestId) => set({ myGuestRequestId: requestId }),

  markOnStage: (userId) =>
    set((state) => {
      const updated = new Set(state.onStageUserIds);
      updated.add(userId);
      return { onStageUserIds: updated };
    }),

  removeFromStage: (userId) =>
    set((state) => {
      const updated = new Set(state.onStageUserIds);
      updated.delete(userId);
      return { onStageUserIds: updated };
    }),

  pushReactionBurst: (emoji, count) =>
    set((state) => ({
      reactionBursts: [
        ...state.reactionBursts,
        { id: `${Date.now()}-${emoji}-${Math.random().toString(36).slice(2, 8)}`, emoji, count, receivedAt: Date.now() },
      ],
    })),

  clearOldReactionBursts: (olderThanMs) => {
    const cutoff = Date.now() - olderThanMs;
    set((state) => ({ reactionBursts: state.reactionBursts.filter((b) => b.receivedAt >= cutoff) }));
  },

  setActivePoll: (poll) => set({ activePoll: poll }),

  updatePollOptions: (pollId, options) =>
    set((state) => (state.activePoll?.pollId === pollId ? { activePoll: { ...state.activePoll, options } } : {})),

  clearActivePoll: () => set({ activePoll: null }),

  setTasks: (tasks) => set({ tasks }),

  upsertTask: (task) =>
    set((state) => {
      const exists = state.tasks.some((t) => t.id === task.id);
      return { tasks: exists ? state.tasks.map((t) => (t.id === task.id ? task : t)) : [...state.tasks, task] };
    }),

  removeTask: (taskId) => set((state) => ({ tasks: state.tasks.filter((t) => t.id !== taskId) })),
}));
