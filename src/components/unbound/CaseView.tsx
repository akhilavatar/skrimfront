/**
 * India Unbound — one case, in 5 stages, out in the 3D city. The officer
 * starts at the Crime Branch office, walks to the scene and to every lead
 * (round 4 adds vehicles, round 5 auto-drive and trains), and works each
 * place on a sheet: search it, question people, show suspects a clue, name the
 * culprit. The arrest happens at the culprit's place (fights in round 9,
 * chases in round 10) and the case closes at the court. All rules are in
 * lib/unbound/case/engine.ts, so a saved case carries on.
 *
 * Saving: every step saves on this phone, and on the server every few
 * seconds and at once when a stage ends. The score session starts when court
 * starts (a session lasts 10 minutes and a case 15 to 30).
 */
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, Search, Star } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../../hooks/useGameScoreSession';
import type { CaseDef, Clue, Place, Stage, Witness } from '../../lib/unbound/case/types';
import {
  accuse, addTime, answer, hurtBystander, ask, canAsk, canFind, canSkipFight, chaseOver, fightOver, fightsNeeded, find, newCase, scoreFor, setEvidence, show, starsFor, visit,
  restore, logEvents, logOne, rescueAll, defuseOne, setRecorder, type Act, readClue, calm, canSkipChase, courtScore, type CaseState, type Event } from '../../lib/unbound/case/engine';
import { getCase, casesAvailable, isStory } from '../../lib/unbound/levels';
import { caseOpen, highestDone, saveCase, type AllProgress } from '../../lib/unbound/progress';
import { hasMove, unlockAt } from '../../lib/unbound/unlocks';
import { clearSave, loadSave, save, type Saved } from '../../lib/unbound/saves';
import { addReview, loadBlood, noDrivingToday, REVIEW_LIMIT } from '../../lib/unbound/settings';
import { useUnboundT } from '../../lib/unbound/i18n';
import type { Tool } from '../../lib/unbound/case/types';
import { KIND_EMOJI, hasWebGL } from './CityView';
import { CityPlay } from './CityPlay';
import { CallsPuzzleView, CctvPuzzleView, SceneSearch } from './Puzzles';
import { Interview } from './Interview';
import { CyberTask, ForensicTask, JoinCard, SocialTask, TeamCtx, TeamStrip } from './TeamSkills';
import { joinsAt, levelOf, memberOf, taskSeconds, teamFor } from '../../lib/unbound/team';
import { FightView } from './FightView';
import { ChaseView, RescueView, StakeoutView } from './ChaseView';
import { DefuseView } from './DefuseView';
import { ShareCase } from './ShareCase';
import { useNavigate } from 'react-router-dom';
import { fasterLink, type CaseRef, type Group } from '../../lib/unbound/share';
import { forgetFight } from '../../lib/unbound/fight/record';
import { districtOf, haltName } from '../../lib/unbound/districts';
import { helplineKey } from '../../lib/unbound/helplines';
import { CaseMusic, musicMood, sfx } from '../../lib/unbound/sound';
import { clearSpecial, endlessDone, loadSpecial, saveSpecial, type Special } from '../../lib/unbound/daily';
import { closeSpecial, openSpecial, SpecialApiError, type SpecialResult } from '../../lib/unbound/specialApi';
import { loadEasyFights } from '../../lib/unbound/settings';
import { LOOK_SECONDS } from '../../lib/unbound/case/puzzles';
import { cityOf, placeCase, timeOfDay, trainSeconds, type Spot } from '../../lib/unbound/city/gen';
import { newWorld, takeTrain, type World, type WorldEvent } from '../../lib/unbound/world/sim';
import type { Marker } from '../../lib/unbound/city/render3d';

const fmt = (n: number) => n.toLocaleString('en-IN');
/** Round 1 has no team yet: tool clues count once found (round 11 adds the team). */

/** A clue's words, with blood turned into a plain stain when "Show blood" is off. */
export function clueText(c: Clue, blood: boolean): string {
  if (c.blood && !blood) return c.text.replace(/blood(stain)?s?|bloody/gi, 'dark stain');
  return c.text;
}

interface Props { caseNo: number; all: AllProgress; onSaved: () => void; onMap: () => void; onNext: () => void; special?: Special | null }

