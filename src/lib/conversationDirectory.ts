/**
 * src/lib/conversationDirectory.ts
 *
 * In-memory cache of real ConversationSummary rows (conversationsApi.ts),
 * keyed by conversationId, so mockChatDirectory.ts's getChatById() can
 * resolve a real `dm-<a>:<b>` / `gconv-...` chatId (the id ConnectScreen
 * now navigates to for a real conversation) into a displayName/avatar/
 * isGroup/signalingUserId — the same "cache populated elsewhere, read by
 * getChatById" pattern contactResolution.ts/orbitReveal.ts already
 * established, just for a real conversation's OWN response data instead of
 * a separate resolution network call (a 1:1 conversation's participant
 * already carries a real userId directly, no extra lookup needed).
 *
 * Deliberately in-memory only (no localStorage) — unlike contactResolution.ts's
 * durable username->userId mapping, a ConversationSummary can go stale
 * (name/avatar edits, membership changes) and this repo has no push
 * mechanism to invalidate a persisted copy; call primeConversationCache()
 * again (ConnectScreen does, on every conversation-list fetch) rather than
 * trusting a old cached copy across sessions.
 */

import type { ConversationSummary } from "./conversationsApi";

const cache = new Map<string, ConversationSummary>();

export function primeConversationCache(conversations: ConversationSummary[]): void {
  for (const conversation of conversations) {
    cache.set(conversation.conversationId, conversation);
  }
}

export function cacheConversation(conversation: ConversationSummary): void {
  cache.set(conversation.conversationId, conversation);
}

export function getCachedConversation(conversationId: string): ConversationSummary | undefined {
  return cache.get(conversationId);
}

/** conversationsService.ts's own id schemes — `dm-{sortedSub}:{sortedSub}` for 1:1, `gconv-{creator}-{ts}-{rand}` for group. Neither collides with mockChatDirectory.ts's existing custom_/orbit_/group_/numeric prefixes. */
export function isRealConversationId(chatId: string): boolean {
  return chatId.startsWith("dm-") || chatId.startsWith("gconv-");
}
