/**
 * India Unbound — searching a place, and the two clue puzzles.
 * - The scene: spots to look at around the room; some hold a clue, some
 *   nothing. Each look takes a little case time. A spot can hold nothing now
 *   and a clue later, once you know what to look for.
 * - CCTV footage: scrub through 12 frames and mark the one where the person
 *   you're looking for walks past.
 * - Phone records: find the call at the right time to the number ending in
 *   the digits you have.
 */
import { useMemo, useState } from 'react';
import type { CaseDef, Clue, Place } from '../../lib/unbound/case/types';
import type { CaseState } from '../../lib/unbound/case/engine';
import { canFind } from '../../lib/unbound/case/engine';
import { callsPuzzle, cctvPuzzle, COLOUR_HEX, searchSpots, type Frame } from '../../lib/unbound/case/puzzles';

type TFn = (key: string, vars?: Record<string, string | number>) => string;

export function SceneSearch({ def, s, place, t, onLook }: { def: CaseDef; s: CaseState; place: Place; t: TFn; onLook: (clue: Clue | null) => void }) {
  const clues = def.clues.filter((c) => c.place === place.id);
  const spots = useMemo(() => searchSpots(place.kind, clues, def.seed, place.id), [def, place]);
  const [looked, setLooked] = useState<Record<string, string>>({});
  return (
    <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-white/10" style={{ background: 'linear-gradient(180deg,#3b3326 0%,#4a4030 55%,#2a241b 56%,#1d1913 100%)' }}>
      {spots.map((sp) => {
        const cl = sp.clue ? clues.find((c) => c.id === sp.clue)! : null;
        const found = cl ? s.found.includes(cl.id) : false;
        const findable = cl ? canFind(def, s, cl) : false;
        const note = looked[sp.id];
        return (
          <button key={sp.id} onClick={() => {
            if (found) return;
            if (cl && findable) { onLook(cl); return; }
            setLooked((x) => ({ ...x, [sp.id]: cl ? t('nothingYet') : t('nothingHere') }));
            onLook(null);
          }} style={{ left: `${sp.x}%`, top: `${sp.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl px-2 py-1.5 text-[11px] font-bold max-w-[30%] leading-tight ${found ? 'bg-amber-400 text-black' : note ? 'bg-white/10 text-white/50' : 'bg-black/60 text-white border border-dashed border-white/40'}`}>
            {found ? '🔎 ' : '👁️ '}{sp.label}
            {note && !found && <span className="block font-normal text-[10px]">{note}</span>}
          </button>
        );
      })}
    </div>
  );
}

function FramePic({ f, big }: { f: Frame; big?: boolean }) {
  return (
    <svg viewBox="0 0 100 60" className={`w-full ${big ? '' : 'h-full'}`} role="img" aria-label={f.time}>
      <rect width="100" height="60" fill="#1f2937" />
      <rect y="38" width="100" height="22" fill="#374151" />
      <rect x="6" y="8" width="22" height="30" fill="#4b5563" /><rect x="70" y="4" width="26" height="34" fill="#4b5563" />
      {f.people.map((p, i) => (
        <g key={i} transform={`translate(${p.x} 26)`}>
          <circle cx="0" cy="0" r="3" fill="#c68642" />
          <rect x="-3.5" y="3" width="7" height="10" rx="1.5" fill={COLOUR_HEX[p.top]} />
          <rect x="-3" y="13" width="2.5" height="9" fill="#111827" /><rect x="0.5" y="13" width="2.5" height="9" fill="#111827" />
          {p.carry === 'box' && <rect x={p.facing * 3} y="6" width="6" height="5" fill="#a16207" />}
          {p.carry === 'bag' && <rect x={p.facing * 3.5} y="8" width="3" height="6" rx="1" fill="#7c2d12" />}
        </g>
      ))}
      <text x="97" y="57" fontSize="5" fill="#d1d5db" textAnchor="end" fontFamily="monospace">{f.time}</text>
      <circle cx="5" cy="5" r="1.6" fill="#ef4444" />
    </svg>
  );
}

export function CctvPuzzleView({ clue, seed, t, onSolved, onWrong }: { clue: Clue; seed: number; t: TFn; onSolved: () => void; onWrong: () => void }) {
  const p = useMemo(() => cctvPuzzle(clue, seed), [clue, seed]);
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const look = clue.look!;
  return (
    <div>
      <p className="text-white font-black">📹 {t('cctvTitle')}</p>
      <p className="text-white/75 text-sm mt-1">{t('cctvLook', { top: t(`colour_${look.top}`), carry: t(`carry_${look.carry ?? 'none'}`) })}</p>
      <div className="mt-3 rounded-xl overflow-hidden border border-white/10"><FramePic f={p.frames[i]} big /></div>
      <input type="range" min={0} max={p.frames.length - 1} value={i} onChange={(e) => { setI(Number(e.target.value)); setMsg(null); }} className="w-full mt-3" aria-label={t('cctvScrub')} />
      <div className="flex gap-2 mt-2">
        <button onClick={() => setI((x) => Math.max(0, x - 1))} className="px-4 py-2 rounded-xl bg-white/10 text-white font-black">‹</button>
        <button onClick={() => { if (i === p.answer) onSolved(); else { setMsg(t('cctvWrong')); onWrong(); } }} className="flex-1 py-2 rounded-xl bg-amber-400 text-black font-black">{t('cctvMark')}</button>
        <button onClick={() => setI((x) => Math.min(p.frames.length - 1, x + 1))} className="px-4 py-2 rounded-xl bg-white/10 text-white font-black">›</button>
      </div>
      {msg && <p className="text-red-300 text-xs font-bold mt-2">{msg}</p>}
    </div>
  );
}

export function CallsPuzzleView({ clue, seed, t, onSolved, onWrong }: { clue: Clue; seed: number; t: TFn; onSolved: () => void; onWrong: () => void }) {
  const p = useMemo(() => callsPuzzle(clue, seed), [clue, seed]);
  const [msg, setMsg] = useState<string | null>(null);
  const call = clue.call!;
  return (
    <div>
      <p className="text-white font-black">📞 {t('callsTitle')}</p>
      <p className="text-white/75 text-sm mt-1">{t('callsLook', { time: call.time, last: call.last })}</p>
      <div className="mt-3 grid gap-1.5">
        {p.rows.map((r, i) => (
          <button key={i} onClick={() => { if (i === p.answer) onSolved(); else { setMsg(t('callsWrong')); onWrong(); } }}
            className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-left font-mono text-xs text-white/85">
            <span className="w-16">{r.time}</span><span className="flex-1">{r.dir === 'in' ? '↙' : '↗'} {r.number}</span><span className="text-white/50">{r.mins} min</span>
          </button>
        ))}
      </div>
      {msg && <p className="text-red-300 text-xs font-bold mt-2">{msg}</p>}
    </div>
  );
}
