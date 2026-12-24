import { describe, expect, it } from 'vitest';
import { beatLink, claimGift, giftsLeft, makeGift, readBeat } from './share';

// a phone's storage, for the gift rules (share.ts reads it only when called)
const store = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };

describe('Sanjeevani sharing', () => {
  it('a challenge link opens the same mission with the score to beat', () => {
    expect(beatLink(42, 1234.4, 'https://x')).toBe('https://x/games/sanjeevani?level=42&beat=1234');
    expect(beatLink('daily', 99999, 'https://x')).toBe('https://x/games/sanjeevani?level=daily&beat=3000');
    expect(readBeat('1234')).toBe(1234);
    expect(readBeat('-1')).toBeNull();
    expect(readBeat('abc')).toBeNull();
  });
  it('3 supply gifts a day; a gift opens once, not on the phone that sent it, and not after a week', () => {
    const now = Date.UTC(2027, 0, 10, 6);
    const links = [makeGift(now, 'https://x'), makeGift(now, 'https://x'), makeGift(now, 'https://x')];
    expect(links.every(Boolean)).toBe(true);
    expect(makeGift(now, 'https://x')).toBeNull();
    expect(giftsLeft(now)).toBe(0);
    const code = decodeURIComponent(links[0]!.split('gift=')[1]);
    expect(claimGift(code, now)).toBe('own');
    // a friend's phone
    store.delete('sanj_gifts_sent');
    expect(claimGift(code, now)).toBe('ok');
    expect(claimGift(code, now)).toBe('used');
    expect(claimGift(code, now + 8 * 86_400_000)).toBe('used');
    expect(claimGift('2027-01-01~abcdef', now)).toBe('old');
    expect(claimGift('nonsense', now)).toBe('bad');
    expect(claimGift('2027-01-10~aaaaaa', now)).toBe('ok');
    expect(claimGift('2027-01-10~bbbbbb', now)).toBe('ok');
    expect(claimGift('2027-01-10~cccccc', now)).toBe('full');
  });
});
