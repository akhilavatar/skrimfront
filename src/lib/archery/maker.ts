/**
 * Archery shot (kept from the removed Swayamvar Teer game because Dharmakshetra's fish-eye levels use it) — the level maker. Every level (1 to 10,000) is made from its
 * number and a seed, so it is the same on every phone. Each arena has 1,000
 * levels that get harder slowly:
 * - the fish turns faster, gets smaller, and learns new moves (stop and go,
 *   back and forth, a wobble, rising and falling, two fish on the wheel);
 * - the arrow flies longer, the wind grows, the water ripples more;
 * - every 10th level is a challenge, every 100th a boss shot, level 1,000 of
 *   an arena is its finale.
 * The checker (checker.ts) proves every level can be won; a level that fails
 * is made again from the next seed (seedSkips.ts lists those, so levels open
 * instantly).
 */
import type { Fish, LevelDef, Motion, MotionKind } from './sim';
import { check } from './checker';
import { SEED_SKIPS } from './seedSkips';
import { arenaTheme } from './theme';

/** Levels in each arena. */
export const ARENA_SIZE = 1_000;

/** a small, fast random number maker: the same seed gives the same numbers */
export function rng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; };
}
export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** How hard a level is, 0 to 1: grows through each arena, and each arena starts a little harder than the last. */
export function difficulty(arena: number, local: number): number {
  return Math.min(1, (arena - 1) * 0.06 + (local / ARENA_SIZE) * 0.55 + (local % 100) / 100 * 0.08);
}

/** Which moves the fish knows by this level of an arena. */
function movesFor(local: number): MotionKind[] {
  const m: MotionKind[] = ['steady'];
  if (local >= 3) m.push('stopgo');
  if (local >= 5) m.push('reverse');
  if (local >= 7) m.push('wobble');
  if (local >= 9) m.push('bob');
  return m;
}

function motion(kind: MotionKind, speed: number, r: () => number): Motion {
  const sign = r() < 0.5 ? -1 : 1;
  switch (kind) {
    case 'steady': return { kind, speed: sign * speed };
    case 'stopgo': return { kind, speed: sign * speed * 1.7, period: 2.4 + r() * 2.2, amp: 0.35 + r() * 0.25 };
    case 'reverse': return { kind, speed: sign * speed * 1.2, period: 1.8 + r() * 2 };
    case 'wobble': return { kind, speed: sign * speed * 0.8, period: 1.6 + r() * 1.6, amp: 0.15 + r() * 0.3 };
    case 'bob': return { kind, speed: sign * speed, period: 2 + r() * 2, amp: 0.05 + r() * 0.07 };
  }
}

/** Makes level `local` (1 to 1,000) of an arena from a seed, without checking it. */
export function makeRaw(arena: number, local: number, seed: number): LevelDef {
  const r = rng(seed * 7919 + arena * 104729 + local);
  const d = difficulty(arena, local);
  const kind: LevelDef['kind'] = local % 100 === 0 ? 'boss' : local % 10 === 0 ? 'challenge' : 'normal';
  const hard = kind === 'boss' ? 0.25 : kind === 'challenge' ? 0.12 : 0;
  const dd = Math.min(1, d + hard);
  const moves = movesFor(local);
  const speed = 0.35 + 1.05 * dd + r() * 0.15;
  const length = Math.max(0.2, 0.36 - 0.14 * dd - (kind === 'boss' ? 0.03 : 0));
  const pick = moves[Math.floor(r() * moves.length)];
  const fish: Fish[] = [{ radius: 0.42 + r() * 0.26, start: r() * Math.PI * 2, length, motion: motion(pick, speed, r) }];
  // a second fish on the wheel, more often as the arena goes on
  if (local >= 12 && r() < 0.12 + 0.3 * dd) {
    const inner = fish[0].radius > 0.56;
    fish.push({ radius: inner ? 0.36 + r() * 0.08 : 0.64 + r() * 0.08, start: fish[0].start + Math.PI, length, motion: motion(moves[Math.floor(r() * moves.length)], speed * 0.8, r) });
  }
  const rules = arenaTheme(arena).rules;
  const windMax = (local < 6 && arena === 1 ? 0 : 0.04 + 0.16 * dd) * rules.wind;
  const wa = r() * Math.PI * 2, ws = windMax * (0.4 + r() * 0.6);
  return {
    id: (arena - 1) * ARENA_SIZE + local,
    arena, seed, fish,
    flight: +(0.36 + 0.16 * dd + r() * 0.04).toFixed(3),
    wind: { x: +(Math.cos(wa) * ws).toFixed(3), y: +(Math.sin(wa) * ws).toFixed(3) },
    ripple: +Math.min(0.75, 0.06 + 0.4 * dd + r() * 0.05 + rules.ripple).toFixed(3),
    ...(rules.gust ? { gust: rules.gust } : {}),
    arrows: 3,
    time: Math.round(60 - 18 * dd - (kind === 'boss' ? 6 : 0)),
    kind,
  };
}

/** Level `local` of an arena: the first seed that passes the checker. */
export function makeLevel(arena: number, local: number): LevelDef {
  const id = (arena - 1) * ARENA_SIZE + local;
  const first = 1 + (SEED_SKIPS[id] ?? 0);
  for (let s = first; s < first + 30; s++) {
    const l = makeRaw(arena, local, s);
    if (check(l).ok) return l;
  }
  // never seen: a calm, slow level that always passes
  const l = makeRaw(arena, local, first);
  return { ...l, fish: [{ ...l.fish[0], motion: { kind: 'steady', speed: 0.4 } }], wind: { x: 0, y: 0 } };
}

// ---------------------------------------------------------------- daily and weekly

const IST = (now: Date) => new Date(now.getTime() + 5.5 * 3600_000 - 6 * 3600_000);
/** Today's key (India date; the day changes at 6 AM IST). */
export function dailyKey(now = new Date()): string { return IST(now).toISOString().slice(0, 10); }
/** This week's key: the Monday (India date) it started on. */
export function weekKey(now = new Date()): string {
  const ist = IST(now);
  const day = (ist.getUTCDay() + 6) % 7;
  return new Date(ist.getTime() - day * 86400_000).toISOString().slice(0, 10);
}

/** Today's shot: the same level for everyone in India today, of middling difficulty. */
export function dailyLevel(key = dailyKey()): LevelDef {
  const h = hash(`teer-day-${key}`);
  let local = 120 + (h % 700); if (local % 10 === 0) local += 1;
  const l = makeLevel(1, local);
  return { ...l, id: 900_000 + (h % 1000), kind: 'normal' };
}

/** This week's arena challenge: a hard boss-like shot for everyone this week. */
export function weeklyLevel(key = weekKey(), arena = 1): LevelDef {
  const h = hash(`teer-week-${key}-${arena}`);
  const local = 100 * (2 + (h % 8));
  const l = makeLevel(arena, local);
  return { ...l, id: 910_000 + (h % 1000), kind: 'boss' };
}
