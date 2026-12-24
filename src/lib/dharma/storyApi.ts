/**
 * Dharmakshetra — asks the server once which story scenes a scholar has
 * checked (GET /games/dharma/story). Until it answers, or if it can't, no
 * story text shows.
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';
import { currentGate, setGate, type StoryGate } from './story';

let asked: Promise<StoryGate> | null = null;
export function loadStoryGate(): Promise<StoryGate> {
  if (asked) return asked;
  asked = (async () => {
    try {
      const base = getSignalingHttpUrl();
      const token = useAuthStore.getState().accessToken;
      if (!base || !token) { asked = null; return currentGate(); }
      const r = await fetch(`${base}/games/dharma/story`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { asked = null; return currentGate(); }
      const j = await r.json() as { checked?: unknown; showDrafts?: unknown };
      const list = Array.isArray(j.checked) ? j.checked.filter((x): x is string => typeof x === 'string') : [];
      setGate({ checked: new Set(list), showDrafts: j.showDrafts === true, all: list.includes('all') });
    } catch { asked = null; /* offline: no story text this time */ }
    return currentGate();
  })();
  return asked;
}
