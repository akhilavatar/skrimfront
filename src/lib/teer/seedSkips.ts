/**
 * Levels whose first seed failed the checker, and how many seeds to skip.
 * Made by running the checker over every level (see maker.ts), so a level
 * opens at once without trying seeds on the phone.
 */
export const SEED_SKIPS: Record<number, number> = {};
