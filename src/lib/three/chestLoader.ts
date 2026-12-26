/**
 * 3D round C1 — loading the reward chest early. Once a mission is finished
 * but not yet claimed, the chest code starts downloading, so the chest can
 * open the moment the claim succeeds.
 */
import { can3D, prefers3D, COINS_3D_KEY } from '../threeD';

export const loadChest = () => import('./chest');

let started = false;
export function preloadChest(): void {
  if (started || !can3D() || !prefers3D(COINS_3D_KEY)) return;
  started = true;
  loadChest().catch(() => { started = false; });
}
