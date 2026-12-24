/**
 * Levels whose first seed failed the checker, and how many seeds to skip.
 * Made by running the checker over every level (see maker.ts), so a level
 * opens at once without trying seeds on the phone.
 */
export const SEED_SKIPS: Record<number, number> = {
  // part 2, the house of lac and the forest
  1721: 1, 1785: 1,
  // part 3, the swayamvara and Indraprastha
  2083: 1, 2442: 2, 2586: 1, 2666: 1, 2729: 1, 2855: 1, 2900: 1,
};
