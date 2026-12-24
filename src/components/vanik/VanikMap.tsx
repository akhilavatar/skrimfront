/**
 * Vanik — the map on screen: the 3D (or flat) drawing, town name labels you
 * can tap, and the players' good-name chips. Used by solo scenarios and by
 * games with friends. Carts roll whenever a new state brings sales.
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { create2D } from '../../lib/vanik/render2d';
import type { Renderer } from '../../lib/vanik/render3d';
import { WORK_EMOJI } from '../../lib/vanik/shreni';
import { dirtyRiver, network, pratishtha, townOf, workBuilt, type ScenarioDef, type State } from '../../lib/vanik/sim';
import { inr, useVanikT } from '../../lib/vanik/i18n';
import { loadSound } from '../../lib/vanik/sound';

export const OWNER = ['#f97316', '#2563eb', '#16a34a', '#a21caf'];
export const STYLE_ICON = { careful: '🪙', builder: '🏭', baron: '⛵', guild: '🤝' } as const;

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function quality(): 'low' | 'medium' | 'high' {
  const q = loadSound().quality;
  if (q !== 'auto') return q;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}

export function VanikMap({ def, s, selected, onSelect, me = 0, flag, note, nameOf }: {
  def: ScenarioDef; s: State; selected: number | null; onSelect: (town: number) => void; me?: number; flag?: string; note?: string | null;
  /** a player's name on the chips (people in games with friends; "You" and the rivals in solo play) */
  nameOf: (seat: number) => string;
}) {
  const { t } = useVanikT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [labels, setLabels] = useState<{ id: number; x: number; y: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const sRef = useRef(s); sRef.current = s;
  const selRef = useRef(selected); selRef.current = selected;
  const colours = [flag ?? OWNER[0], ...OWNER.slice(1)];
  const chipColour = (seat: number) => (seat === me ? colours[0] : OWNER[seat === 0 ? me % 4 : seat % 4]);

  // the map: 3D where the phone can, flat otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let cancelled = false;
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, def, flag); setLoading(false); } };
    if (hasWebGL()) {
      import('../../lib/vanik/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, def, { quality: quality(), flag }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    let raf = 0, last = performance.now(), labelAt = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const r = rendererRef.current, st = sRef.current;
      if (r && st) {
        r.draw(st, { selected: selRef.current, reach: st.current === me && !st.over ? network(st, me) : new Set() }, dt);
        if (now - labelAt > 250) { labelAt = now; setLabels(r.labels()); }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [def, flag, me]);

  // carts roll for every sale a new state brings
  useEffect(() => { for (const trip of s.trips) rendererRef.current?.send(trip); }, [s]);

  const tap = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = rendererRef.current; if (!r) return;
    const box = e.currentTarget.getBoundingClientRect();
    const id = r.pick(e.clientX - box.left, e.clientY - box.top);
    if (id >= 0) onSelect(id);
  };

  return (
    <div className="relative flex-1 min-h-[42vh]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerUp={tap} aria-label={t('tapTown')} />
      {loading && <p className="absolute inset-0 flex items-center justify-center text-white/70 text-sm">{t('loading')}</p>}
      {labels.map((l) => (
        <button key={l.id} onClick={() => onSelect(l.id)} style={{ left: l.x, top: l.y }}
          className={`absolute -translate-x-1/2 px-1.5 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${selected === l.id ? 'bg-amber-300 text-black' : 'bg-black/55 text-white'}`}>
          {t(townOf(def, l.id).name)}{s.works.filter((w) => w.town === l.id && workBuilt(s, w.id)).map((w) => ` ${WORK_EMOJI[w.kind]}`).join('')}{dirtyRiver(s, l.id) ? ' 🟤' : ''}
        </button>
      ))}
      <div className="absolute left-2 top-2 flex flex-col gap-1">
        {s.players.map((p) => (
          <div key={p.id} className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 ${s.current === p.id && !s.over ? 'bg-white text-black' : 'bg-black/50 text-white'}`}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: chipColour(p.id) }} />
            {p.bot ? <span aria-hidden="true">{STYLE_ICON[p.bot.style]}</span> : null}{nameOf(p.id)} · {inr(pratishtha(s, p.id).total)}
          </div>
        ))}
      </div>
      {note && <p className="absolute left-1/2 -translate-x-1/2 bottom-3 px-3 py-1.5 rounded-xl bg-black/75 text-white text-xs font-bold">{note}</p>}
    </div>
  );
}
