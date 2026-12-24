/**
 * Levels whose first seed failed the checker, and how many seeds to skip.
 * Made by running the checker over every level (see maker.ts), so a level
 * opens at once without trying seeds on the phone.
 */
export const SEED_SKIPS: Record<number, number> = {
  // part 3, the swayamvara and Indraprastha
  2083: 1, 2442: 2, 2729: 1, 2855: 1, 2900: 1,
  // part 4, the Rajasuya and the forest years
  3029: 1, 3331: 1, 3833: 2, 3961: 1, 3970: 1,
  // part 5, the year in hiding
  4032: 1, 4450: 1, 4712: 1, 4718: 1, 4762: 1, 4891: 1,
  // part 6, before the war
  5336: 1, 5412: 1, 5456: 1, 5660: 1, 5676: 1, 5860: 2, 5871: 1, 5992: 1,
  // part 7, Kurukshetra, days 1 to 10
  6038: 1, 6161: 1, 6172: 1, 6268: 1, 6471: 1, 6511: 1, 6638: 2, 6659: 1, 6738: 1, 6764: 1, 6850: 1, 6999: 1,
  // part 8, days 11 to 14
  7071: 1, 7144: 1, 7150: 1, 7337: 1, 7707: 1, 7769: 1, 7874: 1, 7895: 1, 7917: 1, 7959: 1, 7975: 1,
  // part 9, days 15 to 17
  8113: 1, 8457: 1, 8486: 1, 8532: 1, 8711: 1, 8724: 1, 8746: 1, 8753: 1, 8782: 1, 8837: 1, 8880: 1, 8923: 1,
  // part 10, the eighteenth day and the peace
  9058: 1, 9164: 1, 9191: 1, 9210: 1, 9287: 1, 9397: 2, 9487: 2, 9711: 1, 9772: 1, 9777: 1, 9823: 1, 9908: 1, 9919: 1, 9932: 1, 9980: 1,
};
