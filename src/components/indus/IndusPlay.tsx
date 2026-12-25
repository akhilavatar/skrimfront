/**
 * Indus Seal Decoder — one puzzle: the brick city turning slowly in 3D
 * behind, and over it the clay board. Tap a tag, then a seal to stamp it.
 * Balance signs sit between two tags and point to the lighter one; trade
 * routes are arrows whose seals rise in weight. Tags that break the traders'
 * rule (the same seal twice in a row or column) turn red. Keys: arrows move,
 * 1 to 6 stamp, 0 or Backspace clears, H hint, U undo. Every move is
 * recorded with its frame, so the same solve can be replayed.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlayProps } from '../../lib/arcade/spec';
import type { Input } from '../../lib/arcade/inputs';
import { DT, FPS, clashes, initState, result as resultOf, step, type IndusLevel, type IndusState } from '../../lib/indus/sim';
import { toArcade } from '../../lib/indus/results';
import type { Renderer } from '../../lib/indus/render3d';
import { SealGlyph } from './SealGlyph';
import { IndusSound } from '../../lib/indus/sound';
import { markNoteSeen, noteAt, noteSeen, visible, type Note } from '../../lib/indus/notes';
import { loadNoteGate } from '../../lib/indus/notesApi';
import { PLACE_SIZE } from '../../lib/indus/maker';

export function IndusPlay({ level, running, quality, soundOn, t, onEnd }: PlayProps<IndusLevel>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<IndusState>(initState(level));
  const record = useRef<Input[]>([]);
  const queue = useRef<string[]>([]);
  const [sel, setSel] = useState(() => Math.max(0, level.givens.findIndex((v) => !v)));
  const selRef = useRef(sel); selRef.current = sel;
  const [, setTick] = useState(0);
  const ended = useRef(false);
  const n = level.n;
  const soundRef = useRef<IndusSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new IndusSound(soundOn); return soundRef.current; };
  useEffect(() => () => { soundRef.current?.dispose(); }, []);
  useEffect(() => { soundRef.current?.setOn(soundOn); }, [soundOn]);
  // the tag that was just stamped turns over like a seal pressed into clay
  const [turn, setTurn] = useState<{ cell: number; at: number; hint: boolean } | null>(null);
  // notes: small seals you mark in a tag while you think (only on this phone, never sent)
  const [notesOn, setNotesOn] = useState(false);
  // a city note for this puzzle, if there is one, shown before you start (only once an expert has checked it, or marked as a draft on test servers)
  const [note, setNote] = useState<{ n: Note; draft: boolean } | null>(null);
  const [fiction, setFiction] = useState(false);
  useEffect(() => {
    if (level.id <= 0) return;
    const world = Math.ceil(level.id / PLACE_SIZE), local = level.id - (world - 1) * PLACE_SIZE;
    // the first puzzle of each city starts with the "made up for this game" card
    if (local === 1) { try { setFiction(!localStorage.getItem(`indus_fiction_${world}`)); } catch { setFiction(true); } }
    const x = noteAt(world, local);
    if (!x || noteSeen(x.id)) return;
    let alive = true;
    void loadNoteGate().then((g) => { if (!alive) return; const v = visible(x.id, g); if (v.show) setNote({ n: x, draft: v.draft }); });
    return () => { alive = false; };
  }, [level.id]);
  useEffect(() => {
    if (!running) return;
    if (note) markNoteSeen(note.n.id);
    if (fiction) { try { localStorage.setItem(`indus_fiction_${Math.ceil(level.id / PLACE_SIZE)}`, '1'); } catch { /* ignore */ } }
  }, [running, note, fiction, level.id]);
  const notesRef = useRef<number[]>(new Array(level.n * level.n).fill(0));
  const [, setNotesTick] = useState(0);
  const toggleNote = (v: number) => { const i = selRef.current; if (stRef.current.grid[i]) return; notesRef.current[i] ^= 1 << v; setNotesTick((x) => x + 1); };

  useEffect(() => {
    let alive = true;
    void import('../../lib/indus/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, level, { quality });
      rendererRef.current.render(0, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [level, quality]);

  const send = (c: string) => { if (running && !stRef.current.done) queue.current.push(c); };
  const stamp = (v: number) => { const i = selRef.current; send(`p${Math.floor(i / n)}${i % n}${v}`); };
  const press = (v: number) => (notesOn && v > 0 ? toggleNote(v) : stamp(v));

  useEffect(() => {
    if (!running) return;
    const light = quality === 'low';
    let raf = 0, last = performance.now(), acc = 0, frame = 0, endAt = 0;
    const t0 = last;
    const loop = (now: number) => {
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      const s = stRef.current;
      let moved = false;
      while (acc >= DT && !s.done) {
        const codes = queue.current.splice(0);
        for (const c of codes) record.current.push({ f: s.f, c });
        step(level, s, codes);
        if (codes.length) moved = true;
        if (s.ev) {
          const e = s.ev;
          if (e.hint) sound().hint(); else if (e.v === 0) sound().clear(); else { sound().stamp(); if (clashes(level, s.grid).has(e.cell)) sound().clash(); }
          if (e.v) { notesRef.current[e.cell] = 0; setTurn({ cell: e.cell, at: performance.now(), hint: e.hint }); }
        }
        if (s.solved) sound().solved();
        acc -= DT;
      }
      const secs = (now - t0) / 1000;
      if ((frame++ & (light ? 7 : 1)) === 0) rendererRef.current?.render(secs, s.solved ? 1 : 0);
      if (moved || (frame & 15) === 0 || s.done) setTick((x) => (x + 1) % 1_000_000);
      if (s.done) {
        if (!endAt) endAt = secs;
        if (secs - endAt < 1.4) { raf = requestAnimationFrame(loop); return; }
        if (!ended.current) { ended.current = true; onEnd(toArcade(t, level, resultOf(level, s)), record.current); }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const down = (e: KeyboardEvent) => {
      const i = selRef.current, r = Math.floor(i / n), c = i % n;
      const mv: Record<string, number> = { ArrowUp: r > 0 ? i - n : i, ArrowDown: r < n - 1 ? i + n : i, ArrowLeft: c > 0 ? i - 1 : i, ArrowRight: c < n - 1 ? i + 1 : i };
      if (e.code in mv) { e.preventDefault(); setSel(mv[e.code]); return; }
      const d = /^(Digit|Numpad)([0-6])$/.exec(e.code);
      if (d && +d[2] <= n) { pressRef.current(+d[2]); return; }
      if (e.code === 'KeyN') { setNotesOn((x) => !x); return; }
      if (e.code === 'Backspace' || e.code === 'Delete') { stamp(0); return; }
      if (e.code === 'KeyH') { send('h'); return; }
      if (e.code === 'KeyU' || (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey))) { send('u'); }
    };
    window.addEventListener('keydown', down);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, level]);

  const pressRef = useRef(press); pressRef.current = press;
  const st = stRef.current;
  const bad = clashes(level, st.grid);
  const cell = Math.floor(Math.min(typeof window !== 'undefined' ? window.innerWidth - 32 : 340, 380) / n);
  const W = cell * n;
  const centre = (i: number) => [(i % n) * cell + cell / 2, Math.floor(i / n) * cell + cell / 2];
  const signs = useMemo(() => level.clues.flatMap((c) => (c.kind === 'gt' ? [c] : [])), [level]);
  const routes = useMemo(() => level.clues.flatMap((c) => (c.kind === 'route' ? [c] : [])), [level]);
  const secs = Math.floor(st.f / FPS);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <style>{'@keyframes indusTurn{0%{transform:rotateY(180deg) scale(1.3)}60%{transform:rotateY(-10deg) scale(.95)}100%{transform:rotateY(0) scale(1)}}@keyframes indusGold{0%{transform:scale(1)}50%{transform:scale(1.12);box-shadow:0 0 18px #facc15}100%{transform:scale(1)}}'}</style>
      {!running && (fiction || note) && (
        <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+4.4rem)] z-30 flex flex-col gap-2 pointer-events-none">
          {fiction && <div className="rounded-2xl bg-black/75 text-amber-100 px-3 py-2 text-xs"><p className="font-black">{t('fictionTitle')}</p><p>{t('madeUp')}</p></div>}
          {note && (
            <div className="rounded-2xl bg-[#fef3c7] text-stone-900 px-3 py-2 text-xs shadow-xl">
              <p className="font-black text-sm">{note.n.kind === 'history' ? '📜 ' : '🏺 '}{note.n.title}{note.draft && <span className="ml-2 text-[10px] font-bold text-red-700">{t('draft')}</span>}</p>
              <p className="mt-0.5 leading-snug">{note.n.text}</p>
              {note.n.kind === 'story' && <p className="mt-1 text-[10px] text-stone-600">{t('storyFiction')}</p>}
            </div>
          )}
        </div>
      )}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 pt-16 pb-4">
        <p className="text-white text-xs font-bold drop-shadow">{t('timeLeft', { s: secs, p: level.par })}</p>
        <div className="relative rounded-2xl p-2 bg-[#7c2d12]/85 shadow-2xl" style={{ width: W + 16, height: W + 16 }}>
          <div className="relative" style={{ width: W, height: W }}>
            {/* trade routes under the tags */}
            <svg className="absolute inset-0 pointer-events-none" width={W} height={W}>
              <defs><marker id="indusArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#facc15" /></marker></defs>
              {routes.map((r, k) => <polyline key={k} points={r.cells.map((i) => centre(i).join(',')).join(' ')} fill="none" stroke="#facc15" strokeWidth={cell * 0.16} strokeOpacity={0.55} strokeLinecap="round" strokeLinejoin="round" markerEnd="url(#indusArrow)" />)}
            </svg>
            {st.grid.map((v, i) => {
              const given = level.givens[i] > 0, locked = st.locked[i];
              const turning = turn && turn.cell === i ? turn : null;
              const notes = notesRef.current[i];
              // when solved, the seals light up gold in a wave from the top left
              const wave = st.solved && quality !== 'low' ? { animation: `indusGold 0.6s ${((i % n) + Math.floor(i / n)) * 0.07}s both` } : undefined;
              return (
                <button key={i} onClick={() => setSel(i)} className={`absolute rounded-lg flex items-center justify-center ${i === sel ? 'ring-4 ring-amber-300 z-10' : ''} ${bad.has(i) ? 'bg-red-500/70' : given ? 'bg-[#a16207]' : locked ? 'bg-amber-200/70' : 'bg-[#e7c9a0]'}`}
                  style={{ left: (i % n) * cell + 2, top: Math.floor(i / n) * cell + 2, width: cell - 4, height: cell - 4, perspective: 300, ...wave }}>
                  {v > 0 && (
                    <span key={turning ? turning.at : 'still'} style={turning ? { animation: 'indusTurn 0.45s ease-out', display: 'inline-block' } : undefined}>
                      <SealGlyph id={level.seals[v - 1]} size={cell - 14} tone={st.solved ? 'gold' : given ? 'dark' : turning?.hint ? 'gold' : 'clay'} />
                    </span>
                  )}
                  {v === 0 && notes > 0 && (
                    <span className="grid grid-cols-3 gap-0.5 p-1">{level.seals.map((sid, k) => (notes & (1 << (k + 1)) ? <SealGlyph key={k} id={sid} size={Math.max(10, cell / 4)} dim /> : <span key={k} style={{ width: Math.max(10, cell / 4) }} />))}</span>
                  )}
                </button>
              );
            })}
            {/* balance signs: the point faces the lighter tag */}
            {signs.map((g, k) => {
              const [ax, ay] = centre(g.a), [bx, by] = centre(g.b);
              const mx = (ax + bx) / 2, my = (ay + by) / 2;
              const ch = bx > ax ? '›' : bx < ax ? '‹' : by > ay ? '⌄' : '⌃';
              return <span key={k} className="absolute z-20 pointer-events-none text-amber-100 font-black text-lg leading-none bg-[#7c2d12] rounded-full w-5 h-5 flex items-center justify-center" style={{ left: mx - 10, top: my - 10 }}>{ch}</span>;
            })}
          </div>
        </div>
        {/* the seals to stamp, with their weights */}
        <div className="flex gap-1.5 flex-wrap justify-center">
          {level.seals.map((sid, k) => (
            <button key={k} onClick={() => press(k + 1)} className={`rounded-xl p-1 flex flex-col items-center active:scale-95 ${notesOn ? 'bg-sky-900/70 ring-2 ring-sky-300' : 'bg-black/40'}`}>
              <SealGlyph id={sid} size={44} />
              <span className="text-amber-200 text-[10px] leading-none mt-0.5">{'•'.repeat(k + 1)}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button onClick={() => stamp(0)} className="h-10 px-4 rounded-xl bg-white/15 text-white text-sm font-bold border border-white/30">{t('clear')}</button>
          <button onClick={() => send('u')} className="h-10 px-4 rounded-xl bg-white/15 text-white text-sm font-bold border border-white/30">↶ {t('undo')}</button>
          <button onClick={() => setNotesOn((x) => !x)} className={`h-10 px-4 rounded-xl text-sm font-bold border ${notesOn ? 'bg-sky-400 text-black border-sky-200' : 'bg-white/15 text-white border-white/30'}`}>✎ {t('notes')}</button>
          <button onClick={() => send('h')} className="h-10 px-4 rounded-xl bg-amber-400 text-black text-sm font-black">💡 {t('hint')}</button>
        </div>
      </div>
    </div>
  );
}
