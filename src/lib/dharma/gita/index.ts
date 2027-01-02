/**
 * Sanatana Dharma round 4: loads one Gita chapter at a time, so the verses
 * (about 330 KB in all) only download when someone opens them.
 */
import type { GitaVerse } from './types';

const LOADERS: Record<number, () => Promise<{ default: GitaVerse[] }>> = {
  1: () => import('./data/ch01'), 2: () => import('./data/ch02'), 3: () => import('./data/ch03'),
  4: () => import('./data/ch04'), 5: () => import('./data/ch05'), 6: () => import('./data/ch06'),
  7: () => import('./data/ch07'), 8: () => import('./data/ch08'), 9: () => import('./data/ch09'),
  10: () => import('./data/ch10'), 11: () => import('./data/ch11'), 12: () => import('./data/ch12'),
  13: () => import('./data/ch13'), 14: () => import('./data/ch14'), 15: () => import('./data/ch15'),
  16: () => import('./data/ch16'), 17: () => import('./data/ch17'), 18: () => import('./data/ch18'),
};

const cache = new Map<number, GitaVerse[]>();

export async function loadGitaChapter(n: number): Promise<GitaVerse[]> {
  const hit = cache.get(n);
  if (hit) return hit;
  const load = LOADERS[n];
  if (!load) throw new Error(`No chapter ${n}`);
  const verses = (await load()).default;
  cache.set(n, verses);
  return verses;
}
