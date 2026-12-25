/**
 * Indus Seal Decoder — asks the server once which notes an archaeologist has
 * checked (GET /games/indus/notes). Until it answers, or if it can't, no
 * note shows.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import { currentGate, setGate, type NoteGate } from './notes';

let asked: Promise<NoteGate> | null = null;
export function loadNoteGate(): Promise<NoteGate> {
  if (asked) return asked;
  asked = (async () => {
    try {
      const base = getSignalingHttpUrl();
      const token = useAuthStore.getState().accessToken;
      if (!base || !token) { asked = null; return currentGate(); }
      const r = await fetch(`${base}/games/indus/notes`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { asked = null; return currentGate(); }
      const j = await r.json() as { checked?: unknown; showDrafts?: unknown };
      const list = Array.isArray(j.checked) ? j.checked.filter((x): x is string => typeof x === 'string') : [];
      setGate({ checked: new Set(list), showDrafts: j.showDrafts === true, all: list.includes('all') });
    } catch { asked = null; /* offline: no notes this time */ }
    return currentGate();
  })();
  return asked;
}
