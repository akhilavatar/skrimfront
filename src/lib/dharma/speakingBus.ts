/**
 * Speaking Krishna: who is speaking right now and how open the mouth is,
 * for the 3D scene (lips, gestures and camera, round 4). The verse reader
 * sends; the scene listens. Lives only in memory.
 */
import type { GitaSpeaker } from './gita/types';
import type { VoiceKind } from './voice';

export interface SpeakingNow {
  /** Who the verse belongs to, or null when nothing is being said. */
  speaker: GitaSpeaker | null;
  /** Sanskrit or meaning being read. */
  kind: VoiceKind | null;
  /** 0..1 */
  mouth: number;
}

const QUIET: SpeakingNow = { speaker: null, kind: null, mouth: 0 };
let now: SpeakingNow = QUIET;
const listeners = new Set<(s: SpeakingNow) => void>();

export function sendSpeaking(s: Partial<SpeakingNow>) {
  now = { ...now, ...s };
  listeners.forEach((l) => l(now));
}
export function quiet() { now = QUIET; listeners.forEach((l) => l(now)); }
export function speakingNow(): SpeakingNow { return now; }
export function onSpeaking(fn: (s: SpeakingNow) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
