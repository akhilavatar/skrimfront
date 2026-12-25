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
  // region 4
  3101: 1, 3131: 1, 3208: 1, 3354: 1, 3560: 1, 3709: 1, 3750: 1, 3828: 1, 3847: 1, 3862: 1, 3952: 1,
  // region 5
  4217: 1, 4290: 1, 4341: 1, 4367: 1, 4526: 1, 4667: 1, 4744: 1, 4856: 1, 4869: 1,
  // region 6
  5020: 1, 5039: 1, 5229: 1, 5262: 1, 5351: 1, 5417: 1, 5494: 1, 5632: 1, 5633: 1, 5640: 1, 5680: 1, 5725: 1, 5739: 1, 5816: 1, 5866: 1, 5877: 1,
};
