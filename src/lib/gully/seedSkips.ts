/**
 * Overs whose first try failed the checker, and how many tries to skip.
 * Made by running the checker over every over (see maker.ts), so an over
 * opens at once without trying seeds on the phone.
 */
export const SEED_SKIPS: Record<number, number> = {
  // gully 1, housing society lane
  144: 2, 330: 1, 466: 1, 510: 1, 530: 1, 559: 1, 660: 1, 720: 1, 801: 1, 847: 1,
  // gully 2, chawl courtyard
  1672: 1, 1890: 1,
  // gully 3, village ground
  2066: 1, 2190: 1, 2569: 1, 2607: 1, 2630: 1, 2710: 1, 2740: 1, 2840: 1, 2891: 1, 2920: 1,
  // gully 4, building terrace
  3420: 1, 3810: 1, 3957: 1, 3965: 1, 3970: 1,
  // gully 5, beach at evening
  4343: 1, 4490: 1, 4690: 1, 4839: 1,
};
