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
  // part 4, the Rajasuya and the forest years
  3029: 1, 3045: 1, 3142: 1, 3331: 1, 3716: 1, 3746: 1, 3765: 1, 3833: 1, 3961: 1, 3970: 1,
  // part 5, the year in hiding
  4032: 1, 4174: 1, 4306: 2, 4450: 1, 4485: 1, 4620: 2, 4712: 1, 4718: 1, 4726: 1, 4755: 1, 4762: 1, 4885: 1, 4891: 1, 4913: 1, 4989: 1,
  // part 6, before the war
  5038: 1, 5158: 1, 5163: 1, 5235: 1, 5336: 1, 5355: 1, 5412: 1, 5446: 1, 5456: 1, 5471: 1, 5533: 1, 5601: 1, 5619: 4, 5660: 1, 5735: 2, 5809: 1, 5860: 1, 5871: 1, 5904: 2, 5926: 1, 5992: 3,
};
