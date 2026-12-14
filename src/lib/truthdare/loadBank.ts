/** Loads the prompt bank (its own download) once and keeps it. */
import type { P } from './bank';

let loading: Promise<P[]> | null = null;
let loaded: P[] | null = null;
export function loadBank(): Promise<P[]> {
  if (loaded) return Promise.resolve(loaded);
  if (!loading) loading = import('./bank').then((m) => (loaded = m.getBank())).catch((e) => { loading = null; throw e; });
  return loading;
}
