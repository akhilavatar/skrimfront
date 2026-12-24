/**
 * Dharmakshetra — something new every 10 levels. In part 1 the first 30
 * tens each bring a new trial kind (it starts to appear from that level).
 * After that, and in every later part, each ten brings a banner: an emblem
 * and colours for the flags round the arena. Upgrade steps and astras open
 * on their own levels too (astras.ts).
 */
import { TRIAL_KINDS } from './maker';

export interface Banner { id: string; emoji: string; colours: [string, string] }
export const BANNERS: Banner[] = [
  { id: 'lotus', emoji: '🪷', colours: ['#db2777', '#fde68a'] }, { id: 'conch', emoji: '🐚', colours: ['#f8fafc', '#0369a1'] },
  { id: 'chakra', emoji: '☸️', colours: ['#1d4ed8', '#facc15'] }, { id: 'sun', emoji: '☀️', colours: ['#f97316', '#fef08a'] },
  { id: 'moon', emoji: '🌙', colours: ['#312e81', '#e0e7ff'] }, { id: 'peacock', emoji: '🦚', colours: ['#0f766e', '#1e3a8a'] },
  { id: 'elephant', emoji: '🐘', colours: ['#6b7280', '#b91c1c'] }, { id: 'lion', emoji: '🦁', colours: ['#b45309', '#7f1d1d'] },
  { id: 'swan', emoji: '🦢', colours: ['#f8fafc', '#a16207'] }, { id: 'fish', emoji: '🐟', colours: ['#0284c7', '#f8fafc'] },
  { id: 'bull', emoji: '🐂', colours: ['#78350f', '#fef3c7'] }, { id: 'horse', emoji: '🐎', colours: ['#f5f5f4', '#065f46'] },
  { id: 'bow', emoji: '🏹', colours: ['#7c2d12', '#fde68a'] }, { id: 'mace', emoji: '🔨', colours: ['#991b1b', '#ca8a04'] },
  { id: 'spear', emoji: '🔱', colours: ['#a16207', '#1f2937'] }, { id: 'star', emoji: '⭐', colours: ['#1e1b4b', '#facc15'] },
  { id: 'banyan', emoji: '🌳', colours: ['#166534', '#fef3c7'] }, { id: 'mango', emoji: '🥭', colours: ['#ea580c', '#15803d'] },
  { id: 'deer', emoji: '🦌', colours: ['#92400e', '#ecfccb'] }, { id: 'parrot', emoji: '🦜', colours: ['#16a34a', '#dc2626'] },
  { id: 'drum', emoji: '🥁', colours: ['#9a3412', '#fde68a'] }, { id: 'lamp', emoji: '🪔', colours: ['#b45309', '#fef9c3'] },
  { id: 'river', emoji: '🌊', colours: ['#0e7490', '#cffafe'] }, { id: 'mountain', emoji: '⛰️', colours: ['#57534e', '#f5f5f4'] },
  { id: 'jasmine', emoji: '🌼', colours: ['#facc15', '#f8fafc'] }, { id: 'bell', emoji: '🔔', colours: ['#a16207', '#7f1d1d'] },
  { id: 'feather', emoji: '🪶', colours: ['#1e40af', '#16a34a'] }, { id: 'tusk', emoji: '🦣', colours: ['#a8a29e', '#f8fafc'] },
  { id: 'wheel', emoji: '🛞', colours: ['#78350f', '#facc15'] }, { id: 'flame', emoji: '🔥', colours: ['#dc2626', '#fbbf24'] },
];

export type Unlock = { kind: 'trial'; id: string } | { kind: 'banner'; banner: Banner };

/** What opens on clearing level n for the first time (n a multiple of 10), or null. */
export function unlockForLevel(n: number): Unlock | null {
  if (n % 10 !== 0 || n < 10) return null;
  if (n <= 1000) { const k = TRIAL_KINDS.find((t) => t.from === n); if (k) return { kind: 'trial', id: k.id }; }
  const count = Math.floor(n / 10);
  return { kind: 'banner', banner: BANNERS[count % BANNERS.length] };
}
/** The banner flown round the arena: the newest one opened so far (or none). */
export function bannerFor(highest: number): Banner | null {
  for (let n = Math.floor(highest / 10) * 10; n >= 10; n -= 10) { const u = unlockForLevel(n); if (u?.kind === 'banner') return u.banner; }
  return null;
}
