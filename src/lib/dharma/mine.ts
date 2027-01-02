/**
 * Speaking Krishna round 5: "My verses" (Gita verses you keep to hear again),
 * one private line per chapter, and where you left off listening. Saved on
 * the server for your account (only ever read back by you); the list is also
 * kept on this phone so it shows straight away and works offline.
 */
import { useCallback, useEffect, useState } from 'react';
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface SavedVerse { chapter: number; verse: number; savedAt: string }
export interface Reflection { chapter: number; text: string; updatedAt: string }
export interface Mine { verses: SavedVerse[]; reflections: Reflection[] }

const CACHE_KEY = 'skrim_gita_mine';
const LISTEN_KEY = 'skrim_gita_listen';
const EMPTY: Mine = { verses: [], reflections: [] };

function headers(): Record<string, string> {
  const token = useAuthStore.getState().accessToken;
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function call(method: string, path: string, body?: unknown): Promise<any> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error("The server isn't set up on this device.");
  const res = await fetch(`${base}${path}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j?.success) throw new Error(j?.error || "Couldn't reach the server.");
  return j;
}

export function cachedMine(): Mine {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (v && Array.isArray(v.verses) && Array.isArray(v.reflections)) return v;
  } catch { /* ignore */ }
  return EMPTY;
}

function keep(m: Mine) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(m)); } catch { /* full */ } }

const listeners = new Set<(m: Mine) => void>();
const publish = (m: Mine) => { keep(m); listeners.forEach((l) => l(m)); };

export async function loadMine(): Promise<Mine> {
  const j = await call('GET', '/dharma/mine');
  const m = { verses: j.verses ?? [], reflections: j.reflections ?? [] };
  publish(m);
  return m;
}

export const isSaved = (m: Mine, chapter: number, verse: number) => m.verses.some((v) => v.chapter === chapter && v.verse === verse);

/** Keeps or removes a verse; shows the change at once and puts it back if the server says no. */
export async function toggleVerse(chapter: number, verse: number): Promise<Mine> {
  const before = cachedMine();
  const on = !isSaved(before, chapter, verse);
  const guess: Mine = on
    ? { ...before, verses: [{ chapter, verse, savedAt: new Date().toISOString() }, ...before.verses] }
    : { ...before, verses: before.verses.filter((v) => !(v.chapter === chapter && v.verse === verse)) };
  publish(guess);
  try {
    const j = await call(on ? 'PUT' : 'DELETE', `/dharma/verses/${chapter}/${verse}`);
    const m = { verses: j.verses ?? [], reflections: j.reflections ?? guess.reflections };
    publish(m);
    return m;
  } catch (e) {
    publish(before);
    throw e;
  }
}

export async function saveReflection(chapter: number, text: string): Promise<Reflection | null> {
  const j = await call('PUT', `/dharma/reflections/${chapter}`, { text: text.slice(0, 280) });
  const m = cachedMine();
  const others = m.reflections.filter((r) => r.chapter !== chapter);
  publish({ ...m, reflections: j.reflection ? [...others, j.reflection].sort((a, b) => a.chapter - b.chapter) : others });
  return j.reflection ?? null;
}

/** The shared list, for any part of the screen. */
export function useMine(): Mine {
  const [m, setM] = useState<Mine>(cachedMine);
  useEffect(() => {
    listeners.add(setM);
    void loadMine().catch(() => undefined);
    return () => { listeners.delete(setM); };
  }, []);
  return m;
}

/** Where you left off listening (this phone). */
export interface ListenPlace { chapter: number; verse: number }
export function listenPlace(): ListenPlace | null {
  try {
    const v = JSON.parse(localStorage.getItem(LISTEN_KEY) || 'null');
    if (v && Number.isInteger(v.chapter) && Number.isInteger(v.verse)) return v;
  } catch { /* ignore */ }
  return null;
}
export function setListenPlace(p: ListenPlace | null) {
  try { if (p) localStorage.setItem(LISTEN_KEY, JSON.stringify(p)); else localStorage.removeItem(LISTEN_KEY); } catch { /* ignore */ }
}

export function useListenPlace(): [ListenPlace | null, () => void] {
  const [p, setP] = useState<ListenPlace | null>(listenPlace);
  const refresh = useCallback(() => setP(listenPlace()), []);
  return [p, refresh];
}
