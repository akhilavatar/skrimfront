/**
 * The look of Ludo levels: the place around the board (changes every 10
 * levels, festival night every 50th — same places as Snakes & Ladders),
 * token colours and bot names. Looks never change difficulty.
 */
import type { Color } from './engine';
export { themeFor, type Theme } from '../snl/theme';

export const TOKEN: Record<Color, { main: string; dark: string; light: string; name: string }> = {
  red: { main: '#ef4444', dark: '#991b1b', light: '#fecaca', name: 'Red' },
  green: { main: '#22c55e', dark: '#166534', light: '#bbf7d0', name: 'Green' },
  yellow: { main: '#facc15', dark: '#a16207', light: '#fef08a', name: 'Yellow' },
  blue: { main: '#3b82f6', dark: '#1e3a8a', light: '#bfdbfe', name: 'Blue' },
};

const BOT_NAMES = ['Raju', 'Meena', 'Arjun', 'Lakshmi', 'Vikram', 'Priya', 'Kiran', 'Ananya', 'Ravi', 'Divya', 'Suresh', 'Kavya', 'Manoj', 'Sneha', 'Gopal', 'Nisha'];
export function botName(level: number, i: number) { return BOT_NAMES[(level * 5 + i * 7 + 3) % BOT_NAMES.length]; }

/** Things that appear for the first time on some level — each gets a one-time "New!" card. */
export interface Feature { key: string; icon: string; title: string; text: string }
export const FEATURES: Record<string, Feature> = {
  open1: { key: 'open1', icon: '🎲', title: 'Quick start', text: 'On these levels a token leaves the yard on a 1 or a 6.' },
  capture: { key: 'capture', icon: '💥', title: 'Capture mission', text: 'Land exactly on a bot token to send it home. Knock out enough of them before a bot gets all its tokens home.' },
  rush: { key: 'rush', icon: '⏱️', title: 'Rush mission', text: 'Get the tokens home within the rolls you have. Every roll counts!' },
  threeBots: { key: 'threeBots', icon: '🤖🤖🤖', title: 'Three bots', text: 'The full board: every colour is playing against you.' },
  boost: { key: 'boost', icon: '⚡', title: 'Boost square', text: 'Land on ⚡ and jump 3 squares forward.' },
  blockade: { key: 'blockade', icon: '🧱', title: 'Blockades', text: 'Two tokens of one colour on one square make a wall: nobody else can pass or land there. Use it — and watch out for the bots’ walls!' },
  noOpen1: { key: 'noOpen1', icon: '6️⃣', title: 'Only a 6 now', text: 'From here on a token leaves the yard only on a 6, like real Ludo.' },
};
export function featuresOf(cfg: { goal: string; bots: number; boosts: number[]; blockades: boolean; openOn1: boolean; level: number }): Feature[] {
  const out: Feature[] = [];
  if (cfg.openOn1 && cfg.level <= 3) out.push(FEATURES.open1);
  if (!cfg.openOn1) out.push(FEATURES.noOpen1);
  if (cfg.goal === 'capture') out.push(FEATURES.capture);
  if (cfg.goal === 'rush') out.push(FEATURES.rush);
  if (cfg.bots >= 3) out.push(FEATURES.threeBots);
  if (cfg.boosts.length) out.push(FEATURES.boost);
  if (cfg.blockades) out.push(FEATURES.blockade);
  return out;
}
