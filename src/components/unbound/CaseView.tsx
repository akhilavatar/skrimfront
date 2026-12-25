/**
 * India Unbound — one case, in 5 stages. Round 1 plays it on panels: pick a
 * place to go, search it, question people, show suspects a clue, name the
 * culprit, make the arrest and win in court. The 3D city (rounds 2 to 5),
 * fights (round 9) and chases and court questions (round 10) plug into the
 * same rules (lib/unbound/case/engine.ts), so a saved case carries on.
 *
 * Saving: every step saves on this phone, and on the server every few
 * seconds and at once when a stage ends. The score session starts when court
 * starts (a session lasts 10 minutes and a case 15 to 30).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Search, Star } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../../hooks/useGameScoreSession';
import type { CaseDef, Clue, Place, Stage } from '../../lib/unbound/case/types';
import {
  accuse, addTime, answer, ask, canAsk, canFind, canSkipFight, chaseOver, fightOver, fightsNeeded, find, newCase, scoreFor, setEvidence, show, starsFor, visit,
  type CaseState, type Event,
} from '../../lib/unbound/case/engine';
import { getCase, casesAvailable } from '../../lib/unbound/levels';
import { caseOpen, saveCase, type AllProgress } from '../../lib/unbound/progress';
import { clearSave, loadSave, save } from '../../lib/unbound/saves';
import { loadBlood } from '../../lib/unbound/settings';
import { useUnboundT } from '../../lib/unbound/i18n';
import type { Tool } from '../../lib/unbound/case/types';

const fmt = (n: number) => n.toLocaleString('en-IN');
const KIND_EMOJI: Record<string, string> = {
  hq: '🏢', shop: '🏪', home: '🏠', office: '🏬', warehouse: '🏭', chawl: '🏘️', tea: '☕', garage: '🔧', station: '🚉', dock: '⚓', clinic: '🏥', chemist: '💊',
  studio: '🎬', creek: '🛶', site: '🏗️', market: '🧺', court: '⚖️', bank: '🏦', hotel: '🏨', yard: '🚧', school: '🏫', park: '🌳',
};
/** Round 1 has no team yet: tool clues count once found (round 11 adds the team). */
const TEAM: Tool[] = [];

/** A clue's words, with blood turned into a plain stain when "Show blood" is off. */
export function clueText(c: Clue, blood: boolean): string {
  if (c.blood && !blood) return c.text.replace(/blood(stain)?s?|bloody/gi, 'dark stain');
  return c.text;
}

interface Props { caseNo: number; all: AllProgress; onSaved: () => void; onMap: () => void; onNext: () => void }

