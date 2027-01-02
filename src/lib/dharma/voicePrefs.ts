/**
 * Speaking Krishna: the listener's voice settings, kept on this device.
 * Defaults (settled with the owner, 2027-01-02): Sanskrit read aloud by the
 * phone's Hindi voice, meaning read aloud, normal speed, subtle lips on.
 */
import { useCallback, useEffect, useState } from 'react';

export interface GitaVoicePrefs {
  sanskrit: boolean;
  meaning: boolean;
  /** 0.75, 1 or 1.25 */
  rate: number;
  /** Krishna's lips move gently with the voice (3D scene). */
  lips: boolean;
  /** Round 4: wind, the far armies, a soft tanpura and the conches (off = calm). */
  ambience: boolean;
}

export const GITA_VOICE_KEY = 'skrim_gita_voice';
export const DEFAULT_VOICE_PREFS: GitaVoicePrefs = { sanskrit: true, meaning: true, rate: 1, lips: true, ambience: true };
export const RATES = [0.75, 1, 1.25] as const;

export function readVoicePrefs(): GitaVoicePrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(GITA_VOICE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_VOICE_PREFS };
    return {
      sanskrit: typeof raw.sanskrit === 'boolean' ? raw.sanskrit : true,
      meaning: typeof raw.meaning === 'boolean' ? raw.meaning : true,
      rate: RATES.includes(raw.rate) ? raw.rate : 1,
      lips: typeof raw.lips === 'boolean' ? raw.lips : true,
      ambience: typeof raw.ambience === 'boolean' ? raw.ambience : true,
    };
  } catch {
    return { ...DEFAULT_VOICE_PREFS };
  }
}

const listeners = new Set<(p: GitaVoicePrefs) => void>();

export function writeVoicePrefs(p: GitaVoicePrefs) {
  try { localStorage.setItem(GITA_VOICE_KEY, JSON.stringify(p)); } catch { /* private mode */ }
  listeners.forEach((l) => l(p));
}

/** The settings, shared by every part of the screen that uses them. */
export function useVoicePrefs(): [GitaVoicePrefs, (change: Partial<GitaVoicePrefs>) => void] {
  const [prefs, setPrefs] = useState<GitaVoicePrefs>(readVoicePrefs);
  useEffect(() => { listeners.add(setPrefs); return () => { listeners.delete(setPrefs); }; }, []);
  const update = useCallback((change: Partial<GitaVoicePrefs>) => writeVoicePrefs({ ...readVoicePrefs(), ...change }), []);
  return [prefs, update];
}
