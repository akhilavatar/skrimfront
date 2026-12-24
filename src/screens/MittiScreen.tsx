/**
 * Mitti — the farming game. Run a small Indian family farm the traditional
 * way: plough, sow, water, harvest, and keep the soil alive. A season is a
 * level; good soil, not only a big harvest, earns stars.
 *
 * Two views: the region and season map, and the farm. All rules are in
 * lib/mitti/sim.ts (the same code the season checker uses). The picture is
 * 2.5D isometric with Three.js (lib/mitti/render3d.ts, downloaded only when
 * used), or a plain 2D drawing where WebGL doesn't work.
 *
 * Controls: pick a tool, then tap plots to use it. Keyboard:
 * arrows move the yellow box, 1 plough, 2 sow, 3 water, 4 harvest, 5 mulch,
 * 6 compost, 7 jeevamrut, B brew jeevamrut, Space or Enter use the tool,
 * N next day, P pause.
 *
 * Living soil (round 2): mulch (crop waste on top) keeps water in and feeds
 * soil life, and lets you sow without ploughing; compost feeds the soil;
 * jeevamrut is mixed at the house from cow dung, ferments for a few days and
 * wakes up soil life in moist soil; beejamrut-treated seed stands dry spells
 * better; crop rotation matters (the same crop again yields less, grain after
 * a pulse yields more).
 *
 * Water and weather (round 3): a 3-day forecast; heat waves and floods; mud
 * bunds (🧱) hold rain in a plot; a farm pond (🕳️, dug on grass) catches
 * rain for watering; drip lines (🚿) water a plot a little every day with no
 * work and half the water. Keys 8 bund, 9 drip, 0 dig.
 *
 * Pests and friends (round 4): pests arrive on the season's pest days, grow
 * on stressed plants and spread to the same crop next door. Neem spray (🌿,
 * made at the house from a tree's leaves), bird perches (🪶), friendly
 * insects in mulch and flowers, and a marigold (genda) trap-crop border make
 * them leave. Nothing is killed. Keys M neem, F perch.
 *
 * Season maker (round 5): every season of a region is made from its number
 * (lib/mitti/maker.ts): 10 farms of 100 seasons, years of kharif, rabi and
 * zaid, something new for the family every 10 seasons, a challenge every
 * 10th, a farm finale every 100th, the region finale at the end. The map
 * shows one farm at a time. Today's farm (mitti_daily) and this week's
 * challenge (mitti_weekly) are the same season for everyone.
 *
 * Animals and seeds (round 6): a desi cow (milk, dung for jeevamrut), a pair
 * of bullocks (they plough 4 plots a day for free), goats (milk, manure for
 * compost), hens (eggs, they pick pests) and bee boxes (honey, more grain)
 * join the farm as the family's unlocks. Feed the big animals fodder (crop
 * stalks) every other day. Keep 5 kg of grain as seed: it goes to the family
 * seed bank and comes back as extra seed next season.
 *
 * Village and mandi (round 7): mandi prices rise and fall day by day; sell a
 * crop when its price is good, or the store is sold on the last day. Harvest
 * festivals (Bathukamma, Dussehra, Sankranti, Ugadi…) lift one crop's price
 * for a few days. A neighbour may ask for some grain; giving it builds
 * village trust, and traders who trust you pay up to 10% more.
 *
 * Kheti Pathshala (round 8): a short lesson opens the first time you use a
 * technique (lib/mitti/lessons.ts), with a 3-question check that puts bonus
 * seed in the family seed bank. Lessons are drafts until an agriculture
 * expert checks them: the live site shows only the checked ones (server
 * setting MITTI_LESSONS_CHECKED); test servers show drafts, marked as such.
 * Lessons you've seen can be read again from the map.
 *
 * Sharing (round 10): after a season, a time-lapse clip (played again from
 * the season's log of jobs, drawn on the phone), a farm card picture, a
 * message in a chat, seed gifts from the family seed bank (a link a friend
 * opens to take them, once), and the pot challenge on Vibes.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Pause, Play as PlayIcon, Star, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { getLeaderboard, type LeaderboardEntry } from '../lib/gamesApi';
import { addBankSeeds, priceOf, setTrust, trustBonusOf, BREW_DAYS, BREW_DOSES, FLOOD_RAIN, canDo, act, endDay, goalMet, goalProgress, harvestKg, newState, scoreFor, soilHealth, starsFor, WORK_PER_DAY, type Action, type Goal, type SeasonDef, type State } from '../lib/mitti/sim';
import { canSow, cropOf, CROPS } from '../lib/mitti/crops';
import { getSeason, REGION_SIZE, seasonsAvailable } from '../lib/mitti/seasons';
import { badgeOf, dailySeason, FARM_SIZE, farmsOf, freeSeason, regionDef, weeklySeason } from '../lib/mitti/maker';
import { REGIONS, regionTheme } from '../lib/mitti/regions';
import { cachedAll, loadAll, nextInRegion, regionOpen, saveSeason, seasonOpen, starsAt, totalStars, UNLOCK_AFTER, type RegionProgress } from '../lib/mitti/progress';
import { LANGS, setLang, useMittiT, type Lang } from '../lib/mitti/i18n';
import type { Renderer } from '../lib/mitti/render3d';
import { create2D } from '../lib/mitti/render2d';
import { depositSeeds, loadBank, withdrawSeeds } from '../lib/mitti/seedbank';
import { addTrust, loadTrust } from '../lib/mitti/village';
import { LESSON_FOR_ACTION, LESSON_FOR_CROP, LESSON_FOR_EVENT, LESSONS, lessonOf, loadSeen, markSeen, mayShow, type Lesson } from '../lib/mitti/lessons';
import { loadGate } from '../lib/mitti/lessonsApi';
import { LessonSheet } from '../components/mitti/LessonSheet';
import { challengeName, cropName, farmName, festivalName, seasonName, unlockText } from '../lib/mitti/names';
import { SPEAKER_EMOJI, storyFor } from '../lib/mitti/story';
import { FarmSound, loadSound, saveSound } from '../lib/mitti/sound';
import { canTake, markTaken, newLog, readGift, type SeasonLog } from '../lib/mitti/share';
import { ShareMitti } from '../components/mitti/ShareMitti';

const fmt = (n: number) => n.toLocaleString('en-IN');
/** Real seconds in one game day at normal speed. */
const DAY_SECONDS = 6;
type Tool = 'plough' | 'sow' | 'water' | 'harvest' | 'mulch' | 'compost' | 'jeevamrut' | 'bund' | 'drip' | 'dig' | 'neem' | 'perch';
const TOOLS: { id: Tool; emoji: string }[] = [
  { id: 'plough', emoji: '⛏️' }, { id: 'sow', emoji: '🌱' }, { id: 'water', emoji: '💧' }, { id: 'harvest', emoji: '🌾' },
  { id: 'mulch', emoji: '🍂' }, { id: 'compost', emoji: '🟤' }, { id: 'jeevamrut', emoji: '🫙' },
  { id: 'bund', emoji: '🧱' }, { id: 'drip', emoji: '🚿' }, { id: 'dig', emoji: '🕳️' },
  { id: 'neem', emoji: '🌿' }, { id: 'perch', emoji: '🪶' },
];

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function quality(): 'low' | 'medium' | 'high' {
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}

