/**
 * Dharmakshetra — a riddle level: Yudhishthira answers the Yaksha at the
 * lake. One question at a time, four answers each (shuffled the same way
 * every time), and a line on why after each answer. Enough right answers
 * wins the level and brings his brothers back.
 */
import { useEffect, useMemo, useState } from 'react';
import type { LevelDef } from '../../lib/dharma/engine';

export interface RiddleResult { stars: number; score: number; won: boolean; right: number }

type Riddle = NonNullable<LevelDef['riddle']>;

/** The same order every time, so a shared link means the same card. */
function shuffled<T>(a: T[], seed: number): T[] {
  const out = a.slice();
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function riddleResult(r: Riddle, right: number): RiddleResult {
  const n = r.questions.length;
  const won = right >= r.need;
  const stars = !won ? 0 : right >= n ? 3 : right >= Math.ceil((r.need + n) / 2) ? 2 : 1;
  return { stars, score: Math.round((right / n) * 3000), won, right };
}

export function RiddleCard({ riddle, running, onDone, t }: { riddle: Riddle; running: boolean; onDone: (r: RiddleResult) => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  const [at, setAt] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { if (running) { setAt(0); setRight(0); setPicked(null); } }, [running, riddle]);
  const q = riddle.questions[at];
  const answers = useMemo(() => (q ? shuffled(q.a, at * 7919 + q.q.length) : []), [q, at]);
  if (!running || !q) return null;
  const correct = q.a[0];
  const next = () => {
    const r = right;
    setPicked(null);
    if (at + 1 >= riddle.questions.length) onDone(riddleResult(riddle, r));
    else setAt(at + 1);
  };
  return (
    <div className="absolute inset-0 z-[5] flex items-center justify-center p-4 bg-gradient-to-b from-emerald-950/90 to-slate-950/95">
      <div className="w-full max-w-sm rounded-3xl bg-black/50 border border-amber-300/30 p-5 text-white">
        <p className="text-amber-300 text-xs font-bold">{t('riddle_progress', { n: at + 1, of: riddle.questions.length })} · {t('riddle_need', { n: riddle.need })}</p>
        <p className="mt-2 text-lg font-black leading-snug">{q.q}</p>
        <div className="mt-4 flex flex-col gap-2">
          {answers.map((a) => {
            const shown = picked !== null;
            const tone = !shown ? 'bg-white/10' : a === correct ? 'bg-emerald-600' : a === picked ? 'bg-red-700' : 'bg-white/5 text-white/50';
            return (
              <button key={a} disabled={shown} onClick={() => { setPicked(a); if (a === correct) setRight((n) => n + 1); }}
                className={`w-full text-left px-4 py-3 rounded-2xl text-sm font-bold ${tone}`}>{a}</button>
            );
          })}
        </div>
        {picked !== null && (
          <>
            <p className="mt-3 text-sm text-white/85">{picked === correct ? t('riddle_right') : t('riddle_wrong')} {q.why}</p>
            <button onClick={next} className="w-full mt-3 py-2.5 rounded-2xl bg-amber-300 text-black font-black text-sm">{t('riddle_next')}</button>
          </>
        )}
      </div>
    </div>
  );
}
