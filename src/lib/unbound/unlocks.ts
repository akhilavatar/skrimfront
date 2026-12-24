/**
 * India Unbound — something new every 10 cases. Closing case 10, 20, 30 …
 * in a district unlocks the next thing on its list: a clue tool, a team
 * level, a fighting move, a vehicle or an officer outfit. Every fight can
 * still be won with the first moves; new moves only make it easier.
 */
import { DISTRICT_SIZE } from './districts';

export type UnlockKind = 'tool' | 'team' | 'move' | 'vehicle' | 'outfit';
export interface Unlock { kind: UnlockKind; id: string; name: string; emoji: string }

const TOOLS = ['Magnifying glass', 'Print powder', 'UV torch', 'Evidence bags', 'Tyre gauge', 'Phone dock', 'Sketch pad', 'Night binoculars', 'Voice recorder', 'Body camera'];
export const OUTFITS: { name: string; colour: string }[] = [
  { name: 'Crime Branch jacket', colour: '#1e293b' }, { name: 'Monsoon raincoat', colour: '#ca8a04' }, { name: 'Plain clothes kurta', colour: '#f8fafc' },
  { name: 'Night patrol black', colour: '#0b0f17' }, { name: 'Maroon bandhgala', colour: '#7f1d1d' }, { name: 'Khaki field shirt', colour: '#a68a4a' },
  { name: 'Navy windcheater', colour: '#1e3a8a' }, { name: 'Forest green jacket', colour: '#14532d' }, { name: 'Festival orange kurta', colour: '#ea580c' }, { name: 'Grey suit', colour: '#4b5563' },
];
export const MOVES = { lathi: { name: 'Lathi swing', emoji: '🦯', at: 50 }, partner: { name: 'Team move with a partner', emoji: '🤝', at: 150 } };
const VEHICLES = ['Police car', 'Police bike with siren', 'Unmarked car', 'Patrol jeep'];

/** What closing this case unlocks, if anything (only every 10th case). */
export function unlockAt(caseNo: number): Unlock | null {
  const local = ((caseNo - 1) % DISTRICT_SIZE) + 1;
  if (local % 10 !== 0) return null;
  const k = local / 10; // 1..100
  if (caseNo === MOVES.lathi.at) return { kind: 'move', id: 'lathi', name: MOVES.lathi.name, emoji: MOVES.lathi.emoji };
  if (caseNo === MOVES.partner.at) return { kind: 'move', id: 'partner', name: MOVES.partner.name, emoji: MOVES.partner.emoji };
  if (local % 100 === 0) return { kind: 'team', id: `team${local / 100}`, name: 'Your team goes up a level', emoji: '⭐' };
  switch (k % 4) {
    case 1: return { kind: 'tool', id: `tool${k}`, name: TOOLS[(Math.floor(k / 4) + caseNo) % TOOLS.length], emoji: '🔦' };
    case 2: { const o = (Math.floor(k / 4) + Math.floor(caseNo / DISTRICT_SIZE)) % OUTFITS.length; return { kind: 'outfit', id: `outfit${o}`, name: OUTFITS[o].name, emoji: '🧥' }; }
    case 3: return { kind: 'vehicle', id: `veh${k}`, name: VEHICLES[(Math.floor(k / 4)) % VEHICLES.length], emoji: '🚓' };
    default: return { kind: 'tool', id: `tool${k}`, name: TOOLS[(Math.floor(k / 4) + caseNo + 3) % TOOLS.length], emoji: '🧰' };
  }
}
/** Has the player unlocked a fighting move? (they've closed the case that unlocks it) */
export const hasMove = (move: keyof typeof MOVES, highestDone: number) => highestDone >= MOVES[move].at;
/** Outfits the player has: the first, plus every outfit unlocked by a closed case. */
export function outfitsOwned(isDone: (caseNo: number) => boolean, upTo: number): number[] {
  const own = new Set<number>([0]);
  for (let n = 10; n <= upTo; n += 10) { if (!isDone(n)) continue; const u = unlockAt(n); if (u?.kind === 'outfit') own.add(Number(u.id.slice(6))); }
  return [...own].sort((a, b) => a - b);
}
