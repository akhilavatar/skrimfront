/**
 * The message ids a decrypted "message-read" receipt covers. Newer app
 * versions send one receipt for everything seen at once
 * (`{ messageId, messageIds: [...] }`); older ones send one per message
 * (`{ messageId }`). Anything that isn't a string id is ignored, and at most
 * 500 ids are taken from one receipt.
 */
export function readReceiptIds(receipt: unknown): Set<string> {
  const ids = new Set<string>();
  if (!receipt || typeof receipt !== "object") return ids;
  const r = receipt as { messageId?: unknown; messageIds?: unknown };
  if (typeof r.messageId === "string") ids.add(r.messageId);
  if (Array.isArray(r.messageIds)) {
    for (const id of r.messageIds.slice(0, 500)) {
      if (typeof id === "string") ids.add(id);
    }
  }
  return ids;
}
