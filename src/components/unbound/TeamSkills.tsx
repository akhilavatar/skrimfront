/**
 * India Unbound — the team's short tasks on screen, and the team strip.
 * - Forensic officer: match the lifted print to a card.
 * - Cyber expert: pick the number that fits all three tower pings.
 * - Social worker: pick the kind thing to say to a scared witness.
 */
import { createContext, useMemo, useState, type ReactElement } from 'react';
import type { Clue, Tool, Witness } from '../../lib/unbound/case/types';
import { calmTask, printTask, traceTask, type PrintCard } from '../../lib/unbound/case/skills';
import { MEMBERS, levelOf, memberOf } from '../../lib/unbound/team';

type TFn = (key: string, vars?: Record<string, string | number>) => string;

/** Who's on the team for the open case. */
export const TeamCtx = createContext<Tool[]>([]);

export function TeamStrip({ team, caseNo, t }: { team: Tool[]; caseNo: number; t: TFn }) {
  if (!team.length) return null;
  return (
    <div className="flex gap-1.5">
      {MEMBERS.filter((m) => team.includes(m.tool)).map((m) => (
        <span key={m.tool} title={`${m.name} · ${m.role}`} className="text-[10px] font-black rounded-full px-2 py-0.5 text-white" style={{ background: m.colour }}>
          {m.emoji} {t('lvl', { n: levelOf(m.tool, caseNo) })}
        </span>
      ))}
    </div>
  );
}

function PrintPic({ c, what }: { c: PrintCard; what: 'finger' | 'shoe' | 'tyre' }) {
  const lines: ReactElement[] = [];
  const W = what === 'finger' ? 60 : 40, H = what === 'finger' ? 72 : 90;
  for (let i = 0; i < 9; i++) {
    const k = i * 7 + 6;
    if (c.pattern === 'loop') lines.push(<path key={i} d={`M ${10 + i * 2} ${H - 6} Q ${W / 2} ${k - 6} ${W - 10 - i * 2} ${H - 6}`} />);
    else if (c.pattern === 'whorl') lines.push(<ellipse key={i} cx={W / 2} cy={H / 2} rx={4 + i * 3} ry={5 + i * 3.4} />);
    else if (c.pattern === 'arch') lines.push(<path key={i} d={`M 6 ${k + 18} Q ${W / 2} ${k - 2} ${W - 6} ${k + 18}`} />);
    else if (c.pattern === 'zigzag') lines.push(<path key={i} d={`M 6 ${k + 4} l 7 -5 l 7 5 l 7 -5 l 7 5`} />);
    else if (c.pattern === 'blocks') lines.push(<rect key={i} x={i % 2 ? 8 : 20} y={k} width="12" height="5" />);
    else lines.push(<path key={i} d={`M 6 ${k + 4} q 7 -6 14 0 t 14 0`} />);
  }
  const mark = (n: number, j: number) => <circle key={`m${j}`} cx={((n * 13 + j * 29) % (W - 16)) + 8} cy={((n * 17 + j * 23) % (H - 16)) + 8} r="3" fill="#dc2626" stroke="none" />;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24" fill="none" stroke="#1f2937" strokeWidth="1.3">
      <rect x="1" y="1" width={W - 2} height={H - 2} rx={what === 'finger' ? 26 : 10} fill="#f5f0e6" stroke="#d6c7a8" />
      {lines}{mark(c.marks[0], 0)}{mark(c.marks[1], 1)}
    </svg>
  );
}

