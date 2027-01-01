/** Truth or Dare "Together" (one phone): which packs it offers and where each pack's questions come from. */
import { SPICY_DECK } from '../../constants/truthOrDarePacks';
import { MODES } from './modes';
import { SOLO_PACKS, type SoloPack } from './engine';
import type { P } from './bank';

/** The Solo packs plus Spicy (18+, Together only). */
export type TogetherPack = SoloPack | 'spicy';
export const PACK_KEY = 'truthdare_pack';
export const TOGETHER_PACKS: TogetherPack[] = [...SOLO_PACKS, 'spicy'];
export const PACK_LABEL: Record<TogetherPack, { emoji: string; label: string }> = {
  mixed: { emoji: '🎲', label: 'Fun + Family' },
  fun: { emoji: MODES.fun.icon, label: MODES.fun.name },
  friends: { emoji: MODES.friends.icon, label: MODES.friends.name },
  family: { emoji: MODES.family.icon, label: MODES.family.name },
  couples: { emoji: MODES.couples.icon, label: 'Couples 18+' },
  spicy: { emoji: SPICY_DECK.emoji, label: 'Spicy 18+' },
};
/** The truths and dares for a pack: Spicy from its deck, the rest from the prompt bank ("mixed" = Fun + Family). */
export function deckOf(pack: TogetherPack, bank: P[] | null): { truths: string[]; dares: string[] } {
  if (pack === 'spicy') return { truths: SPICY_DECK.truths, dares: SPICY_DECK.dares };
  const modes: string[] = pack === 'mixed' ? ['fun', 'family'] : [pack];
  const mine = (bank ?? []).filter((p) => modes.includes(p.mode));
  return { truths: mine.filter((p) => p.kind === 'T').map((p) => p.text), dares: mine.filter((p) => p.kind === 'D').map((p) => p.text) };
}
/** The pack picked once on the Truth or Dare page (Jan 2027: Spicy can be picked there too, for Together). */
export function savedTogetherPack(): TogetherPack { try { const v = localStorage.getItem(PACK_KEY) as TogetherPack | null; return v && TOGETHER_PACKS.includes(v) ? v : 'mixed'; } catch { return 'mixed'; } }
export function saveTogetherPack(p: TogetherPack) { try { localStorage.setItem(PACK_KEY, p); } catch { /* ignore */ } }
/** Which pack Solo and Online use for a pick: Spicy is Together only, so they use Fun + Family. */
export const soloPackOf = (p: TogetherPack): SoloPack => (p === 'spicy' ? 'mixed' : p);
/** The packs an account can pick: Couples and Spicy are for 18+ accounts. */
export const packsFor = (adult: boolean): TogetherPack[] => TOGETHER_PACKS.filter((p) => adult || (p !== 'couples' && p !== 'spicy'));
