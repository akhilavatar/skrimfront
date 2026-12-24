/**
 * Vanara Veer — the story. Short scenes (a few lines each, with who's
 * speaking) shown before or after certain levels, once each, unless story
 * scenes are turned off in the settings. The words are in i18n.ts (s_… rows).
 *
 * Guru Vaan, an old langur, sends Veer out; Tara is Veer's friend; Neer is a
 * river otter; Agni is the last spark of a fort's great lamp; Kaalraksh is
 * the demon of time whose dark thorns (Kaal-kanta) make creatures angry.
 */
import { KINGDOMS } from './theme';
import { BRACELETS } from './boss';

export const SPEAKERS = {
  guru: { name: 'Guru Vaan', emoji: '🐒' },
  tara: { name: 'Tara', emoji: '🐵' },
  neer: { name: 'Neer', emoji: '🦦' },
  agni: { name: 'Agni', emoji: '🔥' },
  veer: { name: 'Veer', emoji: '🐒' },
  kaal: { name: 'Kaalraksh', emoji: '👹' },
  boss: { name: '', emoji: '👑' },
} as const;
export type Speaker = keyof typeof SPEAKERS;
export interface Line { who: Speaker; key: string; vars?: Record<string, string> }
export interface Scene { id: string; lines: Line[] }

const KINGDOM_LINES: Record<number, Line[]> = {
  2: [{ who: 'tara', key: 's_k2' }, { who: 'neer', key: 's_k2b' }],
  3: [{ who: 'agni', key: 's_k3' }],
  4: [{ who: 'neer', key: 's_k4' }],
  5: [{ who: 'guru', key: 's_k5' }],
  6: [{ who: 'neer', key: 's_k6' }],
  7: [{ who: 'guru', key: 's_k7' }],
  8: [{ who: 'tara', key: 's_k8' }],
  9: [{ who: 'agni', key: 's_k9' }],
  10: [{ who: 'guru', key: 's_k10' }],
};
const FRIEND_LINES: Record<number, string> = { 31: 's_haathi', 61: 's_mor', 121: 's_bagh', 201: 's_saras' };

/** The scene to show before level `n` (overall number), if any. */
export function sceneBefore(n: number, bossName?: string): Scene | null {
  const k = Math.ceil(n / 1000), local = n - (k - 1) * 1000;
  if (n === 1) return { id: 'prologue', lines: [{ who: 'guru', key: 's_pro1' }, { who: 'guru', key: 's_pro2' }, { who: 'tara', key: 's_pro3' }] };
  if (local === 1 && KINGDOM_LINES[k]) return { id: `k${k}_start`, lines: KINGDOM_LINES[k] };
  if (local === 1000 && k === 10) return { id: 'final', lines: [{ who: 'kaal', key: 's_kaal1' }, { who: 'veer', key: 's_kaal2' }] };
  if (local === 1000) return { id: `k${k}_boss`, lines: [{ who: 'guru', key: 's_boss', vars: { b: bossName ?? '' } }] };
  if (k === 1 && FRIEND_LINES[local]) return { id: `friend_${local}`, lines: [{ who: 'tara', key: FRIEND_LINES[local] }] };
  return null;
}

/** The scene to show after clearing level `n` for the first time, if any. */
export function sceneAfter(n: number, bossName?: string): Scene | null {
  const k = Math.ceil(n / 1000), local = n - (k - 1) * 1000;
  if (local !== 1000) return null;
  if (k === 10) return { id: 'epilogue', lines: [{ who: 'guru', key: 's_epi1' }, { who: 'tara', key: 's_epi2' }] };
  return {
    id: `k${k}_end`,
    lines: [
      { who: 'boss', key: 's_end', vars: { br: BRACELETS[k - 1].name, b: bossName ?? '' } },
      { who: 'tara', key: 's_next', vars: { k: KINGDOMS[k]?.name ?? '' } },
    ],
  };
}

const SEEN = 'vanara_story_seen_v1', OFF = 'vanara_story_off_v1';
export function storyOn(): boolean { try { return localStorage.getItem(OFF) !== '1'; } catch { return true; } }
export function setStoryOn(on: boolean) { try { localStorage.setItem(OFF, on ? '0' : '1'); } catch { /* ignore */ } }
export function seen(id: string): boolean { try { return (JSON.parse(localStorage.getItem(SEEN) || '[]') as string[]).includes(id); } catch { return false; } }
export function markSeen(id: string) { try { const a = JSON.parse(localStorage.getItem(SEEN) || '[]') as string[]; if (!a.includes(id)) { a.push(id); localStorage.setItem(SEEN, JSON.stringify(a)); } } catch { /* ignore */ } }
