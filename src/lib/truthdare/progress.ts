/**
 * Truth or Dare level progress + the half-played level saved on the server.
 * Jan 2027: each solo pack has its own levels, stars and saved game. Fun +
 * Family keeps the original ids ("truthdare"), so nobody loses progress; the
 * other packs are "truthdare_fun", "truthdare_friends", "truthdare_family"
 * and "truthdare_couples" on the server.
 */
import { levelProgress } from '../levelProgress';
import { levelSave } from '../levelSave';
import type { SoloPack, State } from './engine';
export { starsOf, type Progress } from '../levelProgress';

export type SavedState = Omit<State, 'cfg' | 'events'>;

/** The server's progress id for a pack's levels. */
export const progressIdOf = (pack: SoloPack) => (pack === 'mixed' ? 'truthdare' : `truthdare_${pack}`);

type PackStore = ReturnType<typeof levelProgress> & { todSave: ReturnType<typeof levelSave<SavedState>> };
const stores = new Map<SoloPack, PackStore>();
/** Progress and the saved game for one pack's levels (one instance per pack, so requests are shared). */
export function packStore(pack: SoloPack): PackStore {
  let s = stores.get(pack);
  if (!s) {
    const id = progressIdOf(pack), tag = pack === 'mixed' ? '' : `_${pack}`;
    s = { ...levelProgress(id, `truthdare_progress${tag}_v1`), todSave: levelSave<SavedState>(id, `truthdare_save${tag}_v1`) };
    stores.set(pack, s);
  }
  return s;
}

// Fun + Family (the original levels), for places that show one Truth or Dare level (the games list).
export const { cachedProgress, loadProgress, saveLevel, todSave } = packStore('mixed');
