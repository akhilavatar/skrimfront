/**
 * Gully Cricket Super Over — your kit and your gully team. Something new
 * opens every 10 overs you win: a bat, a cap, a team-mate or a
 * sticker for your bat. After those, every 10th over adds a trophy to your
 * shelf. Any bat you have opened can be picked before an over.
 *
 * Bats change the feel a little (a touch more time to connect, a little
 * more or less power), with a trade-off on most of them. The first bat,
 * the wooden plank, changes nothing, and every over is checked with it, so
 * every over can be won without a better bat.
 */
import type { BatFeel } from './sim';

export interface Bat { id: string; emoji: string; colour: string; tape?: string; feel: BatFeel }
export interface Cap { id: string; colour: string }
export interface Buddy { id: string; name: string; shirt: string }
export interface Sticker { id: string; emoji: string }
export type Item = { kind: 'bat'; item: Bat } | { kind: 'cap'; item: Cap } | { kind: 'buddy'; item: Buddy } | { kind: 'sticker'; item: Sticker };
export type Unlock = Item | { kind: 'trophy'; n: number };

export const BATS: Bat[] = [
  { id: 'plank', emoji: '🪵', colour: '#c8a165', feel: { window: 0, power: 1 } },
  { id: 'taped', emoji: '🩹', colour: '#d6a66a', tape: '#ef4444', feel: { window: 0.006, power: 1 } },
  { id: 'coconut', emoji: '🥥', colour: '#a3a35a', feel: { window: 0.012, power: 0.96 } },
  { id: 'old', emoji: '🏏', colour: '#b7895b', feel: { window: 0, power: 1.04 } },
  { id: 'broad', emoji: '🛡️', colour: '#e2b77a', feel: { window: 0.015, power: 0.98 } },
  { id: 'heavy', emoji: '🔨', colour: '#8b5a2b', feel: { window: -0.004, power: 1.08 } },
  { id: 'grip', emoji: '🧤', colour: '#d9b383', tape: '#111827', feel: { window: 0.012, power: 1.02 } },
  { id: 'long', emoji: '📏', colour: '#c59a63', tape: '#2563eb', feel: { window: 0.007, power: 1.05 } },
  { id: 'lucky', emoji: '🍀', colour: '#e8c48f', tape: '#16a34a', feel: { window: 0.015, power: 1.03 } },
  { id: 'champion', emoji: '🏆', colour: '#f1d39c', tape: '#facc15', feel: { window: 0.02, power: 1.06 } },
];
export const CAPS: Cap[] = [
  { id: 'none', colour: '' }, { id: 'red', colour: '#dc2626' }, { id: 'blue', colour: '#2563eb' }, { id: 'green', colour: '#16a34a' },
  { id: 'yellow', colour: '#facc15' }, { id: 'orange', colour: '#ea580c' }, { id: 'purple', colour: '#7c3aed' }, { id: 'pink', colour: '#db2777' },
  { id: 'black', colour: '#111827' }, { id: 'white', colour: '#f8fafc' }, { id: 'sky', colour: '#38bdf8' }, { id: 'gold', colour: '#eab308' },
];
export const BUDDIES: Buddy[] = [
  { id: 'raju', name: 'Raju', shirt: '#0891b2' }, { id: 'minku', name: 'Minku', shirt: '#db2777' }, { id: 'pappi', name: 'Pappi', shirt: '#16a34a' },
  { id: 'babloo', name: 'Babloo', shirt: '#ea580c' }, { id: 'nimmi', name: 'Nimmi', shirt: '#7c3aed' }, { id: 'gopu', name: 'Gopu', shirt: '#2563eb' },
  { id: 'tara', name: 'Tara', shirt: '#facc15' }, { id: 'jojo', name: 'Jojo', shirt: '#dc2626' }, { id: 'kittu', name: 'Kittu', shirt: '#14b8a6' },
  { id: 'meenu', name: 'Meenu', shirt: '#f472b6' },
];
export const STICKERS: Sticker[] = ['⭐', '⚡', '🔥', '🐯', '🦁', '🚀', '🌈', '🎯', '🪁', '🌶️', '🥭', '🐘', '🦚', '🪔', '🎉', '💥', '🌙', '☀️', '🍉', '👑'].map((emoji, i) => ({ id: `s${i + 1}`, emoji }));

