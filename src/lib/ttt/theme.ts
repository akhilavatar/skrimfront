/**
 * The look of Tic Tac Toe levels: the place around the board (changes every
 * 10 levels, festival night every 50th — shared with Snakes & Ladders and
 * Ludo), mark colours and bot names. Looks never change difficulty.
 */
export { themeFor, type Theme } from '../snl/theme';

export const MARK = {
  1: { main: '#22d3ee', glow: '#67e8f9', name: '⚡' },
  2: { main: '#c084fc', glow: '#e9d5ff', name: '💜' },
} as const;

const BOT_NAMES = ['Raju', 'Meena', 'Arjun', 'Lakshmi', 'Vikram', 'Priya', 'Kiran', 'Ananya', 'Ravi', 'Divya', 'Suresh', 'Kavya', 'Manoj', 'Sneha', 'Gopal', 'Nisha'];
export function botName(level: number) { return BOT_NAMES[(level * 3 + 5) % BOT_NAMES.length]; }

export const BOARD_NAME: Record<string, string> = { v3: '3×3', v4: '4×4', v5: '5×5', v6: '6×6', v7: '7×7', ult: 'Ultimate' };

/** Things that appear for the first time on some level — each gets a one-time "New!" card. */
export interface Feature { key: string; icon: string; title: string; text: string }
export const FEATURES: Record<string, Feature> = {
  v4: { key: 'v4', icon: '🔳', title: 'Bigger board', text: 'A 4×4 board: you still need 3 in a row — but there are many more ways to make one.' },
  v5: { key: 'v5', icon: '🔳', title: '5×5 — four in a row', text: 'Now you need 4 in a row. Block the bot when it has 2 with open space on both sides!' },
  v6: { key: 'v6', icon: '🔳', title: '6×6 board', text: 'Still 4 in a row, more room to plan a trap.' },
  v7: { key: 'v7', icon: '🔳', title: '7×7 — five in a row', text: 'Like Gomoku: get 5 in a row. Make two threats at once so the bot can only block one.' },
  ult: { key: 'ult', icon: '🧩', title: 'Ultimate Tic Tac Toe', text: '9 small boards in a big one. The square you play sends the bot to that small board (it glows). Win small boards to get 3 in a row on the big board.' },
  block: { key: 'block', icon: '🧱', title: 'Blocked squares', text: 'Nobody can play on 🧱 — lines can’t go through it.' },
  bomb: { key: 'bomb', icon: '💣', title: 'Bomb', text: 'Play on 💣 and it blows away every mark around it — yours too!' },
  lock: { key: 'lock', icon: '🔒', title: 'Locked squares', text: '🔒 opens after the number of moves shown on it.' },
  swap: { key: 'swap', icon: '🌀', title: 'Swap', text: 'Play on 🌀 and one of the bot’s marks next to it turns into yours.' },
  star: { key: 'star', icon: '⭐', title: 'Star mission', text: 'Only your lines through a ⭐ count. The bot wins with any line.' },
  match: { key: 'match', icon: '🏆', title: 'Best of 3', text: 'Win 2 games before the bot does. Draws don’t count.' },
  survive: { key: 'survive', icon: '🛡️', title: 'Survive', text: 'A strong bot starts. Don’t lose — a draw is a win for you.' },
};
export function featuresOf(cfg: { variant: string; goal: string; blocks: number; bombs: number; locks: number; swaps: number }): Feature[] {
  const out: Feature[] = [];
  if (FEATURES[cfg.variant]) out.push(FEATURES[cfg.variant]);
  if (cfg.goal === 'star') out.push(FEATURES.star);
  if (cfg.goal === 'match') out.push(FEATURES.match);
  if (cfg.goal === 'survive') out.push(FEATURES.survive);
  if (cfg.blocks) out.push(FEATURES.block);
  if (cfg.bombs) out.push(FEATURES.bomb);
  if (cfg.locks) out.push(FEATURES.lock);
  if (cfg.swaps) out.push(FEATURES.swap);
  return out;
}