export function ForensicTask({ clue, seed, names, t, onSolved, onWrong }: { clue: Clue; seed: number; names: string[]; t: TFn; onSolved: () => void; onWrong: () => void }) {
  const p = useMemo(() => printTask(clue, seed, names), [clue, seed, names]);
  const [msg, setMsg] = useState<string | null>(null);
  const m = memberOf('forensic');
  return (
    <div>
      <p className="text-white font-black">{m.emoji} {m.name}</p>
      <p className="text-white/75 text-sm mt-1">{t(`fx_${p.what}`)}</p>
      <div className="mt-3 mx-auto w-28"><PrintPic c={p.lifted} what={p.what} /><p className="text-center text-amber-200 text-[11px] font-bold">{t('fxLifted')}</p></div>
      <div className="grid grid-cols-4 gap-2 mt-3">
        {p.cards.map((c, i) => (
          <button key={i} onClick={() => { if (i === p.answer) onSolved(); else { setMsg(t('fxWrong')); onWrong(); } }} className="rounded-xl bg-white/5 p-1.5">
            <PrintPic c={c} what={p.what} /><span className="block text-white/80 text-[10px] font-bold mt-1 truncate">{c.label}</span>
          </button>
        ))}
      </div>
      {msg && <p className="text-red-300 text-xs font-bold mt-2">{msg}</p>}
    </div>
  );
}

export function CyberTask({ clue, seed, t, onSolved, onWrong }: { clue: Clue; seed: number; t: TFn; onSolved: () => void; onWrong: () => void }) {
  const p = useMemo(() => traceTask(clue, seed), [clue, seed]);
  const [msg, setMsg] = useState<string | null>(null);
  const m = memberOf('cyber');
  return (
    <div>
      <p className="text-white font-black">{m.emoji} {m.name}</p>
      <p className="text-white/75 text-sm mt-1">{t('cyLine')}</p>
      <div className="grid gap-1 mt-3 font-mono text-sm text-sky-200">{p.pings.map((x, i) => <p key={i} className="rounded-lg bg-black/40 px-3 py-1.5">📡 {t('cyTower', { n: i + 1 })} · {x.slice(0, 5)} {x.slice(5)}</p>)}</div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        {p.options.map((o, i) => <button key={i} onClick={() => { if (i === p.answer) onSolved(); else { setMsg(t('cyWrong')); onWrong(); } }} className="rounded-xl bg-white/5 py-2 font-mono text-white text-sm">{o}</button>)}
      </div>
      {msg && <p className="text-red-300 text-xs font-bold mt-2">{msg}</p>}
    </div>
  );
}

export function SocialTask({ w, seed, t, onSolved, onWrong }: { w: Witness; seed: number; t: TFn; onSolved: () => void; onWrong: () => void }) {
  const p = useMemo(() => calmTask(w.id, seed), [w.id, seed]);
  const [msg, setMsg] = useState<string | null>(null);
  const m = memberOf('social');
  return (
    <div>
      <p className="text-white font-black">{m.emoji} {m.name}</p>
      <p className="text-white/75 text-sm mt-1">{t('soWitness', { name: w.name })}</p>
      <p className="text-white text-sm mt-3 rounded-xl bg-black/30 p-3">{p.line}</p>
      <div className="grid gap-1.5 mt-3">
        {p.options.map((o, i) => <button key={i} onClick={() => { if (i === p.answer) onSolved(); else { setMsg(t('soWrong')); onWrong(); } }} className="text-left rounded-xl bg-white/5 px-3 py-2 text-white/85 text-sm">💬 {o}</button>)}
      </div>
      {msg && <p className="text-red-300 text-xs font-bold mt-2">{msg}</p>}
    </div>
  );
}

/** The "new on the team" card shown when someone joins. */
export function JoinCard({ tool, t, onOk }: { tool: Tool; t: TFn; onOk: () => void }) {
  const m = memberOf(tool);
  return (
    <div className="rounded-3xl bg-white/5 border border-white/10 p-5 text-center">
      <p className="text-5xl" aria-hidden>{m.emoji}</p>
      <p className="text-white/60 text-xs font-black uppercase tracking-widest mt-2">{t('joinTitle')}</p>
      <p className="text-white font-black text-xl mt-1">{m.name}</p>
      <p className="text-white/70 text-sm">{m.role}</p>
      <p className="text-white/80 text-sm mt-3">{t(`join_${tool}`)}</p>
      <button onClick={onOk} className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('joinOk')}</button>
    </div>
  );
}
