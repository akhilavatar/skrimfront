/**
 * India Unbound — playing a fight. Full screen: the 3D street corner (or a
 * flat view on phones without 3D), the officer's health, each foe's fight
 * left, and the buttons: Block (hold), Dodge, Strike, Push, and Take down /
 * Cuff when they're possible. Keys: K block (hold), L dodge, J strike,
 * I push, U take down or cuff.
 *
 * Watch for the red "!" over a foe: that's an attack coming. Knives and guns
 * get through a block, so dodge those.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { canCuff, canTakedown, FOES, input, newFight, step, type Fight, type FightEvent, type Input } from '../../lib/unbound/fight/sim';
import { createFight, type FightRenderer } from '../../lib/unbound/fight/render3d';
import { hasWebGL } from './CityView';
import { qualityNow } from '../../lib/unbound/settings';
import type { FoeKind } from '../../lib/unbound/case/types';
import { sfx } from '../../lib/unbound/sound';
import { keepFight } from '../../lib/unbound/fight/record';
import type { FightEvent as FE } from '../../lib/unbound/fight/sim';
import { frameWatch } from '../../lib/unbound/settings';
/** The sound for each fight moment (round 20). */
function playFight(e: FE) {
  if (e.t === 'tell') sfx.tell();
  else if (e.t === 'hit') { if (e.blocked) sfx.block(); sfx.hurt(); }
  else if (e.t === 'blocked' || e.t === 'shielded') sfx.block();
  else if (e.t === 'dodged') sfx.dodge();
  else if (e.t === 'struck' || e.t === 'pushed' || e.t === 'down') sfx.hit();
  else if (e.t === 'cuffed') sfx.cuff();
}

type TFn = (key: string, vars?: Record<string, string | number>) => string;
const FOE_EMOJI: Record<FoeKind, string> = { goon: '🧍', bruiser: '🦍', runner: '🏃', knife: '🔪', armed: '🔫', boss: '👑' };

