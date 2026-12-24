/**
 * Vikram aur Betaal — something new every 10 puzzles: a lantern for Vikram,
 * a costume, or a face for Betaal, in turn. Ten of each (the first of each
 * is yours from the start, the other 27 open one every 10 puzzles up to
 * puzzle 270); after that the new puzzle kinds and the tales
 * keep the path fresh. Your choices are kept on the phone.
 */
export interface Look { kind: 'lantern' | 'robe' | 'face'; id: number; name: string; colour: string }

const LANTERN = [['Clay diya', '#ffcf6b'], ['Brass lamp', '#ffd98a'], ['Paper lantern', '#ff9e6b'], ['Blue glass lamp', '#8ac8ff'], ['Green bottle lamp', '#8aff9e'], ['Rose lantern', '#ff8ab8'], ['Moon lamp', '#f4f8ff'], ['Firefly jar', '#f7ff8a'], ['Temple lamp', '#ffb347'], ['Star lantern', '#ffe27a']];
const ROBE = [['Royal red', '#8c1d2c'], ['Saffron', '#e8902c'], ['Peacock blue', '#1f6f8c'], ['Forest green', '#2f6a3a'], ['Night purple', '#5a2a7a'], ['Monsoon grey', '#5a6a7a'], ['Marigold', '#e0b23a'], ['Indigo', '#2a3a8c'], ['Rani pink', '#c2185b'], ['Gold', '#c9a23a']];
const FACE = [['Grin', '#e8f0ff'], ['Wink', '#e8f0ff'], ['Sleepy', '#dfe8ff'], ['Surprised', '#f0f4ff'], ['Cheeky', '#e8f0ff'], ['Moustache', '#e8f0ff'], ['Big teeth', '#f0f4ff'], ['Starry eyes', '#fff8e0'], ['Blush', '#ffe8ee'], ['Crown', '#fff2c0']];

export const LAST_LOOK = 27;
/** The look that opens at puzzle 10k (k = 1 … 27): lanterns, robes and faces in turn. */
export function lookAt(k: number): Look | null {
  if (k < 1 || k > LAST_LOOK) return null;
  const kind = (['lantern', 'robe', 'face'] as const)[(k - 1) % 3];
  const id = Math.floor((k - 1) / 3) + 1;
  const [name, colour] = (kind === 'lantern' ? LANTERN : kind === 'robe' ? ROBE : FACE)[id];
  return { kind, id, name, colour };
}
/** The look opened by clearing this puzzle (overall number), if any. */
export function lookForPuzzle(level: number): Look | null { return level % 10 === 0 ? lookAt(level / 10) : null; }
/** How many of each kind are open after clearing up to puzzle `highest`. */
export function openCount(highest: number, kind: Look['kind']): number {
  const k = Math.min(LAST_LOOK, Math.floor(highest / 10));
  const off = kind === 'lantern' ? 1 : kind === 'robe' ? 2 : 3;
  return 1 + (k >= off ? Math.floor((k - off) / 3) + 1 : 0);
}
export function allOf(kind: Look['kind']): Look[] {
  return Array.from({ length: 10 }, (_, id) => { const [name, colour] = (kind === 'lantern' ? LANTERN : kind === 'robe' ? ROBE : FACE)[id]; return { kind, id, name, colour }; });
}

const KEY = 'betaal_looks_v1';
export interface Kit { lantern: number; robe: number; face: number }
export function loadKit(): Kit { try { return { lantern: 0, robe: 0, face: 0, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { lantern: 0, robe: 0, face: 0 }; } }
export function saveKit(k: Kit) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* ignore */ } }
/** The kit with anything not yet opened put back to the first one. */
export function usableKit(k: Kit, highest: number): Kit {
  return { lantern: k.lantern < openCount(highest, 'lantern') ? k.lantern : 0, robe: k.robe < openCount(highest, 'robe') ? k.robe : 0, face: k.face < openCount(highest, 'face') ? k.face : 0 };
}
