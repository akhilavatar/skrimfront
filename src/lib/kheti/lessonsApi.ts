/**
 * Kheti Duniya — asks the server once which lessons an agriculture expert has
 * checked (GET /games/kheti/lessons). Until it answers, or if it can't, no
 * lesson shows.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import { currentGate, setGate, type LessonGate } from './lessons';

let asked: Promise<LessonGate> | null = null;
export function loadGate(): Promise<LessonGate> {
  if (asked) return asked;
  asked = (async () => {
    try {
      const base = getSignalingHttpUrl();
      const token = useAuthStore.getState().accessToken;
      if (!base || !token) { asked = null; return currentGate(); }
      const r = await fetch(`${base}/games/kheti/lessons`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { asked = null; return currentGate(); }
      const j = await r.json() as { checked?: unknown; showDrafts?: unknown };
      const list = Array.isArray(j.checked) ? j.checked.filter((x): x is string => typeof x === 'string') : [];
      setGate({ checked: new Set(list), showDrafts: j.showDrafts === true, all: list.includes('all'), known: true });
    } catch { asked = null; /* offline: no lessons this time */ }
    return currentGate();
  })();
  return asked;
}