function goalText(t: (k: string, v?: Record<string, string | number>) => string, g: Goal): string {
  if (g.type === 'harvest') return g.crop ? t('goal_harvestCrop', { kg: fmt(g.kg), crop: cropName(t, g.crop) }) : t('goal_harvest', { kg: fmt(g.kg) });
  if (g.type === 'earn') return t('goal_earn', { rs: fmt(g.rupees) });
  if (g.type === 'soil') return t('goal_soil', { soil: fmt(g.soil), kg: fmt(g.kg) });
  if (g.type === 'life') return t('goal_life', { life: fmt(g.life), kg: fmt(g.kg) });
  if (g.type === 'count') return t(`goal_count_${g.what}`, { n: g.n, kg: fmt(g.kg) });
  if (g.type === 'clean') return g.most === 0 ? t('goal_cleanNone', { kg: fmt(g.kg) }) : t('goal_clean', { n: g.most, kg: fmt(g.kg) });
  return t('goal_variety', { crops: g.crops, kg: fmt(g.kg) });
}

/** Regions that have seasons so far (players never see a total). */
const regionsWithSeasons = () => Math.min(REGIONS.length, Math.ceil(seasonsAvailable() / REGION_SIZE));

// ---------------------------------------------------------------- map

const MARK: Record<string, string> = { gift: '🎁', challenge: '⚡', farm: '🏆', region: '🎉' };

