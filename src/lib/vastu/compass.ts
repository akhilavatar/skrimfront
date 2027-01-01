/**
 * Home Vastu check (Jan 2027): the phone's compass, to find which way the
 * main door faces. Works on most phones; laptops have no compass. iPhone
 * asks for permission first. Steel and wiring nearby can pull the needle,
 * so the screen asks the user to check twice and always offers the manual
 * choice as well.
 */
import type { VastuDirection } from '../jyotishApi';

const EIGHT: VastuDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** 0 = north, 90 = east. */
export function directionFromHeading(deg: number): VastuDirection {
  const d = ((deg % 360) + 360) % 360;
  return EIGHT[Math.round(d / 45) % 8];
}

export type CompassStart = { ok: true; stop: () => void } | { ok: false; reason: 'no_compass' | 'denied' };

type OrientationWithCompass = DeviceOrientationEvent & { webkitCompassHeading?: number };

export async function startCompass(onHeading: (deg: number) => void): Promise<CompassStart> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return { ok: false, reason: 'no_compass' };
  const Ctor = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
  if (typeof Ctor.requestPermission === 'function') {
    try {
      if ((await Ctor.requestPermission()) !== 'granted') return { ok: false, reason: 'denied' };
    } catch {
      return { ok: false, reason: 'denied' };
    }
  }
  let got = false;
  const onEvent = (e: Event) => {
    const o = e as OrientationWithCompass;
    let heading: number | null = null;
    if (typeof o.webkitCompassHeading === 'number') heading = o.webkitCompassHeading;
    else if (o.absolute && typeof o.alpha === 'number') heading = 360 - o.alpha;
    if (heading === null || Number.isNaN(heading)) return;
    got = true;
    onHeading(((heading % 360) + 360) % 360);
  };
  const absName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  window.addEventListener(absName, onEvent);
  const stop = () => window.removeEventListener(absName, onEvent);
  // No reading after a few seconds means there is no compass (laptops, some browsers).
  await new Promise((r) => setTimeout(r, 2500));
  if (!got) {
    stop();
    return { ok: false, reason: 'no_compass' };
  }
  return { ok: true, stop };
}