export function CaseView({ caseNo, all, onSaved, onMap, onNext }: Props) {
  const { t } = useUnboundT();
  const def = useMemo<CaseDef | null>(() => { try { return getCase(caseNo); } catch { return null; } }, [caseNo]);
  const open = caseOpen(all, caseNo);
  const [s, setS] = useState<CaseState | null>(null);
  const [here, setHere] = useState<string | null>(null);
  const [briefing, setBriefing] = useState(false);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [tab, setTab] = useState<'case' | 'notebook'>('case');
  const [result, setResult] = useState<{ stars: number; score: number } | null>(null);
  const blood = useMemo(loadBlood, []);
  const scorePlay = useGameScoreSession('unbound_play');
  const sessionStarted = useRef(false);
  const stateRef = useRef<CaseState | null>(null);
  stateRef.current = s;

  // load a saved case, or start fresh with the case file
  useEffect(() => {
    if (!def) return;
    let alive = true;
    loadSave(caseNo).then((sv) => {
      if (!alive) return;
      if (sv && !sv.s.done) { setS(sv.s); setHere(sv.at ?? null); }
      else { setS(newCase(def)); setBriefing(true); }
    }).catch(() => { if (alive) { setS(newCase(def)); setBriefing(true); } });
    return () => { alive = false; };
  }, [def, caseNo]);

  const say = (text: string) => setToast({ text, key: Date.now() });
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3200); return () => clearTimeout(id); }, [toast]);

  // court starts the score session (a session lasts 10 minutes)
  useEffect(() => {
    if (s?.stage === 5 && !s.done && !sessionStarted.current) { sessionStarted.current = true; scorePlay.beginSession(); }
  }, [s?.stage, s?.done, scorePlay]);

  // the clock: counts while the case is open on screen
  useEffect(() => {
    if (!stateRef.current || stateRef.current.done || briefing) return;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible' || !stateRef.current || stateRef.current.done) return;
      const ns = addTime(stateRef.current, 10);
      setS(ns);
      save(caseNo, { s: ns, at: here ?? undefined });
    }, 10_000);
    return () => clearInterval(id);
  }, [s?.done, briefing, caseNo, here]);

  const finish = useCallback((ns: CaseState) => {
    if (!def) return;
    const stars = starsFor(def, ns), score = scoreFor(def, ns);
    setResult({ stars, score });
    clearSave(caseNo);
    void scorePlay.submitFinalScore(score, { level: caseNo, won: true });
    if (stars > 0) {
      confetti({ particleCount: stars === 3 ? 120 : 70, spread: 70, origin: { y: 0.6 }, colors: ['#facc15', '#f59e0b', '#38bdf8', '#fef3c7'] });
      void saveCase(caseNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  }, [def, caseNo, scorePlay, onSaved]);

  /** Applies a rule, tells the player what happened, and saves. */
  const apply = useCallback((ns: CaseState, ev: Event[] = [], at: string | null = here) => {
    if (!def) return;
    const prev = stateRef.current;
    setS(ns);
    const stageMoved = !!prev && ns.stage !== prev.stage;
    for (const e of ev) {
      if (e.t === 'stage') say(t('newStage', { s: e.stage, name: t(`stage_${e.stage}`) }));
      else if (e.t === 'wrong') say(t('wrongName', { name: def.suspects.find((x) => x.id === e.suspect)?.name ?? '' }));
      else if (e.t === 'right') say(t('rightName', { name: def.suspects.find((x) => x.id === e.suspect)?.name ?? '' }));
      else if (e.t === 'nothing') say(t('nothingHappens'));
    }
    if (ns.done) { finish(ns); return; }
    save(caseNo, { s: ns, at: at ?? undefined }, stageMoved);
  }, [def, here, caseNo, finish, t]);

  if (!def) return <Shell onBack={onMap} title={t('case', { n: fmt(caseNo) })}><p className="text-white/70 text-center mt-10">{t('noCase')}</p></Shell>;
  if (!open) return <Shell onBack={onMap} title={t('case', { n: fmt(caseNo) })}><p className="text-white/70 text-center mt-10">{t('locked')}</p></Shell>;
  if (!s) return <Shell onBack={onMap} title={def.title}><p className="text-white/50 text-center mt-10">…</p></Shell>;

  const title = `${t('case', { n: fmt(caseNo) })} · ${def.title}`;

  if (result) {
    return (
      <Shell onBack={onMap} title={title}>
        <div className="max-w-md mx-auto text-center mt-6 px-4">
          <p className="text-5xl mb-2" aria-hidden>⚖️</p>
          <p className="text-white font-black text-2xl">{t('closed')}</p>
          <div className="flex justify-center gap-1 my-3" aria-label={t('stars', { n: result.stars })}>
            {[1, 2, 3].map((i) => <Star key={i} className={`w-9 h-9 ${i <= result.stars ? 'fill-amber-400 text-amber-400' : 'text-white/20'}`} />)}
          </div>
          <p className="text-white/80 text-sm">{t('score', { n: fmt(result.score) })} · {t('time', { m: Math.max(1, Math.round(s.time / 60)) })}</p>
          {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
          {scorePlay.saveState === 'failed' && scorePlay.canRetry && (
            <button onClick={() => scorePlay.retry(result.score)} className="text-red-300 text-xs font-bold mt-1 underline">{t('saveFailed')} {t('retry')}</button>
          )}
          {scorePlay.coinsAwarded ? <p className="text-amber-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
          {def.helpline && <p className="text-white/70 text-xs mt-4 rounded-xl bg-white/5 p-3">ℹ️ {t(def.helpline === 'childline' ? 'helplineChild' : 'helplineCyber')}</p>}
          <div className="flex gap-2 mt-6">
            <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-black">{t('cases')}</button>
            {caseNo < casesAvailable() && <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('next')}</button>}
          </div>
        </div>
      </Shell>
    );
  }

  if (briefing) {
    return (
      <Shell onBack={onMap} title={title}>
        <div className="max-w-md mx-auto px-4 mt-4">
          <div className="rounded-3xl bg-[#f3ead7] text-[#2b2116] p-5 shadow-xl">
            <p className="text-xs font-black tracking-widest uppercase opacity-60">{t('briefing')} · {t('case', { n: fmt(caseNo) })}</p>
            <p className="font-black text-xl mt-1">{def.title}</p>
            <p className="text-sm leading-relaxed mt-3">{def.brief}</p>
            <p className="text-xs mt-4 opacity-70">{t('stageGoal_1')}</p>
          </div>
          <button onClick={() => { setBriefing(false); const [ns, ev] = visit(def, s, def.scene, TEAM); setHere(def.scene); apply(ns, ev, def.scene); }}
            className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('start')}</button>
        </div>
      </Shell>
    );
  }

  const go = (p: Place) => { const [ns, ev] = visit(def, s, p.id, TEAM); setHere(p.id); apply(ns, ev.filter((e) => e.t !== 'nothing'), p.id); };

  return (
    <Shell onBack={onMap} title={title} right={<span className="text-white/60 text-xs font-bold">{t('time', { m: Math.round(s.time / 60) })}</span>}>
      <StageBar stage={s.stage} t={t} />
      <div className="flex gap-2 px-4 pb-2 max-w-xl mx-auto w-full" role="tablist">
        {(['case', 'notebook'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 py-2 rounded-xl text-xs font-black ${tab === k ? 'bg-amber-400 text-black' : 'bg-white/5 text-white/70'}`}>
            {k === 'case' ? `🕵️ ${t(`stage_${s.stage}`)}` : `📓 ${t('notebook')}`}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)]">
        <div className="max-w-xl mx-auto w-full">
          {tab === 'notebook' ? <Notebook def={def} s={s} blood={blood} t={t} />
            : s.stage <= 3 ? <Investigate def={def} s={s} here={here} blood={blood} t={t} go={go} apply={apply} />
            : s.stage === 4 ? <Move def={def} s={s} t={t} apply={apply} />
            : <Court def={def} s={s} blood={blood} t={t} apply={apply} />}
          <p className="text-white/40 text-[11px] text-center mt-6">{t('savedNote')}</p>
        </div>
      </div>
      {toast && <div key={toast.key} role="status" className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] z-[300] max-w-sm w-[90%] rounded-2xl bg-black/85 border border-amber-400/40 text-white text-sm font-bold px-4 py-3 text-center">{toast.text}</div>}
    </Shell>
  );
}

type TFn = (key: string, vars?: Record<string, string | number>) => string;

function Shell({ onBack, title, right, children }: { onBack: () => void; title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-2 max-w-xl mx-auto w-full">
        <button onClick={onBack} aria-label="Back" className="w-11 h-11 shrink-0 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <h1 className="flex-1 min-w-0 text-white font-black text-sm leading-tight truncate">{title}</h1>
        {right}
      </div>
      {children}
    </div>
  );
}

function StageBar({ stage, t }: { stage: Stage; t: TFn }) {
  return (
    <div className="px-4 pb-2 max-w-xl mx-auto w-full">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => <div key={i} className={`flex-1 h-1.5 rounded-full ${i < stage ? 'bg-amber-400' : i === stage ? 'bg-amber-200' : 'bg-white/10'}`} />)}
      </div>
      <p className="text-white/70 text-xs mt-1.5"><span className="font-black text-white">{t('newStage', { s: stage, name: t(`stage_${stage}`) })}</span> · {t(`stageGoal_${stage}`)}</p>
    </div>
  );
}

function Investigate({ def, s, here, blood, t, go, apply }: { def: CaseDef; s: CaseState; here: string | null; blood: boolean; t: TFn; go: (p: Place) => void; apply: (ns: CaseState, ev?: Event[], at?: string | null) => void }) {
  const [picking, setPicking] = useState<string | null>(null);
  const known = def.places.filter((p) => s.known.includes(p.id));
  const place = def.places.find((p) => p.id === here) ?? null;
  const cluesHere = place ? def.clues.filter((c) => c.place === place.id && (s.found.includes(c.id) || canFind(def, s, c))) : [];
  const witnesses = place ? def.witnesses.filter((w) => w.place === place.id && s.known.includes(w.id)) : [];
  const suspects = place && s.stage === 3 ? def.suspects.filter((x) => x.place === place.id && s.known.includes(x.id)) : [];
  return (
    <>
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-2">{t('places')}</p>
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 mb-3">
        {known.map((p) => (
          <button key={p.id} onClick={() => go(p)} aria-current={p.id === here}
            className={`shrink-0 rounded-2xl px-3 py-2 text-left border ${p.id === here ? 'border-amber-400 bg-amber-400/15' : 'border-white/10 bg-white/5'}`}>
            <span className="block text-lg leading-none">{KIND_EMOJI[p.kind] ?? '📍'}</span>
            <span className="block text-white text-xs font-bold mt-1 max-w-[8rem] truncate">{p.name}</span>
            <span className="block text-white/50 text-[10px]">{p.id === here ? t('youAreHere') : t('goTo')}</span>
          </button>
        ))}
      </div>
      {place && (
        <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
          <p className="text-white font-black">{KIND_EMOJI[place.kind] ?? '📍'} {place.name}</p>
          <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-3 mb-2">{t('search')}</p>
          {cluesHere.length === 0 && <p className="text-white/50 text-sm">{t('nothingMore')}</p>}
          <div className="grid grid-cols-1 gap-2">
            {cluesHere.map((c, i) => s.found.includes(c.id)
              ? <p key={c.id} className="rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-50 text-sm p-3">🔎 {clueText(c, blood)}</p>
              : <button key={c.id} onClick={() => { const [ns, ev] = find(def, s, c.id, TEAM); apply(ns, ev); }}
                  className="rounded-xl bg-white/5 border border-dashed border-white/20 text-white/80 text-sm p-3 text-left flex items-center gap-2"><Search className="w-4 h-4" /> {t('searchSpot')} {i + 1}</button>)}
          </div>
          {witnesses.length > 0 && s.stage >= 2 && (
            <>
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('people')}</p>
              {witnesses.map((w) => (
                <div key={w.id} className="rounded-2xl bg-black/20 p-3 mb-2">
                  <p className="text-white font-bold text-sm">🗣️ {w.name} <span className="text-white/50 font-normal">· {w.role}</span></p>
                  {w.questions.map((q) => s.asked.includes(q.id)
                    ? <div key={q.id} className="mt-2"><p className="text-white/60 text-xs">“{q.text}”</p><p className="text-white text-sm">{q.answer}</p></div>
                    : canAsk(def, s, w.id, TEAM) && <button key={q.id} onClick={() => { const [ns, ev] = ask(def, s, w.id, q.id, TEAM); apply(ns, ev); }}
                        className="block w-full text-left mt-2 rounded-xl bg-white/5 px-3 py-2 text-white/85 text-sm">❓ {q.text}</button>)}
                </div>
              ))}
            </>
          )}
          {suspects.length > 0 && (
            <>
              <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('suspects')}</p>
              {suspects.map((x) => {
                const cleared = s.cleared.includes(x.id);
                const lie = x.guilty && s.caughtLie;
                return (
                  <div key={x.id} className="rounded-2xl bg-black/20 p-3 mb-2">
                    <p className="text-white font-bold text-sm">👤 {x.name} <span className="text-white/50 font-normal">· {x.role}</span></p>
                    <p className="text-white/85 text-sm mt-1">“{x.story}”</p>
                    {(cleared || lie) && <p className={`text-xs font-black mt-2 ${lie ? 'text-red-300' : 'text-emerald-300'}`}>{lie ? t('lieCaught') : t('cleared')} · “{x.caught}”</p>}
                    {!cleared && (
                      <div className="flex gap-2 mt-2">
                        <button onClick={() => setPicking(picking === x.id ? null : x.id)} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-bold">{t('showClue')}</button>
                        <button onClick={() => { const [ns, ev] = accuse(def, s, x.id, TEAM); apply(ns, ev); }} className="flex-1 py-2 rounded-xl bg-red-500/80 text-white text-xs font-black">{t('nameCulprit')}</button>
                      </div>
                    )}
                    {picking === x.id && (
                      <div className="mt-2 grid gap-1.5">
                        <p className="text-white/60 text-xs">{t('pickClue')}</p>
                        {def.clues.filter((c) => s.found.includes(c.id)).map((c) => (
                          <button key={c.id} onClick={() => { setPicking(null); const [ns, ev] = show(def, s, x.id, c.id); apply(ns, ev); }}
                            className="text-left rounded-xl bg-white/5 px-3 py-2 text-white/85 text-xs">🔎 {clueText(c, blood)}</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </>
  );
}

function Notebook({ def, s, blood, t }: { def: CaseDef; s: CaseState; blood: boolean; t: TFn }) {
  const found = def.clues.filter((c) => s.found.includes(c.id));
  const suspects = def.suspects.filter((x) => s.known.includes(x.id));
  return (
    <>
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-2">{t('clues')} · {found.length}</p>
      {found.length === 0 && <p className="text-white/50 text-sm">{t('noClues')}</p>}
      {found.map((c) => <p key={c.id} className="rounded-xl bg-white/5 text-white/85 text-sm p-3 mb-2">🔎 {clueText(c, blood)} <span className="text-white/40 text-xs">· {def.places.find((p) => p.id === c.place)?.name}</span></p>)}
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('suspects')} · {suspects.length}</p>
      {suspects.map((x) => (
        <div key={x.id} className="rounded-xl bg-white/5 p-3 mb-2">
          <p className="text-white font-bold text-sm">👤 {x.name} <span className="text-white/50 font-normal">· {x.role}</span></p>
          <p className="text-white/50 text-xs">📍 {def.places.find((p) => p.id === x.place)?.name}</p>
          {s.cleared.includes(x.id) && <p className="text-emerald-300 text-xs font-black mt-1">{t('cleared')}</p>}
          {x.guilty && s.caughtLie && <p className="text-red-300 text-xs font-black mt-1">{t('lieCaught')}</p>}
        </div>
      ))}
    </>
  );
}

function Move({ def, s, t, apply }: { def: CaseDef; s: CaseState; t: TFn; apply: (ns: CaseState, ev?: Event[]) => void }) {
  const fightsLeft = fightsNeeded(def) - s.fightsWon - s.skips;
  return (
    <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
      <p className="text-white font-black">🚨 {t('move')}</p>
      <p className="text-white/85 text-sm mt-2">{def.move.text}</p>
      {fightsLeft > 0 && (
        <div className="mt-4 flex gap-2">
          <button onClick={() => { const [ns, ev] = fightOver(def, s, true, false, TEAM); apply(ns, ev); }} className="flex-1 py-3 rounded-2xl bg-red-500 text-white font-black">👊 {t('fight')}</button>
          {canSkipFight(s) && <button onClick={() => { const [ns, ev] = fightOver(def, s, false, true, TEAM); apply(ns, ev); }} className="py-3 px-4 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('skipFight')}</button>}
        </div>
      )}
      {fightsLeft <= 0 && !s.chaseDone && (
        <button onClick={() => { const [ns, ev] = chaseOver(def, s, true, TEAM); apply(ns, ev); }} className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black font-black">🏃 {t('chase')}</button>
      )}
      {s.fightsWon > 0 && <p className="text-emerald-300 text-xs font-black mt-3">{t('fightWon')} × {s.fightsWon}</p>}
    </div>
  );
}

function Court({ def, s, blood, t, apply }: { def: CaseDef; s: CaseState; blood: boolean; t: TFn; apply: (ns: CaseState) => void }) {
  const [order, setOrder] = useState<string[]>([]);
  const evidence = def.evidence.map((id) => def.clues.find((c) => c.id === id)!).filter(Boolean);
  const shuffled = useMemo(() => [...evidence].sort((a, b) => (a.id < b.id ? -1 : 1)), [def]); // a fixed mix, not the answer order
  const found = def.clues.filter((c) => s.found.includes(c.id));
  return (
    <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
      <p className="text-white font-black">⚖️ {t('court')}</p>
      {!s.evidence ? (
        <>
          <p className="text-white/80 text-sm mt-2">{t('evidenceOrder')}</p>
          <div className="grid gap-1.5 mt-3">
            {shuffled.map((c) => {
              const at = order.indexOf(c.id);
              return (
                <button key={c.id} disabled={at >= 0} onClick={() => { const next = [...order, c.id]; setOrder(next); if (next.length === evidence.length) apply(setEvidence(def, s, next)); }}
                  className={`text-left rounded-xl px-3 py-2 text-sm ${at >= 0 ? 'bg-amber-400/20 text-amber-50' : 'bg-white/5 text-white/85'}`}>
                  {at >= 0 ? `${at + 1}. ` : '• '}{clueText(c, blood)}
                </button>
              );
            })}
          </div>
          {order.length > 0 && <button onClick={() => setOrder([])} className="mt-2 text-white/60 text-xs underline">{t('clear')}</button>}
        </>
      ) : (
        def.court.map((q) => (
          <div key={q.id} className="mt-3 rounded-2xl bg-black/20 p-3">
            <p className="text-white text-sm">{q.text}</p>
            {s.answers[q.id]
              ? <p className="text-amber-200 text-xs mt-2">→ {clueText(def.clues.find((c) => c.id === s.answers[q.id])!, blood)}</p>
              : <select aria-label={t('answerWith')} defaultValue="" onChange={(e) => e.target.value && apply(answer(def, s, q.id, e.target.value))}
                  className="w-full mt-2 rounded-xl bg-white/10 text-white text-sm p-2">
                  <option value="" disabled>{t('answerWith')}</option>
                  {found.map((c) => <option key={c.id} value={c.id}>{clueText(c, blood).slice(0, 90)}</option>)}
                </select>}
          </div>
        ))
      )}
    </div>
  );
}
