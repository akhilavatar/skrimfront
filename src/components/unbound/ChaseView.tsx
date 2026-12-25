/**
 * India Unbound — playing a chase (full screen), a stake-out, and bringing
 * people out safely after a rescue raid.
 *
 * Chase: swipe or tap ◀ ▶ to change lanes, ▲ to jump, ▼ to duck, hold
 * Sprint while your breath lasts. Keys: arrows or A/D/W/S, Shift to sprint.
 * Stake-out: watch the door and tap the person who matches the description.
 * Tap too early or on the wrong person and he spots you, so he starts the
 * chase further ahead.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { chaseInput, chaseStep, CHASES, gapOf, newChase, type Chase, type ChaseEvent, type ChaseInput, type ChaseKind } from '../../lib/unbound/chase/sim';
import { createChase, type ChaseRenderer } from '../../lib/unbound/chase/render3d';
import { hasWebGL } from './CityView';
import { qualityNow } from '../../lib/unbound/settings';
import { COLOUR_HEX } from '../../lib/unbound/case/puzzles';
import { stakeoutPlan, type Walker } from '../../lib/unbound/chase/stakeout';
import { sfx } from '../../lib/unbound/sound';
import { frameWatch } from '../../lib/unbound/settings';

type TFn = (key: string, vars?: Record<string, string | number>) => string;

export function ChaseView({ kind, seed, district, easy, spotted, t, onDone, onNearMiss }: {
  kind: ChaseKind; seed: number; district: number; easy: boolean; spotted: boolean; t: TFn;
  onDone: (caught: boolean) => void; onNearMiss: () => void;
}) {
  const cRef = useRef<Chase>(newChase(kind, seed, { easy, spotted }));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rRef = useRef<ChaseRenderer | null>(null);
  const [gl] = useState(hasWebGL);
  const [, setTick] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const done = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const press = (i: ChaseInput) => chaseInput(cRef.current, i);
  const cb = useRef({ onDone, onNearMiss, t }); cb.current = { onDone, onNearMiss, t };

  useEffect(() => {
    if (!gl || !canvasRef.current) return;
    const r = createChase(canvasRef.current, district, kind, { quality: qualityNow() });
    rRef.current = r;
    const onResize = () => r.resize();
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); r.dispose(); rRef.current = null; };
  }, [gl, district, kind]);

  useEffect(() => {
    let raf = 0, prev = performance.now(), acc = 0, ui = 0;
    const DT = 1 / 60;
    const watch = frameWatch(); // cheap phones drop to low quality next time (round 22)
    const loop = (now: number) => {
      const c = cRef.current;
      let dt = Math.min(0.1, (now - prev) / 1000); prev = now;
      watch(dt);
      if (document.visibilityState !== 'visible') dt = 0;
      acc += dt; ui += dt;
      const ev: ChaseEvent[] = [];
      while (acc >= DT) { ev.push(...chaseStep(c, DT)); acc -= DT; }
      rRef.current?.update(c, ev); rRef.current?.render(dt);
      for (const e of ev) {
        if (e.t === 'bump') sfx.bump(); else if (e.t === 'caught') sfx.caught();
        if (e.t === 'nearMiss') { cb.current.onNearMiss(); setFlash(cb.current.t('nearMiss')); }
        else if (e.t === 'bump') setFlash(cb.current.t(e.kind === 'people' ? 'cPeople' : 'cBump'));
      }
      if (ui > 0.1 || ev.length) { ui = 0; setTick((x) => x + 1); }
      if (c.over && !done.current) { done.current = true; setTimeout(() => cb.current.onDone(c.over === 'caught'), 1100); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 700); return () => clearTimeout(id); }, [flash]);
  useEffect(() => {
    const map: Record<string, ChaseInput> = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'jump', w: 'jump', ' ': 'jump', arrowdown: 'duck', s: 'duck', shift: 'sprint' };
    const down = (e: KeyboardEvent) => { const i = map[e.key.toLowerCase()]; if (i && !e.repeat) { e.preventDefault(); press(i); } };
    const up = (e: KeyboardEvent) => { if (e.key === 'Shift') press('walk'); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  const c = cRef.current;
  const gap = Math.round(gapOf(c));
  const left = Math.max(0, Math.round(CHASES[kind].length - c.him.z));
  const btn = 'rounded-2xl bg-white/10 text-white font-black py-4 select-none touch-none active:scale-95';
  return (
    <div className="fixed inset-0 z-[80] bg-[#0f1219] flex flex-col">
      <div className="relative flex-1 min-h-0"
        onPointerDown={(e) => { touch.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const s = touch.current; touch.current = null; if (!s) return;
          const dx = e.clientX - s.x, dy = e.clientY - s.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
          press(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'duck');
        }}>
        {gl ? <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" /> : <FlatChase c={c} />}
        <div className="absolute top-0 inset-x-0 p-3 pointer-events-none">
          <div className="flex justify-between text-white text-xs font-black">
            <span>{t('cGap', { m: gap })}</span><span>{t('cLeft', { m: left })}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-sky-300 transition-all" style={{ width: `${c.me.breath * 100}%` }} /></div>
          <p className="text-white/60 text-[10px] mt-0.5">{t('cBreath')}</p>
        </div>
        {flash && <div className="absolute top-1/3 inset-x-0 text-center pointer-events-none"><span className="text-white font-black text-lg drop-shadow">{flash}</span></div>}
        {c.over && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><p className="text-white font-black text-2xl">{c.over === 'caught' ? `🤚 ${t('cCaught')}` : t('cLost')}</p></div>}
      </div>
      <div className="p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] grid grid-cols-5 gap-2">
        <button aria-label={t('cLeftBtn')} onPointerDown={() => press('left')} className={btn}>◀</button>
        <button aria-label={t('cJump')} onPointerDown={() => press('jump')} className={btn}>▲</button>
        <button aria-label={t('cSprint')} onPointerDown={() => press('sprint')} onPointerUp={() => press('walk')} onPointerLeave={() => press('walk')} onPointerCancel={() => press('walk')}
          className={`${btn} ${c.me.sprint ? '!bg-sky-400 !text-black' : ''}`}>⚡<span className="block text-[10px]">{t('cSprint')}</span></button>
        <button aria-label={t('cDuck')} onPointerDown={() => press('duck')} className={btn}>▼</button>
        <button aria-label={t('cRightBtn')} onPointerDown={() => press('right')} className={btn}>▶</button>
      </div>
    </div>
  );
}

function FlatChase({ c }: { c: Chase }) {
  const rows = c.obstacles.filter((o) => o.z > c.me.z - 2 && o.z < c.me.z + 40);
  const y = (z: number) => `${88 - ((z - c.me.z) / 40) * 80}%`;
  const EM: Record<string, string> = { low: '🛒', high: '🚧', block: c.kind === 'boat' ? '⛵' : '🛺', people: '🚶' };
  return (
    <div className="absolute inset-0" style={{ background: c.kind === 'boat' ? '#1e5f80' : '#3a3a3f' }}>
      {[0, 1, 2].map((l) => <div key={l} className="absolute top-0 bottom-0 border-x border-white/5" style={{ left: `${20 + l * 20}%`, width: '20%' }} />)}
      {rows.map((o, i) => <span key={i} className="absolute text-3xl -translate-x-1/2 -translate-y-1/2" style={{ left: `${30 + o.lane * 20}%`, top: y(o.z) }}>{EM[o.kind]}</span>)}
      {c.him.z - c.me.z < 40 && <span className="absolute text-3xl -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + c.him.x * 20}%`, top: y(c.him.z) }}>🏃</span>}
      <span className="absolute text-4xl -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + c.me.x * 20}%`, top: y(c.me.z), transform: `translate(-50%,-50%) scale(${c.me.duck > 0 ? 0.7 : c.me.jump > 0 ? 1.3 : 1})` }}>👮</span>
    </div>
  );
}

// ---------------------------------------------------------------- stake-out

export function StakeoutView({ seed, name, t, onDone }: { seed: number; name: string; t: TFn; onDone: (spotted: boolean) => void }) {
  const plan = useMemo(() => stakeoutPlan(seed), [seed]);
  const [time, setTime] = useState(0);
  const [result, setResult] = useState<null | 'clean' | 'spotted'>(null);
  useEffect(() => {
    if (result) return;
    const id = setInterval(() => setTime((x) => x + 0.1), 100);
    return () => clearInterval(id);
  }, [result]);
  const visible = plan.walkers.filter((w) => time >= w.at && time < w.at + 4.2);
  const himGone = time > (plan.walkers.find((w) => w.him)!.at + 4.2);
  useEffect(() => { if (himGone && !result) { setResult('spotted'); setTimeout(() => onDone(true), 1400); } }, [himGone, result, onDone]);
  const tap = (w: Walker) => { if (result) return; const ok = w.him; setResult(ok ? 'clean' : 'spotted'); setTimeout(() => onDone(!ok), 1400); };
  return (
    <div className="fixed inset-0 z-[80] bg-[#0f1219] flex flex-col p-4">
      <p className="text-white font-black">👀 {t('soTitle')}</p>
      <p className="text-white/75 text-sm mt-1">{t('soLook', { name, top: t(`colour_${plan.top}`), bag: plan.bag ? t('soBag') : t('soNoBag'), cap: plan.cap ? t('soCap') : t('soNoCap') })}</p>
      <div className="relative flex-1 mt-4 rounded-2xl overflow-hidden" style={{ background: 'linear-gradient(180deg,#2a2f3d 0%,#2a2f3d 62%,#4b4b52 62%)' }}>
        <div className="absolute left-1/2 -translate-x-1/2 top-[22%] w-24 h-[40%] bg-[#5b3a1f] border-4 border-[#3b2412] rounded-t-lg" aria-hidden />
        {visible.map((w, i) => {
          const p = (time - w.at) / 4.2;
          return (
            <button key={`${w.at}`} onClick={() => tap(w)} aria-label={t('soPerson', { n: i + 1 })}
              className="absolute -translate-x-1/2" style={{ left: `${50 + (p - 0.15) * 80 * (w.at % 2 ? 1 : -1)}%`, top: '42%' }}>
              <svg width="44" height="80" viewBox="0 0 44 80">
                {w.cap && <rect x="13" y="2" width="18" height="6" rx="2" fill="#111827" />}
                <circle cx="22" cy="12" r="8" fill="#c68642" />
                <rect x="12" y="21" width="20" height="28" rx="4" fill={COLOUR_HEX[w.top]} />
                <rect x="13" y="49" width="7" height="26" fill="#1f2937" /><rect x="24" y="49" width="7" height="26" fill="#1f2937" />
                {w.bag && <rect x="31" y="30" width="9" height="14" rx="2" fill="#7c2d12" />}
              </svg>
            </button>
          );
        })}
        {result && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><p className="text-white font-black text-xl text-center px-6">{result === 'clean' ? t('soClean', { name }) : t('soSpotted')}</p></div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- rescue

export function RescueView({ n, t, onDone, evacuate = false }: { n: number; t: TFn; onDone: () => void; evacuate?: boolean }) {
  const [safe, setSafe] = useState(0);
  return (
    <div className="mt-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3">
      <p className="text-white font-black text-sm">{evacuate ? '📢' : '🤝'} {t(evacuate ? 'evacTitle' : 'rescueTitle')}</p>
      <p className="text-white/75 text-xs mt-1">{t(evacuate ? 'evacLine' : 'rescueLine')}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        {Array.from({ length: n }, (_, i) => (
          <button key={i} disabled={i < safe || i > safe} onClick={() => { const v = safe + 1; setSafe(v); sfx.safe(); if (v >= n) onDone(); }}
            className={`px-3 py-2 rounded-xl text-xs font-bold ${i < safe ? 'bg-emerald-500 text-black' : i === safe ? 'bg-white/15 text-white' : 'bg-white/5 text-white/40'}`}>
            {i < safe ? `✓ ${t('rescueSafe')}` : t(evacuate ? 'evacHelp' : 'rescueHelp', { n: i + 1 })}
          </button>
        ))}
      </div>
    </div>
  );
}
