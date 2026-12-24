/**
 * Mitti — village trust, kept on this phone per region. Helping neighbours
 * (giving the grain they ask for) builds trust; traders who trust you pay up
 * to 10% more at the mandi. Daily and weekly challenges don't use it.
 */
const key = (region: number) => `mitti-trust-r${region}`;
export function loadTrust(region: number): number {
  try { return Math.max(0, Math.min(100, Number(localStorage.getItem(key(region))) || 0)); } catch { return 0; }
}
export function addTrust(region: number, n: number): number {
  const v = Math.max(0, Math.min(100, loadTrust(region) + n));
  try { localStorage.setItem(key(region), String(v)); } catch { /* private mode */ }
  return v;
}
