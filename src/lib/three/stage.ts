/**
 * 3D round G1 — the shared 3D stage (night background, lights, drag to turn,
 * taps, draw-only-on-change, pause off screen). It lives in
 * lib/jyotish3d/base.ts, where Jyotish Mitra and Skrim Rail already use it;
 * new sections import it from here.
 */
export { createStage, easeOutBack, easeInOut, clamp01 } from '../jyotish3d/base';
export type { Stage } from '../jyotish3d/base';
