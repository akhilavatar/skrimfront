/**
 * India Unbound — questioning a suspect in stage 3: ask about their story,
 * show them a clue (the right one clears an innocent person or catches the
 * culprit's lie; a wrong one only costs time), then name the culprit, with a
 * second tap to be sure (a wrong name sends the case back to the leads).
 */
import { useState } from 'react';
import type { CaseDef, Clue, Suspect } from '../../lib/unbound/case/types';
import { accuse, addTime, askSuspect, canAskSuspect, show, type CaseState, type Event } from '../../lib/unbound/case/engine';
import type { Tool } from '../../lib/unbound/case/types';

type TFn = (key: string, vars?: Record<string, string | number>) => string;
const MANNER: Record<string, { emoji: string; bg: string }> = { calm: { emoji: '😐', bg: '#334155' }, nervous: { emoji: '😟', bg: '#854d0e' }, angry: { emoji: '😠', bg: '#7f1d1d' } };

export function Interview({ def, s, x, blood, t, tools, apply, clueText }: {
  def: CaseDef; s: CaseState; x: Suspect; blood: boolean; t: TFn; tools: Tool[];
  apply: (ns: CaseState, ev?: Event[]) => void; clueText: (c: Clue, blood: boolean) => string;
}) {
  const [picking, setPicking] = useState(false);
  const [sure, setSure] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const cleared = s.cleared.includes(x.id);
  const lie = x.guilty && s.caughtLie;
  const m = MANNER[x.manner ?? 'calm'];
  const found = def.clues.filter((c) => s.found.includes(c.id));
  const initials = x.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="rounded-2xl bg-black/25 p-3 mb-3">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-black shrink-0" style={{ background: m.bg }} aria-hidden>{initials}</div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-bold text-sm">{x.name} <span aria-hidden>{m.emoji}</span></p>
          <p className="text-white/55 text-xs">{x.role}</p>
        </div>
        {(cleared || lie) && <span className={`text-[10px] font-black px-2 py-1 rounded-lg ${lie ? 'bg-red-500/30 text-red-200' : 'bg-emerald-500/30 text-emerald-200'}`}>{lie ? t('lieCaught') : t('cleared')}</span>}
      </div>
      <p className="text-white/85 text-sm mt-2">“{x.story}”</p>
      {(cleared || lie) && <p className={`text-xs mt-1 ${lie ? 'text-red-200' : 'text-emerald-200'}`}>“{x.caught}”</p>}
      {(x.questions ?? []).map((q) => s.asked.includes(q.id)
        ? <div key={q.id} className="mt-2"><p className="text-white/55 text-xs">“{q.text}”</p><p className="text-white text-sm">{q.answer}</p></div>
        : canAskSuspect(def, s, x.id) && !cleared && (
          <button key={q.id} onClick={() => { const [ns, ev] = askSuspect(def, s, x.id, q.id, tools); apply(addTime(ns, 30), ev); }}
            className="block w-full text-left mt-2 rounded-xl bg-white/5 px-3 py-2 text-white/85 text-sm">❓ {q.text}</button>
        ))}
      {reply && <p className="text-white/70 text-xs italic mt-2">{reply}</p>}
      {!cleared && (
        <div className="flex gap-2 mt-3">
          <button onClick={() => { setPicking((v) => !v); setSure(false); }} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-bold">{t('showClue')}</button>
          {!sure
            ? <button onClick={() => setSure(true)} className="flex-1 py-2 rounded-xl bg-red-500/70 text-white text-xs font-black">{t('nameCulprit')}</button>
            : <button onClick={() => { setSure(false); const [ns, ev] = accuse(def, s, x.id, tools); apply(ns, ev); }} className="flex-1 py-2 rounded-xl bg-red-600 text-white text-xs font-black">{t('sureName', { name: x.name })}</button>}
        </div>
      )}
      {sure && <p className="text-white/55 text-[11px] mt-1">{t('sureLine')}</p>}
      {picking && (
        <div className="mt-2 grid gap-1.5">
          <p className="text-white/60 text-xs">{t('pickClue')}</p>
          {found.map((c) => (
            <button key={c.id} onClick={() => {
              setPicking(false);
              const [ns, ev] = show(def, s, x.id, c.id);
              const hit = ev.some((e) => e.t === 'lie' || e.t === 'cleared');
              setReply(hit ? null : t(x.manner === 'angry' ? 'replyAngry' : x.manner === 'nervous' ? 'replyNervous' : 'replyCalm'));
              apply(hit ? ns : addTime(ns, 20), hit ? ev : []);
            }} className="text-left rounded-xl bg-white/5 px-3 py-2 text-white/85 text-xs">🔎 {clueText(c, blood)}</button>
          ))}
        </div>
      )}
    </div>
  );
}
