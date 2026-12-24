/**
 * Overs whose first try failed the checker, and how many tries to skip.
 * Made by running the checker over every over (see maker.ts), so an over
 * opens at once without trying seeds on the phone.
 */
export const SEED_SKIPS: Record<number, number> = {
  // gully 1, housing society lane
  144: 2, 330: 1, 466: 1, 510: 1, 530: 1, 559: 1, 660: 1, 720: 1, 801: 1, 847: 1,
};