/** The order things open in: one every 10 overs won (over 10, 20, 30 …). */
export const ITEMS: Item[] = (() => {
  const out: Item[] = [];
  const bats = BATS.slice(1), caps = CAPS.slice(1), kids = BUDDIES.slice(1), stickers = [...STICKERS];
  // a bat, a cap, a team-mate and a sticker in turn, while each lasts
  while (bats.length || caps.length || kids.length || stickers.length) {
    if (bats.length) out.push({ kind: 'bat', item: bats.shift()! });
    if (caps.length) out.push({ kind: 'cap', item: caps.shift()! });
    if (kids.length) out.push({ kind: 'buddy', item: kids.shift()! });
    if (stickers.length) out.push({ kind: 'sticker', item: stickers.shift()! });
  }
  return out;
})();

/**
 * Round 6: gifts for a daily streak (3, 7 and 30 days in a row). Looks only:
 * the streak bat feels exactly like the plank, so no over gets easier.
 */
export const GIFT_ITEMS: { day: number; item: Item }[] = [
  { day: 3, item: { kind: 'sticker', item: { id: 'k3', emoji: '🏅' } } },
  { day: 7, item: { kind: 'cap', item: { id: 'k7', colour: '#f97316' } } },
  { day: 30, item: { kind: 'bat', item: { id: 'k30', emoji: '🌟', colour: '#fcd34d', tape: '#7c3aed', feel: { window: 0, power: 1 } } } },
];
const GIFT_KEY = 'gully_gifts_v1';
export function loadGiftIds(): string[] { try { const g = JSON.parse(localStorage.getItem(GIFT_KEY) || '[]'); return Array.isArray(g) ? g.filter((x) => typeof x === 'string') : []; } catch { return []; } }
export function saveGiftIds(ids: string[]) { try { localStorage.setItem(GIFT_KEY, JSON.stringify([...new Set(ids)])); } catch { /* ignore */ } }

/** What winning over n opens, if anything (only every 10th over). */
export function unlockForOver(n: number): Unlock | null {
  if (n < 10 || n % 10 !== 0) return null;
  const k = n / 10;
  return k <= ITEMS.length ? ITEMS[k - 1] : { kind: 'trophy', n: k - ITEMS.length };
}
/** Everything opened once you have won up to over `highest`, and any streak gifts you have. */
export function opened(highest: number, gifts: string[] = loadGiftIds()): { bats: Bat[]; caps: Cap[]; buddies: Buddy[]; stickers: Sticker[]; trophies: number } {
  const k = Math.floor(Math.max(0, highest) / 10);
  const got = [...ITEMS.slice(0, Math.min(k, ITEMS.length)), ...GIFT_ITEMS.filter((g) => gifts.includes(g.item.item.id)).map((g) => g.item)];
  return {
    bats: [BATS[0], ...got.filter((i) => i.kind === 'bat').map((i) => i.item as Bat)],
    caps: [CAPS[0], ...got.filter((i) => i.kind === 'cap').map((i) => i.item as Cap)],
    buddies: [BUDDIES[0], ...got.filter((i) => i.kind === 'buddy').map((i) => i.item as Buddy)],
    stickers: got.filter((i) => i.kind === 'sticker').map((i) => i.item as Sticker),
    trophies: Math.max(0, k - ITEMS.length),
  };
}
/** The over that opens an item. */
export function overFor(id: string): number | null {
  const i = ITEMS.findIndex((x) => x.item.id === id);
  return i < 0 ? null : (i + 1) * 10;
}

/** `me`: how you look in the lane (round 3): a man or a woman, and a skin tone (0 lightest to 6 darkest). */
export interface Me { woman: boolean; skin: number }
export interface Kit { bat: string; cap: string; buddy: string; sticker: string | null; me?: Me }
const KEY = 'gully_kit_v1';
export const DEFAULT_KIT: Kit = { bat: 'plank', cap: 'none', buddy: 'raju', sticker: null };
export function loadKit(): Kit { try { return { ...DEFAULT_KIT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULT_KIT; } }
export function saveKit(k: Kit) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* ignore */ } }
/** Your kit, with anything not opened yet swapped for the first one. */
export function usableKit(k: Kit, highest: number): { bat: Bat; cap: Cap; buddy: Buddy; sticker: Sticker | null; me?: Me } {
  const o = opened(highest);
  return {
    bat: o.bats.find((b) => b.id === k.bat) ?? BATS[0],
    cap: o.caps.find((c) => c.id === k.cap) ?? CAPS[0],
    buddy: o.buddies.find((b) => b.id === k.buddy) ?? BUDDIES[0],
    sticker: o.stickers.find((s) => s.id === k.sticker) ?? null,
    me: k.me && typeof k.me.woman === 'boolean' && Number.isInteger(k.me.skin) ? { woman: k.me.woman, skin: Math.max(0, Math.min(6, k.me.skin)) } : undefined,
  };
}
