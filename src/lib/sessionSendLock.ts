/**
 * src/lib/sessionSendLock.ts
 *
 * Serializes every encryptMessage() call against a given Double Ratchet
 * session id, across ALL callers (normal send, recall, edit, view-once
 * notices, offline-queue flush, scheduled-send fire). doubleRatchet.ts's
 * ratchetEncrypt does an unguarded loadState -> mutate -> saveState round
 * trip with no lock of its own — two concurrent encryptMessage() calls for
 * the SAME session would derive the identical message key twice (a
 * message-key-reuse violation) and race on which saveState() call wins.
 * This module is the only thing preventing that now that Phase 4d
 * introduces flush loops that can overlap in time with a live send/recall/
 * edit for the same peer.
 */

const sessionQueues = new Map<string, Promise<unknown>>();

export function withSessionLock<T>(sessionId: string, fn: () => Promise<T>): Promise<T> {
  const prior = sessionQueues.get(sessionId) || Promise.resolve();
  const next = prior.then(() => fn(), () => fn());
  // Stored continuation must never itself reject, or it would permanently
  // wedge every later call queued behind this session id.
  sessionQueues.set(sessionId, next.catch(() => undefined));
  return next;
}
