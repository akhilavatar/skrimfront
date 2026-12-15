import { describe, expect, it, vi, beforeEach } from 'vitest';

const record = vi.fn();
vi.mock('../gameChallengesApi', () => ({ recordGameChallengeResult: (...a: unknown[]) => record(...a) }));

import { buildChallengeGameUrl, readChallengeContext, reportChallengeResult } from '../challengeFlow';

const ctx = { chatId: 'dm-a:b', messageId: 'm1', scoreToBeat: 10, opponentName: 'Bo', isChallenger: false };

describe('challenge results go through the server (round 10)', () => {
  beforeEach(() => { record.mockReset(); vi.useRealTimers(); });

  it('carries the real challenge id through the game URL', () => {
    const url = buildChallengeGameUrl('snake', { ...ctx, challengeId: 'c-1' })!;
    expect(readChallengeContext(new URLSearchParams(url.split('?')[1]))?.challengeId).toBe('c-1');
  });

  it('does nothing for a challenge that never reached the server', () => {
    reportChallengeResult(ctx, 50);
    expect(record).not.toHaveBeenCalled();
  });

  it('asks the server, retrying while the score is still on its way', async () => {
    vi.useFakeTimers();
    record.mockResolvedValueOnce({ ok: false, reason: 'conflict', message: 'Play a round first.' })
      .mockResolvedValueOnce({ ok: true, challenge: {} });
    reportChallengeResult({ ...ctx, challengeId: 'c-2' }, 50);
    await vi.runAllTimersAsync();
    expect(record).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenCalledWith('c-2');
  });
});
