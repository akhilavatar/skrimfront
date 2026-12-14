/**
 * Deterministic, symmetric per-pair WS room id for 1:1 chat's real-time
 * relay. Fixes a confirmed bug: chatId (e.g. "custom_<username>") is a
 * per-account, often-mock local identity used for routing and local
 * storage (message history, folders, locks, drafts, theme, bonds — see
 * chatFolders.ts/chatLock.ts/messageOutbox.ts/readReceiptSettings.ts) and
 * is NOT guaranteed to be the same string on both accounts for the same
 * conversation — Account A's chat with B navigates to "custom_B" (keyed
 * off A's own view of "the other person"), while Account B's chat with
 * the same conversation navigates to "custom_A". Joining a WS room keyed
 * by chatId therefore joins each account to a DIFFERENT room for the same
 * conversation, so real-time messages never actually reach the other
 * side, regardless of any signaling-side fix.
 *
 * Mirrors callEngine.ts's derivePairRoomId (the GAP1 fix for 1:1 calls'
 * identical asymmetric-room problem) exactly in shape — deterministic,
 * sorted so it doesn't matter who's "self" and who's "other", same
 * length cap matching skrimchat-signaling's ROOM_ID_RE. Kept as a
 * separate function/namespace ("chat_" prefix, not "dm_") rather than
 * imported from the calling module, so a chat room and a call room for
 * the same real user pair never collide into the same server-side room
 * even though both connections can be open at the same time (chat and
 * calls use separate WebSocket connections).
 *
 * chatId itself, and everything keyed by it (message history, folders,
 * locks, drafts, theme, bonds, read-receipt overrides, the /chat/:id
 * route), is deliberately left untouched by this fix — none of those are
 * keyed by the WS room id, only by chatId, so there is nothing to migrate.
 */
export function deriveChatPairRoomId(userIdA: string, userIdB: string): string {
  const [first, second] = [userIdA, userIdB].sort();
  const raw = `chat_${first}_${second}`;
  return raw.length <= 128 ? raw : raw.slice(0, 128);
}
