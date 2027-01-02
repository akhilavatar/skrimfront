/**
 * Sanatana Dharma world (Jan 2027): saved progress through the Yuga Yatra
 * stories, quizzes and Gita verses. The server keeps only finished item ids
 * ("story:satya.matsya", "quiz:satya.matsya", "gita:2.47"); the content lives
 * in the app. When the server can't be reached, progress is kept on this
 * phone and sent the next time it can be.
 */
import { getSignalingHttpUrl } from "../getSignalingUrl";
import { useAuthStore } from "../../store/authStore";

export interface DharmaStreak {
  current: number;
  best: number;
  restLeft: number;
  doneToday: boolean;
}

export interface DharmaProgress {
  done: string[];
  /** Round 5. Missing from an older server. */
  streak?: DharmaStreak;
}

const LOCAL_KEY = "skrim_dharma_pending";

function headers(): Record<string, string> {
  const token = useAuthStore.getState().accessToken;
  return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function call(method: string, body?: unknown): Promise<DharmaProgress> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error("The server isn't set up on this device.");
  const res = await fetch(`${base}/dharma/progress`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j?.success) throw new Error(j?.error || "Couldn't reach the server.");
  return j.progress as DharmaProgress;
}

function pending(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function setPending(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(LOCAL_KEY, JSON.stringify([...new Set(ids)].slice(-500)));
    else localStorage.removeItem(LOCAL_KEY);
  } catch { /* storage full or off */ }
}

/** Your progress, with anything saved on this phone while offline sent first. */
export async function getDharmaProgress(): Promise<DharmaProgress> {
  const waiting = pending();
  if (waiting.length) {
    try {
      let last: DharmaProgress | null = null;
      for (let i = 0; i < waiting.length; i += 50) last = await call("POST", { items: waiting.slice(i, i + 50) });
      setPending([]);
      if (last) return last;
    } catch { /* keep them for next time */ }
  }
  const p = await call("GET");
  return waiting.length ? { ...p, done: [...new Set([...p.done, ...waiting])] } : p;
}

/** Marks items finished. Never throws: offline, they wait on this phone. */
export async function markDharmaDone(items: string[]): Promise<DharmaProgress | null> {
  const ids = [...new Set(items)];
  if (!ids.length) return null;
  try {
    let last: DharmaProgress | null = null;
    for (let i = 0; i < ids.length; i += 50) last = await call("POST", { items: ids.slice(i, i + 50) });
    return last;
  } catch {
    setPending([...pending(), ...ids]);
    return null;
  }
}

/** Starts the journey over. */
export async function resetDharmaProgress(): Promise<DharmaProgress> {
  setPending([]);
  return call("DELETE");
}
