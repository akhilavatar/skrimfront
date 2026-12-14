/**
 * The question on screen: category, timer bar, the question, four answer
 * buttons (A–D) and the lifelines. After the reveal the right answer turns
 * green, a wrong pick red, and little avatars show who picked what.
 */
import { motion, AnimatePresence } from 'motion/react';
import type { Q } from '../../lib/quiz/bank';
import { answerIndex, current, type State } from '../../lib/quiz/engine';

interface Props {
  s: State; q: Q; me: number; avatars: string[]; catLabel: string;
  onPick: (i: number) => void;
  lifelines?: { fifty: boolean; skip: boolean; freeze: boolean };
  used?: { fifty: boolean; skip: boolean; freeze: boolean };
  onLifeline?: (k: 'fifty' | 'skip' | 'freeze') => void;
  waitingFor?: string[];
}

export function QuestionCard({ s, q, me, avatars, catLabel, onPick, lifelines, used, onLifeline, waitingFor }: Props) {
  const aq = current(s);
  if (!aq) return null;
  const reveal = s.phase !== 'ask';
  const ans = answerIndex(s);
  const mine = s.players[me]?.pick ?? -1;
  const left = Math.max(0, s.limit - Math.max(0, s.t));
  const frac = s.phase === 'ask' ? (s.t < 0 ? 1 : left / s.limit) : 0;
  const urgent = s.phase === 'ask' && s.t >= 0 && left <= 5;
  const locked = mine !== -1 && mine !== -2;
  return (
    <div className="w-full mt-3" style={{ maxWidth: 640 }}>
      <div className="flex items-center justify-between mb-1.5 px-1">
        <span className="text-[11px] font-black text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 rounded-full px-2.5 py-0.5">{catLabel} · {'●'.repeat(aq.d)}{'○'.repeat(3 - aq.d)}</span>
        <span className={`text-sm font-black tabular-nums ${urgent ? 'text-red-400 animate-pulse' : 'text-white/80'}`}>{s.phase === 'ask' ? (s.t < 0 ? 'Get ready…' : `⏱ ${Math.ceil(left)}s`) : ''}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden mb-3">
        <div className={`h-full rounded-full ${urgent ? 'bg-red-400' : 'bg-gradient-to-r from-fuchsia-400 to-violet-400'}`} style={{ width: `${frac * 100}%`, transition: 'width 0.12s linear' }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={`${aq.id}-${s.qi}`} initial={{ opacity: 0, y: 14, rotateX: -20 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}
          className="rounded-3xl bg-gradient-to-b from-[#1d1240] to-[#130b2a] border border-white/10 p-4 shadow-xl">
          <p className="text-white font-black text-[17px] leading-snug text-center mb-4 min-h-[44px]">{q.q}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {aq.order.map((bi, i) => {
              const hidden = s.hidden.includes(i) && !reveal;
              const isAns = reveal && i === ans;
              const isMineWrong = reveal && i === mine && i !== ans;
              const pickers = reveal ? s.players.map((p, k) => (p.pick === i ? k : -1)).filter((k) => k >= 0 && k !== me) : [];
              return (
                <motion.button key={i} disabled={reveal || hidden || locked || s.t < 0} onClick={() => onPick(i)}
                  animate={isAns ? { scale: [1, 1.05, 1] } : isMineWrong ? { x: [0, -6, 6, -3, 3, 0] } : { scale: 1 }}
                  transition={{ duration: 0.45 }}
                  className={`relative min-h-[52px] rounded-2xl border px-3 py-2.5 text-left flex items-center gap-2.5 transition-colors
                    ${hidden ? 'opacity-0 pointer-events-none' : ''}
                    ${isAns ? 'bg-emerald-500/30 border-emerald-300 text-white' : isMineWrong ? 'bg-red-500/30 border-red-400 text-white' : i === mine ? 'bg-violet-500/35 border-violet-200 text-white' : reveal ? 'bg-white/[0.03] border-white/10 text-white/45' : 'bg-white/[0.06] border-white/15 text-white active:scale-[0.98] hover:bg-white/10'}`}>
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${isAns ? 'bg-emerald-400 text-black' : isMineWrong ? 'bg-red-400 text-black' : 'bg-white/10'}`}>{'ABCD'[i]}</span>
                  <span className="text-[14px] font-bold leading-tight flex-1">{q.a[bi]}</span>
                  {pickers.length > 0 && <span className="text-base leading-none shrink-0">{pickers.map((k) => avatars[k] ?? '🙂').join('')}</span>}
                </motion.button>
              );
            })}
          </div>
          {s.phase === 'ask' && locked && <p className="text-center text-violet-200 text-xs font-bold mt-3">🔒 Locked in{waitingFor?.length ? ` — waiting for ${waitingFor.join(', ')}` : ''}</p>}
          {s.phase === 'ask' && mine === -1 && waitingFor && waitingFor.length > 0 && <p className="text-center text-white/40 text-[11px] mt-2">Still answering: {waitingFor.join(', ')}</p>}
        </motion.div>
      </AnimatePresence>
      {lifelines && used && onLifeline && (lifelines.fifty || lifelines.skip || lifelines.freeze) && (
        <div className="flex justify-center gap-2 mt-3">
          {lifelines.fifty && <LifeBtn icon="✂️" label="50:50" used={used.fifty} disabled={reveal || locked || s.t < 0} onClick={() => onLifeline('fifty')} />}
          {lifelines.skip && <LifeBtn icon="⏭️" label="Skip" used={used.skip} disabled={reveal || locked} onClick={() => onLifeline('skip')} />}
          {lifelines.freeze && <LifeBtn icon="⏸️" label="+10s" used={used.freeze} disabled={reveal || locked || s.t < 0} onClick={() => onLifeline('freeze')} />}
        </div>
      )}
    </div>
  );
}

function LifeBtn({ icon, label, used, disabled, onClick }: { icon: string; label: string; used: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={used || disabled}
      className={`px-3.5 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 transition ${used ? 'bg-white/[0.02] border-white/5 text-white/25 line-through' : 'bg-amber-400/15 border-amber-300/40 text-amber-200 disabled:opacity-40 active:scale-95'}`}>
      <span>{icon}</span>{label}
    </button>
  );
}
