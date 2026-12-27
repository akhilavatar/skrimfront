/**
 * Awaaz Uchhal high quality picture: the small rules for staying smooth, kept
 * apart from the drawing code so they can be tested.
 */

/** One extra effect of high quality, with how heavy it is and how to switch it off. */
export interface HqStep { name: string; weight: number; off: () => void }

/**
 * Switches off the heaviest effect still on and takes it off the list.
 * Returns false when nothing is left (the picture lighter then goes on to its usual steps).
 */
export function takeHeaviest(steps: HqStep[]): boolean {
  if (!steps.length) return false;
  let i = 0;
  steps.forEach((x, j) => { if (x.weight > steps[i].weight) i = j; });
  steps.splice(i, 1)[0].off();
  return true;
}

/** Switches off every effect still on (after a slow speed check). */
export function takeAll(steps: HqStep[]) { while (takeHeaviest(steps)) { /* next */ } }

/**
 * The speed check: frames counted over some seconds of play. It passes at
 * `minFps` frames a second or more; with no time measured it can't decide (null).
 */
export function speedCheck(frames: number, seconds: number, minFps: number): { fps: number; pass: boolean } | null {
  if (!(seconds > 0)) return null;
  const fps = frames / seconds;
  return { fps, pass: fps >= minFps };
}
