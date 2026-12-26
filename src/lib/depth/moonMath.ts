/**
 * 2.5D round 4 — the lit part of the Moon as an SVG path, for an elongation
 * (the Moon's angle from the Sun, 0–360°). Pure and tested.
 *
 * Waxing (0–180°) the right side is lit; waning (180–360°) the left side.
 * The terminator is half an ellipse whose width is r·|cos(elongation)|.
 */
export function litPath(cx: number, cy: number, r: number, elongationDeg: number): string {
  const e = ((elongationDeg % 360) + 360) % 360;
  const rx = Math.abs(Math.cos((e * Math.PI) / 180)) * r;
  const top = `${cx} ${cy - r}`;
  const bottom = `${cx} ${cy + r}`;
  const f = (n: number) => Number(n.toFixed(2));
  if (e < 180) {
    // Right half lit; the terminator bulges right while a crescent (e < 90).
    const sweep = e < 90 ? 0 : 1;
    return `M${top} A${r} ${r} 0 0 1 ${bottom} A${f(rx)} ${r} 0 0 ${sweep} ${top} Z`;
  }
  // Left half lit; the terminator bulges left while a crescent (e > 270).
  const sweep = e < 270 ? 0 : 1;
  return `M${top} A${r} ${r} 0 0 0 ${bottom} A${f(rx)} ${r} 0 0 ${sweep} ${top} Z`;
}
