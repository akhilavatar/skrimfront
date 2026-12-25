/**
 * Bharat 2047 City Builder — your free city (lib/city/free.ts): build with
 * every block you have opened, see the four scores, no clock and nothing to
 * beat. Changes are saved as you go.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CITY } from '../../lib/city/spec';
import { useT } from '../../lib/city/i18n';
import { canBuild, scores, type Block, type CityState } from '../../lib/city/sim';
import { FREE_LEVEL, fromText, maxBlocks, openBlocks, toText } from '../../lib/city/free';
import { freeSave } from '../../lib/city/freeSave';
import { levelsDone, totalStars } from '../../lib/arcade/progress';
import type { Renderer } from '../../lib/city/render3d';
import { CitySound } from '../../lib/city/sound';
import { looksOf, LOOK_GROUPS } from '../../lib/city/looks';
import { loadSettings, qualityOf } from '../../lib/arcade/settings';

const ICON: Record<Block, string> = { h: '🏠', s: '🏫', c: '🏥', p: '🌳', e: '☀️', m: '🚇', w: '💧', t: '🙏' };
export function FreeCity() {
  const { t } = useT();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [grid, setGrid] = useState<string[]>(() => FREE_LEVEL.ground.map(() => ''));
  const [all, setAll] = useState(CITY.progress.cachedAll);
  const [pick, setPick] = useState<Block>('h');
  const [toast, setToast] = useState<string | null>(null);
  const sound = useRef<CitySound | null>(null);
  useEffect(() => { sound.current = new CitySound(true); return () => sound.current?.dispose(); }, []);
  useEffect(() => { void CITY.progress.loadAll().then(setAll); void freeSave.load().then((s) => { if (s) setGrid(fromText(s.state)); }); }, []);
  const open = useMemo(() => openBlocks(all[0]?.highestLevel ?? levelsDone(all)), [all]);
  const max = maxBlocks(totalStars(all));
  const used = grid.filter(Boolean).length;

  useEffect(() => {
    let alive = true, raf = 0;
    void import('../../lib/city/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      const s = loadSettings(CITY.settingsKey, LOOK_GROUPS);
      rendererRef.current = m.create3D(canvasRef.current, FREE_LEVEL, { quality: qualityOf(s), ...looksOf(s.picks) });
      const t0 = performance.now();
      const loop = (now: number) => { rendererRef.current?.render(stateRef.current, (now - t0) / 1000); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    });
    return () => { alive = false; cancelAnimationFrame(raf); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, []);
  const stateRef = useRef<CityState>({ f: 0, grid, moves: 0, done: false, finished: false, ev: null });
  stateRef.current = { ...stateRef.current, grid };

  const say = (k: string, v?: Record<string, string | number>) => { setToast(t(k, v)); window.setTimeout(() => setToast(null), 1400); };
  const change = (g: string[]) => { setGrid(g); freeSave.save(1, toText(g)); };
  const tap = (e: React.PointerEvent) => {
    const cell = rendererRef.current?.pick(e.clientX, e.clientY) ?? -1;
    if (cell < 0) return;
    const g = grid.slice();
    if (g[cell]) { g[cell] = ''; sound.current?.lift(); change(g); return; }
    if (!canBuild(FREE_LEVEL, cell)) { say('cantBuild'); return; }
    if (used >= max) { say('freeFull', { n: max }); return; }
    g[cell] = pick; sound.current?.place(); change(g);
  };
  const sc = scores(FREE_LEVEL, grid);

  return (
    <div className="fixed inset-0 bg-sky-200">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerDown={tap} />
      <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] flex items-center gap-2">
        <button onClick={() => navigate(CITY.route)} className="rounded-full bg-black/55 text-white px-3 py-1.5 text-sm font-bold">‹</button>
        <p className="flex-1 text-black/80 font-black">{t('freeTitle')}</p>
        <p className="rounded-full bg-black/55 text-white text-xs font-bold px-3 py-1.5">{t('freeCount', { a: used, b: max })}</p>
      </div>
      <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+3.4rem)] grid grid-cols-4 gap-1 text-center pointer-events-none">
        {(['travel', 'air', 'water', 'happy'] as const).map((k) => <div key={k} className="rounded-xl bg-black/55 px-1.5 py-1"><p className="text-[10px] text-white/70 truncate">{t(`cat_${k}`)}</p><p className="font-black text-sm text-white">{sc[k]}</p></div>)}
      </div>
      {toast && <p className="absolute inset-x-0 top-[40%] text-center text-black font-black text-base pointer-events-none">{toast}</p>}
      <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] px-3">
        <p className="text-black/60 text-[11px] mb-1">{t('freeLine')}</p>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {open.map((b) => (
            <button key={b} onClick={() => setPick(b)} className={`shrink-0 rounded-2xl px-2.5 py-1.5 border-2 text-left ${pick === b ? 'bg-emerald-300 text-black border-white' : 'bg-black/40 text-white border-white/40'}`}>
              <p className="text-lg leading-none">{ICON[b]}</p><p className="text-[10px] font-bold">{t(`blk_${b}`)}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
