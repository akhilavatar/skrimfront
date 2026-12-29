/**
 * Vikram aur Betaal — the picture setting, with the look at the phone: whether
 * it can draw 3D (can3D), reduced motion, and Vanara Veer's first guess from
 * cores, memory and graphics chip. The rules and storage are in pictureRules.ts
 * (everything there is re-exported here, so one import is enough).
 */
import { can3D, reducedMotion } from '../threeD';
import { guessQuality, SPEED_CHECK } from '../vanara/sound';
import { decidePicture, loadPicture, loadPictureAuto, type Picture, type PictureEnv } from './pictureRules';

export * from './pictureRules';

/** The graphics chip's name, where the browser tells it (used only for the first guess). */
function gpuName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl') as WebGLRenderingContext | null;
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}

/** Reads the phone (browser only). */
export function pictureEnv(): PictureEnv {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency || 4, mem = nav.deviceMemory || 4;
  const touch = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const can3d = can3D();
  return { can3d, reduced: reducedMotion(), guess: can3d ? guessQuality(cores, mem, touch, gpuName()) : 'low', saved: loadPictureAuto() };
}

/** The picture for this phone now: the saved setting, checked against what the phone can do. */
export function pickPicture(env?: PictureEnv): Picture {
  const pref = loadPicture();
  // Simple needs no look at the phone (reading the graphics chip opens a small WebGL context)
  return pref === 'simple' ? 'simple' : decidePicture(pref, env ?? pictureEnv());
}

/** Seconds of drawing to count, and frames a second wanted (the same numbers as Vanara Veer). */
export const PICTURE_CHECK = { seconds: SPEED_CHECK.seconds, minFps: SPEED_CHECK.minFps, veryLow: SPEED_CHECK.veryLow, warmup: 10 };

