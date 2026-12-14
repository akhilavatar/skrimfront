/** Loads the puzzle bank (its own download, ~10,000 puzzles) once and keeps it, with a lookup by id. */
import type { P } from './bank';

export interface LoadedBank { bank: P[]; byId: Map<number, P> }
let loading: Promise<LoadedBank> | null = null;
let loaded: LoadedBank | null = null;

export function loadBank(): Promise<LoadedBank> {
  if (loaded) return Promise.resolve(loaded);
  if (!loading) {
    loading = import('./bank').then((m) => {
      const bank = m.getBank();
      loaded = { bank, byId: new Map(bank.map((p) => [p.id, p])) };
      return loaded;
    }).catch((e) => { loading = null; throw e; });
  }
  return loading;
}
export const bankNow = () => loaded;
