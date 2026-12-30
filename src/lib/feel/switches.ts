/**
 * The feel kit's two switches, shared by the arcade 3D games: music and
 * vibration. One choice for all games, kept on this phone.
 */
import { useEffect, useState } from 'react';

const KEY = 'skrim_game_feel_v1';
const EVENT = 'skrim-game-feel';
export interface Feel { music: boolean; vibrate: boolean }

export function loadFeel(): Feel {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Feel>; return { music: v.music !== false, vibrate: v.vibrate !== false }; } catch { return { music: true, vibrate: true }; }
}
export function saveFeel(f: Feel) {
  try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent(EVENT, { detail: f })); } catch { /* not in a browser */ }
}
/** React: the current switches, updated when they change anywhere. */
export function useFeel(): [Feel, (f: Feel) => void] {
  const [f, setF] = useState<Feel>(loadFeel);
  useEffect(() => {
    const on = (e: Event) => setF((e as CustomEvent).detail as Feel);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [f, saveFeel];
}
