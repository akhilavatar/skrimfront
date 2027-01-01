/** Truth or Dare "Together" (one phone): packs come from the prompt bank, Spicy from its own deck. */
import { describe, expect, it } from 'vitest';
import { getBank } from './bank';
import { SPICY_DECK } from '../../constants/truthOrDarePacks';
import { deckOf, PACK_LABEL, packsFor, soloPackOf, TOGETHER_PACKS } from './together';
import { OWN_BLOCKED_WORDS } from './ownPrompts';

const bank = getBank();

describe('together packs', () => {
  it('offers the Solo packs plus Spicy, each with a label', () => {
    expect(TOGETHER_PACKS).toEqual(['mixed', 'fun', 'friends', 'family', 'couples', 'spicy']);
    for (const p of TOGETHER_PACKS) expect(PACK_LABEL[p].label.length).toBeGreaterThan(0);
  });
  it('each bank pack has plenty of truths and dares, taken from that pack only', () => {
    for (const p of ['fun', 'friends', 'family', 'couples'] as const) {
      const d = deckOf(p, bank);
      expect(d.truths.length).toBeGreaterThan(100); expect(d.dares.length).toBeGreaterThan(100);
      const texts = new Set(bank.filter((x) => x.mode === p).map((x) => x.text));
      expect([...d.truths, ...d.dares].every((t) => texts.has(t))).toBe(true);
    }
  });
  it('Fun + Family mixes the two packs and never includes Couples', () => {
    const d = deckOf('mixed', bank), fun = deckOf('fun', bank), family = deckOf('family', bank), couples = new Set(deckOf('couples', bank).truths);
    expect(d.truths.length).toBe(fun.truths.length + family.truths.length);
    expect(d.truths.some((t) => couples.has(t) && !fun.truths.includes(t) && !family.truths.includes(t))).toBe(false);
  });
  it('Spicy comes from its own deck and needs no bank', () => {
    expect(deckOf('spicy', null)).toEqual({ truths: SPICY_DECK.truths, dares: SPICY_DECK.dares });
    expect(deckOf('fun', null)).toEqual({ truths: [], dares: [] });
  });
  it('the Spicy deck has 60 truths and 60 dares, all different and never explicit', () => {
    expect(SPICY_DECK.truths.length).toBe(60); expect(SPICY_DECK.dares.length).toBe(60);
    const all = [...SPICY_DECK.truths, ...SPICY_DECK.dares];
    expect(new Set(all).size).toBe(all.length);
    for (const t of all) {
      expect(t.length).toBeGreaterThanOrEqual(12); expect(t.length).toBeLessThanOrEqual(160);
      for (const w of OWN_BLOCKED_WORDS) expect(new RegExp(`(?<![a-z0-9])${w}(?![a-z0-9])`, 'i').test(t)).toBe(false);
    }
  });
  it('the pack is picked once: Spicy and Couples only for 18+, and Solo uses Fun + Family while Spicy is picked', () => {
    expect(packsFor(true)).toEqual(TOGETHER_PACKS);
    expect(packsFor(false)).toEqual(['mixed', 'fun', 'friends', 'family']);
    expect(soloPackOf('spicy')).toBe('mixed');
    for (const p of ['mixed', 'fun', 'friends', 'family', 'couples'] as const) expect(soloPackOf(p)).toBe(p);
  });
});
