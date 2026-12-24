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
};
