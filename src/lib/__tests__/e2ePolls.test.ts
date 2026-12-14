/** End-to-end-encrypted polls: validation, one-vote-per-person tally, creator-only close. */
import { describe, it, expect } from 'vitest';
import { tallyVote, parsePollPayload, applyPollEvent } from '../e2ePolls';

const payload = { attachmentType: 'poll', pollId: 'poll_1', question: 'Biryani or dosa?', options: [{ id: 'a', text: 'Biryani' }, { id: 'b', text: 'Dosa' }] };

describe('e2ePolls', () => {
  it('rejects broken polls', () => {
    expect(parsePollPayload({ ...payload, options: [{ id: 'a', text: 'Only one' }] }, 'u1')).toBeNull();
    expect(parsePollPayload({ ...payload, options: [{ id: 'a', text: 'x' }, { id: 'a', text: 'y' }] }, 'u1')).toBeNull();
    expect(parsePollPayload({ ...payload, question: '  ' }, 'u1')).toBeNull();
    expect(parsePollPayload(payload, 'u1')?.creatorId).toBe('u1');
  });

  it('one person = one vote; changing or removing a vote works', () => {
    let p = parsePollPayload(payload, 'u1')!;
    p = tallyVote(p, 'me', 'a');
    p = tallyVote(p, 'u2', 'a');
    p = tallyVote(p, 'me', 'b');          // change
    expect(p.options.map(o => o.votes)).toEqual([['u2'], ['me']]);
    p = tallyVote(p, 'u2', null);         // un-vote
    p = tallyVote(p, 'u3', 'nope');       // unknown option = no vote
    expect(p.options.map(o => o.votes)).toEqual([[], ['me']]);
  });

  it('only the creator can close; closed polls take no more votes', () => {
    let p = parsePollPayload(payload, 'u1')!;
    p = applyPollEvent(p, 'poll-close', 'u2');
    expect(p.ended).toBeFalsy();
    p = applyPollEvent(p, 'poll-close', 'u1');
    expect(p.ended).toBe(true);
    p = applyPollEvent(p, 'poll-vote', 'u3', 'a');
    expect(p.options[0].votes).toEqual([]);
  });
});
