/**
 * Levels whose first seed failed the checker, and how many seeds to skip.
 * Made by running the checker over every level (see maker.ts), so a level
 * opens at once without trying seeds on the phone.
 */
export const SEED_SKIPS: Record<number, number> = {
  // arena 3, palace hall of lamps
  2940: 1,
  // arena 4, monsoon terrace
  3883: 1, 3890: 1, 3933: 1,
  // arena 5, desert fort
  4794: 1, 4935: 1, 4964: 1,
  // arena 6, snowy hill yard
  5858: 1, 5866: 1, 5898: 1, 5902: 1, 5922: 1, 5946: 1, 5960: 1, 5977: 1, 5979: 1,
  // arena 7, festival ground
  6580: 1, 6599: 1, 6674: 1, 6688: 1, 6700: 1, 6741: 1, 6763: 1, 6785: 1, 6794: 1, 6817: 1, 6827: 1, 6867: 1, 6886: 2, 6900: 1, 6956: 1,
};
