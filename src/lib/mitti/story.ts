/**
 * Mitti — the story and its people: Dadi (your grandmother, who farmed this
 * land for fifty years), Pedda Ramaiah (the village elder), Dr. Farida (the
 * animal doctor) and Kamalamma (who keeps the village seed bank). Lines show
 * on the season card at the start of some seasons; other seasons get one of
 * Dadi's sayings. Texts are in i18n.ts (keys story_*, saying_*).
 */
export type Speaker = 'dadi' | 'elder' | 'vet' | 'seedKeeper';
export const SPEAKER_EMOJI: Record<Speaker, string> = { dadi: '👵🏽', elder: '👴🏽', vet: '👩🏽‍⚕️', seedKeeper: '🧺' };

/** Story lines by season in a region (1 to 1,000), then for every region the same beats. */
const BEATS: Record<number, { who: Speaker; key: string }> = {
  1: { who: 'dadi', key: 'story_start' },
  7: { who: 'dadi', key: 'story_rabi' },
  10: { who: 'elder', key: 'story_fair' },
  11: { who: 'dadi', key: 'story_soil' },
  16: { who: 'elder', key: 'story_water' },
  21: { who: 'dadi', key: 'story_pests' },
  26: { who: 'seedKeeper', key: 'story_seeds' },
  31: { who: 'vet', key: 'story_cow' },
  81: { who: 'vet', key: 'story_bullocks' },
  101: { who: 'elder', key: 'story_newFarm' },
  161: { who: 'vet', key: 'story_hens' },
  361: { who: 'seedKeeper', key: 'story_bees' },
  500: { who: 'dadi', key: 'story_half' },
  999: { who: 'elder', key: 'story_bigFair' },
  1000: { who: 'dadi', key: 'story_end' },
};
export const SAYINGS = 20;

/** Who speaks at the start of a season, and what (an i18n key). */
export function storyFor(local: number, region = 1): { who: Speaker; key: string } {
  const b = BEATS[local];
  if (b && region !== 1 && b.key === 'story_bigFair') return { who: 'elder', key: 'story_bigFairAny' };
  if (b) return b;
  if (local % 100 === 0) return { who: 'elder', key: 'story_farmFinale' };
  if (local % 100 === 1) return { who: 'elder', key: 'story_newFarm' };
  return { who: 'dadi', key: `saying_${(local * 7) % SAYINGS}` };
}