function SeasonMap({ all, onPlay, onBoard, onSpecial }: { all: RegionProgress; onPlay: (n: number) => void; onBoard: () => void; onSpecial: (which: 'daily' | 'weekly' | 'free', region?: number, farm?: number) => void }) {
  const { t } = useMittiT();
  const count = regionsWithSeasons();
  const [region, setRegion] = useState(1);
  const base = (region - 1) * REGION_SIZE;
  const next = Math.min(nextInRegion(all, region), base + REGION_SIZE, seasonsAvailable());
  const th = regionTheme(region);
  const allDone = next >= seasonsAvailable() && starsAt(all, seasonsAvailable()) > 0;
  const farms = farmsOf(region);
  const nextFarm = Math.ceil((next - base) / FARM_SIZE);
  const [farm, setFarm] = useState(nextFarm);
  useEffect(() => { setFarm(nextFarm); }, [region, nextFarm]);
  const farmBase = base + (farm - 1) * FARM_SIZE;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {REGIONS.slice(0, count).map((r) => {
            const isOpen = regionOpen(all, r.region);
            return (
              <button key={r.region} disabled={!isOpen} onClick={() => setRegion(r.region)} aria-label={`${r.name}${isOpen ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border ${r.region === region ? 'border-white' : 'border-white/10'} ${isOpen ? '' : 'opacity-40'}`}
                style={{ background: `linear-gradient(135deg, ${r.sky[0]}, ${r.soilDry})` }}>
                <p className="text-2xl leading-none">{isOpen ? r.emoji : '🔒'}</p>
                <p className="text-black/80 font-black text-sm mt-1">{t(`reg_${r.region}`)}</p>
                <p className="text-black/60 text-[11px] font-bold">{isOpen ? `★ ${fmt(all[r.region - 1]?.totalStars ?? 0)}` : t('regionLocked', { n: fmt((r.region - 2) * REGION_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <div className="rounded-3xl p-4 mb-4 flex items-center gap-3" style={{ background: `linear-gradient(135deg, ${th.sky[0]}, ${th.grass})` }}>
          <div className="flex-1">
            <p className="text-black/60 text-xs font-bold uppercase tracking-widest">{allDone ? t('moreSoon') : t(`reg_${region}`)}</p>
            <p className="text-black text-2xl font-black">{t('season')} {fmt(next)}</p>
            <p className="text-black/70 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-black/70" /> {fmt(totalStars(all))} {t('stars')} · {t(`regline_${region}`)}</p>
          </div>
          <button onClick={() => onPlay(next)} className="px-6 py-3 rounded-2xl bg-black text-white font-black">{t('play')}</button>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button onClick={() => onSpecial('daily')} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
            <span className="block text-white font-black text-sm">📅 {t('dailyFarm')}</span><span className="block text-white/55 text-[11px]">{t('dailyFarmLine')}</span>
          </button>
          <button onClick={() => onSpecial('weekly')} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
            <span className="block text-white font-black text-sm">⚡ {t('weeklyChallenge')}</span><span className="block text-white/55 text-[11px]">{t('weeklyChallengeLine')}</span>
          </button>
        </div>
        <button onClick={() => onSpecial('free', region, farm)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🏡</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('freeFarm')}</span><span className="block text-white/55 text-xs">{t('freeFarmLine', { farm: farmName(t, region, farm) })}</span></span>
        </button>
        <button onClick={onBoard} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🪱</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('soilBoard')}</span><span className="block text-white/55 text-xs">{t('soilBoardLine')}</span></span>
        </button>
        <LanguagePicker />
        <PathshalaShelf />
        <SeedBankLine />
        <p className="text-white/50 text-[11px] font-bold -mt-2 mb-3 px-1">🤝 {t('villageTrust', { n: loadTrust(region), p: Math.round(trustBonusOf(loadTrust(region)) * 100) })}</p>
        <div className="flex gap-2 overflow-x-auto pb-2 mb-2 -mx-1 px-1" role="tablist" aria-label={t('farms')}>
          {farms.map((f, k) => {
            const isOpen = seasonOpen(all, base + k * FARM_SIZE + 1);
            return (
              <button key={k} role="tab" aria-selected={farm === k + 1} disabled={!isOpen} onClick={() => setFarm(k + 1)}
                className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${farm === k + 1 ? 'bg-lime-400 text-black' : 'bg-white/10 text-white'} ${isOpen ? '' : 'opacity-40'}`}>
                {isOpen ? `🏡 ${farmName(t, region, k + 1) || f.name}` : `🔒 ${t('farmN', { n: k + 1 })}`}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, Math.min(FARM_SIZE, seasonsAvailable() - farmBase)) }, (_, i) => farmBase + i + 1).map((n) => {
            const isOpen = seasonOpen(all, n);
            const st = starsAt(all, n);
            const s = badgeOf(n - base);
            return (
              <button key={n} disabled={!isOpen} onClick={() => onPlay(n)} aria-label={`${t('season')} ${n}${isOpen ? '' : ', locked'}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 active:scale-95 transition
                  ${!isOpen ? 'bg-white/[0.02] border-white/5 text-white/20' : n === next ? 'bg-lime-400/20 border-lime-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {!isOpen ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{MARK[s.mark] ?? (s.kind === 'kharif' ? '🌧️' : s.kind === 'rabi' ? '❄️' : '☀️')}{n}</span>}
                {isOpen && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : n === next ? '▶' : ''}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** One language choice for Awaaz Uchhal, Vanara Veer and Mitti. */
function LanguagePicker() {
  const { lang } = useMittiT();
  return (
    <div className="flex gap-1.5 overflow-x-auto mb-3 -mx-1 px-1" role="radiogroup" aria-label="Language">
      {LANGS.map((l) => (
        <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code as Lang)}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-black ${lang === l.code ? 'bg-lime-400 text-black' : 'bg-white/10 text-white'}`}>{l.name}</button>
      ))}
    </div>
  );
}

/** The lessons this player has opened, to read again (only those the server allows). */
function PathshalaShelf() {
  const { t } = useMittiT();
  const [, setTick] = useState(0);
  const [open, setOpen] = useState<Lesson | null>(null);
  useEffect(() => { void loadGate().then(() => setTick((x) => x + 1)); }, []);
  const seen = loadSeen().seen;
  const list = LESSONS.filter((l) => seen.includes(l.id) && mayShow(l.id));
  if (!LESSONS.some((l) => mayShow(l.id))) return null;
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
      {open && <LessonSheet lesson={open} onClose={() => setOpen(null)} />}
      <p className="text-white font-black text-sm">📖 {t('pathshala')}</p>
      {list.length ? (
        <div className="flex gap-2 overflow-x-auto mt-2 -mx-1 px-1">
          {list.map((l) => <button key={l.id} onClick={() => setOpen(l)} className="shrink-0 px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-black">{l.emoji} {l.title}</button>)}
        </div>
      ) : <p className="text-white/60 text-xs mt-0.5">{t('pathshalaEmpty')}</p>}
    </div>
  );
}

function SeedBankLine() {
  const { t } = useMittiT();
  const [bank] = useState(loadBank);
  const items = Object.entries(bank).filter(([id, n]) => CROPS[id] && n > 0);
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
      <p className="text-white font-black text-sm">🫘 {t('seedBank')}</p>
      <p className="text-white/60 text-xs mt-0.5">{items.length ? items.map(([id, n]) => `${cropOf(id).emoji} ${cropName(t, id)} ${n}`).join(' · ') : t('seedBankEmpty')}</p>
    </div>
  );
}

function SoilBoard({ onClose }: { onClose: () => void }) {
  const { t } = useMittiT();
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  useEffect(() => { getLeaderboard('mitti_soil', { limit: 50 }).then(setBoard).catch(() => setBoard([])); }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={t('soilBoard')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[75dvh] overflow-y-auto bg-[#0F0F17] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">🪱 {t('soilBoard')}</p>
        <p className="text-white/50 text-xs mb-3">{t('soilBoardLine')}</p>
        {board === null ? <p className="text-white/60 text-sm py-6 text-center">{t('loading')}</p>
          : board.length === 0 ? <p className="text-white/60 text-sm py-6 text-center">{t('noScores')}</p>
          : board.map((e) => (
            <div key={e.rank} className={`flex items-center gap-3 py-2 px-2 rounded-xl ${e.isMe ? 'bg-lime-400/15' : ''}`}>
              <span className="w-7 text-right text-white/60 text-sm font-bold">{e.rank}</span>
              <span className="flex-1 text-white text-sm truncate">{e.isMe ? t('you') : (e.displayName || e.username || 'Player')}</span>
              <span className="text-lime-300 text-sm font-black">{fmt(e.score)}</span>
            </div>
          ))}
        <button onClick={onClose} className="w-full mt-4 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('close')}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the farm

interface Result { trust: number; won: boolean; stars: number; score: number; earned: number; soilA: number; soilB: number; store: Record<string, number> }

function Bar({ value, colour, label }: { value: number; colour: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 text-white/60 text-[11px] font-bold">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: colour }} /></div>
      <span className="w-8 text-right text-white/70 text-[11px] font-bold">{Math.round(value)}</span>
    </div>
  );
}

function Farm({ seasonNo, special, freeAt, all, onSaved, onMap, onNext }: { seasonNo: number; special?: 'daily' | 'weekly' | 'free'; freeAt?: { region: number; farm: number }; all: RegionProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t } = useMittiT();
  const [season] = useState<SeasonDef | null>(() => { try { return special === 'daily' ? dailySeason() : special === 'weekly' ? weeklySeason() : special === 'free' ? freeSeason(freeAt?.region ?? 1, freeAt?.farm ?? 1) : getSeason(seasonNo); } catch { return null; } });
  const open = !!season && (!!special || seasonOpen(all, seasonNo));
  const stateRef = useRef<State | null>(season ? newState(season) : null);
  const logRef = useRef<SeasonLog>(newLog());
  const logAct = (a: Action) => { const s = stateRef.current!; (logRef.current.days[s.day - 1] ??= []).push(a); };
  const [shareOpen, setShareOpen] = useState(false);
  const navigate = useNavigate();
  const [, setTick] = useState(0);
  const refresh = () => setTick((x) => x + 1);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const [fast, setFast] = useState(false);
  const fastRef = useRef(fast); fastRef.current = fast;
  const [selected, setSelected] = useState(-1);
  const selectedRef = useRef(selected); selectedRef.current = selected;
  const [tool, setTool] = useState<Tool>('plough');
  const [seed, setSeed] = useState<string>(() => (season ? Object.keys(season.seeds)[0] : 'jowar'));
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const dayFrac = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [loading, setLoading] = useState(true);
  const scorePlay = useGameScoreSession(special === 'daily' ? 'mitti_daily' : special === 'weekly' ? 'mitti_weekly' : 'mitti_play');
  const scoreSoil = useGameScoreSession('mitti_soil');
  const nextOpen = !special && seasonNo < seasonsAvailable();

  // sound: made in code; starts from the Start tap (browsers need one)
  const soundRef = useRef<FarmSound | null>(null);
  const [soundOn, setSoundOn] = useState(() => { const v = loadSound(); return v.music || v.effects; });
  useEffect(() => () => { soundRef.current?.dispose(); soundRef.current = null; }, []);
  useEffect(() => { if (paused) soundRef.current?.stopMusic(); else if (phase === 'playing') soundRef.current?.start(); }, [paused, phase]);
  const toggleSound = () => { const on = !soundOn; setSoundOn(on); const v = { music: on, effects: on }; saveSound(v); soundRef.current?.setSettings(v); };

  // Kheti Pathshala: lessons open the first time a technique is used (one at a time; the game waits)
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const lessonRef = useRef(lesson); lessonRef.current = lesson;
  const queue = useRef<string[]>([]);
  useEffect(() => { void loadGate(); }, []);
  const showNextLesson = () => {
    while (queue.current.length && !lessonRef.current) {
      const id = queue.current.shift()!;
      const l = lessonOf(id);
      if (!l || !mayShow(id) || loadSeen().seen.includes(id)) continue;
      markSeen(id); setLesson(l); lessonRef.current = l;
      if (phaseRef.current === 'playing') setPaused(true);
    }
  };
  const teach = (...ids: (string | undefined)[]) => { for (const id of ids) if (id && !queue.current.includes(id)) queue.current.push(id); showNextLesson(); };
  const teachRef = useRef(teach); teachRef.current = teach;
  const closeLesson = () => { setLesson(null); lessonRef.current = null; showNextLesson(); };
  const lessonBonus = (n: number) => {
    const crop = Object.keys(season?.seeds ?? {})[0] ?? 'jowar';
    depositSeeds({ [crop]: n }); say(t('bonusSeed', { n, crop: cropName(t, crop) }));
  };

  const say = (msg: string) => { setNote(msg); window.setTimeout(() => setNote((n) => (n === msg ? null : n)), 2600); };

  const start = useCallback(() => {
    if (!season) return;
    stateRef.current = newState(season);
    logRef.current = newLog();
    if (!special) { logRef.current.trust = loadTrust(season.region); setTrust(stateRef.current, season, logRef.current.trust); }
    if (!special) { const took = addBankSeeds(stateRef.current, season, loadBank()); logRef.current.bank = took; if (Object.keys(took).length) { withdrawSeeds(took); say(t('fromBank', { list: Object.entries(took).map(([id, n]) => `${cropOf(id).emoji}${n}`).join(' ') })); } }
    dayFrac.current = 0;
    setResult(null); setSelected(-1); setPaused(false);
    if (special !== 'free') { scorePlay.beginSession(); scoreSoil.beginSession(); }
    if (!soundRef.current) soundRef.current = new FarmSound(loadSound(), season.region);
    soundRef.current.start();
    setPhase('playing');
    const an = stateRef.current.animals;
    teachRef.current(an.cow ? 'cow' : undefined, an.goat || an.hen ? 'goatHen' : undefined, an.bees ? 'bees' : undefined, season.prices ? 'mandi' : undefined);
  }, [season, special, scorePlay, scoreSoil]);

  const finish = useCallback(() => {
    const s = stateRef.current!;
    if (!season || phaseRef.current === 'result') return;
    const won = goalMet(s, season.goal);
    const stars = starsFor(s, season);
    const score = scoreFor(s);
    setResult({ trust: s.trust, won, stars, score, earned: s.earned, soilA: s.soilStart, soilB: soilHealth(s), store: { ...s.harvested } });
    setPhase('result');
    soundRef.current?.stopMusic();
    if (Object.keys(s.saved).length) depositSeeds(s.saved);
    window.setTimeout(() => teachRef.current('soilHealth'), 1200);
    if (!special && s.trust) addTrust(season.region, s.trust);
    if (special !== 'free') {
      void (special ? scorePlay.submitFinalScore(won ? score : 0) : scorePlay.submitFinalScore(score, { level: seasonNo, won }));
      void scoreSoil.submitFinalScore(Math.min(1000, soilHealth(s)));
    }
    if (won) {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      if (!special) void saveSeason(seasonNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  }, [season, seasonNo, special, onSaved, scorePlay, scoreSoil]);

  const nextDay = useCallback(() => {
    const s = stateRef.current; if (!s || !season || phaseRef.current !== 'playing') return;
    endDay(s, season);
    logRef.current.days.push([]);
    const ev = s.events.map((e) => LESSON_FOR_EVENT[e]).filter(Boolean);
    soundRef.current?.play(s.events); soundRef.current?.rain((season.rain[s.day - 1] ?? 0) > 0 && s.status === 'playing');
    s.events.length = 0; dayFrac.current = 0;
    if (ev.length) teachRef.current(...ev);
    if (s.status === 'done') finish();
    refresh();
  }, [season, finish]);

  /** Uses the current tool on a tile. */
  const use = useCallback((i: number, which: Tool = tool) => {
    const s = stateRef.current; if (!s || !season) return;
    if (phaseRef.current === 'ready') start();
    if (i < 0) { say(t('pickPlot')); return; }
    const a: Action = which === 'sow' ? { type: 'sow', i, crop: seed } : { type: which, i };
    const can = canDo(stateRef.current!, season, a);
    if (!can.ok) { say(t(`why_${can.why}`)); return; }
    const tile = stateRef.current!.tiles[i];
    const untilled = a.type === 'sow' && !tile.tilled;
    logAct(a);
    act(stateRef.current!, season, a); soundRef.current?.play(stateRef.current!.events); stateRef.current!.events.length = 0;
    teachRef.current(LESSON_FOR_ACTION[a.type], a.type === 'sow' ? LESSON_FOR_CROP[a.crop] : undefined, untilled ? 'zeroTill' : undefined, a.type === 'sow' && tile.plant?.rotation && tile.plant.rotation !== 1 ? 'rotation' : undefined);
    refresh();
  }, [tool, seed, season, start, t]);

  // picture: 3D where possible, 2D otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open || !season) return;
    let cancelled = false;
    setLoading(true);
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, season); setLoading(false); } };
    if (hasWebGL()) {
      import('../lib/mitti/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, season, { quality: quality() }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [season, open]);

  // the clock: days pass on their own (faster when asked), drawn every frame
  useEffect(() => {
    if (!open || !season) return;
    let raf = 0, last = 0;
    const loop = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const s = stateRef.current!;
      if (phaseRef.current === 'playing' && !pausedRef.current) {
        dayFrac.current += dt / (fastRef.current ? DAY_SECONDS / 3 : DAY_SECONDS);
        if (dayFrac.current >= 1) nextDay();
      }
      const raining = (season.rain[s.day - 1] ?? 0) > 0 && phaseRef.current !== 'result';
      try { rendererRef.current?.draw(s, { selected: selectedRef.current, raining, night: Math.max(0, dayFrac.current - 0.75) * 4 }); } catch { /* a broken frame shouldn't stop the game */ }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, season, nextDay]);

  // keyboard
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || !season || !open) return;
    const s = stateRef.current!; const k = e.key;
    const move = (dx: number, dy: number) => { const cur = selectedRef.current < 0 ? 0 : selectedRef.current; const x = Math.max(0, Math.min(s.w - 1, (cur % s.w) + dx)), y = Math.max(0, Math.min(s.h - 1, Math.floor(cur / s.w) + dy)); setSelected(y * s.w + x); };
    if (k === 'ArrowLeft') { e.preventDefault(); move(-1, 0); return; }
    if (k === 'ArrowRight') { e.preventDefault(); move(1, 0); return; }
    if (k === 'ArrowUp') { e.preventDefault(); move(0, -1); return; }
    if (k === 'ArrowDown') { e.preventDefault(); move(0, 1); return; }
    if (k >= '1' && k <= '9') { setTool(TOOLS[Number(k) - 1].id); return; }
    if (k === '0') { setTool('dig'); return; }
    if (k === 'm' || k === 'M') { setTool('neem'); return; }
    if (k === 'f' || k === 'F') { setTool('perch'); return; }
    if (k === 'b' || k === 'B') { houseJob({ type: 'brew' }); return; }
    if (k === 'g' || k === 'G') { houseJob({ type: 'feed' }); return; }
    if (k === ' ' || k === 'Enter') { e.preventDefault(); if (phaseRef.current === 'result') { if (result?.won && nextOpen) onNext(); else start(); } else use(selectedRef.current); return; }
    if (k === 'n' || k === 'N') { nextDay(); return; }
    if (k === 'p' || k === 'P' || k === 'Escape') { if (phaseRef.current === 'playing') setPaused((p) => !p); }
  };
  useEffect(() => {
    const dn = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  }, []);
  useEffect(() => {
    const onHide = () => { if (document.hidden && phaseRef.current === 'playing') setPaused(true); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  if (!season) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-white font-black text-xl">{t('notHere')}</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('toSeasons')}</button>
      </div>
    );
  }
  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-10 h-10 text-white/40" />
        <p className="text-white font-black text-lg">{t('locked')}</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('toSeasons')}</button>
      </div>
    );
  }

  const s = stateRef.current!;
  const th = regionTheme(season.region);
  const tile = selected >= 0 ? s.tiles[selected] : null;
  const prog = Math.min(1, goalProgress(s, season.goal));
  const rainToday = (season.rain[s.day - 1] ?? 0) > 0;
  const hotToday = (season.heat?.[s.day - 1] ?? 0) > 0;
  /** the next three days, as the weather office would say them */
  const forecast = [1, 2, 3].map((k) => s.day - 1 + k).filter((d) => d < season.days).map((d) => {
    const r = season.rain[d] ?? 0, h = (season.heat?.[d] ?? 0) > 0;
    return r > FLOOD_RAIN ? '⛈️' : r > 0 ? '🌧️' : h ? '🔥' : '☀️';
  });
  const daysLeft = season.days - s.day;
  const seedsHere = Object.keys(s.seeds).filter((id) => CROPS[id]);
  /** a job at the house (brew jeevamrut, treat seeds) */
  const houseJob = (a: Action) => {
    if (phaseRef.current === 'ready') start();
    const can = canDo(stateRef.current!, season, a);
    if (!can.ok) { say(t(`why_${can.why}`)); return; }
    const before0 = stateRef.current!.events.length;
    logAct(a);
    act(stateRef.current!, season, a);
    const ev = stateRef.current!.events.slice(before0).map((e) => LESSON_FOR_EVENT[e]).filter(Boolean);
    soundRef.current?.play(stateRef.current!.events);
    stateRef.current!.events.length = 0;
    teachRef.current(LESSON_FOR_ACTION[a.type], ...ev);
    const before = stateRef.current!.sold;
    say(t(a.type === 'brew' ? 'brewStarted' : a.type === 'makeNeem' ? 'neemMade' : a.type === 'feed' ? 'animalsFed' : a.type === 'saveSeed' ? 'seedSaved' : a.type === 'sell' ? 'soldNow' : a.type === 'give' ? 'gaveGrain' : 'seedsTreated',
      { n: BREW_DAYS, crop: a.type === 'saveSeed' || a.type === 'sell' ? cropName(t, a.crop) : '', rs: fmt(stateRef.current!.sold - before), who: season.request?.who ?? '' }));
    refresh();
  };
  const st = s.stock;
  const pestPlots = s.tiles.filter((x) => x.pest > 0).length;
  const hasBig = s.animals.cow + s.animals.bullock + s.animals.goat > 0;
  const keepable = Object.keys(s.store).filter((id) => (s.store[id] ?? 0) >= 5);
  const sName = seasonName(t, season, special);
  const fest = season.festival;
  const festNow = fest && Math.abs(s.day - fest.day) <= 2;
  const req = season.request;

  const onCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = rendererRef.current?.pick(e.clientX - r.left, e.clientY - r.top) ?? -1;
    if (i < 0) return;
    setSelected(i);
    const kind = s.tiles[i].kind;
    if (phaseRef.current === 'playing' && (kind === 'field' || (tool === 'dig' && kind === 'grass') || (tool === 'perch' && (kind === 'grass' || kind === 'path')))) use(i);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 w-full max-w-xl mx-auto">
      {lesson && <LessonSheet lesson={lesson} onClose={closeLesson} onBonus={lessonBonus} />}
      {result && <ShareMitti open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
        season={season} seasonNo={seasonNo} special={special} log={logRef.current} title={special ? sName : `${t('season')} ${fmt(seasonNo)} · ${sName}`}
        farm={season.meta ? farmName(t, season.region, season.meta.farm) : regionTheme(season.region).name} stars={result.stars} harvest={result.store} soilA={result.soilA} soilB={result.soilB} earned={result.earned} />}
      {/* top bar */}
      <div className="flex items-center gap-2 px-3 pt-3 shrink-0">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">{special ? sName : `${t('season')} ${fmt(seasonNo)} · ${sName}`}</p>
          {season.meta && <p className="text-white/50 text-[11px] font-bold truncate">🏡 {farmName(t, season.region, season.meta.farm) || season.meta.farmName} · {t('year', { n: season.meta.year })}{season.meta.challengeKind ? ` · ⚡ ${t(`ch_${season.meta.challengeKind}`)}` : ''}</p>}
          {fest && s.day <= fest.day + 2 && <p className={`text-[11px] font-bold truncate ${festNow ? 'text-yellow-300' : 'text-white/50'}`}>🎉 {festNow ? t('festivalNow', { name: festivalName(t, fest.name), crop: cropName(t, fest.crop) }) : t('festivalOn', { name: festivalName(t, fest.name), d: fest.day })}</p>}
          <p className="text-white/60 text-[11px] font-bold">{t(season.kind)} · {t('day', { d: s.day, n: season.days })} · {rainToday ? `🌧️ ${t('raining')}` : hotToday ? `🔥 ${t('heatWave')}` : `☀️ ${t('dryToday')}`}</p>
        </div>
        {phase === 'playing' && (
          <>
            <button onClick={() => setFast((f) => !f)} aria-label={t('faster')} aria-pressed={fast} className={`h-10 px-3 rounded-full text-sm font-black ${fast ? 'bg-amber-400 text-black' : 'bg-white/5 text-white'}`}>⏩</button>
            <button onClick={toggleSound} aria-label={t(soundOn ? 'soundOff' : 'soundOn')} aria-pressed={soundOn} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-sm">{soundOn ? '🔊' : '🔇'}</button>
            <button onClick={() => setPaused((p) => !p)} aria-label={paused ? t('resume') : t('pause')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">{paused ? <PlayIcon className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}</button>
          </>
        )}
      </div>
      {/* goal */}
      <div className="mx-3 mt-2 rounded-2xl bg-white/5 border border-white/10 p-2.5 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white/60 text-[11px] font-bold uppercase">{t('goal')}</span>
          <span className="flex-1 text-white text-xs font-black truncate">{goalText(t, season.goal)}</span>
          <span className="text-white/70 text-[11px] font-bold">{daysLeft > 0 ? t('daysLeft', { n: daysLeft }) : t('lastDay')}</span>
        </div>
        <div className="mt-1.5 h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-lime-400 rounded-full transition-all" style={{ width: `${prog * 100}%` }} /></div>
        <div className="flex gap-3 mt-1.5 text-[11px] font-bold text-white/70">
          <span>🧺 {fmt(harvestKg(s))} kg</span>
          <span>🪣 {t('well')} {Math.round(s.well)}</span>
          {s.tiles.some((x) => x.kind === 'pond') && <span>🫧 {t('pond')} {Math.round(s.pond)}</span>}
          {forecast.length > 0 && <span aria-label={t('forecast')}>📻 {forecast.join(' ')}</span>}
          <span aria-label={t('work')}>💪 {s.work}/{season.work ?? WORK_PER_DAY}</span>
        </div>
        <div className="flex gap-3 mt-1 text-[11px] font-bold text-white/60">
          <span>🍂 {st.mulch}</span><span>🟤 {Math.floor(st.compost)}</span><span>💩 {Math.floor(st.dung)}</span>
          {hasBig && <span className={s.hungry >= 2 ? 'text-amber-300' : ''}>🎋 {st.fodder}{s.hungry >= 2 ? ` ${t('hungry')}` : ''}</span>}
          {s.extra > 0 && <span>🥛 ₹{fmt(s.extra)}</span>}
          {st.drip > 0 && <span>🚿 {st.drip}</span>}
          {st.neem > 0 && <span>🌿 {st.neem}</span>}
          {pestPlots > 0 && <span className="text-amber-300">🐛 {pestPlots}</span>}
          <span>🫙 {st.jeevamrut}{st.brewing.length ? ` (+${st.brewing.length * BREW_DOSES} ${t('inDays', { n: Math.min(...st.brewing) })})` : ''}</span>
        </div>
      </div>
      {/* the farm */}
      <div className="relative flex-1 min-h-[300px] mx-3 mt-2 rounded-3xl overflow-hidden" style={{ background: th.sky[1] }}>
        <canvas ref={canvasRef} onPointerDown={onCanvas} className="absolute inset-0 w-full h-full touch-none" aria-label={sName} />
        {loading && <div className="absolute inset-0 flex items-center justify-center text-black/60 text-sm font-bold">{t('gettingReady')}</div>}
        {note && <div role="status" className="absolute top-2 left-2 right-2 rounded-xl bg-black/75 text-white text-xs font-bold px-3 py-2 text-center">{note}</div>}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-black/45 flex items-end">
            <div className="w-full m-3 rounded-2xl bg-[#14110b] border border-white/10 p-4">
              <p className="text-white font-black">{sName}</p>
              {!special && (() => { const st = storyFor(seasonNo - (season.region - 1) * REGION_SIZE, season.region); return <p className="text-white/85 text-xs mt-1.5 italic">{SPEAKER_EMOJI[st.who]} <span className="not-italic font-black">{t(`who_${st.who}`)}:</span> {t(st.key, { fest: festivalName(t, regionDef(season.region).finale) })}</p>; })()}
              {req && <p className="text-white/80 text-xs mt-1">🤝 {t('request', { who: req.who, kg: req.kg, crop: cropName(t, req.crop), d: req.by })}</p>}
              {unlockText(t, season) && <p className="text-lime-300 text-xs font-black mt-1">🎁 {t('newThing')}: {unlockText(t, season)}</p>}
              {challengeName(t, season) && <p className="text-amber-300 text-xs font-black mt-1">⚡ {challengeName(t, season)}</p>}
              {season.meta?.finale && <p className="text-yellow-300 text-xs font-black mt-1">🏆 {t(season.meta.finale === 'region' ? 'regionFinaleLine' : 'farmFinaleLine')}</p>}
              <p className="text-white/80 text-xs font-bold mt-1">🎯 {goalText(t, season.goal)}</p>
              <p className="text-white/70 text-xs mt-1">{t('ready_line')}</p>
              <ul className="text-white/60 text-[11px] mt-2 space-y-0.5 list-disc pl-4">
                {(season.prices ? ['help15', 'help16', 'help13'] : season.animals && Object.values(season.animals).some(Boolean) ? ['help13', 'help14', 'help4'] : season.pests ? ['help11', 'help12', 'help4'] : season.heat || season.kind === 'zaid' ? ['help9', 'help10', 'help4'] : season.stock ? ['help6', 'help7', 'help8', 'help4'] : ['help2', 'help4', 'help5']).map((k) => <li key={k}>{t(k)}</li>)}
              </ul>
              <button autoFocus onClick={start} className="w-full mt-3 py-3 rounded-2xl bg-lime-400 text-black font-black">{t('start')}</button>
            </div>
          </div>
        )}
        {paused && phase === 'playing' && (
          <button onClick={() => setPaused(false)} className="absolute inset-0 bg-black/50 flex items-center justify-center text-white font-black text-lg">▶ {t('resume')}</button>
        )}
        {phase === 'result' && result && (
          <div className="absolute inset-0 bg-black/60 flex items-end">
            <div className="w-full m-3 rounded-2xl bg-[#14110b] border border-white/10 p-4">
              <p className="text-white/60 text-xs font-bold uppercase">{t('seasonDone')}</p>
              <p className="text-white font-black text-xl">{result.won ? t('goalMet') : t('goalMissed')}</p>
              <p className="text-yellow-300 text-2xl mt-1" aria-label={`${result.stars} ${t('stars')}`}>{'★'.repeat(result.stars)}{'☆'.repeat(3 - result.stars)}</p>
              <p className="text-white/80 text-sm mt-1">{Object.entries(result.store as Record<string, number>).map(([id, kg]) => `${cropOf(id).emoji} ${cropName(t, id)} ${fmt(kg)} kg`).join(' · ') || '—'}</p>
              <p className="text-white/80 text-sm">{t('sold', { rs: fmt(result.earned) })}</p>
              {result.trust > 0 && <p className="text-lime-300 text-xs font-bold">🤝 {t('trustUp', { n: result.trust })}</p>}
              <p className="text-white/80 text-sm">{t('soilWas', { a: fmt(result.soilA), b: fmt(result.soilB) })}</p>
              {result.won && result.stars === 1 && <p className="text-amber-300 text-xs mt-1">{t('soilKeptStar')}</p>}
              {result.won && <button onClick={() => setShareOpen(true)} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}</button>}
              {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
              <div className="flex gap-2 mt-3">
                <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('toSeasons')}</button>
                <button onClick={start} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('tryAgain')}</button>
                {result.won && nextOpen && <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-lime-400 text-black font-black">{t('nextSeason')}</button>}
              </div>
            </div>
          </div>
        )}
      </div>
      {/* the chosen plot */}
      <div className="mx-3 mt-2 min-h-[64px] rounded-2xl bg-white/5 border border-white/10 p-2.5 shrink-0">
        {!tile ? <p className="text-white/50 text-xs">{t('pickPlot')}</p>
          : tile.kind === 'pond' ? <p className="text-white/70 text-xs">🫧 {t('pondLine')}</p>
          : tile.kind === 'grass' ? <p className="text-white/50 text-xs">{tile.perch ? `🪶 ${t('perchLine')} ` : ''}{t('grassLine')}</p>
          : tile.kind === 'path' && tile.perch ? <p className="text-white/70 text-xs">🪶 {t('perchLine')}</p>
          : tile.kind !== 'field' ? <p className="text-white/50 text-xs">{t('notField')}</p>
          : (
            <div className="space-y-1">
              <p className="text-white text-xs font-black">
                {tile.plant ? `${cropOf(tile.plant.crop).emoji} ${cropName(t, tile.plant.crop)} · ${tile.withered ? t('withered') : tile.plant.growth >= 1 ? t('ripe') : `${t('growth')} ${Math.round(tile.plant.growth * 100)}% · ${t('health')} ${Math.round(tile.plant.health * 100)}%`}` : t('emptyPlot')}
              </p>
              <Bar value={tile.water} colour="#38bdf8" label={t('water')} />
              <Bar value={tile.food} colour="#f59e0b" label={t('food')} />
              <Bar value={tile.life} colour="#a3e635" label={t('life')} />
              {tile.mulch > 0 && <Bar value={tile.mulch} colour="#d6b98c" label={t('mulchLeft')} />}
              {tile.pest > 0 && <Bar value={tile.pest} colour="#f97316" label={t('pests')} />}
              {(tile.bund || tile.drip) && <p className="text-[11px] text-white/60">{tile.bund ? `🧱 ${t('hasBund')} ` : ''}{tile.drip ? `🚿 ${t('hasDrip')}` : ''}</p>}
              {tile.plant?.rotation && tile.plant.rotation !== 1 ? <p className="text-[11px] text-white/60">{tile.plant.rotation > 1 ? t('afterPulse') : t('sameCrop')}</p> : null}
            </div>
          )}
      </div>
      {/* tools */}
      <div className="mx-3 mt-2 mb-[calc(var(--bottom-nav-h)+0.75rem)] shrink-0">
        {(Object.keys(s.store).length > 0 || (req && !s.requestDone)) && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-2 mb-2 space-y-1.5">
            {req && !s.requestDone && (
              <div className="flex items-center gap-2">
                <span className="flex-1 text-white/80 text-[11px] font-bold">🤝 {t('request', { who: req.who, kg: req.kg, crop: cropName(t, req.crop), d: req.by })}</span>
                <button onClick={() => houseJob({ type: 'give' })} disabled={phase === 'result' || s.day > req.by} className="px-3 py-1.5 rounded-lg bg-white/10 text-white text-[11px] font-black disabled:opacity-40">{t('give')}</button>
              </div>
            )}
            {Object.entries(s.store).map(([id, kg]) => {
              const p = priceOf(s, season, id), y = s.day > 1 ? priceOf(s, season, id, s.day - 1) : p;
              return (
                <div key={id} className="flex items-center gap-2">
                  <span className="flex-1 text-white/80 text-[11px] font-bold">🏪 {cropOf(id).emoji} {cropName(t, id)} {fmt(kg)} kg · ₹{p}/kg {p > y ? '▲' : p < y ? '▼' : ''}{festNow && fest!.crop === id ? ` 🎉 ${festivalName(t, fest!.name)}` : ''}</span>
                  <button onClick={() => houseJob({ type: 'sell', crop: id })} disabled={phase === 'result'} className="px-3 py-1.5 rounded-lg bg-lime-400/90 text-black text-[11px] font-black disabled:opacity-40">{t('sellFor', { rs: fmt(Math.round(kg * p)) })}</button>
                </div>
              );
            })}
          </div>
        )}
        <div className="flex gap-2 mb-2">
          <button onClick={() => houseJob({ type: 'brew' })} disabled={phase === 'result'} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-black disabled:opacity-40">🫙 {t('brew')} <span className="text-white/50">(🐄 1 · 💪 2)</span></button>
          {hasBig && <button onClick={() => houseJob({ type: 'feed' })} disabled={phase === 'result'} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-black disabled:opacity-40">🎋 {t('feed')}</button>}
          {keepable.length > 0 && <button onClick={() => houseJob({ type: 'saveSeed', crop: keepable.includes(seed) ? seed : keepable[0] })} disabled={phase === 'result'} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-black disabled:opacity-40">🫘 {t('keepSeed', { crop: cropName(t, keepable.includes(seed) ? seed : keepable[0]) })}</button>}
          <button onClick={() => houseJob({ type: 'makeNeem' })} disabled={phase === 'result'} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-black disabled:opacity-40">🌿 {t('makeNeem')}</button>
          <button onClick={() => houseJob({ type: 'treat', crop: seed })} disabled={phase === 'result'} className="flex-1 py-2 rounded-xl bg-white/10 text-white text-xs font-black disabled:opacity-40">🧪 {t('treat', { crop: cropName(t, seed) })}</button>
        </div>
        {tool === 'sow' && (
          <div className="flex gap-2 overflow-x-auto pb-2" role="radiogroup" aria-label={t('sowWhich')}>
            {seedsHere.map((id) => {
              const c = cropOf(id); const ok = canSow(c, season.kind);
              return (
                <button key={id} role="radio" aria-checked={seed === id} disabled={!ok} onClick={() => setSeed(id)}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-black ${seed === id ? 'bg-lime-400 text-black' : 'bg-white/10 text-white'} ${ok ? '' : 'opacity-40'}`}>
                  {c.emoji} {c.name} · {s.seeds[id] ?? 0}{(st.treated[id] ?? 0) > 0 ? ` (🧪${st.treated[id]})` : ''}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto">
          {TOOLS.map((tl, k) => (
            <button key={tl.id} onClick={() => setTool(tl.id)} aria-pressed={tool === tl.id} aria-label={`${t(`tool_${tl.id}`)} (${k + 1})`}
              className={`shrink-0 min-w-[58px] flex-1 py-2.5 rounded-2xl flex flex-col items-center gap-0.5 ${tool === tl.id ? 'bg-lime-400 text-black' : 'bg-white/10 text-white'}`}>
              <span className="text-xl leading-none" aria-hidden="true">{tl.emoji}</span>
              <span className="text-[11px] font-black">{t(`tool_${tl.id}`)}</span>
            </button>
          ))}
          <button onClick={nextDay} disabled={phase !== 'playing'} className="shrink-0 min-w-[58px] flex-1 py-2.5 rounded-2xl bg-amber-400 text-black flex flex-col items-center gap-0.5 disabled:opacity-40">
            <span className="text-xl leading-none" aria-hidden="true">🌙</span>
            <span className="text-[11px] font-black">{t('nextDay')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MittiScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<RegionProgress>(cachedAll);
  const levelParam = params.get('level');
  const special = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'free' ? levelParam : undefined;
  const freeAt = { region: Math.max(1, Math.min(10, Number(params.get('r')) || 1)), farm: Math.max(1, Math.min(10, Number(params.get('f')) || 1)) };
  const playing = special ? -1 : Number(levelParam) || 0;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const [boardOpen, setBoardOpen] = useState(false);
  const { t } = useMittiT();
  // a seed gift from a friend's link (?seeds=crop.n.id): taken once, a few a day
  const gift = readGift(params.get('seeds'));
  const [giftNote, setGiftNote] = useState<string | null>(null);
  const closeGift = () => { setGiftNote(null); navigate('/games/mitti', { replace: true }); };
  const takeGift = () => {
    if (!gift) return;
    const ok = canTake(gift);
    if (ok === 'ok') { depositSeeds({ [gift.crop]: gift.n }); markTaken(gift); setGiftNote(t('giftTaken', { n: gift.n, crop: cropName(t, gift.crop) })); }
    else setGiftNote(t(ok === 'taken' ? 'giftAlready' : 'giftTooMany'));
  };

  return (
    <div className="h-[100dvh] bg-[#0d1206] flex flex-col overflow-hidden">
      {boardOpen && <SoilBoard onClose={() => setBoardOpen(false)} />}
      {gift && (
        <div role="dialog" aria-modal="true" aria-label={t('giftTitle')} className="fixed inset-0 z-[400] bg-black/75 flex items-end sm:items-center justify-center" onClick={closeGift}>
          <div className="w-full max-w-sm bg-[#14110b] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-white font-black text-lg">🫘 {t('giftTitle')}</p>
            <p className="text-white/80 text-sm mt-1">{giftNote ?? t('giftOffer', { n: gift.n, crop: cropName(t, gift.crop) })}</p>
            <div className="flex gap-2 mt-4">
              <button onClick={closeGift} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold">{t('close')}</button>
              {!giftNote && <button onClick={takeGift} className="flex-1 py-3 rounded-2xl bg-lime-400 text-black font-black">{t('giftTake')}</button>}
            </div>
          </div>
        </div>
      )}
      {playing !== 0 ? (
        <Farm key={`${levelParam ?? playing}-${params.get('r')}-${params.get('f')}`} seasonNo={playing} special={special} freeAt={freeAt} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="text-center">
              <p className="text-white font-black text-lg">{t('title')} 🌱</p>
              <p className="text-white/50 text-[11px]">{t('tagline')}</p>
            </div>
            <button onClick={() => navigate('/games/leaderboard')} aria-label="Leaderboard" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
          </div>
          <SeasonMap all={all} onPlay={play} onBoard={() => setBoardOpen(true)} onSpecial={(w, r, f) => nav.openLevel(w === 'free' ? { level: w, r: String(r ?? 1), f: String(f ?? 1) } : { level: w })} />
        </>
      )}
    </div>
  );
}
