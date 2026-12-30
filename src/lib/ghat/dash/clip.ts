/**
 * Ghat Road Rider (road dash) — a clip of your ride, made on the phone: the
 * ride is played again from your recorded moves (the rules are the same every
 * time) and drawn into a hidden upright canvas, in your bike, helmet and
 * jacket. The last 3 seconds play in slow motion. Nothing is uploaded unless
 * the player shares it.
 */
import { byFrame, type Input } from '../../arcade/inputs';
import { makeRunClip } from '../../arcade/clip';
import type { Settings } from '../../arcade/settings';
import { initState, replay, step, type DashLevel, type DashState } from './sim';
import { gearOf } from '../gear';

export async function makeDashClip(o: { level: DashLevel; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob> {
  const W = 720, H = 1280;
  const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
  const { create3D } = await import('./render3d');
  const draw = create3D(gl, o.level, { quality: 'medium', size: { w: W, h: H }, gear: gearOf(o.settings.picks) });
  const end = replay(o.level, o.inputs).f;
  return makeRunClip<DashState>({
    run: {
      init: () => initState(o.level),
      step: (s, codes) => step(o.level, s, codes),
      done: (s) => s.done,
      frame: (s) => s.f,
      slow: [Math.max(0, end - 180), end + 1],
      total: end,
      draw,
    },
    gl, inputs: byFrame(o.inputs), game: 'Ghat Road Rider', title: o.title, label: o.label, accent: '#84cc16', onProgress: o.onProgress,
  });
}
