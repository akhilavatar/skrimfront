/** 3D round J3 — where planets stand inside a house of the 3D board (pure, tested). */

/** Spots for up to 9 planets around a house centre, in rows of three. */
export function planetSpots(n: number, cx: number, cz: number, step = 0.42): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const perRow = n <= 2 ? n : 3;
  const rows = Math.ceil(n / Math.max(1, perRow));
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - row * perRow);
    const col = i - row * perRow;
    out.push([cx + (col - (inRow - 1) / 2) * step, cz + (row - (rows - 1) / 2) * step]);
  }
  return out;
}
