/**
 * Kheti Duniya — the short story at the start, and Dadi's sayings.
 *
 * The first time you come to the village, Dadi tells you in a few short
 * scenes how the plot became yours. Later, on some days, she greets you with
 * a saying from her years on the farm. The words are in the i18n table
 * (story_1 … story_6, saying_1 … saying_16). The sayings are common farm
 * wisdom, not lessons, so they don't wait for the expert check; they make no
 * claim of fact a player would act on.
 */
export interface Scene { key: string; emoji: string; who: 'dadi' | 'you' | 'none' }

export const STORY: Scene[] = [
  { key: 'story_1', emoji: '🚌', who: 'none' },
  { key: 'story_2', emoji: '👵🏽', who: 'dadi' },
  { key: 'story_3', emoji: '🌾', who: 'dadi' },
  { key: 'story_4', emoji: '🫘', who: 'dadi' },
  { key: 'story_5', emoji: '🤝', who: 'dadi' },
  { key: 'story_6', emoji: '🌱', who: 'none' },
];

export const SAYINGS = 16;

/** Dadi's saying for an India date key (YYYY-MM-DD), the same all day. */
export function sayingFor(dayKey: string): string {
  let h = 0;
  for (const ch of dayKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `saying_${(h % SAYINGS) + 1}`;
}
