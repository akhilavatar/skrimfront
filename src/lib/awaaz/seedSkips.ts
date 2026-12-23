/**
 * Awaaz Uchhal — which seed each level uses (made by the level checker).
 *
 * The level maker tries seeds in order until the checker can finish the
 * level. Nearly every level passes on its first seed; the ones below need
 * a later seed (value = how many seeds to skip). Keeping this list lets the
 * game build any level instantly, with no checker run on the phone.
 *
 * Covers levels 1 to 7,000 (127 levels skip a seed). generator.test.ts
 * checks every level against it; if the level maker changes, that test
 * prints the new list to paste here.
 */
export const SEED_SKIPS: Record<number, number> = {
  998: 1, 1793: 1, 1889: 1, 1894: 1, 1981: 1, 1983: 2, 1998: 1, 2789: 1, 2876: 1, 2878: 1,
  2968: 1, 2971: 1, 2974: 1, 2981: 2, 2987: 1, 2997: 1, 3596: 1, 3692: 2, 3694: 1, 3778: 1,
  3796: 1, 3878: 1, 3887: 1, 3962: 1, 3978: 1, 3987: 1, 4496: 1, 4585: 1, 4589: 1, 4594: 1,
  4595: 1, 4598: 1, 4674: 1, 4677: 1, 4692: 1, 4696: 1, 4698: 1, 4768: 1, 4774: 1, 4775: 1,
  4776: 1, 4785: 1, 4786: 2, 4789: 1, 4863: 1, 4872: 1, 4879: 1, 4885: 1, 4886: 2, 4897: 2,
  4954: 1, 4987: 1, 4989: 1, 4991: 2, 4994: 1, 5575: 1, 5583: 1, 5675: 1, 5691: 3, 5762: 1,
  5763: 1, 5766: 1, 5783: 2, 5792: 1, 5853: 1, 5868: 1, 5876: 1, 5881: 1, 5887: 1, 5892: 1,
  5897: 1, 5953: 2, 5956: 1, 5959: 1, 5965: 1, 5969: 1, 5973: 1, 5978: 1, 5991: 1, 5993: 1,
  5996: 1, 6289: 2, 6294: 1, 6295: 1, 6297: 3, 6394: 1, 6498: 1, 6571: 1, 6586: 1, 6593: 1,
  6656: 2, 6664: 2, 6668: 1, 6683: 2, 6687: 1, 6689: 1, 6694: 1, 6697: 1, 6755: 1, 6758: 1,
  6768: 1, 6773: 1, 6781: 3, 6783: 1, 6789: 1, 6794: 1, 6845: 1, 6848: 3, 6854: 2, 6871: 1,
  6882: 1, 6939: 1, 6942: 1, 6944: 2, 6955: 1, 6959: 1, 6962: 1, 6964: 1, 6965: 2, 6976: 1,
  6978: 1, 6983: 2, 6984: 3, 6987: 1, 6988: 2, 6989: 1, 6993: 1,
};
