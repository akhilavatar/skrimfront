/**
 * India Unbound — Crime Branch cases in Mayanagri 2.0, a made-up city inspired
 * by Mumbai. 10 districts of 1,000 cases; each case is a full investigation
 * in 5 stages that takes 15 to 30 minutes and saves after every stage.
 *
 * Two views: the case map (districts and cases), and one case
 * (components/unbound/CaseView.tsx). 18+: fighting, blood and crime stories;
 * blood can be turned off in settings.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Settings } from 'lucide-react';
import { useGameNav } from '../lib/gameNav';
import { DISTRICTS, DISTRICT_SIZE } from '../lib/unbound/districts';
import { casesAvailable, ensureCase, isStory } from '../lib/unbound/levels';
import { cachedAll, caseOpen, districtOpen, highestDone, loadAll, nextInDistrict, starsAt, UNLOCK_AFTER, type AllProgress } from '../lib/unbound/progress';
import { OUTFITS, outfitsOwned } from '../lib/unbound/unlocks';
import { loadOutfit } from '../lib/unbound/settings';
import { setOutfitColour } from '../lib/unbound/city/render3d';
import { allSaves, localSaves } from '../lib/unbound/saves';
import { ageSeen, markAgeSeen, saveBlood } from '../lib/unbound/settings';
import { useUnboundT } from '../lib/unbound/i18n';
import { CaseView } from '../components/unbound/CaseView';
import { SettingsSheet } from '../components/unbound/SettingsSheet';
import { endlessNext, friendFor, specialFor } from '../lib/unbound/daily';
import { readBeat, readGroup, readRef } from '../lib/unbound/share';
import { fetchSpecialToday, type SpecialToday } from '../lib/unbound/specialApi';
import { DISTRICT_COUNT } from '../lib/unbound/districts';

/** The daily case, the weekly city challenge and (after the last case) endless cases (round 19). */
function SpecialCards({ all, onSpecial }: { all: AllProgress; onSpecial: (kind: 'daily' | 'weekly' | 'endless') => void }) {
  const { t } = useUnboundT();
  const [today, setToday] = useState<null | { daily: SpecialToday; weekly: SpecialToday }>(null);
  useEffect(() => { let alive = true; void fetchSpecialToday().then((v) => { if (alive) setToday(v); }).catch(() => {}); return () => { alive = false; }; }, []);
  // the daily and weekly cases open once the team is complete (after case 20)
  if (highestDone(all) < 20) return null;
  const line = (x: SpecialToday | undefined, fresh: string) => (x?.mine ? t('spDoneLine', { score: fmt(x.mine.score), rank: fmt(x.rank ?? 1), players: fmt(x.players) }) : fresh);
  const allDone = highestDone(all) >= DISTRICT_COUNT * DISTRICT_SIZE;
  return (
    <div className="grid grid-cols-2 gap-2 mb-3">
      <button onClick={() => onSpecial('daily')} className="rounded-2xl p-3 text-left bg-sky-500/15 border border-sky-300/40">
        <p className="text-white font-black text-sm">📰 {t('spDailyTitle')}</p>
        <p className="text-white/70 text-[11px] leading-snug mt-0.5">{line(today?.daily, t('spDailyLine'))}</p>
      </button>
      <button onClick={() => onSpecial('weekly')} className="rounded-2xl p-3 text-left bg-rose-500/15 border border-rose-300/40">
        <p className="text-white font-black text-sm">🏙️ {t('spWeeklyTitle')}</p>
        <p className="text-white/70 text-[11px] leading-snug mt-0.5">{line(today?.weekly, t('spWeeklyLine'))}</p>
      </button>
      {allDone && (
        <button onClick={() => onSpecial('endless')} className="col-span-2 rounded-2xl p-3 text-left bg-violet-500/15 border border-violet-300/40">
          <p className="text-white font-black text-sm">♾️ {t('spEndless', { n: fmt(endlessNext()) })}</p>
          <p className="text-white/70 text-[11px] leading-snug mt-0.5">{t('spEndlessLine')}</p>
        </button>
      )}
    </div>
  );
}

const fmt = (n: number) => n.toLocaleString('en-IN');
/** Districts that have cases so far (players never see a total). */
const districtsMade = () => Math.max(1, Math.ceil(casesAvailable() / DISTRICT_SIZE));

