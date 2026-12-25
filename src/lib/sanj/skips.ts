/**
 * Missions whose first seed the checker bot couldn't pass with the lathi
 * (mission number: seeds to skip). Made by running the checker over every
 * mission; run it again whenever the rules or the maker change.
 */
export const SEED_SKIPS: Record<number, number> = {
  // region 1
  317: 1, 400: 1, 586: 1, 630: 1, 829: 1, 830: 1, 843: 1, 874: 1, 929: 1, 945: 1, 969: 1,
  // region 2
  1033: 1, 1050: 1, 1094: 1, 1148: 1, 1345: 1, 1346: 1, 1542: 1, 1667: 1, 1740: 1, 1883: 1, 1975: 1,
  // region 3
  2012: 1, 2054: 1, 2112: 1, 2140: 1, 2141: 1, 2161: 1, 2318: 1, 2375: 1, 2411: 1, 2414: 1, 2457: 1, 2554: 1, 2586: 1,
};
