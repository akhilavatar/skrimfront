/**
 * src/lib/messageRecall.ts
 *
 * Phase 4a: message recall eligibility. A single named constant stands in
 * for "configurable" here — there's no settings UI for it yet (that would
 * be its own phase); change RECALL_WINDOW_MS to adjust the window.
 */
import type { BaseMessage } from '../types';

export const RECALL_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/** True if `message` is still within its sender's recall window. Sender-only by construction — a message from 'them' is never recallable by this device. */
export function canRecallMessage(message: Pick<BaseMessage, 'sender' | 'createdAt' | 'recalled'>, now: number = Date.now()): boolean {
  if (message.sender !== 'me') return false;
  if (message.recalled) return false;
  if (!message.createdAt) return false;
  return now - message.createdAt <= RECALL_WINDOW_MS;
}