export function FightView({ foes, seed, district, easy, blood, firstTime, t, onDone, moves = {} }: {
  moves?: { lathi?: boolean; partner?: boolean };
  foes: FoeKind[]; seed: number; district: number; easy: boolean; blood: boolean; firstTime: boolean; t: TFn;
  onDone: (won: boolean, f: Fight) => void;
}) {
  const fightRef = useRef<Fight>(newFight(foes, seed, easy, moves));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendRef = useRef<FightRenderer | null>(null);
  const [gl] = useState(hasWebGL);
  const [ready, setReady] = useState(!firstTime);
  const [, setTick] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const doneRef = useRef(false);
  const queue = useRef<FightEvent[]>([]);

  const cb = useRef({ onDone, t }); cb.current = { onDone, t };
  // the presses and the moments they came, so a clip can replay the fight (round 21)
  const stepsRef = useRef(0);
  const pressesRef = useRef<[number, Input][]>([]);
  const press = useCallback((i: Input) => { pressesRef.current.push([stepsRef.current, i]); queue.current.push(...input(fightRef.current, i)); }, []);

  useEffect(() => {
    if (!gl || !canvasRef.current) return;
    const r = createFight(canvasRef.current, district, { quality: qualityNow(), blood });
    rendRef.current = r;
    r.update(fightRef.current, []);
    const onResize = () => r.resize();
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); r.dispose(); rendRef.current = null; };
  }, [gl, district, blood]);

  useEffect(() => {
    if (!ready) return;
    let raf = 0, prev = performance.now(), acc = 0, uiAcc = 0;
    const DT = 1 / 60;
    const watch = frameWatch(); // cheap phones drop to low quality next time (round 22)
    const loop = (now: number) => {
      const f = fightRef.current;
      let dt = Math.min(0.1, (now - prev) / 1000); prev = now;
      watch(dt);
      if (document.visibilityState !== 'visible') dt = 0;
      acc += dt; uiAcc += dt;
      const ev: FightEvent[] = queue.current.splice(0);
      while (acc >= DT) { ev.push(...step(f, DT)); stepsRef.current++; acc -= DT; }
      rendRef.current?.update(f, ev);
      rendRef.current?.render(dt);
      for (const e of ev) {
        playFight(e);
        if (e.t === 'dodged') setFlash(cb.current.t('fDodged'));
        else if (e.t === 'blocked') setFlash(cb.current.t('fBlocked'));
        else if (e.t === 'disarmed') setFlash(cb.current.t('fDisarmed'));
        else if (e.t === 'down') setFlash(cb.current.t('fDown'));
        else if (e.t === 'cuffed') setFlash(cb.current.t('fCuffed'));
        else if (e.t === 'fled') setFlash(cb.current.t('fFled'));
        else if (e.t === 'partner') setFlash(cb.current.t('fPartnerIn'));
        else if (e.t === 'hit' && e.blocked && f.foes[e.foe].armed) setFlash(cb.current.t('fDodgeThat'));
      }
      if (uiAcc > 0.08 || ev.length) { uiAcc = 0; setTick((x) => x + 1); }
      if (f.over && !doneRef.current) {
        if (f.over === 'won') keepFight({ foes, seed, easy, moves, district, inputs: pressesRef.current.slice(), steps: stepsRef.current });
        doneRef.current = true; setTimeout(() => cb.current.onDone(f.over === 'won', f), 1200); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 900); return () => clearTimeout(id); }, [flash]);

  useEffect(() => {
    if (!ready) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'k') press('block'); else if (k === 'l') press('dodge'); else if (k === 'j') press('strike'); else if (k === 'i') press('push');
      else if (k === 'u') { const f = fightRef.current; press(f.foes.some((x) => canCuff(f, x)) ? 'cuff' : 'takedown'); }
    };
    const up = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'k') press('unblock'); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [ready, press]);

  const f = fightRef.current;
  const tg = f.foes[f.target];
  const takedown = !!tg && canTakedown(f, tg);
  const cuff = f.foes.some((x) => canCuff(f, x));
  const tell = f.foes.find((x) => x.st === 'windup');

  if (!ready) {
    return (
      <div className="fixed inset-0 z-[80] bg-[#0f1219] flex items-center justify-center p-5">
        <div className="max-w-sm w-full rounded-3xl bg-white/5 border border-white/10 p-5">
          <p className="text-white font-black text-lg">🥊 {t('fHowTitle')}</p>
          <ul className="text-white/80 text-sm mt-3 grid gap-2">
            <li>❗ {t('fHow1')}</li><li>🛡️ {t('fHow2')}</li><li>↪️ {t('fHow3')}</li><li>👊 {t('fHow4')}</li><li>🔗 {t('fHow5')}</li>
          </ul>
          <button onClick={() => setReady(true)} className="w-full mt-5 py-3 rounded-2xl bg-red-500 text-white font-black">{t('fReady')}</button>
        </div>
      </div>
    );
  }

  const btn = 'rounded-2xl font-black text-white select-none touch-none active:scale-95 transition-transform';
  return (
    <div className="fixed inset-0 z-[80] bg-[#0f1219] flex flex-col">
      <div className="relative flex-1 min-h-0">
        {gl ? <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" /> : <FlatFight f={f} />}
        <div className="absolute top-0 inset-x-0 p-3 flex flex-col gap-2 pointer-events-none">
          <div className="flex items-center gap-2">
            <span className="text-white text-xs font-black w-16">{t('fYou')}</span>
            <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-emerald-400 transition-all" style={{ width: `${f.off.hp}%` }} /></div>
          </div>
          {f.foes.map((x) => (
            <div key={x.id} className={`flex items-center gap-2 ${x.st === 'cuffed' ? 'opacity-40' : ''}`}>
              <span className="text-white text-xs font-black w-16">{FOE_EMOJI[x.kind]} {t(`foe_${x.kind}`)}</span>
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-red-400" style={{ width: `${Math.min(100, (x.fight * 100) / FOES[x.kind].fight)}%` }} /></div>
              {x.st === 'cuffed' && <span className="text-[10px] text-white/70">🔗</span>}
            </div>
          ))}
        </div>
        {tell && <div className="absolute top-1/3 inset-x-0 text-center pointer-events-none"><span className="inline-block rounded-xl bg-red-600/90 text-white font-black px-3 py-1 text-sm">❗ {tell.armed ? t('fTellDodge') : t('fTell')}</span></div>}
        {flash && <div className="absolute top-[45%] inset-x-0 text-center pointer-events-none"><span className="text-white font-black text-lg drop-shadow">{flash}</span></div>}
        {f.over && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><p className="text-white font-black text-2xl">{f.over === 'won' ? `🔗 ${t('fightWon')}` : t('fLost')}</p></div>}
      </div>
      {(f.moves.lathi || f.moves.partner) && (
        <div className="px-3 grid grid-cols-2 gap-2">
          {f.moves.lathi && <button aria-label={t('fLathi')} onPointerDown={() => press('lathi')} className={`${btn} py-2 bg-stone-600 text-xs`}>🦯 {t('fLathi')}</button>}
          {f.moves.partner && <button aria-label={t('fPartner')} onPointerDown={() => press('partner')} disabled={f.partnerUsed} className={`${btn} py-2 bg-teal-700 text-xs disabled:opacity-30`}>🤝 {t('fPartner')}</button>}
        </div>
      )}
      <div className="p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] grid grid-cols-4 gap-2">
        <button aria-label={t('fBlock')} onPointerDown={() => press('block')} onPointerUp={() => press('unblock')} onPointerLeave={() => press('unblock')} onPointerCancel={() => press('unblock')}
          className={`${btn} py-4 ${f.off.st === 'block' ? 'bg-sky-400 text-black' : 'bg-sky-700'}`}>🛡️<span className="block text-[11px]">{t('fBlock')}</span></button>
        <button aria-label={t('fDodge')} onPointerDown={() => press('dodge')} className={`${btn} py-4 bg-violet-700`}>↪️<span className="block text-[11px]">{t('fDodge')}</span></button>
        <button aria-label={t('fPush')} onPointerDown={() => press('push')} disabled={f.off.pushCd > 0} className={`${btn} py-4 bg-amber-700 disabled:opacity-40`}>✋<span className="block text-[11px]">{t('fPush')}</span></button>
        {cuff
          ? <button aria-label={t('fCuff')} onPointerDown={() => press('cuff')} className={`${btn} py-4 bg-emerald-600 animate-pulse`}>🔗<span className="block text-[11px]">{t('fCuff')}</span></button>
          : takedown
            ? <button aria-label={t('fTakedown')} onPointerDown={() => press('takedown')} className={`${btn} py-4 bg-orange-500 animate-pulse`}>🤼<span className="block text-[11px]">{t('fTakedown')}</span></button>
            : <button aria-label={t('fStrike')} onPointerDown={() => press('strike')} className={`${btn} py-4 bg-red-600`}>👊<span className="block text-[11px]">{t('fStrike')}</span></button>}
      </div>
    </div>
  );
}

/** For phones without 3D: the same fight, flat and side-on. */
function FlatFight({ f }: { f: Fight }) {
  const xs = [f.off.x, ...f.foes.map((x) => x.x)];
  const lo = Math.min(...xs) - 2, hi = Math.max(...xs) + 2;
  const at = (x: number) => `${((x - lo) / Math.max(1, hi - lo)) * 100}%`;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#232a38 0%,#232a38 60%,#3a3a3f 60%)' }}>
      <span className="absolute text-5xl -translate-x-1/2" style={{ left: at(f.off.x), top: f.off.st === 'dodge' ? '56%' : '50%' }} aria-hidden>{f.off.st === 'block' ? '🛡️' : '👮'}</span>
      {f.foes.map((x) => (
        <span key={x.id} className="absolute text-5xl -translate-x-1/2" style={{ left: at(x.x), top: x.st === 'down' || x.st === 'cuffed' ? '62%' : '50%', transform: `translateX(-50%) rotate(${x.st === 'down' || x.st === 'cuffed' ? 90 : 0}deg)` }} aria-hidden>
          {x.st === 'windup' ? '😠' : x.st === 'cuffed' ? '🔗' : FOE_EMOJI[x.kind]}
        </span>
      ))}
    </div>
  );
}
