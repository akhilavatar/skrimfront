/**
 * Vanik — the trading strategy game. Grow a trading house from one bullock
 * cart: build workshops, cart roads and river boats, sell at the haats, and
 * win by Pratishtha (good name), not just money. An original game: its
 * rules, goods, scoring, names and art are our own.
 *
 * All money in the game is play ₹. Nothing can be bought or cashed out.
 * Solo scenarios pay Skrim coins (with a daily limit on the server).
 *
 * /games/vanik            the scenario list
 * /games/vanik?level=n    scenario n
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { botMove } from '../lib/vanik/bot';
import { readBeat, type GameLog } from '../lib/vanik/share';
import { ShareVanik } from '../components/vanik/ShareVanik';
import { GOODS, type GoodId } from '../lib/vanik/goods';
import { inr, useVanikT } from '../lib/vanik/i18n';
import { cachedAll, levelOpen, loadAll, nextInRegion, regionOpen, saveLevel, starsAt, UNLOCK_AFTER, type RegionProgress } from '../lib/vanik/progress';
import { dailyKey, dailyScenario, freeScenario, MAP_SIZE, REGION_SIZE, specialOf, weekKey, weeklyScenario } from '../lib/vanik/maker';
import { ageOfMap } from '../lib/vanik/maps';
import { REGIONS, regionOf, regionsBuilt } from '../lib/vanik/regions';
import { flagsOpen, HELPERS, helpersOpen, loadFlag, saveFlag, unlockFor, type Unlock } from '../lib/vanik/kit';
import { getScenario, levelsAvailable } from '../lib/vanik/scenarios';
import {
  act, ageOf, dirtyRiver, goalMet, goalValue, happiness, isLegal, millCost, onlinePreview, railCost, routeCost, workBuilt, legalActions, linkOf, network, newGame, pratishtha, salePreview, scoreFor, starsFor, townOf, workshopsIn,
  type Action, type Goal, type ScenarioDef, type State,
} from '../lib/vanik/sim';
import { BOOST_PRICE, FARM_GOODS, type SeasonCard } from '../lib/vanik/seasons';
import { AGE_EMOJI, SOLAR_COST, WAREHOUSE_COST } from '../lib/vanik/ages';
import { GIFT, HUNDI_AMOUNT, hundiOwed, HUNDI_SEASONS, WORK_EMOJI } from '../lib/vanik/shreni';
import { OWNER, STYLE_ICON, VanikMap } from '../components/vanik/VanikMap';
import { FriendsView, openMaps } from '../components/vanik/FriendsView';
import { GUIDE_DEF, GUIDE_STEPS, guideDone, markGuideDone } from '../lib/vanik/guide';
import { isChecked, NOTES, noteFor, type Note } from '../lib/vanik/notes';
import { loadSound, saveSound, soundFor, VanikSound, type SoundSettings } from '../lib/vanik/sound';
import { markStorySeen, setStoryOn, STORY_PAGES, storyOn, storySeen } from '../lib/vanik/story';
import { LANGS, setLang } from '../lib/vanik/i18n';

const HELP_KEY = 'vanik_help_seen';

type TFn = (k: string, v?: Record<string, string | number>) => string;
export function goalText(t: TFn, g: Goal, def?: ScenarioDef): string {
  const n = inr(g.target);
  if (g.kind.startsWith('sell_')) return t('goalSell', { n, good: t(g.kind.slice(5)) });
  if (g.kind === 'reach') return t('goalReach', { n, town: def && g.town !== undefined ? t(townOf(def, g.town).name) : '' });
  return t(`goal_${g.kind}`, { n });
}

// ---------------------------------------------------------------- scenario list

const SPECIAL_ICON = (local: number) => (local === REGION_SIZE ? '🎪' : local % MAP_SIZE === 0 ? '👑' : local % 10 === 0 ? '⚡' : null);
const playedKey = (w: 'daily' | 'weekly') => (w === 'daily' ? `vanik_daily_${dailyKey()}` : `vanik_weekly_${weekKey()}`);
const playedStars = (w: 'daily' | 'weekly') => { try { return Number(localStorage.getItem(playedKey(w)) || 0); } catch { return 0; } };

function ScenarioList({ all, onPlay, onSpecial, onFriends, onFree }: { all: RegionProgress; onPlay: (n: number) => void; onSpecial: (w: 'daily' | 'weekly') => void; onFriends: () => void; onFree: (region: number, mapNo: number) => void }) {
  const { t } = useVanikT();
  const avail = levelsAvailable();
  const [region, setRegion] = useState(1);
  const base = (region - 1) * REGION_SIZE;
  const next = Math.min(nextInRegion(all, region), avail);
  const [mapNo, setMapNo] = useState(() => Math.ceil((next - base) / MAP_SIZE));
  const [help, setHelp] = useState(false);
  const [house, setHouse] = useState(false);
  const [notes, setNotes] = useState(false);
  const reg = regionOf(region);
  const from = base + (mapNo - 1) * MAP_SIZE + 1, to = Math.min(avail, from + MAP_SIZE - 1);
  const nextDef = getScenario(next);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-2 -mx-1 px-1">
          {REGIONS.slice(0, regionsBuilt()).map((rg) => {
            const isOpen = regionOpen(all, rg.id);
            return (
              <button key={rg.id} disabled={!isOpen} onClick={() => { setRegion(rg.id); setMapNo(1); }} aria-label={`${t(rg.name)}${isOpen ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border ${rg.id === region ? 'border-white' : 'border-white/10'} ${isOpen ? '' : 'opacity-40'}`}
                style={{ background: `linear-gradient(135deg, ${rg.rim}, ${rg.ground})` }}>
                <p className="text-2xl leading-none">{isOpen ? rg.emoji : '🔒'}</p>
                <p className="text-white font-black text-sm mt-1">{t(rg.name)}</p>
                <p className="text-white/60 text-[11px] font-bold">{isOpen ? `★ ${inr(all[rg.id - 1]?.totalStars ?? 0)}` : t('regionLocked', { n: inr((rg.id - 2) * REGION_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <button onClick={() => onPlay(next === 1 && !guideDone() ? -1 : next)} className="w-full rounded-2xl p-4 mb-3 flex items-center gap-3 text-left bg-gradient-to-r from-orange-500 to-amber-400">
          <span className="text-3xl" aria-hidden="true">{AGE_EMOJI[ageOf(nextDef)]}</span>
          <span className="flex-1 min-w-0"><span className="block text-black font-black">{t('scenario', { n: inr(next) })}</span><span className="block text-black/70 text-xs truncate">{goalText(t, nextDef.goal, nextDef)}</span></span>
          <span className="px-4 py-2 rounded-xl bg-black text-white text-sm font-black">▶</span>
        </button>
        <div className="grid grid-cols-2 gap-2 mb-3">
          {(['daily', 'weekly'] as const).map((w) => {
            const done = playedStars(w);
            return (
              <button key={w} onClick={() => onSpecial(w)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <span className="block text-xl" aria-hidden="true">{w === 'daily' ? '🌅' : '🏆'}</span>
                <span className="block text-white font-black text-sm">{t(w)}</span>
                <span className="block text-white/55 text-[11px]">{done ? `${'★'.repeat(done)} · ${t('doneToday')}` : t(`${w}Line`)}</span>
              </button>
            );
          })}
        </div>
        {!guideDone() && (
          <button onClick={() => onPlay(-1)} className="w-full rounded-2xl bg-amber-300/15 border border-amber-300/40 p-3 mb-3 flex items-center gap-3 text-left">
            <span className="text-2xl" aria-hidden="true">📒</span>
            <span className="flex-1"><span className="block text-white font-black text-sm">{t('guide')}</span><span className="block text-white/60 text-[11px]">{t('guideLine')}</span></span>
          </button>
        )}
        <button onClick={onFriends} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">👥</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('friends')}</span><span className="block text-white/55 text-[11px]">{t('friendsLine')}</span></span>
        </button>
        {levelOpen(all, from) && (
          <button onClick={() => onFree(region, mapNo)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-2 flex items-center gap-3 text-left">
            <span className="text-2xl" aria-hidden="true">🗺️</span>
            <span className="flex-1"><span className="block text-white font-black text-sm">{t('freePlay')}</span><span className="block text-white/55 text-[11px]">{t('freePlayLine', { map: t(reg.maps[mapNo - 1].key) })}</span></span>
          </button>
        )}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button onClick={() => setHouse(true)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left text-white text-sm font-bold">🏠 {t('house')}</button>
          <button onClick={() => setHelp(true)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left text-white text-sm font-bold">📜 {t('howTo')}</button>
        </div>
        <button onClick={() => setNotes(true)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-4 text-left text-white text-sm font-bold">📚 {t('notes')}</button>
        {notes && <NotesSheet onClose={() => setNotes(false)} />}
        {help && <HelpSheet onClose={() => setHelp(false)} />}
        {house && <HouseSheet all={all} onClose={() => setHouse(false)} />}
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2 -mx-1 px-1">
          {reg.maps.map((m, i) => {
            const first = base + i * MAP_SIZE + 1;
            const isOpen = levelOpen(all, first);
            return (
              <button key={m.key} disabled={!isOpen} onClick={() => setMapNo(i + 1)} className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold border ${mapNo === i + 1 ? 'border-amber-300 bg-amber-300/15 text-white' : 'border-white/10 bg-white/5 text-white/70'} ${isOpen ? '' : 'opacity-40'}`}>
                {isOpen ? m.emoji : '🔒'} {t(m.key)}
              </button>
            );
          })}
        </div>
        <p className="text-white/50 text-[11px] mb-2">{AGE_EMOJI[ageOfMap(mapNo)]} {t(`age${ageOfMap(mapNo)}`)}</p>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
            const open = levelOpen(all, n);
            const stars = starsAt(all, n);
            const icon = SPECIAL_ICON(n - base);
            return (
              <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={`${t('scenario', { n })}${open ? '' : ', locked'}`}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center border ${n === next ? 'border-amber-300 bg-amber-300/15' : 'border-white/10 bg-white/5'} ${open ? '' : 'opacity-40'}`}>
                {open ? <span className="text-white font-black text-sm">{icon ?? inr(n)}</span> : <Lock className="w-4 h-4 text-white/50" />}
                <span className="text-[10px] text-amber-300 leading-none mt-0.5">{stars ? '★'.repeat(stars) : ' '}</span>
              </button>
            );
          })}
        </div>
        {to >= avail && <p className="text-center text-white/40 text-xs mt-4">{t('more')}</p>}
        <p className="text-center text-white/40 text-[11px] mt-2">{t('playMoney')}</p>
      </div>
    </div>
  );
}

/** Your trading house: helpers you've opened and your flag colour. */
function HouseSheet({ all, onClose }: { all: RegionProgress; onClose: () => void }) {
  const { t } = useVanikT();
  const highest = all.map((p) => p?.highestLevel ?? 0);
  const helpers = helpersOpen(highest);
  const flags = flagsOpen(highest);
  const [flag, setFlag] = useState(loadFlag);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-[#2a1d12] border border-white/10 p-5">
        <p className="text-white font-black text-lg">🏠 {t('house')}</p>
        <p className="text-white/70 text-xs font-bold mt-3">{t('helpers')}</p>
        {helpers.length === 0 ? <p className="text-white/50 text-xs mt-1">{t('noHelpers')}</p> : (
          <div className="mt-1 space-y-1">
            {HELPERS.filter((h) => helpers.includes(h.id)).map((h) => <p key={h.id} className="text-white text-sm">{h.emoji} <b>{t(`h_${h.id}`)}</b> <span className="text-white/60 text-xs">· {t(`h_${h.id}_does`)}</span></p>)}
          </div>
        )}
        <p className="text-white/70 text-xs font-bold mt-4">{t('flag')}</p>
        <div className="flex flex-wrap gap-2 mt-1">
          {flags.map((c) => (
            <button key={c} onClick={() => { setFlag(c); saveFlag(c); }} aria-label={c} className={`w-9 h-9 rounded-full border-2 ${flag === c ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />
          ))}
        </div>
        <button onClick={onClose} className="mt-5 w-full py-3 rounded-2xl bg-amber-400 text-black font-black">{t('gotIt')}</button>
      </div>
    </div>
  );
}

function RivalsSheet({ def, onStart }: { def: ScenarioDef; onStart: () => void }) {
  const { t } = useVanikT();
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-[#2a1d12] border border-white/10 p-5">
        {def.level > 0 && specialOf(def.level - (Math.ceil(def.level / REGION_SIZE) - 1) * REGION_SIZE) && (() => { const sp = specialOf(def.level - (Math.ceil(def.level / REGION_SIZE) - 1) * REGION_SIZE)!; const k = sp.kind === 'challenge' ? `ch_${sp.challenge}` : sp.kind; return <p className="text-white text-sm font-black mb-1">{t(k)} <span className="block text-white/60 text-xs font-normal">{t(`${k}_line`)}</span></p>; })()}
        <p className="text-amber-300 text-xs font-black">🎯 {goalText(t, def.goal, def)}</p>
        <p className="text-white font-black text-lg mt-1">{t('rivals')}</p>
        {def.bots.length === 0 ? <p className="text-white/70 text-sm mt-2">{t('noRivals')}</p> : (
          <div className="mt-2 space-y-2">
            {def.bots.map((b, i) => (
              <div key={i} className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
                <span className="w-9 h-9 rounded-full flex items-center justify-center text-lg shrink-0" style={{ background: OWNER[(i + 1) % 4] }} aria-hidden="true">{STYLE_ICON[b.style]}</span>
                <span><span className="block text-white font-black text-sm">{t(b.name)} <span className="text-white/50 text-[11px] font-bold">· {t(`level_${b.level}`)}</span></span><span className="block text-white/70 text-xs">{t(`style_${b.style}`)}</span></span>
              </div>
            ))}
          </div>
        )}
        <button onClick={onStart} className="mt-4 w-full py-3 rounded-2xl bg-amber-400 text-black font-black">{t('start')}</button>
      </div>
    </div>
  );
}

function StorySheet({ onDone }: { onDone: () => void }) {
  const { t } = useVanikT();
  const [page, setPage] = useState(0);
  const last = page === STORY_PAGES.length - 1;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl border border-amber-300/30 p-6" style={{ background: 'linear-gradient(160deg, #3f2a1c, #1c130b)' }}>
        <p className="text-4xl text-center" aria-hidden="true">{['👵', '🐂', '🤝'][page]}</p>
        <p className="text-white text-base leading-relaxed mt-3">{t(STORY_PAGES[page])}</p>
        <div className="flex gap-2 mt-5">
          <button onClick={onDone} className="flex-1 py-3 rounded-2xl bg-white/10 text-white/80 font-bold text-sm">{t('skip')}</button>
          <button onClick={() => (last ? onDone() : setPage(page + 1))} className="flex-1 py-3 rounded-2xl bg-amber-400 text-black font-black">{last ? t('start') : t('next1')}</button>
        </div>
      </div>
    </div>
  );
}

function SettingsSheet({ onClose, onStory }: { onClose: () => void; onStory: () => void }) {
  const { t, lang } = useVanikT();
  const [set, setSet] = useState<SoundSettings>(loadSound);
  const [story, setStory] = useState(storyOn);
  const change = (s: SoundSettings) => { setSet(s); saveSound(s); };
  const Row = ({ label, on, flip }: { label: string; on: boolean; flip: () => void }) => (
    <button onClick={flip} className="w-full flex items-center justify-between py-2.5 text-white text-sm font-bold"><span>{label}</span><span className={`w-11 h-6 rounded-full ${on ? 'bg-amber-400' : 'bg-white/20'} relative`}><span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${on ? 'left-5' : 'left-0.5'}`} /></span></button>
  );
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-[#2a1d12] border border-white/10 p-5">
        <p className="text-white font-black text-lg mb-2">⚙️ {t('settings')}</p>
        <Row label={t('music')} on={set.music} flip={() => change({ ...set, music: !set.music })} />
        <Row label={t('effects')} on={set.effects} flip={() => change({ ...set, effects: !set.effects })} />
        <Row label={t('storyOn')} on={story} flip={() => { setStory(!story); setStoryOn(!story); }} />
        <p className="text-white/70 text-xs font-bold mt-2 mb-1">{t('quality')}</p>
        <div className="flex gap-1.5">{(['auto', 'low', 'medium', 'high'] as const).map((q) => <button key={q} onClick={() => change({ ...set, quality: q })} className={`flex-1 py-2 rounded-xl text-xs font-bold ${set.quality === q ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}>{t(`q_${q}`)}</button>)}</div>
        <p className="text-white/40 text-[10px] mt-1">{t('qualityLine')}</p>
        <p className="text-white/70 text-xs font-bold mt-3 mb-1">{t('language')}</p>
        <div className="flex flex-wrap gap-1.5">{LANGS.map((l) => <button key={l.code} onClick={() => setLang(l.code)} className={`px-3 py-2 rounded-xl text-xs font-bold ${lang === l.code ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}>{l.name}</button>)}</div>
        <button onClick={onStory} className="mt-4 w-full py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold">📖 {t('replayStory')}</button>
        <button onClick={onClose} className="mt-2 w-full py-3 rounded-2xl bg-amber-400 text-black font-black">{t('gotIt')}</button>
      </div>
    </div>
  );
}

function HelpSheet({ onClose }: { onClose: () => void }) {
  const { t } = useVanikT();
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-3xl bg-[#2a1d12] border border-white/10 p-5">
        <p className="text-white font-black text-lg">📜 {t('howTo')}</p>
        <p className="text-white/80 text-sm mt-2 leading-relaxed">{t('howToBody')}</p>
        <p className="text-white/50 text-xs mt-3">{t('playMoney')}</p>
        <button onClick={onClose} className="mt-4 w-full py-3 rounded-2xl bg-amber-400 text-black font-black">{t('gotIt')}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one scenario

function Game({ levelNo, special, guide, free, beat = null, all, onSaved, onMap, onNext }: { levelNo: number; special?: 'daily' | 'weekly'; guide?: boolean; free?: { region: number; mapNo: number }; beat?: number | null; all: RegionProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const navigate = useNavigate();
  const { t } = useVanikT();
  const [def] = useState<ScenarioDef | null>(() => {
    try { return free ? freeScenario(free.region, free.mapNo) : guide ? GUIDE_DEF : special === 'daily' ? dailyScenario(regionsBuilt()) : special === 'weekly' ? weeklyScenario(regionsBuilt()) : getScenario(levelNo); } catch { return null; }
  });
  const open = !!def && (free ? openMaps(all).some((m) => m.region === free.region && m.mapNo === free.mapNo) : !!special || !!guide || levelOpen(all, levelNo));
  // the guided first game: one step at a time
  const [step, setStep] = useState(0);
  const coach = guide ? GUIDE_STEPS[step] ?? null : null;
  // helpers you've opened travel with you (never with the rivals)
  const [helpers] = useState(() => (guide ? [] : helpersOpen(all.map((p) => p?.highestLevel ?? 0))));
  const [flag] = useState(loadFlag);
  const [s, setS] = useState<State | null>(() => (def ? newGame(def, { helpers }) : null));
  // every move, yours and the rivals', for the time-lapse
  const logRef = useRef<GameLog>({ helpers, moves: [] });
  const [shareOpen, setShareOpen] = useState(false);
  const soundRef = useRef<VanikSound | null>(null);
  useEffect(() => {
    const snd = new VanikSound(loadSound(), def?.region ?? 1);
    soundRef.current = snd;
    const wake = () => snd.start();
    window.addEventListener('pointerdown', wake, { once: true });
    return () => { window.removeEventListener('pointerdown', wake); snd.dispose(); soundRef.current = null; };
  }, [def]);
  const lastTurn = useRef(1);
  useEffect(() => {
    if (!s) return;
    // sounds for what just happened: sales, a new season (and rain), the end
    if (s.trips.length) soundRef.current?.play('sell');
    if (s.turn !== lastTurn.current) { lastTurn.current = s.turn; soundRef.current?.play('season'); }
    soundRef.current?.rain(!s.over && (s.card.monsoon === 'heavy' || s.card.monsoon === 'good'));
  }, [s]);
  const [selected, setSelected] = useState<number | null>(def ? def.start.town : null);
  const [note, setNote] = useState<string | null>(null);
  const [help, setHelp] = useState(() => { if (guide) return false; try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [intro, setIntro] = useState(!guide);
  const scorePlay = useGameScoreSession(special === 'daily' ? 'vanik_daily' : special === 'weekly' ? 'vanik_weekly' : 'vanik_play');
  const finished = useRef(false);
  const nextOpen = !free && (guide || (!special && levelNo < levelsAvailable()));
  const region = Math.max(1, Math.ceil(levelNo / REGION_SIZE)), local = levelNo - (region - 1) * REGION_SIZE;
  const sp = special ? null : specialOf(local);
  const unlock: Unlock | null = special ? null : unlockFor(region, local);
  const say = (msg: string) => { setNote(msg); window.setTimeout(() => setNote((n) => (n === msg ? null : n)), 2200); };

  // the score session starts with the scenario
  useEffect(() => { if (open && !guide && !free) scorePlay.beginSession(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (coach) setSelected(coach.town); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = useCallback((next: State) => { setS(next); }, []);

  // the rivals play one move at a time, so you can watch their carts
  useEffect(() => {
    if (!s || s.over || s.current === 0) return;
    const id = window.setTimeout(() => { const a = botMove(s); if (a) { logRef.current.moves.push(a); apply(act(s, a)); } }, 650);
    return () => window.clearTimeout(id);
  }, [s, apply]);

  // the scenario ends: save, score, coins
  useEffect(() => {
    if (!s?.over || finished.current) return;
    finished.current = true;
    const won = goalMet(s);
    const stars = starsFor(s);
    const score = scoreFor(s);
    if (guide) {
      markGuideDone();
    } else if (free) {
      // a free map: nothing is scored or saved
    } else if (special) {
      void scorePlay.submitFinalScore(won ? score : 0);
      try { if (stars > playedStars(special)) localStorage.setItem(playedKey(special), String(stars)); } catch { /* ignore */ }
    } else void scorePlay.submitFinalScore(score, { level: levelNo, won });
    soundRef.current?.play(won ? 'win' : 'lose');
    if (won) {
      confetti({ particleCount: stars === 3 ? 160 : 90, spread: 80, origin: { y: 0.6 } });
      if (!special && !guide && !free) void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  }, [s, levelNo, special, guide, onSaved, scorePlay]);

  const doAction = (a: Action) => {
    if (!s || s.current !== 0 || s.over) return;
    if (!isLegal(s, a)) { say(t('notAllowed')); return; }
    if (coach && (!coach.move || !coach.move(a))) { say(t('tryStep')); return; }
    if (coach) setStep((n) => n + 1);
    if (a.kind !== 'sell' && a.kind !== 'online') soundRef.current?.play(soundFor(a.kind));
    logRef.current.moves.push(a);
    apply(act(s, a));
  };
  const restart = () => { if (!def) return; finished.current = false; logRef.current = { helpers, moves: [] }; setS(newGame(def, { helpers })); setSelected(def.start.town); if (!free) scorePlay.beginSession(); };

  if (!def || !s) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-white/80">{t('more')}</p>
        <button onClick={onMap} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold">{t('map')}</button>
      </div>
    );
  }
  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <Lock className="w-8 h-8 text-white/50" />
        <p className="text-white/80">{t('locked')}</p>
        <button onClick={onMap} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold">{t('map')}</button>
      </div>
    );
  }

  const me = s.players[0];
  const myTurn = s.current === 0 && !s.over;
  const goalNow = goalValue(s, def.goal);
  const name = (k: string) => t(k);
  const goodName = (g: GoodId) => t(g);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {help && <HelpSheet onClose={() => { setHelp(false); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} />}
      {!help && intro && s.turn === 1 && s.log.length === 0 && <RivalsSheet def={def} onStart={() => setIntro(false)} />}
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">{free ? `${t('freePlay')} · ${t(regionOf(free.region).maps[free.mapNo - 1].key)}` : guide ? t('guide') : special ? t(special) : t('scenario', { n: inr(levelNo) })}{sp ? ` · ${t(sp.kind === 'challenge' ? `ch_${sp.challenge}` : sp.kind)}` : ''} · {t('season', { n: s.turn, m: def.turns })}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{AGE_EMOJI[ageOf(def)]} 🎯 {goalText(t, def.goal, def)} · {t('now', { n: inr(goalNow) })}</p>
        </div>
        <div className="text-right">
          <div className="px-3 py-1.5 rounded-xl bg-orange-500/20 border border-orange-400/40 text-white text-sm font-black">₹{inr(me.money)}</div>
          <p className="text-white/50 text-[10px] font-bold mt-0.5">🤝 {t('trust', { n: me.trust })}</p>
        </div>
      </div>
      {s.over && !guide && <ShareVanik open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')} s={s} log={logRef.current} level={special ?? levelNo} title={special ? t(special) : t('scenario', { n: inr(levelNo) })} flag={flag} />}
      {beat !== null && !s.over && <p className="mx-3 mb-1 px-3 py-1 rounded-full bg-black/40 text-amber-200 text-xs font-bold self-start">🎯 {t('toBeat', { n: inr(beat) })}</p>}
      <SeasonBanner card={s.card} def={def} turn={s.turn} />
      <VanikMap def={def} s={s} selected={selected} onSelect={setSelected} flag={flag} note={note} nameOf={(i) => (i === 0 ? t('you') : t(s.players[i].name))} />
      <div className="shrink-0 max-h-[46vh] overflow-y-auto bg-[#2a1d12] border-t border-white/10 px-3 pt-3 pb-[calc(var(--bottom-nav-h,0px)+0.75rem)]">
        {s.over ? <ResultPanel s={s} onNext={onNext} nextOpen={nextOpen && goalMet(s)} onAgain={() => { restart(); setStep(0); }} onMap={onMap} coins={scorePlay.coinsAwarded} limit={scorePlay.saveMessage} unlock={goalMet(s) && !guide && !free ? unlock : null} note={guide ? null : noteFor(free ? (free.region - 1) * 1_000 + free.mapNo * 100 - 1 : levelNo || def.seed)} guide={guide} free={!!free} beat={beat} onShare={guide || free ? undefined : () => setShareOpen(true)} />
          : myTurn ? (
            <>
              {coach && (
                <div className="mb-2 rounded-xl bg-amber-300/15 border border-amber-300/40 p-3">
                  <p className="text-amber-200 text-[11px] font-black">📒 {t('coach')}</p>
                  <p className="text-white text-sm mt-0.5">{t(coach.say)}</p>
                  {!coach.move && <button onClick={() => setStep((n) => n + 1)} className="mt-2 px-4 py-2 rounded-xl bg-amber-400 text-black text-sm font-black">{t('next1')}</button>}
                </div>
              )}
              <p className="text-white/70 text-xs font-bold mb-2">{t('yourTurn')} · {s.actionsLeft === 1 ? t('actionLeft') : t('actionsLeft', { n: s.actionsLeft })}</p>
              {selected === null ? <p className="text-white/60 text-sm">{t('tapTown')}</p>
                : <TownPanel s={s} town={selected} onAction={doAction} goodName={goodName} />}
              <DigitalPanel s={s} onAction={doAction} />
              <HundiPanel s={s} onAction={doAction} />
              <button onClick={() => doAction({ kind: 'pass' })} className="mt-2 w-full py-2.5 rounded-xl bg-white/5 text-white/70 text-xs font-bold">{t('pass')}</button>
              <Log s={s} />
            </>
          ) : (
            <>
              <p className="text-white/80 text-sm font-bold">{t('botTurn', { name: t(s.players[s.current].name) })}</p>
              <Log s={s} />
            </>
          )}
      </div>
    </div>
  );
}

export function TownPanel({ s, town, onAction, goodName, me = 0 }: { s: State; town: number; onAction: (a: Action) => void; goodName: (g: GoodId) => string; me?: number }) {
  const { t } = useVanikT();
  const def = s.def;
  const tw = townOf(def, town);
  const moves = legalActions(s);
  const reach = network(s, me);
  const wanted = Object.entries(s.demand[town] ?? {}).filter(([, n]) => (n ?? 0) > 0) as [GoodId, number][];
  const here = workshopsIn(s, town);
  const builds = moves.filter((m): m is Extract<Action, { kind: 'workshop' }> => m.kind === 'workshop' && m.town === town);
  const roads = moves.filter((m): m is Extract<Action, { kind: 'route' }> => m.kind === 'route').filter((m) => { const l = linkOf(def, m.link); return l.a === town || l.b === town; });
  // sales: from your workshops in this town to anywhere, and from anywhere to this town's haat
  const sales = moves.filter((m): m is Extract<Action, { kind: 'sell' }> => m.kind === 'sell').filter((m) => {
    const w = s.workshops.find((x) => x.id === m.workshop)!;
    return w.town === town || m.to === town;
  }).map((m) => ({ m, pv: salePreview(s, m.workshop, m.to)!, w: s.workshops.find((x) => x.id === m.workshop)! }))
    .sort((a, b) => b.pv.money - a.pv.money).slice(0, 4);
  const Btn = ({ onClick, children, tone }: { onClick: () => void; children: ReactNode; tone: string }) => (
    <button onClick={onClick} className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold mb-1.5 ${tone}`}>{children}</button>
  );
  return (
    <div>
      <p className="text-white font-black">{t(tw.name)} <span className="text-white/50 text-[11px] font-bold">· {reach.has(town) ? t('inNet') : t('notInNet')}</span></p>
      <p className="text-white/60 text-[11px] mt-1">{wanted.length ? `${t('wants')}: ${wanted.map(([g, n]) => `${GOODS[g].emoji} ${goodName(g)} ×${n}`).join(' · ')}` : t('nothingWanted')}</p>
      <p className="text-white/60 text-[11px]">{tw.makes.length ? `${t('makes')}: ${tw.makes.map((g) => `${GOODS[g].emoji} ${goodName(g)}`).join(' · ')}` : t('makesNone')}</p>
      {here.length > 0 && (
        <p className="text-white/60 text-[11px]">{t('workshopsHere')}: {here.map((w) => `${GOODS[w.good].emoji}${w.mill ? ` ${t('mill')}` : ''} ${w.owner === me ? t('yours') : t(s.players[w.owner].name)} (${t('stock', { n: w.stock })})`).join(' · ')}</p>
      )}
      {dirtyRiver(s, town) && <p className="text-amber-300/90 text-[11px] mt-1">🟤 {t('dirty')}</p>}
      {s.works.some((w) => w.town === town) && (
        <p className="text-white/60 text-[11px]">{t('guildWorks')}: {s.works.filter((w) => w.town === town).map((w) => `${WORK_EMOJI[w.kind]} ${workBuilt(s, w.id) ? t('workDone', { work: t(`w_${w.kind}`) }) : t('workProgress', { work: t(`w_${w.kind}`), have: inr(s.funded[w.id] ?? 0), cost: inr(w.cost) })}`).join(' · ')} · {t('happy', { n: happiness(s, town) })}</p>
      )}
      <div className="mt-2">
        {sales.map(({ m, pv, w }) => (
          <Btn key={`s${m.workshop}-${m.to}`} tone="bg-emerald-500 text-black" onClick={() => onAction(m)}>
            🛒 {t('sellTo', { n: pv.units, good: `${GOODS[w.good].emoji} ${goodName(w.good)}`, town: t(townOf(def, m.to).name), money: inr(pv.money) })}
          </Btn>
        ))}
        {builds.map((m) => (
          <Btn key={`w${m.good}`} tone="bg-amber-400 text-black" onClick={() => onAction(m)}>🏭 {t('buildWorkshop', { good: `${GOODS[m.good].emoji} ${goodName(m.good)}`, cost: inr(GOODS[m.good].workshopCost) })}</Btn>
        ))}
        {roads.map((m) => { const l = linkOf(def, m.link); const other = l.a === town ? l.b : l.a; return (
          <Btn key={`r${m.link}`} tone="bg-white/10 text-white" onClick={() => onAction(m)}>{l.kind === 'boat' ? '⛵' : '🐂'} {t(l.kind === 'boat' ? 'buildBoat' : 'buildRoad', { town: t(townOf(def, other).name), cost: inr(routeCost(l, s.players[me])) })}</Btn>
        ); })}
        {moves.filter((m): m is Extract<Action, { kind: 'fund' }> => m.kind === 'fund').filter((m) => s.works.find((w) => w.id === m.work)!.town === town).map((m) => { const w = s.works.find((x) => x.id === m.work)!; return (
          <Btn key={`f${m.work}`} tone="bg-sky-500 text-black" onClick={() => onAction(m)}>{WORK_EMOJI[w.kind]} {t('give', { n: GIFT, work: t(`w_${w.kind}`) })}</Btn>
        ); })}
        {moves.filter((m): m is Extract<Action, { kind: 'mill' }> => m.kind === 'mill').filter((m) => s.workshops.find((w) => w.id === m.workshop)!.town === town).map((m) => { const w = s.workshops.find((x) => x.id === m.workshop)!; return (
          <Btn key={`m${m.workshop}`} tone="bg-stone-300 text-black" onClick={() => onAction(m)}>🏭 {t('buildMill', { good: `${GOODS[w.good].emoji} ${goodName(w.good)}`, cost: inr(millCost(w.good)) })}<span className="block text-[10px] font-normal opacity-70">{t('millNote')}</span></Btn>
        ); })}
        {moves.filter((m): m is Extract<Action, { kind: 'rail' }> => m.kind === 'rail').filter((m) => { const l = linkOf(def, m.link); return l.a === town || l.b === town; }).map((m) => { const l = linkOf(def, m.link); const other = l.a === town ? l.b : l.a; return (
          <Btn key={`rl${m.link}`} tone="bg-stone-600 text-white" onClick={() => onAction(m)}>🚂 {t('buildRail', { town: t(townOf(def, other).name), cost: inr(railCost(l, s.players[me])) })}</Btn>
        ); })}
        {moves.some((m) => m.kind === 'warehouse' && m.town === town) && <Btn tone="bg-amber-700 text-white" onClick={() => onAction({ kind: 'warehouse', town })}>📦 {t('buildWarehouse', { cost: inr(WAREHOUSE_COST) })}</Btn>}
        {moves.some((m) => m.kind === 'solar' && m.town === town) && <Btn tone="bg-sky-700 text-white" onClick={() => onAction({ kind: 'solar', town })}>☀️ {t('buildSolar', { cost: inr(SOLAR_COST) })}</Btn>}
        {reach.has(town) && !builds.length && tw.makes.length > 0 && workshopsIn(s, town).length >= 2 && <p className="text-white/40 text-[11px]">{t('full')}</p>}
      </div>
    </div>
  );
}

const MONSOON_ICON = { good: '🌧️', late: '⛅', heavy: '⛈️', dry: '☀️' } as const;
const MONSOON_KEY = { good: 'mGood', late: 'mLate', heavy: 'mHeavy', dry: 'mDry' } as const;

/** The season card: the monsoon and the towns that want extra. Tap to see it in full. */
export function SeasonBanner({ card, def, turn }: { card: SeasonCard; def: ScenarioDef; turn: number }) {
  const { t } = useVanikT();
  const [openTurn, setOpenTurn] = useState(turn);
  const open = openTurn === turn;
  return (
    <button onClick={() => setOpenTurn(open ? -1 : turn)} className="mx-3 mb-2 shrink-0 text-left rounded-xl bg-sky-950/60 border border-sky-400/25 px-3 py-2">
      <p className="text-white text-xs font-black">{MONSOON_ICON[card.monsoon]} {t(`${MONSOON_KEY[card.monsoon]}Short`)}{card.boosts.length ? ` · 🎉 ${card.boosts.map((b) => t(townOf(def, b.town).name)).join(', ')}` : ''}</p>
      {open && (
        <div className="mt-1 space-y-0.5">
          <p className="text-white/75 text-[11px]">{t(card.monsoon === 'heavy' && regionOf(def.region).hillRoads ? 'mHeavyHills' : MONSOON_KEY[card.monsoon], { farm: [...new Set(def.towns.flatMap((x) => x.makes))].filter((g) => FARM_GOODS.includes(g)).map((g) => t(g)).join(', ') || t('farmNone'), staple: t(regionOf(def.region).staple) })}</p>
          {card.boosts.map((b) => (
            <p key={`${b.town}-${b.good}`} className="text-amber-200/90 text-[11px]">{GOODS[b.good].emoji} {t(`boost_${b.why}`, { town: t(townOf(def, b.town).name), n: b.extra, good: t(b.good), p: BOOST_PRICE })}</p>
          ))}
          <p className="text-white/45 text-[10px]">{t('priceFalls')}</p>
        </div>
      )}
    </button>
  );
}

/** Age 3: digital orders from your workshops to towns your roads don't reach (the best few). */
export function DigitalPanel({ s, onAction }: { s: State; onAction: (a: Action) => void }) {
  const { t } = useVanikT();
  if (ageOf(s.def) < 3) return null;
  const best = legalActions(s).filter((m): m is Extract<Action, { kind: 'online' }> => m.kind === 'online')
    .map((m) => ({ m, pv: onlinePreview(s, m.workshop, m.to)!, w: s.workshops.find((x) => x.id === m.workshop)! }))
    .sort((a, b) => b.pv.money - a.pv.money).slice(0, 3);
  if (!best.length) return null;
  return (
    <div className="mt-2 rounded-xl bg-white/5 p-2.5">
      <p className="text-white text-xs font-black">📱 {t('digital')}</p>
      {best.map(({ m, pv, w }) => (
        <button key={`o${m.workshop}-${m.to}`} onClick={() => onAction(m)} className="mt-1.5 w-full text-left px-3 py-2 rounded-xl bg-violet-500 text-white text-sm font-bold">
          {t('onlineTo', { n: pv.units, good: `${GOODS[w.good].emoji} ${t(w.good)}`, town: t(townOf(s.def, m.to).name), money: inr(pv.money) })}
        </button>
      ))}
    </div>
  );
}

export function HundiPanel({ s, onAction, seat = 0 }: { s: State; onAction: (a: Action) => void; seat?: number }) {
  const { t } = useVanikT();
  const me = s.players[seat];
  return (
    <div className="mt-2 rounded-xl bg-white/5 p-2.5">
      <p className="text-white text-xs font-black">📜 {t('hundi')}</p>
      {me.hundi ? (
        <>
          <p className="text-white/70 text-[11px]">{t('hundiOwe', { owed: inr(me.hundi.owed), due: me.hundi.due })}</p>
          {me.money >= me.hundi.owed && <button onClick={() => onAction({ kind: 'repay' })} className="mt-1.5 w-full text-left px-3 py-2 rounded-xl bg-white/10 text-white text-sm font-bold">{t('hundiRepay', { owed: inr(me.hundi.owed) })}</button>}
        </>
      ) : (
        <button onClick={() => onAction({ kind: 'hundi' })} className="mt-1.5 w-full text-left px-3 py-2 rounded-xl bg-white/10 text-white text-sm font-bold">
          {t('hundiTake', { n: inr(HUNDI_AMOUNT), owed: inr(hundiOwed(me.trust)), due: Math.min(s.def.turns, s.turn + HUNDI_SEASONS - 1) })}
        </button>
      )}
      <p className="text-white/40 text-[10px] mt-1">{t('hundiNote')}</p>
    </div>
  );
}

export function Log({ s, nameOf }: { s: State; nameOf?: (seat: number) => string }) {
  const { t } = useVanikT();
  const lines = s.log.slice(-4).reverse();
  if (!lines.length) return null;
  return (
    <div className="mt-2 space-y-0.5">
      {lines.map((l, i) => (
        <p key={`${l.turn}-${i}-${l.k}`} className="text-white/45 text-[11px]">
          <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ background: OWNER[l.who % 4] }} />
          {nameOf ? nameOf(l.who) : l.who === 0 ? t('you') : t(s.players[l.who].name)} {t(l.k, { ...l.p, good: l.p.good ? t(String(l.p.good)) : '', town: l.p.town ? t(String(l.p.town)) : '', a: l.p.a ? t(String(l.p.a)) : '', b: l.p.b ? t(String(l.p.b)) : '', money: l.p.money !== undefined ? inr(Number(l.p.money)) : '', work: l.p.work ? t(`w_${l.p.work}`) : '' })}
        </p>
      ))}
    </div>
  );
}

function unlockText(t: TFn, u: Unlock): string {
  if (u.kind === 'helper') return t('newHelper', { who: `${HELPERS.find((h) => h.id === u.helper)!.emoji} ${t(`h_${u.helper}`)}`, does: t(`h_${u.helper}_does`) });
  if (u.kind === 'flag') return t('newFlag');
  if (u.kind === 'bell') return t('newBell', { e: u.emoji });
  return t('newSign', { e: u.emoji });
}

/** A "Did you know" note, marked as a draft until a history reader has checked it. */
export function NoteCard({ note }: { note: Note }) {
  const { t } = useVanikT();
  return (
    <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-left">
      <p className="text-white text-xs font-black">{note.emoji} {t('didYouKnow')} · {t(`n_${note.id}_t`)}</p>
      <p className="text-white/75 text-xs mt-1 leading-relaxed">{t(`n_${note.id}`)}</p>
      {!isChecked(note.id) && <p className="text-white/40 text-[10px] mt-1">{t('draftNote')}</p>}
    </div>
  );
}

function NotesSheet({ onClose }: { onClose: () => void }) {
  const { t } = useVanikT();
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-3xl bg-[#2a1d12] border border-white/10 p-5">
        <p className="text-white font-black text-lg mb-3">📚 {t('notes')}</p>
        <div className="space-y-2">{NOTES.map((n) => <NoteCard key={n.id} note={n} />)}</div>
        <button onClick={onClose} className="mt-4 w-full py-3 rounded-2xl bg-amber-400 text-black font-black">{t('gotIt')}</button>
      </div>
    </div>
  );
}

function ResultPanel({ s, onNext, nextOpen, onAgain, onMap, coins, limit, unlock, note, guide, free, beat = null, onShare }: { s: State; onNext: () => void; nextOpen: boolean; onAgain: () => void; onMap: () => void; coins: number | null; limit: string | null; unlock: Unlock | null; note: Note | null; guide?: boolean; free?: boolean; beat?: number | null; onShare?: () => void }) {
  const { t } = useVanikT();
  const won = goalMet(s);
  const stars = starsFor(s);
  const p = pratishtha(s, 0);
  return (
    <div className="text-center">
      <p className="text-3xl" aria-hidden="true">{won ? '🎉' : '🐂'}</p>
      <p className="text-white font-black text-lg">{free ? t('freeDone') : won ? t('won') : t('lost')}</p>
      <p className="text-amber-300 text-xl tracking-widest">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</p>
      <div className="grid grid-cols-4 gap-2 mt-3 text-left">
        {([['pTowns', p.towns], ['pJobs', p.jobs], ['pTrade', p.trade], ['pGuild', p.guild], ['pPromises', p.promises], ['pHappy', p.happy], ['pRivers', p.rivers]] as const).map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white/5 p-2"><p className="text-white/50 text-[10px] font-bold">{t(k)}</p><p className="text-white font-black">{inr(v)}</p></div>
        ))}
      </div>
      <p className="text-white/80 text-sm mt-2">{t('pratishtha')}: <b>{inr(p.total)}</b> · {t('score', { n: inr(scoreFor(s)) })}</p>
      {beat !== null && <p className={`text-sm font-black mt-1 ${scoreFor(s) > beat ? 'text-lime-300' : 'text-white/70'}`}>{scoreFor(s) > beat ? t('beaten') : t('notBeaten', { n: inr(beat) })}</p>}
      {coins !== null && coins > 0 && <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: inr(coins) })}</p>}
      {coins === 0 && won && limit && <p className="text-white/50 text-xs mt-1">{limit}</p>}
      {unlock && <p className="mt-2 rounded-xl bg-amber-300/15 border border-amber-300/30 text-amber-200 text-xs font-bold px-3 py-2">🎁 {unlockText(t, unlock)}</p>}
      {guide && won && <p className="mt-2 text-amber-200 text-sm font-bold">{t('guideFinished')}</p>}
      {won && s.def.level > 0 && s.def.level % 1_000 === 0 && <p className="mt-2 text-amber-200 text-sm">📖 {t(`fairStory_${s.def.region}`)}</p>}
      {note && <div className="mt-2"><NoteCard note={note} /></div>}
      <div className="flex gap-2 mt-3">
        <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>
        <button onClick={onAgain} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('again')}</button>
        {nextOpen && <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-amber-400 text-black font-black text-sm">{t('next')}</button>}
      </div>
      {onShare && won && <button onClick={onShare} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}</button>}
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function VanikScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const { t } = useVanikT();
  const [all, setAll] = useState<RegionProgress>(cachedAll);
  const levelParam = params.get('level');
  const friends = params.has('friends') || params.has('party') || params.has('room');
  const special = levelParam === 'daily' || levelParam === 'weekly' ? levelParam : undefined;
  const guide = levelParam === 'guide';
  const freeAt = levelParam === 'free' ? { region: Math.max(1, Math.min(regionsBuilt(), Number(params.get('r')) || 1)), mapNo: Math.max(1, Math.min(10, Number(params.get('m')) || 1)) } : undefined;
  const playing = special || guide || freeAt ? 1 : Number(levelParam) || 0;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: n < 0 ? 'guide' : String(n) });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [after, setAfter] = useState<number | null>(null);
  // the story plays before the first game (it can be turned off in settings)
  const openLevel = (n: number) => { if ((n < 0 || n === 1) && storyOn() && !storySeen()) { setAfter(n); setStoryOpen(true); return; } play(n); };
  return (
    <div className="h-[100dvh] bg-[#1c130b] flex flex-col overflow-hidden">
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} onStory={() => { setSettingsOpen(false); setAfter(null); setStoryOpen(true); }} />}
      {storyOpen && <StorySheet onDone={() => { setStoryOpen(false); markStorySeen(); if (after !== null) play(after); }} />}
      {friends && playing === 0 ? (
        <FriendsView all={all} joinCode={params.get('party')} roomParam={params.get('room')} onBack={() => nav.toMap()} />
      ) : playing > 0 ? (
        <Game key={`${levelParam ?? playing}-${params.get('r')}-${params.get('m')}`} levelNo={special || guide || freeAt ? 0 : playing} special={special} guide={guide} free={freeAt} beat={readBeat(params.get('beat'))} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(guide ? 1 : playing + 1)} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="text-center px-2">
              <p className="text-white font-black text-lg">{t('title')} 🐂</p>
              <p className="text-white/50 text-[11px]">{t('tagline')}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white">⚙️</button>
              <button onClick={() => navigate('/games/leaderboard')} aria-label="Leaderboard" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
            </div>
          </div>
          <ScenarioList all={all} onPlay={openLevel} onSpecial={(w) => nav.openLevel({ level: w })} onFriends={() => nav.openView({ friends: '1' })} onFree={(r, m) => nav.openLevel({ level: 'free', r: String(r), m: String(m) })} />
        </>
      )}
    </div>
  );
}
