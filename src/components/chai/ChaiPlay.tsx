/**
 * Chai Tapri Tycoon — one rush hour: the 3D tapri, and over it the orders of
 * the three customers at the counter (tap one to serve), your stoves (tap ✕
 * to throw a drink away), the snack tray, the sugar switch, and a button for
 * every drink and snack on the menu. Keys: 1 to 8 start a drink, F switches
 * sugar, Q W E serve, A S D G H J add a snack, Space clears the tray. The
 * rules step 60 times a second (lib/chai/sim.ts) and every tap is recorded
 * with its frame, so the same rush can be replayed.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { brewOf, COUNTER, DRINKS, DT, PERFECT, SNACKS, initState, result as resultOf, step, type ChaiLevel, type ChaiState } from '../../lib/chai/sim';
import { toArcade } from '../../lib/chai/results';
import type { Renderer } from '../../lib/chai/render3d';
import { ChaiSound } from '../../lib/chai/sound';
import { addTakings, openChain, type Chain } from '../../lib/chai/chain';
import { looksOf } from '../../lib/chai/looks';

const DRINK_EMOJI = ['🥛', '☕', '🫚', '🌿', '☕', '🍋', '🌱', '🍵'];
const SNACK_EMOJI = ['', '🍞', '🥟', '🍔', '🍪', '🧆', '🥐'];
const SNACK_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyG', 'KeyH', 'KeyJ'];

export function ChaiPlay({ level, running, settings, quality, soundOn, t, onEnd }: PlayProps<ChaiLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<ChaiState>(initState(level));
  const record = useRef<Input[]>([]);
  const queue = useRef<string[]>([]);
  const [sugar, setSugar] = useState(true);
  const sugarRef = useRef(true);
  const [, setTick] = useState(0);
  const ended = useRef(false);
  const soundRef = useRef<ChaiSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new ChaiSound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); }, [soundOn]);
  // little words that float up over a customer: "Perfect!", "+₹25"
  const [pops, setPops] = useState<{ id: number; n: number; text: string; good: boolean }[]>([]);
  const popId = useRef(0);
  const pop = (n: number, text: string, good: boolean) => {
    const id = ++popId.current;
    setPops((p) => [...p.slice(-5), { id, n, text, good }]);
    window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1100);
  };
  const [glow, setGlow] = useState(0);
  // your chain: what your stalls took while you were away (only for your own rush hours, not daily or group ones)
  const own = level.id > 0;
  const [chain, setChain] = useState<{ chain: Chain; away: number } | null>(null);
  useEffect(() => { if (own) setChain(openChain(level.part, settings.picks.helper === 'helper')); }, [own, level.part, settings.picks.helper]);

  useEffect(() => {
    let alive = true;
    void import('../../lib/chai/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality, ...looksOf(settings.picks) });
      rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, quality, settings.picks]);

  const tap = (c: string) => { if (running && !stRef.current.done) queue.current.push(c); };
  const flipSugar = () => { sugarRef.current = !sugarRef.current; setSugar(sugarRef.current); };

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, endAt = 0;
    const t0 = last;
    const loop = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      const s = stRef.current;
      while (acc >= DT && !s.done) {
        const codes = queue.current.splice(0);
        for (const c of codes) record.current.push({ f: s.f, c });
        const before = s.next, earned = s.earned;
        if (codes.some((c) => c[0] === 'd')) sound().light();
        step(level, s, codes);
        if (s.next > before) sound().bell();
        for (const e of s.ev) {
          if (e.kind === 'ready') sound().ready();
          else if (e.kind === 'miss') { sound().miss(); pop(e.n, t('notReadyYet'), false); }
          else if (e.kind === 'serve' || e.kind === 'perfect') {
            const ok = e.kind === 'perfect';
            sound().pour(); sound().clink(); if (ok) { sound().perfect(); if (!light) setGlow(performance.now()); }
            rendererRef.current?.pour(e.n, ok);
            pop(e.n, ok ? `${t('perfectTag')} +₹${s.earned - earned}` : `+₹${s.earned - earned}`, true);
          }
        }
        acc -= DT;
      }
      const secs = (now - t0) / 1000;
      if (!light || (frame++ & 1) === 0 || s.done) { rendererRef.current?.render(s, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (s.done) {
        if (!endAt) { endAt = secs; const r = resultOf(level, s); sound().done(r.won); }
        if (secs - endAt < 1.2) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; if (own) addTakings(s.earned); onEnd(toArcade(t, level, resultOf(level, s)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const down = (e: KeyboardEvent) => {
      const d = /^Digit([1-8])$/.exec(e.code);
      if (d) { const k = +d[1] - 1; if (level.menu.includes(k)) tap(`d${k}${sugarRef.current ? 1 : 0}`); return; }
      if (e.code === 'KeyF') { flipSugar(); return; }
      const sv = ['KeyQ', 'KeyW', 'KeyE'].indexOf(e.code);
      if (sv >= 0) { tap(`c${sv}`); return; }
      const sn = SNACK_KEYS.indexOf(e.code);
      if (sn >= 0 && level.snacks[sn]) { tap(`s${level.snacks[sn]}`); return; }
      if (e.code === 'Space') { e.preventDefault(); tap('y'); }
    };
    window.addEventListener('keydown', down);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const st = stRef.current;
  const counter = st.line.slice(0, COUNTER);
  const behind = Math.max(0, st.line.length - COUNTER);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {!running && chain && (
        <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4.4rem)] rounded-2xl bg-black/65 text-white px-3 py-2 text-xs pointer-events-none">
          <p className="font-black text-amber-300 text-sm">☕ {t('chainTitle')}</p>
          <p>{t('chainLine', { n: chain.chain.stalls, m: chain.chain.taken })}</p>
          {chain.away > 0 && <p className="text-emerald-300 font-bold">{t('awayLine', { n: chain.away })}</p>}
          {settings.picks.helper === 'helper' && <p className="text-white/80">{t('helperLine')}</p>}
          <p className="text-white/60 mt-1">{t('upgradesHint')}</p>
        </div>
      )}
      {running && (
        <>
          {/* the orders at the counter: tap one to serve */}
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.4rem)] px-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((n) => {
              const g = counter[n];
              if (!g) return <div key={n} />;
              const c = level.customers[g.i], o = c.order;
              const left = Math.max(0, 1 - g.waited / (c.patience * 2));
              return (
                <button key={g.i} onClick={() => tap(`c${n}`)} className="rounded-2xl bg-white/95 text-stone-900 px-2 py-1.5 text-left shadow-lg active:scale-95">
                  <p className="text-[13px] font-black leading-tight">{DRINK_EMOJI[o.drink]} {t(`d_${DRINKS[o.drink].id}`)}</p>
                  {!o.sugar && <p className="text-[11px] font-bold text-sky-700">{t('noSugar')}</p>}
                  {o.snack > 0 && <p className="text-[11px] font-semibold">+ {SNACK_EMOJI[o.snack]} {t(`sn_${SNACKS[o.snack]}`)}</p>}
                  <div className="h-1.5 rounded-full bg-stone-200 mt-1"><div className={`h-1.5 rounded-full ${left > 0.5 ? 'bg-emerald-500' : left > 0.25 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${left * 100}%` }} /></div>
                </button>
              );
            })}
          </div>
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+3rem)] px-2 grid grid-cols-3 gap-2 pointer-events-none">
            {[0, 1, 2].map((n) => (
              <div key={n} className="relative h-6">
                {pops.filter((p) => p.n === n).map((p) => <p key={p.id} className={`absolute inset-x-0 text-center text-sm font-black drop-shadow ${p.good ? 'text-emerald-300' : 'text-red-200'}`} style={{ animation: 'chaiPop 1.1s ease-out forwards' }}>{p.text}</p>)}
              </div>
            ))}
          </div>
          <style>{'@keyframes chaiPop{0%{opacity:0;transform:translateY(8px) scale(.8)}20%{opacity:1;transform:translateY(0) scale(1.1)}100%{opacity:0;transform:translateY(-18px) scale(1)}}@keyframes chaiGlow{0%{opacity:.5}100%{opacity:0}}'}</style>
          {glow > 0 && <div key={glow} className="absolute inset-0 pointer-events-none bg-gradient-to-b from-amber-200/40 to-transparent" style={{ animation: 'chaiGlow 0.6s ease-out forwards' }} />}
          {behind > 0 && <p className="absolute top-[calc(env(safe-area-inset-top)+9.2rem)] inset-x-0 text-center text-white/90 text-xs font-bold drop-shadow">{t('waiting', { n: behind })}</p>}

          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] px-2 flex flex-col gap-2">
            {/* the stoves */}
            <div className="flex gap-1.5 justify-center">
              {st.stoves.map((s, j) => {
                if (!s) return <div key={j} className="w-24 h-14 rounded-xl border-2 border-dashed border-white/30" />;
                const brew = brewOf(level, s.drink), ready = s.t >= brew, perfect = ready && s.t < brew + PERFECT;
                return (
                  <div key={j} className={`w-24 h-14 rounded-xl px-1.5 py-1 relative ${perfect ? 'bg-emerald-500 text-black' : ready ? 'bg-amber-400 text-black' : 'bg-black/60 text-white'}`}>
                    <p className="text-[11px] font-black leading-tight truncate">{DRINK_EMOJI[s.drink]} {t(`d_${DRINKS[s.drink].id}`)}</p>
                    <p className="text-[10px]">{s.sugar ? '' : t('noSugar')}</p>
                    <p className="text-[10px] font-bold">{perfect ? t('perfectTag') : ready ? t('strongTag') : t('brewing')}</p>
                    {!ready && <div className="absolute left-1 right-1 bottom-1 h-1 rounded bg-white/20"><div className="h-1 rounded bg-orange-400" style={{ width: `${(s.t / brew) * 100}%` }} /></div>}
                    <button onClick={() => tap(`x${j}`)} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-stone-800 text-white text-xs border border-white/40">✕</button>
                  </div>
                );
              })}
            </div>
            {/* sugar, the tray and snacks */}
            <div className="flex gap-1.5 items-center justify-center flex-wrap">
              <button onClick={flipSugar} className={`h-10 px-3 rounded-xl font-black text-xs border-2 ${sugar ? 'bg-white text-black border-white' : 'bg-sky-500 text-white border-sky-200'}`}>{sugar ? t('sugarOn') : t('sugarOff')}</button>
              {level.snacks.map((k) => (
                <button key={k} onClick={() => tap(`s${k}`)} className="h-10 px-2.5 rounded-xl bg-amber-100 text-stone-900 text-xs font-bold active:scale-95">{SNACK_EMOJI[k]} {t(`sn_${SNACKS[k]}`)}</button>
              ))}
              {level.snacks.length > 0 && (
                <button onClick={() => tap('y')} className="h-10 px-2.5 rounded-xl bg-black/60 text-white text-xs font-bold border border-white/30">{t('tray')}: {st.tray.map((k) => SNACK_EMOJI[k]).join(' ') || '·'} ✕</button>
              )}
            </div>
            {/* the drinks */}
            <div className="flex gap-1.5 justify-center flex-wrap">
              {level.menu.map((k) => (
                <button key={k} onClick={() => tap(`d${k}${sugar ? 1 : 0}`)} className="h-14 min-w-[4.6rem] px-2 rounded-2xl bg-orange-500 text-white font-black text-xs border-2 border-orange-200 active:scale-95 leading-tight">
                  <span className="text-lg block">{DRINK_EMOJI[k]}</span>{t(`d_${DRINKS[k].id}`)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
