/**
 * End-to-end-encrypted polls (Nov 2026). A poll, each vote and closing the
 * poll travel as encrypted "attachment" kinds (`poll`, `poll-vote`,
 * `poll-close`) through the normal 1:1 / group encrypted paths; every device
 * counts the votes itself, so the server never sees questions, options or
 * votes. Votes and closing are "silent" (not counted as unread).
 */

export interface E2ePollOption { id: string; text: string; votes: string[] }
export interface E2ePoll {
  question: string;
  options: E2ePollOption[];
  multiSelect: false;
  pollId: string;
  e2e: true;
  /** 'me' or the creator's account id — only the creator can close it. */
  creatorId: string;
  ended?: boolean;
}

/** One person, one choice: removes `voter` everywhere, then adds them to `optionId` (null = un-vote). Unknown options count as un-vote. */
export function tallyVote<P extends { options: E2ePollOption[] }>(poll: P, voter: string, optionId: string | null | undefined): P {
  const valid = optionId && poll.options.some(o => o.id === optionId) ? optionId : null;
  return {
    ...poll,
    options: poll.options.map(o => {
      const votes = (o.votes || []).filter(v => v !== voter);
      return { ...o, votes: o.id === valid ? [...votes, voter] : votes };
    }),
  };
}

/** Validates an incoming `poll` payload; null if it isn't a usable poll. */
export function parsePollPayload(payload: any, creatorId: string): E2ePoll | null {
  const pollId = typeof payload?.pollId === 'string' ? payload.pollId : '';
  if (!pollId || pollId.length > 128 || typeof payload.question !== 'string' || !payload.question.trim()) return null;
  const options = (Array.isArray(payload.options) ? payload.options.slice(0, 10) : [])
    .filter((o: any) => o && typeof o.id === 'string' && typeof o.text === 'string' && o.text.trim())
    .map((o: any) => ({ id: o.id.slice(0, 64), text: o.text.slice(0, 100), votes: [] as string[] }));
  const unique = new Set(options.map((o: E2ePollOption) => o.id));
  if (options.length < 2 || unique.size !== options.length) return null;
  return { question: payload.question.slice(0, 300), options, multiSelect: false, pollId, e2e: true, creatorId };
}

/** Applies a vote / close to a poll. Closing only counts from the creator; ended polls take no votes. */
export function applyPollEvent<P extends E2ePoll>(poll: P, kind: string, actor: string, optionId?: string | null): P {
  if (kind === 'poll-vote' && !poll.ended) return tallyVote(poll, actor, optionId);
  if (kind === 'poll-close' && poll.creatorId === actor) return { ...poll, ended: true };
  return poll;
}
