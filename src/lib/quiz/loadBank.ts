/**
 * Loads the question bank (its own download, ~10,000 questions) once and
 * keeps it, with a lookup by question id.
 */
import type { Q } from './bank';

export interface LoadedBank { bank: Q[]; byId: Map<number, Q> }
let loading: Promise<LoadedBank> | null = null;
let loaded: LoadedBank | null = null;

export function loadBank(): Promise<LoadedBank> {
  if (loaded) return Promise.resolve(loaded);
  if (!loading) {
    loading = import('./bank').then((m) => {
      const bank = m.getBank();
      loaded = { bank, byId: new Map(bank.map((q) => [q.id, q])) };
      return loaded;
    }).catch((e) => { loading = null; throw e; });
  }
  return loading;
}
export const bankNow = () => loaded;
