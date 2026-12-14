import { createConversation, sendMessageRequest, type ConversationSummary } from './conversationsApi';
import { cacheConversation } from './conversationDirectory';

export type DirectChatOutcome =
  | { kind: 'conversation'; conversation: ConversationSummary }
  | { kind: 'request_sent' }
  | { kind: 'failed'; message: string };

/**
 * Opens (or creates) the real 1:1 conversation with `participantUserId` (a
 * real signaling userId, never a username). If the server says the pair
 * doesn't mutually follow (`requires_request`), falls back to a real
 * message request. The returned conversation is already cached, so
 * `/chat/<conversationId>` resolves its peer immediately. Network/unknown
 * failures throw (ConversationsApiError), same as conversationsApi.ts.
 *
 * Uses `=== true`/`=== false` narrowing on purpose — see CLAUDE.md's Orbit
 * reveal section for the TS narrowing quirk this codebase works around.
 */
export async function openOrRequestDirectChat(participantUserId: string): Promise<DirectChatOutcome> {
  const result = await createConversation(participantUserId);
  if (result.ok === true) {
    cacheConversation(result.conversation);
    return { kind: 'conversation', conversation: result.conversation };
  }
  if (result.ok === false && result.reason === 'requires_request') {
    const reqResult = await sendMessageRequest(participantUserId);
    if (reqResult.ok === true) return { kind: 'request_sent' };
    if (reqResult.ok === false) return { kind: 'failed', message: reqResult.message };
  }
  return { kind: 'failed', message: result.ok === false ? result.message : 'Failed to start chat.' };
}
