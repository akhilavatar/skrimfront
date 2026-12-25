/**
 * Space notes (Gaganyaan Docking and Chandrayaan Rover Run) — asks the
 * server once which science notes someone who knows spaceflight has checked
 * (GET /games/space/notes). Until it answers, or if it can't, no note shows.
 * On test servers drafts show, marked "Draft".
 */
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface NoteGate { checked: Set<string>; showDrafts: boolean; all: boolean }
let gate: NoteGate = { checked: new Set(), showDrafts: false, all: false };
export function visible(id: string, g: NoteGate = gate): { show: boolean; draft: boolean } {
  const ok = g.all || g.checked.has(id);
  return { show: ok || g.showDrafts, draft: !ok };
}
let asked: Promise<NoteGate> | null = null;
export function loadSpaceGate(): Promise<NoteGate> {
  if (asked) return asked;
  asked = (async () => {
    try {
      const base = getSignalingHttpUrl();
      const token = useAuthStore.getState().accessToken;
      if (!base || !token) { asked = null; return gate; }
      const r = await fetch(`${base}/games/space/notes`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { asked = null; return gate; }
      const j = await r.json() as { checked?: unknown; showDrafts?: unknown };
      const list = Array.isArray(j.checked) ? j.checked.filter((x): x is string => typeof x === 'string') : [];
      gate = { checked: new Set(list), showDrafts: j.showDrafts === true, all: list.includes('all') };
    } catch { asked = null; /* offline: no notes this time */ }
    return gate;
  })();
  return asked;
}
const SEEN_KEY = 'space_notes_seen_v1';
export function noteSeen(id: string): boolean { try { return (JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') as string[]).includes(id); } catch { return false; } }
export function markNoteSeen(id: string) { try { const a: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); if (!a.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...a, id])); } catch { /* ignore */ } }
