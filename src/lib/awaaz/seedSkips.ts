/**
 * Awaaz Uchhal — which seed each stretch of each level uses (made by the
 * level checker).
 *
 * A level is a row of stretches (generator.ts). For each stretch the level
 * maker tries seeds in order until the checker can finish it. Nearly every
 * stretch passes on its first seed; the ones listed here need a later seed,
 * written as level.stretch:skip. Keeping this list lets the game build any
 * level instantly, with no checker run on the phone.
 *
 * Covers levels 6 to 10,000. generator.test.ts checks every stretch of every
 * level against it; if the level maker changes, that test prints the new list
 * to paste here.
 */
export const SEED_SKIP_LIST = '';

let table: Map<string, number> | null = null;
/** How many seeds stretch `k` of level `level` skips (0 = the first seed). */
export function seedSkip(level: number, k: number): number {
  if (!table) {
    table = new Map();
    for (const e of SEED_SKIP_LIST.split(',')) { const [key, v] = e.trim().split(':'); if (key && v) table.set(key, Number(v)); }
  }
  return table.get(`${level}.${k}`) ?? 0;
}
