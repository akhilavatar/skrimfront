/**
 * Gyana Kosha round 5: library entries you keep ("saved") and temples you
 * have been to ("visited"). Saved on the server for your account (only ever
 * read back by you) and kept on this phone so the marks show straight away.
 */
import { useEffect, useState } from 'react';
import { getSignalingHttpUrl } from '../../getSignalingUrl';
import { useAuthStore } from '../../../store/authStore';

export type Mark = 'saved' | 'visited';
export interface KoshaMarkRow { entryId: string; mark: Mark; at: string }

const CACHE_KEY = 'skrim_kosha_marks';

async function call(method: string, path: string): Promise<any> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error("The server isn't set up on this device.");
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${base}${path}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j?.success) throw new Error(j?.error || "Couldn't reach the server.");
  return j;
}

export function cachedMarks(): KoshaMarkRow[] {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (Array.isArray(v)) return v;
  } catch { /* ignore */ }
  return [];
}

const listeners = new Set<(m: KoshaMarkRow[]) => void>();
function publish(m: KoshaMarkRow[]) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(m)); } catch { /* full */ }
  listeners.forEach((l) => l(m));
}

export const hasMark = (marks: KoshaMarkRow[], mark: Mark, entryId: string) => marks.some((m) => m.mark === mark && m.entryId === entryId);

export async function loadMarks(): Promise<KoshaMarkRow[]> {
  const j = await call('GET', '/dharma/kosha');
  publish(j.marks ?? []);
  return j.marks ?? [];
}

/** Adds or removes a mark, showing it at once and putting it back if the server says no. */
export async function toggleMark(mark: Mark, entryId: string): Promise<KoshaMarkRow[]> {
  const before = cachedMarks();
  const on = !hasMark(before, mark, entryId);
  publish(on ? [{ entryId, mark, at: new Date().toISOString() }, ...before] : before.filter((m) => !(m.mark === mark && m.entryId === entryId)));
  try {
    const j = await call(on ? 'PUT' : 'DELETE', `/dharma/kosha/${mark}/${encodeURIComponent(entryId)}`);
    publish(j.marks ?? []);
    return j.marks ?? [];
  } catch (e) {
    publish(before);
    throw e;
  }
}

/** The marks, kept up to date; loads from the server once when signed in. */
export function useKoshaMarks(): KoshaMarkRow[] {
  const [marks, setMarks] = useState<KoshaMarkRow[]>(cachedMarks);
  const signedIn = useAuthStore((s) => !!s.accessToken);
  useEffect(() => {
    listeners.add(setMarks);
    if (signedIn) void loadMarks().catch(() => { /* keep the phone's copy */ });
    return () => { listeners.delete(setMarks); };
  }, [signedIn]);
  return marks;
}
