import { describe, expect, it } from 'vitest';
import { NOTES, noteAt, visible } from './notes';

describe('Indus Seal Decoder notes', () => {
  it('every city has a story note and two history notes, with ids that never repeat', () => {
    for (let w = 1; w <= 10; w++) {
      expect(NOTES.filter((n) => n.world === w && n.kind === 'story').length).toBe(1);
      expect(NOTES.filter((n) => n.world === w && n.kind === 'history').length).toBe(2);
    }
    expect(new Set(NOTES.map((n) => n.id)).size).toBe(NOTES.length);
  });
  it('a note shows only once checked, or as a draft on a test server', () => {
    const id = noteAt(1, 50)!.id;
    expect(visible(id, { checked: new Set(), showDrafts: false, all: false })).toEqual({ show: false, draft: true });
    expect(visible(id, { checked: new Set(), showDrafts: true, all: false })).toEqual({ show: true, draft: true });
    expect(visible(id, { checked: new Set([id]), showDrafts: false, all: false })).toEqual({ show: true, draft: false });
    expect(visible(id, { checked: new Set(), showDrafts: false, all: true })).toEqual({ show: true, draft: false });
  });
  it('no note claims to read the Indus script', () => {
    for (const n of NOTES) expect(/\b(means|translat|deciphered as|reads as)\b/i.test(n.text) && !/not|no one|mean nothing/i.test(n.text)).toBe(false);
  });
});