export function CaseView({ caseNo, all, onSaved, onMap, onNext, special = null }: Props) {
  const { t } = useUnboundT();
  const def = useMemo<CaseDef | null>(() => { if (special) return special.def; try { return getCase(caseNo); } catch { return null; } }, [caseNo, special]);
  const open = !!special || caseOpen(all, caseNo);
  /** daily and weekly cases record every action for the server (round 19) */
  const checked = special?.kind === 'daily' || special?.kind === 'weekly';
  const actsRef = useRef<Act[]>([]);
  const [served, setServed] = useState<null | { r?: SpecialResult; err?: string }>(null);
  // sharing (round 21)
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);
  const [group, setGroup] = useState<Group | null>(special?.group ?? null);
  useEffect(() => { forgetFight(); }, []);
  const [s, setS] = useState<CaseState | null>(null);
  const [here, setHere] = useState<string | null>(null);
  const [briefing, setBriefing] = useState(false);
  const [resume, setResume] = useState<Saved | null>(null);
  const TEAM = useMemo(() => teamFor(caseNo), [caseNo]);
  const [joinSeen, setJoinSeen] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [sheet, setSheet] = useState<null | 'place' | 'file' | 'notebook' | 'move' | 'court' | 'train'>(null);
  const [atStation, setAtStation] = useState(0);
  const [riding, setRiding] = useState<number | null>(null);
  const [destPick, setDestPick] = useState<string | null>(null);
  const cm = useMemo(() => (def ? (() => { const map = cityOf(def.district); return { map, at: placeCase(map, def.places, def.seed) }; })() : null), [def]);
  const worldRef = useRef<World | null>(null);
  const [noDriving, setNoDriving] = useState(noDrivingToday);
  const lastWarn = useRef(0);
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
    (special ? Promise.resolve(loadSpecial(special)) : loadSave(caseNo)).then((sv) => {
      if (!alive) return;
      const map = cityOf(def.district);
      const rs = sv ? restore(def, sv.s) : null;
      if (sv && 'acts' in sv) actsRef.current = (sv as { acts: Act[] }).acts.slice();
      if (sv && rs) { worldRef.current = newWorld(map, sv.x ?? map.hq.x, sv.z ?? map.hq.z, def.seed); setS(rs); setHere(sv.at && def.places.some((p) => p.id === sv.at) ? sv.at : null); setResume({ ...sv, s: rs }); }
      else { worldRef.current = newWorld(map, map.hq.x, map.hq.z, def.seed); setS(newCase(def)); setBriefing(true); }
    }).catch(() => { if (alive) { worldRef.current = newWorld(cityOf(def.district), cityOf(def.district).hq.x, cityOf(def.district).hq.z, def.seed); setS(newCase(def)); setBriefing(true); } });
    return () => { alive = false; };
  }, [def, caseNo, special]);

  const say = (text: string) => setToast({ text, key: Date.now() });
  // music and city sound while the case is open (round 20)
  const musicRef = useRef<CaseMusic | null>(null);
  useEffect(() => { const m = new CaseMusic(); musicRef.current = m; m.start(); return () => { m.stop(); musicRef.current = null; }; }, []);
  /** Saves the half-played case (daily, weekly and endless cases on this phone only). */
  const store = (v: { s: CaseState; at?: string; x?: number; z?: number }, now = false) => { if (special) saveSpecial(special, { ...v, acts: actsRef.current }); else save(caseNo, v, now); };
  const unstore = () => { if (special) clearSpecial(special); else clearSave(caseNo); };
  /** Sends the closed daily or weekly case to the server (again, after a failed try). */
  const sendSpecial = () => {
    if (!special || (special.kind !== 'daily' && special.kind !== 'weekly')) return;
    setServed(null);
    void closeSpecial(special.kind, special.period!, JSON.stringify(actsRef.current))
      .then((r) => setServed({ r }))
      .catch((e) => setServed({ err: e instanceof SpecialApiError && e.kind === 'tooFast' ? t('spTooFast') : e instanceof SpecialApiError && e.kind === 'late' ? e.message : t('spOffline') }));
  };
  // record actions on the daily and weekly cases, and start the server's clock
  useEffect(() => {
    if (!checked || !special) return;
    setRecorder((a) => { actsRef.current.push(a); });
    void openSpecial(special.kind as 'daily' | 'weekly').catch(() => {});
    return () => setRecorder(null);
  }, [checked, special]);
  const pos = () => { const o = worldRef.current?.officer; return o ? { x: Math.round(o.x * 10) / 10, z: Math.round(o.z * 10) / 10 } : {}; };
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3200); return () => clearTimeout(id); }, [toast]);

  // court starts the score session (a session lasts 10 minutes)
  useEffect(() => {
    if (s?.stage === 5 && !s.done && !sessionStarted.current && !special) { sessionStarted.current = true; scorePlay.beginSession(); }
  }, [s?.stage, s?.done, scorePlay]);

  // the clock: counts while the case is open on screen
  useEffect(() => {
    if (!stateRef.current || stateRef.current.done || briefing) return;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible' || !stateRef.current || stateRef.current.done) return;
      const ns = addTime(stateRef.current, 10);
      setS(ns);
      store({ s: ns, at: here ?? undefined, ...pos() });
    }, 10_000);
    return () => clearInterval(id);
  }, [s?.done, briefing, caseNo, here]);

  const finish = useCallback((ns: CaseState) => {
    if (!def) return;
    const stars = starsFor(def, ns), score = scoreFor(def, ns);
    setResult({ stars, score });
    sfx.closed(stars);
    musicRef.current?.stop();
    unstore();
    if (stars > 0) confetti({ particleCount: stars === 3 ? 120 : 70, spread: 70, origin: { y: 0.6 }, colors: ['#facc15', '#f59e0b', '#38bdf8', '#fef3c7'] });
    if (special) {
      // daily and weekly: the server replays the actions and keeps the score; endless pays nothing
      if (special.kind === 'endless') { endlessDone(special.k ?? 1); return; }
      if (special.kind === 'friend') return;
      setRecorder(null);
      sendSpecial();
      return;
    }
    void scorePlay.submitFinalScore(score, { level: caseNo, won: true });
    if (stars > 0) void saveCase(caseNo, stars as 1 | 2 | 3, score).then(onSaved);
  }, [def, caseNo, scorePlay, onSaved, special, t]);

  /** Applies a rule, tells the player what happened, and saves. */
  const apply = useCallback((ns0: CaseState, ev: Event[] = [], at: string | null = here) => {
    if (!def) return;
    const prev = stateRef.current;
    let ns = logEvents(ns0, ev);
    if (prev && at && at !== here && def.places.some((p) => p.id === at)) ns = logOne(ns, { at: ns.time, k: 'visit', id: at });
    if (prev && ns.fightsWon > prev.fightsWon) ns = logOne(ns, { at: ns.time, k: 'fight', n: ns.fightsWon });
    if (prev && ns.chaseDone && !prev.chaseDone) ns = logOne(ns, { at: ns.time, k: 'chase' });
    setS(ns);
    const stageMoved = !!prev && ns.stage !== prev.stage;
    for (const e of ev) {
      if (e.t === 'found') sfx.clue();
      else if (e.t === 'stage') sfx.stage();
      else if (e.t === 'wrong') sfx.wrong();
    }
    for (const e of ev) {
      if (e.t === 'stage') say(e.stage === 3 && def.twist ? `🌀 ${def.twist}` : t('newStage', { s: e.stage, name: t(`stage_${e.stage}`) }));
      else if (e.t === 'wrong') say(t('wrongName', { name: def.suspects.find((x) => x.id === e.suspect)?.name ?? '' }));
      else if (e.t === 'right') say(t('rightName', { name: def.suspects.find((x) => x.id === e.suspect)?.name ?? '' }));
      else if (e.t === 'nothing') say(t('nothingHappens'));
    }
    if (ns.done) { finish(ns); return; }
    store({ s: ns, at: at ?? undefined, ...pos() }, stageMoved);
    if (stageMoved) setSavedAt(Date.now());
  }, [def, here, caseNo, finish, t]);

  if (!def) return <Shell onBack={onMap} title={t('case', { n: fmt(caseNo) })}><p className="text-white/70 text-center mt-10">{t('noCase')}</p></Shell>;
  if (!open) return <Shell onBack={onMap} title={t('case', { n: fmt(caseNo) })}><p className="text-white/70 text-center mt-10">{t('locked')}</p></Shell>;
  if (!s) return <Shell onBack={onMap} title={def.title}><p className="text-white/50 text-center mt-10">…</p></Shell>;

  const title = special ? `${t(special.kind === 'daily' ? 'spDaily' : special.kind === 'weekly' ? 'spWeekly' : special.kind === 'friend' ? 'friendCase' : 'spEndless', { n: fmt(special.k ?? 1) })} · ${def.title}` : `${t('case', { n: fmt(caseNo) })} · ${def.title}`;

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
          {special?.kind === 'endless' && <p className="text-white/50 text-xs mt-1">{t('spEndlessNote')}</p>}
          {checked && !served && <p className="text-white/50 text-xs mt-1">{t('spChecking')}</p>}
          {served?.err && <p className="text-red-300 text-xs font-bold mt-1">{served.err} {served.err === t('spOffline') && <button onClick={sendSpecial} className="underline">{t('spRetry')}</button>}</p>}
          {served?.r && (
            <div className="mt-3 rounded-xl bg-white/5 p-3 text-sm text-white">
              <p className="font-black">{t('spBoard', { score: fmt(served.r.mine?.score ?? served.r.score), rank: fmt(served.r.rank ?? 1), players: fmt(served.r.players) })}</p>
              <p className="text-white/60 text-xs mt-1">{t('spTimed', { m: Math.max(1, Math.round((served.r.seconds ?? 0) / 60)) })}</p>
              {served.r.coinsAwarded ? <p className="text-amber-300 text-xs font-bold mt-1">{t('coins', { n: served.r.coinsAwarded })}</p> : null}
            </div>
          )}
          {!special && scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
          {!special && scorePlay.saveState === 'failed' && scorePlay.canRetry && (
            <button onClick={() => scorePlay.retry(result.score)} className="text-red-300 text-xs font-bold mt-1 underline">{t('saveFailed')} {t('retry')}</button>
          )}
          {!special && scorePlay.coinsAwarded ? <p className="text-amber-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
          {!special && result.stars > 0 && unlockAt(caseNo) && (() => { const u = unlockAt(caseNo)!; return <p className="text-amber-100 text-sm font-bold mt-4 rounded-xl bg-amber-400/15 border border-amber-400/30 p-3">{u.emoji} {t('unlocked', { name: u.name })}</p>; })()}
          {special?.kind === 'friend' && <p className="text-white/50 text-xs mt-1">{t('friendNote')}</p>}
          {special?.beat != null && (
            <p className={`text-sm font-bold mt-2 ${result.score > special.beat || (result.score === special.beat && Math.round(s.time / 60) < (special.mins ?? 999)) ? 'text-emerald-300' : 'text-white/70'}`}>
              {result.score > special.beat ? t('beatIt') : t('toBeat', { s: fmt(special.beat), m: special.mins ?? '?' })}
            </p>
          )}
          {result.stars > 0 && <button onClick={() => setShareOpen(true)} className="w-full mt-4 py-3 rounded-2xl bg-sky-300 text-black font-black">📤 {t('share')}</button>}
          {shareOpen && (() => {
            const ref: CaseRef = special?.ref ?? (special?.kind === 'daily' ? { kind: 'daily', key: special.period! } : special?.kind === 'weekly' ? { kind: 'weekly', key: special.period! } : { kind: 'case', n: def.n });
            const mins = Math.max(1, Math.round(s.time / 60));
            const storyCase = !special && isStory(def.n);
            return (
              <ShareCase onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')} t={t} blood={blood}
                id={`${def.n}`} title={def.title} caseLine={title} district={t(`district_${districtOf(def.n).id}`)} accent={districtOf(def.n).accent}
                stars={result.stars} score={result.score} mins={mins}
                link={storyCase ? `${window.location.origin}/games/india-unbound` : fasterLink(ref, result.score, mins)}
                linkText={storyCase ? t('storyShare', { n: fmt(def.n) }) : t('fasterText', { n: fmt(def.n), m: mins, s: fmt(result.score) })}
                group={group ?? { ref, entries: [] }} onGroup={setGroup} />
            );
          })()}
          {def.helpline && <p className="text-white/70 text-xs mt-4 rounded-xl bg-white/5 p-3">ℹ️ {t(helplineKey(def.helpline))}</p>}
          <div className="flex gap-2 mt-6">
            <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-black">{t('cases')}</button>
            {(special ? special.kind === 'endless' : caseNo < casesAvailable()) && <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('next')}</button>}
          </div>
        </div>
      </Shell>
    );
  }

  if (resume) {
    const st = resume.s;
    return (
      <Shell onBack={onMap} title={title}>
        <div className="max-w-md mx-auto px-4 mt-6">
          <div className="rounded-3xl bg-[#f3ead7] text-[#2b2116] p-5 shadow-xl">
            <p className="text-xs font-black tracking-widest uppercase opacity-60">{t('resumeTitle')}</p>
            <p className="font-black text-xl mt-1">{def.title}</p>
            <div className="flex gap-1 mt-3" aria-label={t('continueStage', { s: st.stage })}>
              {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < st.stage ? 'bg-emerald-600' : i === st.stage ? 'bg-amber-500' : 'bg-black/15'}`} />)}
            </div>
            <p className="text-sm mt-2">{t('continueStage', { s: st.stage })} · {t(`stage_${st.stage}`)}</p>
            <p className="text-xs mt-1 opacity-70">{t('resumeLine', { m: Math.max(1, Math.round(st.time / 60)), c: st.found.length })}</p>
          </div>
          <button onClick={() => setResume(null)} className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('carryOn')}</button>
          <StartOver t={t} onYes={() => { unstore(); actsRef.current = []; setResume(null); setHere(null); const map = cityOf(def.district); worldRef.current = newWorld(map, map.hq.x, map.hq.z, def.seed); setS(newCase(def)); setBriefing(true); }} />
        </div>
      </Shell>
    );
  }

  const joined = joinsAt(caseNo);
  if (briefing && joined && !joinSeen) {
    return <Shell onBack={onMap} title={title}><div className="max-w-md mx-auto px-4 mt-6"><JoinCard tool={joined.tool} t={t} onOk={() => setJoinSeen(true)} /></div></Shell>;
  }
  if (briefing) {
    return (
      <Shell onBack={onMap} title={title}>
        <div className="max-w-md mx-auto px-4 mt-4">
          <div className="rounded-3xl bg-[#f3ead7] text-[#2b2116] p-5 shadow-xl">
            <p className="text-xs font-black tracking-widest uppercase opacity-60">{t('briefing')} · {t('case', { n: fmt(caseNo) })}</p>
            <p className="font-black text-xl mt-1">{def.title}</p>
            <p className="text-sm leading-relaxed mt-3">{def.brief}</p>
            {def.challenge && <p className="text-xs mt-3 font-black text-red-700">⏱️ {def.limit ? t('challengeTimer', { m: Math.round(def.limit / 60) }) : t('challenge')}</p>}
            {def.story && <p className="text-xs mt-3 font-black text-rose-700">📖 {def.finale ? t('finale', { story: t(`story_${def.story.id}`) }) : t('storyPart', { story: t(`story_${def.story.id}`), n: def.story.part })}</p>}
            {def.boss && !def.story && <p className="text-xs mt-3 font-black text-red-700">💥 {t('bigCase')}</p>}
            <p className="text-xs mt-4 opacity-70">{t('stageGoal_1')}</p>
          </div>
          <p className="text-white/70 text-sm text-center mt-4">{t('startHint', { place: def.places.find((p) => p.id === def.scene)?.name ?? '' })}</p>
          <button onClick={() => { setBriefing(false); setSheet(null); }}
            className="w-full mt-3 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('start')}</button>
        </div>
      </Shell>
    );
  }

  if (!cm || !worldRef.current) return <Shell onBack={onMap} title={title}><p className="text-white/50 text-center mt-10">…</p></Shell>;
  const { map, at } = cm;
  const hqPlace = def.places.find((p) => p.kind === 'hq');
  const HQ = hqPlace?.id ?? '__hq', COURT = '__court';
  const spots: Record<string, Spot> = { ...at, [HQ]: map.hq, [COURT]: map.court };
  map.stations.forEach((st, i) => { spots[`__st${i}`] = st; });
  const markers: Marker[] = [
    ...def.places.filter((p) => s.known.includes(p.id) && p.id !== HQ).map((p) => ({ id: p.id, x: at[p.id].x, z: at[p.id].z, emoji: KIND_EMOJI[p.kind] ?? '📍', label: p.name,
      state: (p.id === here ? 'here' : wanted(def, s).includes(p.id) ? 'active' : 'known') as Marker['state'] })),
    { id: HQ, x: map.hq.x, z: map.hq.z, emoji: '🏢', label: t('hq'), state: 'known' },
    ...(s.stage === 5 ? [{ id: COURT, x: map.court.x, z: map.court.z, emoji: '⚖️', label: t('court'), state: 'active' as const }] : []),
    ...map.stations.map((st, i) => ({ id: `__st${i}`, x: st.x, z: st.z, emoji: '🚉', label: t('train'), state: 'known' as const })),
  ];
  const suggested = s.stage === 5 ? COURT : wanted(def, s)[0] ?? null;
  const dest = destPick && markers.some((m) => m.id === destPick) && !(destPick === here && sheet) ? destPick : suggested;
  const labelOf = (id: string) => (id === COURT ? t('court') : id === HQ ? t('hq') : id.startsWith('__st') ? t('train') : def.places.find((p) => p.id === id)?.name ?? '');
  const enter = (id: string) => {
    if (id.startsWith('__st')) { setAtStation(Number(id.slice(4))); setSheet('train'); return; }
    if (id === COURT) { if (s.stage === 5) setSheet('court'); return; }
    if (id === HQ && !hqPlace) { setSheet('file'); return; }
    if (s.stage === 4 && id === def.move.place) { setHere(id); setSheet('move'); return; }
    const [ns, ev] = visit(def, s, id, TEAM);
    setHere(id); setSheet('place');
    if (destPick === id) setDestPick(null);
    apply(ns, ev.filter((e) => e.t !== 'nothing'), id);
  };
  const place = def.places.find((p) => p.id === here) ?? null;
  const gl = hasWebGL();
  const onEvents = (evs: WorldEvent[]) => {
    let ns = stateRef.current; if (!ns) return;
    for (const e of evs) {
      if (e.t === 'nearMiss' || (e.t === 'crash' && e.hard)) {
        if (e.t === 'nearMiss') ns = hurtBystander(ns);
        const pts = addReview(1);
        if (pts >= REVIEW_LIMIT) { setNoDriving(true); say(t('licenceGone')); }
        else if (Date.now() - lastWarn.current > 4000) { lastWarn.current = Date.now(); say(t(e.t === 'nearMiss' ? 'nearMiss' : 'hardCrash', { n: pts, max: REVIEW_LIMIT })); }
      }
    }
    if (ns !== stateRef.current) { setS(ns); store({ s: ns, at: here ?? undefined, ...pos() }); }
  };

  return (
    <TeamCtx.Provider value={TEAM}>
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-1 max-w-xl mx-auto w-full">
        <button onClick={onMap} aria-label={t('back')} className="w-11 h-11 shrink-0 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <h1 className="flex-1 min-w-0 text-white font-black text-sm leading-tight truncate">{title}</h1>
        <span className={`text-xs font-bold ${def.limit && s.time > def.limit ? 'text-red-300' : 'text-white/60'}`}>{def.limit ? `⏱️ ${t('limitLeft', { m: Math.max(0, Math.round((def.limit - s.time) / 60)) })}` : t('time', { m: Math.round(s.time / 60) })}</span>
      </div>
      <div className="px-4 max-w-xl mx-auto w-full pb-1"><TeamStrip team={TEAM} caseNo={caseNo} t={t} /></div>
      <StageBar stage={s.stage} t={t} savedAt={savedAt} />
      <div className="flex-1 min-h-0 relative">
        <CityPlay map={map} time={timeOfDay(def.seed)} world={worldRef as React.MutableRefObject<World>} markers={markers} spots={spots} dest={dest} destLabel={dest ? labelOf(dest) : ''}
          paused={!!sheet} enterLabel={labelOf} onEnter={enter} onPickDest={setDestPick} onEvents={onEvents} noDriving={noDriving} t={t} />
      </div>
      <div className="flex gap-2 px-4 py-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] max-w-xl mx-auto w-full">
        <button onClick={() => setSheet('file')} className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-black">📂 {t('caseFile')}</button>
        <button onClick={() => setSheet('notebook')} className="flex-1 py-2.5 rounded-xl bg-white/5 text-white text-xs font-black">📓 {t('notebook')}</button>
      </div>
      {sheet && (
        <div className="fixed inset-0 z-[280] bg-black/60 flex items-end justify-center" onClick={() => setSheet(null)}>
          <div className="w-full max-w-xl max-h-[82vh] overflow-y-auto overscroll-contain rounded-t-3xl bg-[#14161c] border-t border-white/10 p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="flex justify-end mb-1"><button onClick={() => setSheet(null)} className="text-white/70 text-xs font-bold px-2 py-1">{t('backToCity')}</button></div>
            {sheet === 'place' && place && <PlacePanel def={def} s={s} place={place} blood={blood} t={t} apply={apply} />}
            {sheet === 'notebook' && <Notebook def={def} s={s} blood={blood} t={t} />}
            {sheet === 'file' && <CaseFile def={def} s={s} t={t} caseNo={caseNo} gl={gl} onWay={(id) => { if (gl) { setDestPick(id); setSheet(null); } else enter(id); }} />}
            {sheet === 'move' && <Move def={def} s={s} t={t} blood={blood} highest={highestDone(all)} onNearMiss={() => onEvents([{ t: 'nearMiss' } as WorldEvent])} apply={(ns, ev) => { apply(ns, ev); if (ns.stage === 5) setSheet(null); }} />}
            {sheet === 'court' && <Court def={def} s={s} blood={blood} t={t} apply={apply} />}
            {sheet === 'train' && (
              <div>
                <p className="text-white font-black text-lg">🚉 {t('train')}</p>
                <p className="text-white/70 text-sm mt-1">{t('trainLine')}</p>
                {map.stations.map((st, i) => i !== atStation && (
                  <button key={i} onClick={() => {
                    const sec = trainSeconds(map.stations[atStation], st);
                    takeTrain(worldRef.current!, st);
                    setSheet(null); setRiding(sec);
                    setTimeout(() => setRiding(null), 2600);
                    const ns = addTime(s, sec); setS(ns); store({ s: ns, at: here ?? undefined, ...pos() }, true);
                  }} className="w-full mt-2 flex items-center gap-3 rounded-2xl bg-white/5 p-3 text-left">
                    <span className="text-xl" aria-hidden>🚆</span>
                    <span className="flex-1 text-white text-sm font-bold">{haltName(def.district, i)}</span>
                    <span className="text-white/60 text-xs">{t('time', { m: Math.max(1, Math.round(trainSeconds(map.stations[atStation], st) / 60)) })}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {riding !== null && (
        <div className="fixed inset-0 z-[290] bg-[#0b1020] flex flex-col items-center justify-center" role="status">
          <p className="text-6xl" style={{ animation: 'unboundTrain 2.6s linear' }} aria-hidden>🚃🚃🚃</p>
          <p className="text-white font-black mt-4">{t('onTrain', { m: Math.max(1, Math.round(riding / 60)) })}</p>
          <style>{'@keyframes unboundTrain { from { transform: translateX(-60vw) } to { transform: translateX(60vw) } }'}</style>
        </div>
      )}
      {toast && <div key={toast.key} role="status" className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-[300] max-w-sm w-[90%] rounded-2xl bg-black/85 border border-amber-400/40 text-white text-sm font-bold px-4 py-3 text-center pointer-events-none">{toast.text}</div>}
    </div>
    </TeamCtx.Provider>
  );
}

/** The places that matter right now (for the yellow pins and the arrow). */
export function wanted(def: CaseDef, s: CaseState): string[] {
  const known = def.places.filter((p) => s.known.includes(p.id) && p.kind !== 'hq').map((p) => p.id);
  if (s.stage === 1) return [def.scene];
  if (s.stage === 2) {
    const fresh = known.filter((id) => !s.visited.includes(id));
    if (fresh.length) return fresh;
    // places that still have something: a clue to find or a question to ask
    return known.filter((id) => def.clues.some((c) => c.place === id && !s.found.includes(c.id) && (c.stage <= 2)) || def.witnesses.some((w) => w.place === id && s.known.includes(w.id) && w.questions.some((q) => !s.asked.includes(q.id))));
  }
  if (s.stage === 3) return def.suspects.filter((x) => s.known.includes(x.id) && !s.cleared.includes(x.id)).map((x) => x.place).filter((v, i, a) => a.indexOf(v) === i);
  if (s.stage === 4) return [def.move.place];
  return [];
}

function CaseFile({ def, s, t, caseNo, gl, onWay }: { def: CaseDef; s: CaseState; t: TFn; caseNo: number; gl: boolean; onWay: (id: string) => void }) {
  const known = [...def.places.filter((p) => s.known.includes(p.id)), ...(s.stage === 5 ? [{ id: '__court', name: t('court'), kind: 'court' as const }] : [])];
  return (
    <>
      <div className="rounded-3xl bg-[#f3ead7] text-[#2b2116] p-4">
        <p className="text-xs font-black tracking-widest uppercase opacity-60">{t('briefing')} · {t('case', { n: fmt(caseNo) })}</p>
        <p className="font-black text-lg mt-1">{def.title}</p>
        <p className="text-sm leading-relaxed mt-2">{def.brief}</p>
      </div>
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('places')}</p>
      {known.map((p) => (
        <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 mb-2">
          <span className="text-xl" aria-hidden>{KIND_EMOJI[p.kind] ?? '📍'}</span>
          <span className="flex-1 min-w-0"><span className="block text-white text-sm font-bold truncate">{p.name}</span><span className="block text-white/50 text-xs">{s.visited.includes(p.id) ? t('visited') : t('notVisited')}</span></span>
          <button onClick={() => onWay(p.id)} className="px-3 py-2 rounded-xl bg-amber-400 text-black text-xs font-black">{gl ? t('showWay') : t('goTo')}</button>
        </div>
      ))}
    </>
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

function StageBar({ stage, t, savedAt }: { stage: Stage; t: TFn; savedAt: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => { if (!savedAt) return; setShow(true); const id = setTimeout(() => setShow(false), 2500); return () => clearTimeout(id); }, [savedAt]);
  return (
    <div className="px-4 pb-2 max-w-xl mx-auto w-full">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => <div key={i} className={`flex-1 h-1.5 rounded-full ${i < stage ? 'bg-amber-400' : i === stage ? 'bg-amber-200' : 'bg-white/10'}`} />)}
      </div>
      <p className="text-white/70 text-xs mt-1.5"><span className="font-black text-white">{t('newStage', { s: stage, name: t(`stage_${stage}`) })}</span> · {t(`stageGoal_${stage}`)}{show && <span className="ml-2 text-emerald-300 font-bold">✓ {t('savedChip')}</span>}</p>
    </div>
  );
}

function PlacePanel({ def, s, place, blood, t, apply }: { def: CaseDef; s: CaseState; place: Place; blood: boolean; t: TFn; apply: (ns: CaseState, ev?: Event[], at?: string | null) => void }) {
  const TEAM = useContext(TeamCtx);
  const [task, setTask] = useState<{ clue?: Clue; w?: Witness } | null>(null);
  const [puzzle, setPuzzle] = useState<Clue | null>(null);
  const foundHere = def.clues.filter((c) => c.place === place.id && s.found.includes(c.id));
  const witnesses = def.witnesses.filter((w) => w.place === place.id && s.known.includes(w.id));
  const suspects = s.stage === 3 ? def.suspects.filter((x) => x.place === place.id && s.known.includes(x.id)) : [];
  const take = (c: Clue, sec: number) => { const [ns, ev] = find(def, s, c.id, TEAM); apply(addTime(ns, sec), ev); };
  if (task) {
    const sec = taskSeconds(levelOf(task.clue?.tool ?? 'social', def.n));
    const wrong = () => apply(addTime(s, 30));
    const names = def.suspects.map((x) => x.name);
    const close = <button onClick={() => setTask(null)} className="w-full mt-3 py-2 rounded-xl bg-white/5 text-white/70 text-xs font-bold">{t('notNow')}</button>;
    if (task.w) return <div><SocialTask w={task.w} seed={def.seed} t={t} onWrong={wrong} onSolved={() => { setTask(null); apply(addTime(calm(def, s, task.w!.id), sec)); }} />{close}</div>;
    const cl = task.clue!;
    const solved = () => { setTask(null); const [ns, ev] = readClue(def, s, cl.id, TEAM); apply(addTime(ns, sec), ev); };
    return <div>{cl.tool === 'forensic' ? <ForensicTask clue={cl} seed={def.seed} names={names} t={t} onSolved={solved} onWrong={wrong} />
      : <CyberTask clue={cl} seed={def.seed} t={t} onSolved={solved} onWrong={wrong} />}{close}</div>;
  }
  if (puzzle) {
    const done = () => { take(puzzle, LOOK_SECONDS.puzzle); setPuzzle(null); };
    const wrong = () => apply(addTime(s, LOOK_SECONDS.wrongFrame));
    return (
      <div>
        {puzzle.look ? <CctvPuzzleView clue={puzzle} seed={def.seed} t={t} onSolved={done} onWrong={wrong} /> : <CallsPuzzleView clue={puzzle} seed={def.seed} t={t} onSolved={done} onWrong={wrong} />}
        <button onClick={() => setPuzzle(null)} className="w-full mt-3 py-2 rounded-xl bg-white/5 text-white/70 text-xs font-bold">{t('notNow')}</button>
      </div>
    );
  }
  return (
    <div>
      <p className="text-white font-black text-lg">{KIND_EMOJI[place.kind] ?? '📍'} {place.name}</p>
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-3 mb-2">{t('search')}</p>
      <SceneSearch def={def} s={s} place={place} t={t} onLook={(c) => {
        if (!c) { apply(addTime(s, LOOK_SECONDS.empty)); return; }
        if (c.look || c.call) { setPuzzle(c); return; }
        take(c, LOOK_SECONDS.clue);
      }} />
      {foundHere.length > 0 && <div className="grid gap-2 mt-3">{foundHere.map((c) => (
        <div key={c.id} className="rounded-xl bg-amber-400/10 border border-amber-400/30 p-3">
          <p className="text-amber-50 text-sm">🔎 {clueText(c, blood)}</p>
          {c.tool && TEAM.includes(c.tool) && !s.read.includes(c.id) && (
            <button onClick={() => setTask({ clue: c })} className="mt-2 w-full rounded-lg py-1.5 text-xs font-black text-white" style={{ background: memberOf(c.tool).colour }}>{memberOf(c.tool).emoji} {t('askMember', { name: memberOf(c.tool).name })}</button>
          )}
          {c.tool && TEAM.includes(c.tool) && s.read.includes(c.id) && <p className="text-[11px] mt-1 font-bold" style={{ color: memberOf(c.tool).colour }}>✓ {t('memberRead', { name: memberOf(c.tool).name })}</p>}
        </div>
      ))}</div>}
      {witnesses.length > 0 && s.stage < 2 && <p className="text-white/50 text-xs mt-4">{t('talkLater')}</p>}
      {witnesses.length > 0 && s.stage >= 2 && (
        <>
          <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('people')}</p>
          {witnesses.map((w) => (
            <div key={w.id} className="rounded-2xl bg-black/20 p-3 mb-2">
              <p className="text-white font-bold text-sm">🗣️ {w.name} <span className="text-white/50 font-normal">· {w.role}</span></p>
              {w.shy && TEAM.includes('social') && !s.read.includes(`talk:${w.id}`) && (
                <>
                  <p className="text-white/60 text-xs mt-1">{t('shyLine')}</p>
                  <button onClick={() => setTask({ w })} className="mt-2 w-full rounded-lg py-1.5 text-xs font-black text-white" style={{ background: memberOf('social').colour }}>{memberOf('social').emoji} {t('askMember', { name: memberOf('social').name })}</button>
                </>
              )}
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
          {suspects.map((x) => <Interview key={x.id} def={def} s={s} x={x} blood={blood} t={t} tools={TEAM} apply={apply} clueText={clueText} />)}
        </>
      )}
    </div>
  );
}

function StartOver({ t, onYes }: { t: TFn; onYes: () => void }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <div className="mt-2 rounded-2xl bg-red-500/10 p-3 text-center"><p className="text-white/80 text-xs">{t('startOverSure')}</p>
        <div className="flex gap-2 mt-2"><button onClick={() => setSure(false)} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-bold">{t('keepIt')}</button>
          <button onClick={onYes} className="flex-1 py-2 rounded-xl bg-red-500 text-white text-xs font-black">{t('startOver')}</button></div></div>
    : <button onClick={() => setSure(true)} className="w-full mt-2 py-2 rounded-2xl bg-white/5 text-white/70 text-xs font-bold">{t('startOver')}</button>;
}

function diaryLine(def: CaseDef, e: NonNullable<CaseState['log']>[number], t: TFn, blood: boolean): string {
  const name = (id?: string) => def.suspects.find((x) => x.id === id)?.name ?? def.places.find((p) => p.id === id)?.name ?? '';
  switch (e.k) {
    case 'found': { const c = def.clues.find((x) => x.id === e.id); return c ? `🔎 ${clueText(c, blood)}` : ''; }
    case 'stage': return `📂 ${t('newStage', { s: e.n ?? 1, name: t(`stage_${e.n ?? 1}`) })}`;
    case 'visit': return `📍 ${t('diaryVisit', { place: name(e.id) })}`;
    case 'cleared': return `✅ ${t('diaryCleared', { name: name(e.id) })}`;
    case 'lie': return `❗ ${t('diaryLie', { name: name(e.id) })}`;
    case 'wrong': return `✖️ ${t('wrongName', { name: name(e.id) })}`;
    case 'right': return `🔒 ${t('rightName', { name: name(e.id) })}`;
    case 'fight': return `🥊 ${t('diaryFight')}`;
    case 'chase': return `🏃 ${t('diaryChase')}`;
  }
  return '';
}
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function Notebook({ def, s, blood, t }: { def: CaseDef; s: CaseState; blood: boolean; t: TFn }) {
  const [tab, setTab] = useState<'board' | 'diary'>('board');
  if (tab === 'diary') {
    const lines = (s.log ?? []).slice().reverse();
    return (
      <>
        <NotebookTabs tab={tab} setTab={setTab} t={t} />
        {lines.length === 0 && <p className="text-white/50 text-sm">{t('diaryEmpty')}</p>}
        {lines.map((e, i) => { const txt = diaryLine(def, e, t, blood); return txt && (
          <div key={i} className="flex gap-3 py-2 border-b border-white/5"><span className="text-white/40 font-mono text-xs w-10 shrink-0 pt-0.5">{mmss(e.at)}</span><p className="text-white/85 text-sm">{txt}</p></div>
        ); })}
      </>
    );
  }
  return <NotebookBoard def={def} s={s} blood={blood} t={t} tabs={<NotebookTabs tab={tab} setTab={setTab} t={t} />} />;
}
function NotebookTabs({ tab, setTab, t }: { tab: 'board' | 'diary'; setTab: (v: 'board' | 'diary') => void; t: TFn }) {
  return (
    <div className="flex gap-1 mb-3 rounded-xl bg-white/5 p-1">
      {(['board', 'diary'] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={`flex-1 py-1.5 rounded-lg text-xs font-black ${tab === k ? 'bg-amber-400 text-black' : 'text-white/70'}`}>{t(k === 'board' ? 'board' : 'diary')}</button>)}
    </div>
  );
}
function NotebookBoard({ def, s, blood, t, tabs }: { def: CaseDef; s: CaseState; blood: boolean; t: TFn; tabs: ReactNode }) {
  const found = def.clues.filter((c) => s.found.includes(c.id));
  const suspects = def.suspects.filter((x) => s.known.includes(x.id));
  return (
    <>
      {tabs}
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-2">{t('clues')} · {found.length}</p>
      {found.length === 0 && <p className="text-white/50 text-sm">{t('noClues')}</p>}
      {found.map((c) => <p key={c.id} className="rounded-xl bg-white/5 text-white/85 text-sm p-3 mb-2">🔎 {clueText(c, blood)} <span className="text-white/40 text-xs">· {def.places.find((p) => p.id === c.place)?.name}</span></p>)}
      <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-4 mb-2">{t('board')} · {suspects.length}</p>
      {suspects.map((x) => (
        <div key={x.id} className="rounded-xl bg-white/5 p-3 mb-2 border-l-4" style={{ borderColor: s.cleared.includes(x.id) ? '#34d399' : x.guilty && s.caughtLie ? '#f87171' : '#facc15' }}>
          <p className="text-white font-bold text-sm">👤 {x.name} <span className="text-white/50 font-normal">· {x.role}</span></p>
          <p className="text-white/50 text-xs">📍 {def.places.find((p) => p.id === x.place)?.name}</p>
          {found.filter((c) => c.opens?.includes(x.id) || (c.id === x.proof && s.shown.includes(`${x.id}:${c.id}`))).map((c) => (
            <p key={c.id} className="text-white/75 text-xs mt-1">📌 {clueText(c, blood)}</p>
          ))}
          {s.cleared.includes(x.id) && <p className="text-emerald-300 text-xs font-black mt-1">{t('cleared')}</p>}
          {x.guilty && s.caughtLie && <p className="text-red-300 text-xs font-black mt-1">{t('lieCaught')}</p>}
        </div>
      ))}
    </>
  );
}

function Move({ def, s, t, blood, highest, apply, onNearMiss }: { def: CaseDef; s: CaseState; t: TFn; blood: boolean; highest: number; apply: (ns: CaseState, ev?: Event[]) => void; onNearMiss: () => void }) {
  const TEAM = useContext(TeamCtx);
  const fightsLeft = fightsNeeded(def) - s.fightsWon - s.skips;
  const [mode, setMode] = useState<null | 'watch' | 'fight' | 'chase' | 'defuse'>(null);
  // stake-outs: watch first (kept for this visit; a spotted suspect starts the chase further ahead)
  const [watched, setWatched] = useState<null | 'clean' | 'spotted'>(def.move.kind === 'stakeout' && s.fightsWon + s.skips === 0 ? null : 'clean');
  // faster music in fights and chases, and the siren when a chase starts (round 20)
  useEffect(() => { musicMood(mode === 'fight' || mode === 'chase' ? 'fight' : 'calm'); if (mode === 'chase') sfx.siren(); }, [mode]);
  const idx = s.fightsWon + s.skips;
  const next = def.move.fights[idx];
  const needRescue = !!def.move.rescue && (s.rescued ?? 0) < def.move.rescue;
  const needDefuse = !!def.move.defuse && (s.defused ?? 0) < def.move.defuse;
  const culpritName = def.suspects.find((x) => x.guilty)?.name ?? '';
  const easy = loadEasyFights();
  return (
    <div className="rounded-3xl bg-white/5 border border-white/10 p-4">
      <p className="text-white font-black">🚨 {t(`move_${def.move.kind}`)}</p>
      <p className="text-white/85 text-sm mt-2">{def.move.text}</p>
      {!watched && (
        <button onClick={() => setMode('watch')} className="w-full mt-4 py-3 rounded-2xl bg-indigo-500 text-white font-black">👀 {t('soStart')}</button>
      )}
      {watched && fightsLeft > 0 && next && (
        <>
          <p className="text-white/60 text-xs mt-3">{t('fightOf', { n: idx + 1, of: fightsNeeded(def) })} · {next.foes.map((k) => t(`foe_${k}`)).join(', ')}</p>
          <div className="mt-2 flex gap-2">
            <button onClick={() => setMode('fight')} className="flex-1 py-3 rounded-2xl bg-red-500 text-white font-black">👊 {t('fight')}</button>
            {canSkipFight(s) && <button onClick={() => { const [ns, ev] = fightOver(def, s, false, true, TEAM); apply(ns, ev); }} className="py-3 px-4 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('skipFight')}</button>}
          </div>
          {s.fightsLost > 0 && !canSkipFight(s) && <p className="text-white/50 text-[11px] mt-2">{t('fTryAgain')}</p>}
          {canSkipFight(s) && <p className="text-white/50 text-[11px] mt-2">{t('fSkipNote')}</p>}
        </>
      )}
      {watched && fightsLeft <= 0 && needRescue && <RescueView n={def.move.rescue!} t={t} evacuate={def.move.kind === 'evacuate'} onDone={() => { const [ns, ev] = rescueAll(def, s, TEAM); apply(addTime(ns, 30 * def.move.rescue!), ev); }} />}
      {watched && fightsLeft <= 0 && !needRescue && needDefuse && (
        <button onClick={() => setMode('defuse')} className="w-full mt-4 py-3 rounded-2xl bg-orange-500 text-white font-black">🧯 {t('dfStart', { n: (s.defused ?? 0) + 1, of: def.move.defuse! })}</button>
      )}
      {mode === 'defuse' && <DefuseView seed={def.seed} device={s.defused ?? 0} of={def.move.defuse ?? 1} t={t} onDone={(clean) => { setMode(null); const [ns, ev] = defuseOne(def, s, TEAM); apply(addTime(ns, clean ? 60 : 300), ev); }} />}
      {watched && fightsLeft <= 0 && !needRescue && !needDefuse && !s.chaseDone && def.move.chase && (
        <>
          <div className="mt-4 flex gap-2">
            <button onClick={() => setMode('chase')} className="flex-1 py-3 rounded-2xl bg-amber-400 text-black font-black">🏃 {t(`chase_${def.move.chase}`)}</button>
            {canSkipChase(s) && <button onClick={() => { const [ns, ev] = chaseOver(def, s, false, TEAM, true); apply(ns, ev); }} className="py-3 px-4 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('skipFight')}</button>}
          </div>
          {(s.chaseLost ?? 0) > 0 && <p className="text-white/50 text-[11px] mt-2">{canSkipChase(s) ? t('fSkipNote') : t('cTryAgain')}</p>}
        </>
      )}
      {mode === 'watch' && <StakeoutView seed={def.seed} name={culpritName} t={t} onDone={(spotted) => { setMode(null); setWatched(spotted ? 'spotted' : 'clean'); apply(addTime(s, 120)); }} />}
      {mode === 'fight' && next && (
        <FightView moves={{ lathi: hasMove('lathi', highest), partner: hasMove('partner', highest) }} foes={next.foes} seed={(def.seed ^ ((idx + 1) * 977) ^ (s.fightsLost * 31)) >>> 0} district={def.district} easy={easy} blood={blood}
          firstTime={def.n === 1 && idx === 0 && s.fightsLost === 0} t={t}
          onDone={(won) => { setMode(null); const [ns, ev] = fightOver(def, s, won, false, TEAM); apply(addTime(ns, 60), ev); }} />
      )}
      {mode === 'chase' && def.move.chase && (
        <ChaseView kind={def.move.chase} seed={(def.seed ^ 0x5eed ^ ((s.chaseLost ?? 0) * 131)) >>> 0} district={def.district} easy={easy} spotted={watched === 'spotted'} t={t}
          onNearMiss={onNearMiss}
          onDone={(caught) => { setMode(null); const [ns, ev] = chaseOver(def, s, caught, TEAM); apply(addTime(ns, 60), ev); }} />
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
  const q = def.court.find((x) => !s.answers[x.id]);
  const answered = def.court.filter((x) => s.answers[x.id]);
  const right = answered.filter((x) => s.answers[x.id] === x.answer).length;
  // the case's strength: starts from the evidence order, moves with each answer
  const strength = Math.round(courtScore(def, s) * 100);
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
        <>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-white/60 text-xs font-bold w-24">{t('caseStrength')}</span>
            <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-amber-400 transition-all" style={{ width: `${strength}%` }} /></div>
          </div>
          {answered.map((x) => (
            <div key={x.id} className="mt-3 text-xs">
              <p className="text-white/55">🧑‍⚖️ {x.text}</p>
              <p className={s.answers[x.id] === x.answer ? 'text-emerald-200' : 'text-red-200'}>{s.answers[x.id] === x.answer ? '✓' : '✗'} {clueText(def.clues.find((c) => c.id === s.answers[x.id])!, blood)}</p>
            </div>
          ))}
          {q && (
            <div className="mt-4 rounded-2xl bg-black/30 p-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center shrink-0" aria-hidden>🧑‍⚖️</div>
                <div>
                  <p className="text-white/50 text-[10px] font-black uppercase tracking-widest">{t('defence', { n: answered.length + 1, of: def.court.length })}</p>
                  <p className="text-white text-sm mt-0.5">{q.text}</p>
                </div>
              </div>
              <p className="text-white/60 text-xs mt-3">{t('answerWith')}</p>
              <div className="grid gap-1.5 mt-1.5">
                {found.map((c) => <button key={c.id} onClick={() => apply(answer(def, s, q.id, c.id))} className="text-left rounded-xl bg-white/5 px-3 py-2 text-white/85 text-xs">🔎 {clueText(c, blood)}</button>)}
              </div>
            </div>
          )}
          {!q && <p className="text-white/70 text-sm mt-3">{t('verdictWait', { n: right, of: def.court.length })}</p>}
        </>
      )}
    </div>
  );
}
