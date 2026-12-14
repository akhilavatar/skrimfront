/**
 * The look of every Snakes & Ladders level: a place (changes every 10
 * levels), board colours and the scenery around the board. Looks never
 * change difficulty. Every 50th level is a festival night.
 */
export type Place = 'jungle' | 'village' | 'temple' | 'beach' | 'desert' | 'hills' | 'palace' | 'festival';
export interface Theme {
  place: Place; name: string; icon: string;
  top: string; bottom: string; ground: string;
  cellA: string; cellB: string; cellC: string; frame: string; num: string;
  snakes: string[]; ladder: string; night: boolean;
}
const P: Record<Place, Omit<Theme, 'place' | 'night'>> = {
  jungle: { name: 'Jungle', icon: '🌴', top: '#14532d', bottom: '#86efac', ground: '#365314', cellA: '#fef3c7', cellB: '#bbf7d0', cellC: '#fde68a', frame: '#78350f', num: '#7c2d12', snakes: ['#16a34a', '#a855f7', '#f97316', '#0ea5e9', '#e11d48', '#ca8a04'], ladder: '#b45309' },
  village: { name: 'Village', icon: '🛖', top: '#38bdf8', bottom: '#fde68a', ground: '#6aa83f', cellA: '#fff7ed', cellB: '#fed7aa', cellC: '#fca5a5', frame: '#92400e', num: '#7c2d12', snakes: ['#15803d', '#7c3aed', '#dc2626', '#0369a1', '#d97706', '#be185d'], ladder: '#a16207' },
  temple: { name: 'Temple courtyard', icon: '🛕', top: '#f59e0b', bottom: '#fef3c7', ground: '#c4a77d', cellA: '#fffbeb', cellB: '#fde68a', cellC: '#fdba74', frame: '#7c2d12', num: '#78350f', snakes: ['#166534', '#6d28d9', '#b91c1c', '#0e7490', '#a16207', '#9d174d'], ladder: '#92400e' },
  beach: { name: 'Beach', icon: '🏖️', top: '#0ea5e9', bottom: '#e0f2fe', ground: '#e9d8a6', cellA: '#f0f9ff', cellB: '#bae6fd', cellC: '#fde68a', frame: '#0369a1', num: '#0c4a6e', snakes: ['#059669', '#9333ea', '#ea580c', '#2563eb', '#db2777', '#ca8a04'], ladder: '#a16207' },
  desert: { name: 'Desert fort', icon: '🐪', top: '#ea580c', bottom: '#fed7aa', ground: '#e2b673', cellA: '#fffbeb', cellB: '#fcd34d', cellC: '#fdba74', frame: '#9a3412', num: '#7c2d12', snakes: ['#15803d', '#7e22ce', '#b91c1c', '#0369a1', '#a16207', '#be123c'], ladder: '#78350f' },
  hills: { name: 'Snowy hills', icon: '🏔️', top: '#475569', bottom: '#e2e8f0', ground: '#e5e7eb', cellA: '#f8fafc', cellB: '#cbd5e1', cellC: '#bfdbfe', frame: '#334155', num: '#1e293b', snakes: ['#16a34a', '#9333ea', '#ea580c', '#0284c7', '#e11d48', '#ca8a04'], ladder: '#92400e' },
  palace: { name: 'Royal palace', icon: '🏰', top: '#7c3aed', bottom: '#f5d0fe', ground: '#a78bfa', cellA: '#faf5ff', cellB: '#e9d5ff', cellC: '#fde68a', frame: '#581c87', num: '#4c1d95', snakes: ['#15803d', '#c026d3', '#ea580c', '#0891b2', '#dc2626', '#ca8a04'], ladder: '#b45309' },
  festival: { name: 'Festival night', icon: '🪔', top: '#0b1026', bottom: '#4c1d95', ground: '#2e1065', cellA: '#fef9c3', cellB: '#fbcfe8', cellC: '#c4b5fd', frame: '#701a75', num: '#4a044e', snakes: ['#22c55e', '#a855f7', '#f97316', '#38bdf8', '#f43f5e', '#facc15'], ladder: '#f59e0b' },
};
const ORDER: Place[] = ['jungle', 'village', 'temple', 'beach', 'desert', 'hills', 'palace'];

export function themeFor(level: number): Theme {
  const L = Math.max(1, Math.floor(level));
  const place: Place = L % 50 === 0 ? 'festival' : ORDER[Math.floor((L - 1) / 10) % ORDER.length];
  return { place, night: place === 'festival', ...P[place] };
}

export const PIECE_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15'];
export const SPECIAL_ICON: Record<string, string> = { boost: '⚡', shield: '🛡️', portal: '🌀', mud: '🟫', star: '⭐' };

/** Bots get a friendly name per level (looks only). */
const BOT_NAMES = ['Raju', 'Meena', 'Arjun', 'Lakshmi', 'Vikram', 'Priya', 'Kiran', 'Ananya', 'Ravi', 'Divya', 'Suresh', 'Kavya', 'Manoj', 'Sneha', 'Gopal', 'Nisha'];
export function botName(level: number, i: number) { return BOT_NAMES[(level * 7 + i * 5) % BOT_NAMES.length]; }

/** Things that appear for the first time on some level — each gets a one-time "New!" card. */
export interface Feature { key: string; icon: string; title: string; text: string }
export const FEATURES: Record<string, Feature> = {
  twoDice: { key: 'twoDice', icon: '🎲🎲', title: 'Two dice!', text: 'From now on you roll two dice and choose one. The board shows where each one takes you — pick the ladder, dodge the snake.' },
  boost: { key: 'boost', icon: '⚡', title: 'Boost square', text: 'Land on ⚡ and jump 3 squares forward.' },
  shield: { key: 'shield', icon: '🛡️', title: 'Shield', text: 'Land on 🛡️ to get a shield. It blocks the next snake that would bite you.' },
  star: { key: 'star', icon: '⭐', title: 'Collect stars', text: 'Pass over ⭐ to collect them (a ladder carrying you past one counts too). Get enough, then reach 100.' },
  portal: { key: 'portal', icon: '🌀', title: 'Portals', text: 'Land on 🌀 and you pop out of the other portal — it can be far ahead or far behind!' },
  mud: { key: 'mud', icon: '🟫', title: 'Mud', text: 'Land on 🟫 and you get stuck: you miss your next turn.' },
  moving: { key: 'moving', icon: '🐍↔️', title: 'Moving snakes', text: 'Some snakes move their head to the next square every round. Watch where they are before you choose!' },
};
export function featuresOf(cfg: { twoDice: boolean; goal: string; board: { specials: Record<number, string>; portals: unknown[]; snakes: { head2?: number }[] } }): Feature[] {
  const sp = Object.values(cfg.board.specials);
  const out: Feature[] = [];
  if (cfg.twoDice) out.push(FEATURES.twoDice);
  if (sp.includes('boost')) out.push(FEATURES.boost);
  if (sp.includes('shield')) out.push(FEATURES.shield);
  if (cfg.goal === 'collect') out.push(FEATURES.star);
  if (cfg.board.portals.length) out.push(FEATURES.portal);
  if (sp.includes('mud')) out.push(FEATURES.mud);
  if (cfg.board.snakes.some((s) => s.head2)) out.push(FEATURES.moving);
  return out;
}
