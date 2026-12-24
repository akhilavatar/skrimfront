/**
 * Vanara Veer — which seed each level uses (made by the level checker).
 *
 * The level maker tries seeds in order until the checker can finish the
 * level. Levels listed here need a later seed (value = how many seeds to
 * skip); every other level uses its first seed. Keeping this list lets the
 * game build any level instantly, with no checker run on the phone.
 *
 * Kingdoms 1–10 (levels 1 to 10,000): every level passes on its first seed
 * except level 5,288, which uses its second.
 * To remake this list after changing the level maker, run the checker over
 * every level (see generator.test.ts, "seed table").
 */
export const SEED_SKIPS: Record<number, number> = {
  5288: 1,
};