function CaseMap({ all, onPlay, onSpecial }: { all: AllProgress; onPlay: (n: number) => void; onSpecial: (kind: 'daily' | 'weekly' | 'endless') => void }) {
  const { t } = useUnboundT();
  const [d, setD] = useState(1);
  const [page, setPage] = useState(0);
  const dist = DISTRICTS[d - 1];
  const next = nextInDistrict(all, d);
  const first = (d - 1) * DISTRICT_SIZE + 1;
  const last = Math.min(d * DISTRICT_SIZE, casesAvailable());
  const PER = 30;
  const from = first + page * PER, to = Math.min(last, from + PER - 1);
  useEffect(() => { setPage(Math.max(0, Math.floor((Math.min(next, last) - first) / PER))); }, [d, next, first, last]);
  // this phone's save straight away, then any newer one from another phone
  const [saved, setSaved] = useState(() => localSaves()[0]);
  useEffect(() => { let alive = true; void allSaves().then((v) => { if (alive && v[0]) setSaved(v[0]); }).catch(() => {}); return () => { alive = false; }; }, []);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        {saved && caseOpen(all, saved.caseNo) && (
          <button onClick={() => onPlay(saved.caseNo)} className="w-full rounded-2xl p-4 mb-3 flex items-center gap-3 text-left bg-gradient-to-r from-amber-500/30 to-amber-300/10 border border-amber-300/40">
            <span className="text-3xl" aria-hidden>📂</span>
            <span className="flex-1"><span className="block text-white font-black">{t('continue', { n: fmt(saved.caseNo) })}</span><span className="block text-white/70 text-xs">{t('continueStage', { s: saved.saved.s.stage })} · {t(`stage_${saved.saved.s.stage}`)}</span></span>
          </button>
        )}
        <SpecialCards all={all} onSpecial={onSpecial} />
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {DISTRICTS.slice(0, districtsMade()).map((x) => {
            const isOpen = districtOpen(all, x.id);
            return (
              <button key={x.id} onClick={() => isOpen && setD(x.id)} disabled={!isOpen}
                className={`shrink-0 w-32 rounded-2xl p-3 text-left border ${d === x.id ? 'border-amber-300' : 'border-white/10'}`} style={{ background: `linear-gradient(160deg, ${x.roofs[0]}, ${x.road})` }}>
                <p className="text-2xl leading-none">{isOpen ? x.emoji : '🔒'}</p>
                <p className="text-white font-black text-sm mt-1 drop-shadow">{t(`district_${x.id}`)}</p>
                <p className="text-white/85 text-[11px] font-bold drop-shadow">{isOpen ? `★ ${fmt(all[x.id - 1]?.totalStars ?? 0)}` : t('districtLocked', { n: fmt((x.id - 2) * DISTRICT_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        {next <= last && (
          <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${dist.roofs[0]}, #14161c)` }}>
            <span className="text-3xl" aria-hidden>🕵️</span>
            <span className="flex-1"><span className="block text-white font-black">{t('case', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{t(`district_${d}`)} · {t('city')}</span></span>
            <span className="px-4 py-2 rounded-xl bg-amber-400 text-black text-sm font-black">{t('play')}</span>
          </button>
        )}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
            const open = caseOpen(all, n);
            const stars = starsAt(all, n);
            const story = isStory(n), big = n % 100 === 0, challenge = n % 10 === 0;
            return (
              <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={t('case', { n: fmt(n) })}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center border ${open ? (story ? 'bg-rose-500/20 border-rose-300/60' : challenge ? 'bg-amber-400/15 border-amber-300/50' : 'bg-white/5 border-white/10') : 'bg-white/[0.02] border-white/5'}`}>
                {open ? <span className="text-white font-black text-sm">{story ? '📖' : big ? '💥' : challenge ? '⭐' : fmt(n)}</span> : <Lock className="w-4 h-4 text-white/50" />}
                <span className="text-[10px] text-amber-300 leading-none mt-0.5">{stars ? '★'.repeat(stars) : ' '}</span>
              </button>
            );
          })}
        </div>
        <div className="flex justify-between mt-3">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">‹</button>
          <button disabled={to >= last} onClick={() => setPage((p) => p + 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">›</button>
        </div>
        {to >= casesAvailable() && <p className="text-center text-white/40 text-xs mt-4">{t('moreSoon')}</p>}
        <p className="text-white/45 text-[11px] leading-snug mt-6 text-center">ℹ️ {t('madeUp')}</p>
      </div>
    </div>
  );
}

export default function IndiaUnboundScreen() {
  const { t } = useUnboundT();
  const nav = useGameNav();
  const [params] = useSearchParams();
  const playing = Number(params.get('level') || 0);
  const kind = params.get('special');
  const endlessK = Number(params.get('k') || 0) || endlessNext();
  // a friend's case from a "Solve it faster" or group board link (round 21)
  const friendCode = params.get('friend'), groupCode = params.get('group'), beatP = params.get('beat'), minsP = params.get('mins');
  const special = useMemo(() => {
    const g = readGroup(groupCode);
    if (g) return friendFor(g.ref, g.entries[0]?.score ?? null, g.entries[0]?.mins ?? null, g);
    if (friendCode) return friendFor(readRef(friendCode), readBeat(beatP), readBeat(minsP, 600));
    return specialFor(kind, Date.now(), endlessK);
  }, [kind, endlessK, friendCode, groupCode, beatP, minsP]);
  const [all, setAll] = useState<AllProgress>(cachedAll);
  const reload = useCallback(() => { void loadAll().then(setAll); }, []);
  useEffect(reload, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  // a story mission's district loads first (round 22: stories load one district at a time)
  const [readyCase, setReadyCase] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let alive = true; setLoadFailed(false);
    ensureCase(playing).then(() => { if (alive) setReadyCase(playing); }).catch(() => { if (alive) setLoadFailed(true); });
    return () => { alive = false; };
  }, [playing]);
  const playSpecial = (k: 'daily' | 'weekly' | 'endless') => nav.openLevel(k === 'endless' ? { special: k, k: String(endlessNext()) } : { special: k });
  const [settings, setSettings] = useState(false);
  const [age, setAge] = useState(() => !ageSeen());
  // wear the chosen outfit, if it's still owned
  useEffect(() => {
    const own = outfitsOwned((n) => starsAt(all, n) > 0, highestDone(all));
    const o = loadOutfit();
    setOutfitColour(OUTFITS[own.includes(o) ? o : 0].colour);
  }, [all]);
  return (
    <div className="h-[100dvh] bg-[#14161c] flex flex-col overflow-hidden">
      {special && !age ? (
        <CaseView key={`${special.kind}:${special.period ?? special.k}`} caseNo={special.def.n} all={all} special={special} onSaved={reload} onMap={() => nav.toMap()}
          onNext={() => nav.openLevel({ special: 'endless', k: String((special.k ?? 1) + 1) })} />
      ) : playing > 0 && !age && readyCase !== playing ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-white/70 text-sm">{loadFailed ? t('loadFailed') : t('loading')}</p>
          {loadFailed && <button onClick={() => nav.toMap()} className="px-5 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('cases')}</button>}
        </div>
      ) : playing > 0 && !age ? (
        <CaseView key={playing} caseNo={playing} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">🕵️ {t('title')} <span className="ml-1 align-middle px-1.5 py-0.5 rounded-md bg-red-500/30 text-red-100 text-[10px] font-bold">{t('ageNote')}</span></h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setSettings(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5 text-white" /></button>
          </div>
          {settings && <SettingsSheet onClose={() => setSettings(false)} outfits={outfitsOwned((n) => starsAt(all, n) > 0, highestDone(all))} />}
          <CaseMap all={all} onPlay={play} onSpecial={playSpecial} />
        </>
      )}
      {/* the 18+ note shows before any case, a friend's link included */}
      {age && (
        <div className="fixed inset-0 z-[310] bg-black/80 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('ageTitle')}>
          <div className="w-full max-w-sm rounded-3xl bg-[#14161c] border border-amber-300/30 p-5">
            <p className="text-white font-black text-lg mb-1">🕵️ {t('ageTitle')} <span className="ml-1 px-1.5 py-0.5 rounded-md bg-red-500/30 text-red-100 text-xs">{t('ageNote')}</span></p>
            <p className="text-white/85 text-sm leading-relaxed">{t('ageBody')}</p>
            <p className="text-white/50 text-xs mt-2">{t('madeUp')}</p>
            <button onClick={() => { markAgeSeen(); setAge(false); }} className="w-full mt-4 py-3 rounded-2xl bg-amber-400 text-black font-black">{t('ageOk')}</button>
            <button onClick={() => { saveBlood(false); markAgeSeen(); setAge(false); }} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('ageNoBlood')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
