/**
 * UPI Scam Buster — spot the fake. Practice messages arrive on a cartoon
 * phone; swipe left for Scam, right for Safe (and, from round 20 of a world,
 * up for "Check first"), before the 30-second clock runs out. A wrong answer
 * shows the clue that gives the message away.
 *
 * Every message is a made-up practice message: drawn on a canvas (so it can't
 * be copied as a ready-made scam text), stamped PRACTICE, with made-up bank and
 * app names, partly hidden phone numbers and addresses that can't work. All
 * rules are in lib/scam/sim.ts (the same code the round checker uses).
 *
 * Keys: ← Scam, → Safe, ↑ Check first, Enter for the next message.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, HelpCircle, Lock, Star, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useHideBottomTabs } from '../store/bottomTabsStore';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { isRight, pointsAt, rightAnswer, scoreFor, SPEED_WINDOW, starsFor, streakAt, STREAK_BONUS, STREAK_FROM, type Answer, type Given, type RoundDef } from '../lib/scam/sim';
import { msgWindow, roundTime } from '../lib/scam/pace';
import { render as renderItem, worldCons, worldPatterns } from '../lib/scam/content';
import { getRound, levelsAvailable, worldsMade, WORLD_SIZE } from '../lib/scam/levels';
import { dailyKey, dailyRound, replayRound, weekKey, weeklyRound } from '../lib/scam/maker';
import { badgesWon, loadWallpaper, saveWallpaper, unlockForRound, wallpapersOpen, WALLPAPERS, type Unlock } from '../lib/scam/unlocks';
import { WORLDS, worldTheme } from '../lib/scam/theme';
import { cachedAll, highestDone, levelOpen, loadAll, nextInWorld, saveLevel, starsAt, UNLOCK_AFTER, worldOpen, type WorldProgress } from '../lib/scam/progress';
import { drawPhone, screenFor, type PhoneView } from '../lib/scam/draw';
import { drawHeldPhone, drawRoom, moodWash } from '../lib/scam/scene2d';
import { decideScamPicture, loadScamPicture } from '../lib/scam/picture';
import { can3D } from '../lib/threeD';
import { ScamScene3D } from '../components/scam/ScamScene3D';
import { CheckHow, ClueHunt, GangChats, RapidFire } from '../components/scam/PlayModes';
import { AlbumSheet } from '../components/scam/AlbumSheet';
import { buzz, CONTRAST_CSS, loadContrast, loadLessMotion, loadReadAloud, speak, stopSpeaking } from '../lib/scam/access';
import { inUse, loadAlbum, rankFor, recordRound, totalCaught, trickOfDay } from '../lib/scam/album';
import { loadSound, saveSound, ScamSound } from '../lib/scam/sound';
import { screenLabels, useScamT } from '../lib/scam/i18n';
import { learnForWorld, loadLight, loadParents, PARENTS_TIME } from '../lib/scam/learn';
import { cardText, loadMore, moreLoaded, msgText } from '../lib/scam/msgLangs';
import { addEntry, beatLink, familyLink, helpedCount, noteHelped, familyRound, loadFamily, loadMyName, readBeat, readFamily, saveFamily, saveMyName, type Family, type RoundRef } from '../lib/scam/share';
import { ShareScam } from '../components/scam/ShareScam';
import { pattern as patternOf, wording } from '../lib/scam/content';
import type { Item } from '../lib/scam/content';
import { LearnSheet } from '../components/scam/LearnSheet';
import { SettingsSheet } from '../components/scam/SettingsSheet';
import { HowToSheet } from '../components/scam/HowToSheet';
import { Tutorial } from '../components/scam/Tutorial';
import { loadSeenNew, newThings, saveSeenNew, saveTutorialDone } from '../lib/scam/howto';

const fmt = (n: number) => n.toLocaleString('en-IN');
const HELP_KEY = 'scam_help_seen';
/** Each new message slides in like a notification (two names, so the animation runs again for every message). */
const SLIDE_CSS = '@keyframes scam-in-a { from { transform: translateY(-18px); opacity: 0.2 } to { transform: none; opacity: 1 } } @keyframes scam-in-b { from { transform: translateY(-18px); opacity: 0.2 } to { transform: none; opacity: 1 } }'
  + ' @keyframes scam-stamp { from { transform: translate(-50%, -50%) rotate(-12deg) scale(1.8); opacity: 0 } to { transform: translate(-50%, -50%) rotate(-12deg) scale(1); opacity: 1 } }'
  + ' @keyframes scam-shake-k { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-10px) } 40% { transform: translateX(9px) } 60% { transform: translateX(-6px) } 80% { transform: translateX(4px) } }'
  + ' @keyframes scam-bonus { from { width: 100% } to { width: 0% } } @keyframes scam-pop { from { transform: translateX(-50%) scale(0.6); opacity: 0 } to { transform: translateX(-50%) scale(1); opacity: 1 } }'
  + ' .scam-shake { animation: scam-shake-k 0.35s } @media (prefers-reduced-motion: reduce) { .scam-shake { animation: none } }';
/** How far a card must be dragged to count as an answer (pixels). */
const SWIPE = 80;

/** Worlds that have rounds so far (players never see a total). */
const worldsWithRounds = () => Math.min(WORLDS.length, Math.ceil(levelsAvailable() / WORLD_SIZE));
type Special = 'daily' | 'weekly' | 'family';
type Mode = 'rapid' | 'clueHunt' | 'gangs';
/** The world a message comes from (older worlds' messages mix into later ones). */
function worldOfPattern(pid: string, fallback: number): number {
  for (let w = 1; w <= 10; w++) if (worldPatterns(w).some((p) => p.id === pid) || worldCons(w).some((c) => c.some((p) => p.id === pid))) return w;
  return fallback;
}
const specialKey = (w: Special) => (w === 'daily' ? `scam_daily_${dailyKey()}` : w === 'weekly' ? `scam_weekly_${weekKey()}` : 'scam_family_last');
const specialStars = (w: Special) => { try { return Number(localStorage.getItem(specialKey(w)) || 0); } catch { return 0; } };
/** The phone's wallpaper: the picked one, if opened, else the world's own. */
function phoneTheme(world: number, highest: number) {
  const th = worldTheme(world);
  const id = loadWallpaper();
  const w = id ? wallpapersOpen(highest).find((x) => x.id === id) : null;
  return w ? { ...th, wall: w.wall } : th;
}

// ---------------------------------------------------------------- the phone: wallpapers and badges

function PhoneSheet({ highest, onClose }: { highest: number; onClose: () => void }) {
  const { t } = useScamT();
  const open = wallpapersOpen(highest);
  const [pick, setPick] = useState<string | null>(loadWallpaper);
  const badges = badgesWon(highest);
  const choose = (id: string | null) => { setPick(id); saveWallpaper(id); };
  return (
    <div role="dialog" aria-modal="true" aria-label={t('phone')} className="fixed inset-0 z-[300] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
        <p className="text-white font-black text-lg">{t('phone')}</p>
        <p className="text-white/60 text-xs mb-3">{t('wallpaperLine')}</p>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => choose(null)} className={`h-20 rounded-xl border-2 ${pick === null ? 'border-white' : 'border-white/10'} bg-gradient-to-b from-slate-700 to-slate-500 text-white text-[11px] font-bold`}>{t('worldWallpaper')}</button>
          {WALLPAPERS.map((w) => {
            const has = open.some((x) => x.id === w.id);
            return (
              <button key={w.id} disabled={!has} onClick={() => choose(w.id)} aria-label={has ? w.name : `${w.name}, locked`}
                className={`h-20 rounded-xl border-2 ${pick === w.id ? 'border-white' : 'border-white/10'} text-white text-[11px] font-bold flex items-end justify-center pb-1 ${has ? '' : 'opacity-30'}`}
                style={{ background: `linear-gradient(180deg, ${w.wall[0]}, ${w.wall[1]})` }}>{has ? w.name : '🔒'}</button>
            );
          })}
        </div>
        <p className="text-white font-black text-sm mt-4 mb-2">{t('badges')}</p>
        {badges.length ? <div className="flex flex-wrap gap-1.5">{badges.map((b) => <span key={b} className="px-2.5 py-1 rounded-full bg-amber-300/15 border border-amber-300/30 text-amber-200 text-xs font-bold">🏅 {b}</span>)}</div>
          : <p className="text-white/50 text-xs">{t('noBadges')}</p>}
        <button onClick={onClose} className="w-full mt-4 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('close')}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- map

function RoundMap({ all, onPlay, onSpecial, onLearn }: { all: WorldProgress; onPlay: (n: number) => void; onSpecial: (w: Special) => void; onLearn: () => void }) {
  const { t } = useScamT();
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [albumOpen, setAlbumOpen] = useState(false);
  // read again when the album or a mode closes
  const rank = useMemo(() => { void albumOpen; void mode; return rankFor(totalCaught(loadAlbum())); }, [albumOpen, mode]);
  const [helped] = useState(helpedCount);
  const count = worldsWithRounds();
  const openWorlds = Math.max(1, WORLDS.slice(0, count).filter((w) => worldOpen(all, w.world)).length);
  const trick = useMemo(() => trickOfDay(dailyKey(), openWorlds), [openWorlds]);
  const [world, setWorld] = useState(1);
  const base = (world - 1) * WORLD_SIZE;
  const next = Math.min(nextInWorld(all, world), levelsAvailable());
  const last = Math.min(base + WORLD_SIZE, levelsAvailable());
  const [page, setPage] = useState(() => Math.max(0, Math.floor((next - base - 1) / 100)));
  const from = base + page * 100 + 1, to = Math.min(last, from + 99);
  const th = worldTheme(world);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {WORLDS.slice(0, count).map((w) => {
            const isOpen = worldOpen(all, w.world);
            return (
              <button key={w.world} disabled={!isOpen} onClick={() => { setWorld(w.world); setPage(0); }} aria-label={`${t(`world_${w.world}`)}${isOpen ? '' : ', locked'}`}
                className={`shrink-0 min-w-[150px] rounded-2xl p-3 text-left border ${w.world === world ? 'border-white' : 'border-white/10'} ${isOpen ? '' : 'opacity-40'}`}
                style={{ background: `linear-gradient(135deg, ${w.wall[0]}, ${w.wall[1]})` }}>
                <p className="text-2xl leading-none">{isOpen ? w.emoji : '🔒'}</p>
                <p className="text-white font-black text-sm mt-1">{t(`world_${w.world}`)}</p>
                <p className="text-white/70 text-[11px] font-bold">{isOpen ? `★ ${fmt(all[w.world - 1]?.totalStars ?? 0)}` : t('worldLocked', { n: fmt((w.world - 2) * WORLD_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${th.wall[0]}, ${th.wall[1]})` }}>
          <span className="text-3xl" aria-hidden="true">🛡️</span>
          <span className="flex-1"><span className="block text-white font-black">{t('round', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{t(`world_${world}`)}</span></span>
          <span className="px-4 py-2 rounded-xl bg-white text-black text-sm font-black">{t('play')}</span>
        </button>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(['daily', 'weekly'] as Special[]).map((w) => {
            const done = specialStars(w);
            return (
              <button key={w} onClick={() => onSpecial(w)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <span className="block text-xl" aria-hidden="true">{w === 'daily' ? '📅' : '🏆'}</span>
                <span className="block text-white font-black text-sm">{t(w)}</span>
                <span className="block text-white/55 text-[11px]">{done ? `${'★'.repeat(done)} · ${t('doneToday')}` : t(`${w}Line`)}</span>
              </button>
            );
          })}
          <button onClick={() => setPhoneOpen(true)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
            <span className="block text-xl" aria-hidden="true">📱</span>
            <span className="block text-white font-black text-sm">{t('phone')}</span>
            <span className="block text-white/55 text-[11px]">{t('phoneLine')}</span>
          </button>
        </div>
        {phoneOpen && <PhoneSheet highest={highestDone(all)} onClose={() => setPhoneOpen(false)} />}
        {/* round 9: the shield rank and album, and the trick of the day */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button onClick={() => setAlbumOpen(true)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
            <span className="block text-xl" aria-hidden="true">🛡</span>
            <span className="block text-white font-black text-sm">{t(rank.key)}</span>
            <span className="block text-white/55 text-[11px]">{t('albumShort')}</span>
          </button>
          <div className="rounded-2xl bg-amber-300/10 border border-amber-300/25 p-3 text-left">
            <span className="block text-amber-200 text-[11px] font-black">💡 {t('trickToday')}</span>
            <span className="block text-white font-black text-sm leading-tight mt-0.5">{trick.title}</span>
            <span className="block text-white/60 text-[11px] mt-0.5">{trick.clues.slice(0, 2).map((c) => t(`clue_${c}`)).join(' · ')}</span>
          </div>
        </div>
        {helped > 0 && <p className="text-sky-200 text-xs font-bold mb-3 -mt-2">👪 {t('helped', { n: helped })}</p>}
        {albumOpen && <AlbumSheet onClose={() => setAlbumOpen(false)} />}
        {/* round 8: more ways to play, with the worlds opened so far */}
        <p className="text-white/60 text-xs font-black mb-2">{t('moreWays')}</p>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(['rapid', 'clueHunt', 'gangs'] as Mode[]).map((m) => (
            <button key={m} onClick={() => setMode(m)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
              <span className="block text-xl" aria-hidden="true">{m === 'rapid' ? '⚡' : m === 'clueHunt' ? '🔎' : '🕵️'}</span>
              <span className="block text-white font-black text-sm">{t(m)}</span>
              <span className="block text-white/55 text-[11px]">{t(`${m}Short`)}</span>
            </button>
          ))}
        </div>
        {mode === 'rapid' && <RapidFire open={openWorlds} onClose={() => setMode(null)} />}
        {mode === 'clueHunt' && <ClueHunt open={openWorlds} onClose={() => setMode(null)} />}
        {mode === 'gangs' && <GangChats open={openWorlds} onClose={() => setMode(null)} />}
        <button onClick={onLearn} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-4 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">📘</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('learn')}</span><span className="block text-white/55 text-[11px]">{t('learnLine')}</span></span>
          <span className="text-red-300 text-[11px] font-black">🆘 {t('helplineShort')}</span>
        </button>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
            const open = levelOpen(all, n);
            const stars = starsAt(all, n);
            const special = n % 100 === 0 ? '👑' : n % 10 === 0 ? '⚡' : null;
            return (
              <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={`${t('round', { n })}${open ? '' : ', locked'}`}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center border ${n === next ? 'border-sky-300 bg-sky-300/15' : 'border-white/10 bg-white/5'} ${open ? '' : 'opacity-40'}`}>
                {open ? <span className="text-white font-black text-sm">{special ?? fmt(n)}</span> : <Lock className="w-4 h-4 text-white/50" />}
                <span className="text-[10px] text-amber-300 leading-none mt-0.5">{stars ? '★'.repeat(stars) : ' '}</span>
              </button>
            );
          })}
        </div>
        <div className="flex justify-between mt-3">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">‹</button>
          <button disabled={to >= last} onClick={() => setPage((p) => p + 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">›</button>
        </div>
        {to >= levelsAvailable() && <p className="text-center text-white/40 text-xs mt-4">{t('moreSoon')}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one round

interface Feedback { right: boolean; answer: Answer }

function RoundView({ levelNo, special, beat = null, all, onSaved, onMap, onNext }: { levelNo: number; special?: Special; beat?: number | null; all: WorldProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t, lang } = useScamT();
  const navigate = useNavigate();
  const [family, setFamily] = useState<Family | null>(() => (special === 'family' ? loadFamily() : null));
  const [myName, setMyName] = useState(loadMyName);
  const [added, setAdded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareLink, setShareLink] = useState<{ link: string; text: string } | null>(null);
  // Parents mode: twice the time, bigger text and buttons, and the speed bonus over twice as long
  const [parents] = useState(loadParents);
  const [learnOpen, setLearnOpen] = useState(false);
  const [round, setRound] = useState<RoundDef | null>(() => {
    try {
      const fam = special === 'family' ? loadFamily() : null;
      if (special === 'family' && !fam) return null;
      const r = fam ? familyRound(fam.ref, worldsMade()) : special === 'daily' ? dailyRound(dailyKey(), worldsMade()) : special === 'weekly' ? weeklyRound(weekKey(), worldsMade()) : getRound(levelNo);
      // Parents mode's longer time is added in roundTime() (round 7)
      return r;
    } catch { return null; }
  });
  const speedWindow = parents ? SPEED_WINDOW * PARENTS_TIME : SPEED_WINDOW;
  const firstRound = useRef<RoundDef | null>(round);
  const replays = useRef(0);
  const open = !!round && (!!special || levelOpen(all, levelNo));
  const phaseRef = useRef<'ready' | 'playing' | 'result'>('ready');
  const [phase, setPhaseState] = useState<'ready' | 'playing' | 'result'>('ready');
  const setPhase = (p: 'ready' | 'playing' | 'result') => { phaseRef.current = p; setPhaseState(p); };
  const [index, setIndex] = useState(0);
  const [given, setGivenState] = useState<Given[]>([]);
  const givenRef = useRef<Given[]>([]);
  const setGiven = (g: Given[]) => { givenRef.current = g; setGivenState(g); };
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [timeLeft, setTimeLeft] = useState(round?.time ?? 30);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [howTo, setHowTo] = useState(false);
  // a chat shows "typing…" and three dots for a moment before the message (round 4); the clock waits
  const [typing, setTyping] = useState(false);
  // the phone's reduced-motion setting, or Settings > Less movement (round 10)
  const reducedMotion = useMemo(() => loadLessMotion(), []);
  const [practice, setPractice] = useState(false);
  /** After a right "Check first": the answers so far, while the player picks how to check. */
  const [checkHow, setCheckHow] = useState<Given[] | null>(null);
  /** Round 9: the phone case and desk item picked with shield points, and the album cards this round added. */
  const [things] = useState(inUse);
  /** Round 10: the phone's own voice reads each message (on by default in Parents mode). */
  const [readAloud] = useState(() => loadReadAloud(parents));
  const [albumNews, setAlbumNews] = useState<{ cards: string[]; gold: string[] } | null>(null);
  // a short card the first time a round has something new (Check first, payment screens, QR, calls, long cons)
  const [fresh, setFresh] = useState<string[]>(() => {
    if (!round) return [];
    try { return newThings(round, round.items.map((it) => patternOf(it.pid).kind), loadSeenNew()); } catch { return []; }
  });
  const seenFresh = () => { const seen = loadSeenNew(); fresh.forEach((k) => seen.add(k)); saveSeenNew(seen); setFresh([]); };
  const finishHelp = () => { setHelp(false); setPractice(false); saveTutorialDone(); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } };
  const openHowTo = () => { if (phaseRef.current === 'playing') clock.current.paused = true; setHowTo(true); };
  const closeHowTo = () => { setHowTo(false); if (phaseRef.current === 'playing' && !feedback) clock.current.paused = false; };
  const [soundOn, setSoundOn] = useState(loadSound);
  const soundRef = useRef<ScamSound | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shownAt = useRef(0);
  const clock = useRef({ left: round?.time ?? 30, last: 0, paused: false });
  const dragFrom = useRef<{ x: number; y: number } | null>(null);
  const scorePlay = useGameScoreSession(special === 'daily' ? 'scam_daily' : special === 'weekly' ? 'scam_weekly' : 'scam_play');
  const isFamily = special === 'family';
  const [result, setResult] = useState<{ stars: number; score: number; right: number } | null>(null);
  const nextOpen = !special && levelNo < levelsAvailable();
  const theme = useMemo(() => phoneTheme(round?.world ?? 1, highestDone(all)), [round, all]);
  const item = round?.items[index];
  const [light] = useState(loadLight);
  /** The room-and-hand picture (round 5) on every phone except in light mode. */
  const scene = !light;
  const roomRef = useRef<HTMLCanvasElement>(null);
  /** Round 6: the 3D picture, only when chosen in Settings and the phone can draw it (null = painted picture). */
  const [pic3d, setPic3d] = useState<'medium' | 'high' | null>(() => {
    const d = decideScamPicture(loadScamPicture(), { can3d: can3D(), light });
    return d === 'medium' || d === 'high' ? d : null;
  });
  // what the player just answered, stamped on the phone for a moment
  const [stamp, setStamp] = useState<{ a: Answer; n: number } | null>(null);
  /** A message in the player's language (English where it isn't translated yet). */
  // round 10: worlds 2 to 10 in the player's language once that language's file has loaded
  const [moreReady, setMoreReady] = useState(() => moreLoaded(lang));
  useEffect(() => { let on = true; if (!moreLoaded(lang)) void loadMore(lang).then((ok) => { if (on && ok) setMoreReady(true); }); return () => { on = false; }; }, [lang]);
  const show = useCallback((it: Item) => { void moreReady; return renderItem(it, msgText(lang, it.pid, patternOf(it.pid).from, it.vars.v, wording(it).from)); }, [lang, moreReady]);
  const shown = useMemo(() => (item ? show(item) : null), [item, show]);
  /** Round 7: seconds for the round by how much there is to read, and each message's speed-bonus window. */
  const slow = parents ? PARENTS_TIME : 1;
  const totalTime = useMemo(() => (round ? roundTime(round, round.items.map((it) => show(it).body), slow, !!special) : 30), [round, show, slow, special]);
  const msgWin = shown ? msgWindow(shown.body, slow) : SPEED_WINDOW * slow;
  const streakNow = round && given.length ? streakAt(round, given, given.length - 1) : 0;

  const sound = () => { if (!soundRef.current) soundRef.current = new ScamSound(soundOn); return soundRef.current; };

  // what the phone's screen shows now
  const view = useMemo<PhoneView | null>(() => {
    if (!shown) return null;
    // in a long con, the earlier messages of the thread stay above the new one
    const before = round?.thread ? round.items.slice(0, index).map((it) => show(it).body) : undefined;
    return {
      kind: shown.kind, from: shown.from, body: shown.body, before, stamp: t('practice'), practiceLine: t('practiceLine'), sub: t(`kind_${shown.kind}`),
      amount: shown.amount, screen: shown.screen, qrSeed: (round?.seed ?? 1) * 31 + index,
      labels: screenLabels(t),
      caseColor: things.caseColor,
      typing, callSeconds: 18 + ((round?.seed ?? 1) * 7 + index * 13) % 70,
      // after a wrong answer the clue is pointed at on the message itself
      marks: feedback && !feedback.right ? shown.clues : undefined,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, lang, index, feedback, typing]);

  // draw the message on the phone
  const redraw = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !view) return;
    // round 6: the 3D picture draws the phone itself; this canvas stays clear (it still takes the swipes)
    if (pic3d) { c.getContext('2d')?.clearRect(0, 0, c.width, c.height); return; }
    // round 5: the phone in a hand in a room (light mode keeps the plain phone)
    if (scene) {
      if (roomRef.current) drawRoom(roomRef.current, round?.world ?? 1, things.deskProp);
      drawHeldPhone(c, view, theme, round?.world ?? 1, { big: parents, glare: 0.15 + (index % 5) * 0.17 });
    } else drawPhone(c, view, theme, { big: parents, light });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, theme, pic3d]);
  useEffect(() => { redraw(); }, [redraw, phase]);
  useEffect(() => {
    window.addEventListener('resize', redraw);
    // the phone gets smaller while the clue card shows under it, so draw again at the new size
    const c = canvasRef.current;
    const ro = c && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => redraw()) : null;
    if (c) ro?.observe(c);
    return () => { window.removeEventListener('resize', redraw); ro?.disconnect(); };
  }, [redraw]);
  useEffect(() => () => { soundRef.current?.dispose(); stopSpeaking(); }, []);
  useEffect(() => {
    if (readAloud && phase === 'playing' && shown && !typing) speak(`${shown.from}. ${shown.body}`, lang, parents);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readAloud, phase, shown, typing]);

  const finish = useCallback((list: Given[]) => {
    if (!round || phaseRef.current !== 'playing') return;
    const full = round.items.map((it, i) => list[i] ?? { item: it, answer: null, seconds: 0 });
    const stars = starsFor(round, full), score = scoreFor(round, full, speedWindow);
    const right = full.filter((g) => g.answer && isRight(round, g.item, g.answer)).length;
    setResult({ stars, score, right });
    if (!isFamily) { const rec = recordRound(round, full); setAlbumNews({ cards: rec.newCards, gold: rec.newGold }); }
    setPhase('result');
    sound().end(stars);
    const won = stars > 0;
    if (special === 'family') {
      // family challenges pay no coins and save nothing on the server: the board lives in the link
    } else if (special) {
      void scorePlay.submitFinalScore(won ? score : 0);
      try { if (stars > specialStars(special)) localStorage.setItem(specialKey(special), String(stars)); } catch { /* ignore */ }
    } else void scorePlay.submitFinalScore(score, { level: levelNo, won });
    if (won) {
      if (!light) confetti({ particleCount: stars === 3 ? 140 : 80, spread: 75, origin: { y: 0.6 } });
      if (!special) void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, levelNo, special, onSaved, scorePlay]);

  // the clock (paused while a wrong answer's clue is shown, except in challenges)
  useEffect(() => {
    if (phase !== 'playing' || !round) return;
    clock.current.last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now(), dt = (now - clock.current.last) / 1000;
      clock.current.last = now;
      if (clock.current.paused) return;
      const before = clock.current.left;
      clock.current.left = Math.max(0, before - dt);
      if (Math.ceil(clock.current.left) !== Math.ceil(before)) {
        setTimeLeft(Math.ceil(clock.current.left));
        if (clock.current.left <= 5 && clock.current.left > 0) sound().tick();
      }
      if (clock.current.left <= 0) { window.clearInterval(id); finish(givenRef.current); }
    }, 100);
    return () => window.clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round, finish]);

  const start = () => {
    if (!round) return;
    if (!isFamily) scorePlay.beginSession();
    clock.current = { left: totalTime, last: performance.now(), paused: false };
    setTimeLeft(totalTime); setIndex(0); setGiven([]); setFeedback(null); setResult(null);
    shownAt.current = performance.now();
    setPhase('playing');
    // round 10: the first message's app makes its own sound
    if (round.items[0]) sound().notify(screenFor(show(round.items[0]))); else sound().ping();
  };

  const goNext = useCallback((list: Given[]) => {
    if (!round || phaseRef.current !== 'playing') return;
    setFeedback(null); setDrag({ x: 0, y: 0 }); setStamp(null); setCheckHow(null);
    clock.current.paused = false;
    if (list.length >= round.items.length) { finish(list); return; }
    setIndex(list.length);
    shownAt.current = performance.now();
    const nextItem = round.items[list.length];
    if (nextItem) sound().notify(screenFor(show(nextItem)));
    if (nextItem && !light && !reducedMotion && screenFor({ kind: patternOf(nextItem.pid).kind, from: patternOf(nextItem.pid).from, body: '' }) === 'chat') {
      setTyping(true); clock.current.paused = true;
      window.setTimeout(() => { setTyping(false); if (phaseRef.current === 'playing') { clock.current.paused = false; shownAt.current = performance.now(); } }, 550);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, finish]);

  const answer = useCallback((a: Answer) => {
    if (!round || phase !== 'playing' || feedback || !item || typing) return;
    if (a === 'check' && !round.check) return;
    const seconds = (performance.now() - shownAt.current) / 1000;
    const right = isRight(round, item, a);
    const list = [...given, { item, answer: a, seconds, window: msgWin }];
    setGiven(list);
    setFeedback({ right, answer: a });
    setStamp({ a, n: list.length });
    buzz(right ? 'right' : 'wrong');
    if (right && a === 'check') {
      // round 8: a right "Check first" asks how you would check; the clock waits
      sound().right();
      clock.current.paused = true;
      setCheckHow(list);
    } else if (right) {
      // round 10: a caught scam is stamped and shredded; a safe message gets the chime
      if (a === 'scam') { sound().stamp(); sound().shred(); } else sound().right();
      window.setTimeout(() => goNext(list), 650);
    } else {
      sound().wrong();
      // the clock waits while you read the clue (not in a challenge)
      if (round.kind !== 'challenge') clock.current.paused = true;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, phase, feedback, item, given, goNext, typing, msgWin]);

  // keys
  useEffect(() => {
    if (!open) return;
    const down = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); answer('scam'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); answer('safe'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); answer('check'); }
      else if (e.key === 'Enter' && feedback && !feedback.right) { e.preventDefault(); goNext(given); }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [open, phase, answer, feedback, goNext, given]);

  // swiping the card
  const onDown = (e: React.PointerEvent) => { if (phase !== 'playing' || feedback) return; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); dragFrom.current = { x: e.clientX, y: e.clientY }; };
  const onMove = (e: React.PointerEvent) => { if (!dragFrom.current) return; setDrag({ x: e.clientX - dragFrom.current.x, y: e.clientY - dragFrom.current.y }); };
  const onUp = () => {
    if (!dragFrom.current) return;
    dragFrom.current = null;
    if (drag.x <= -SWIPE) answer('scam');
    else if (drag.x >= SWIPE) answer('safe');
    else if (round?.check && drag.y <= -SWIPE) answer('check');
    setDrag({ x: 0, y: 0 });
  };

  const toggleSound = () => { const on = !soundOn; setSoundOn(on); saveSound(on); soundRef.current?.setOn(on); };

  if (!round) return <div className="flex-1 flex items-center justify-center text-white/60 text-sm p-6 text-center">{t('noLevel')}</div>;
  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-8 h-8 text-white/50" />
        <p className="text-white/70 text-sm">{t('locked')}</p>
        <button onClick={onMap} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>
      </div>
    );
  }
  const verdictWord = (v: Answer) => t(v);
  const newUnlock: Unlock | null = !special && result && result.stars > 0 ? unlockForRound(levelNo) : null;
  const title = special ? t(special) : t('round', { n: fmt(levelNo) });
  /** Which round this is, for a family challenge made from it. */
  const ref: RoundRef = family ? family.ref : special === 'daily' ? { kind: 'daily', key: dailyKey() } : special === 'weekly' ? { kind: 'weekly', key: weekKey() } : { kind: 'level', n: levelNo };
  const sendToFamily = () => {
    if (!result) return;
    const name = myName || t('me');
    const base: Family = family ?? { ref, total: round.items.length, entries: [] };
    const f = addEntry(base, { name, score: result.score, right: result.right });
    saveMyName(name); setFamily(f); saveFamily(f); setAdded(true);
    setShareLink({ link: familyLink(f), text: t('familyText', { r: result.right, n: round.items.length }) });
    setShareOpen(true);
  };
  const sendBeat = () => {
    if (!result) return;
    setShareLink({ link: beatLink(special === 'daily' || special === 'weekly' ? special : levelNo, result.score), text: t('beatText', { n: fmt(result.score) }) });
    setShareOpen(true);
  };
  const bestToBeat = family?.entries[0]?.score ?? beat;
  const lean = drag.x <= -30 ? 'scam' : drag.x >= 30 ? 'safe' : round.check && drag.y <= -30 ? 'check' : null;
  return (
    <div className="flex-1 min-h-0 flex flex-col relative select-none">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0 z-10">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">{title}{round.kind === 'challenge' ? ` · ⚡ ${t('challenge')}` : round.kind === 'boss' ? ` · 👑 ${t('boss')}` : round.kind === 'finale' ? ` · 🏆 ${t('finale')}` : ''}</p>
          <p className="text-white/60 text-[11px] truncate">{t(`world_${round.world}`)} · {t('itemOf', { i: Math.min(index + 1, round.items.length), n: round.items.length })}</p>
        </div>
        <div className={`px-2 py-1 rounded-lg text-xs font-bold tabular-nums w-12 text-center ${timeLeft <= 5 ? 'bg-red-600 text-white' : 'bg-white/10 text-white'}`} aria-live="polite">{t('timeLeft', { s: timeLeft })}</div>
        {streakNow >= STREAK_FROM && <div className="px-2 py-1 rounded-lg text-xs font-black bg-orange-500/90 text-white tabular-nums" aria-label={t('streak', { n: streakNow })}>🔥{streakNow}</div>}
        <button onClick={openHowTo} aria-label={t('howTo')} className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center"><HelpCircle className="w-4 h-4" /></button>
        {readAloud && <button onClick={() => shown && speak(`${shown.from}. ${shown.body}`, lang, parents)} aria-label={t('readAgain')} className="w-9 h-9 rounded-full bg-white/10 text-white text-sm">🗣</button>}
        <button onClick={toggleSound} aria-label={t('sound')} className="w-9 h-9 rounded-full bg-white/10 text-white text-sm">{soundOn ? '🔊' : '🔇'}</button>
      </div>
      <div className="h-1.5 mx-3 rounded-full bg-white/10 overflow-hidden shrink-0"><div className="h-full bg-sky-300 transition-all" style={{ width: `${(timeLeft / totalTime) * 100}%` }} /></div>
      {phase === 'playing' && shown && (
        // this message's speed bonus running out (longer messages get longer)
        <div className="h-1 mx-8 mt-1 rounded-full bg-white/5 overflow-hidden shrink-0" title={t('bonusBar')} aria-hidden="true">
          <div key={`${index}-${round.id}`} className="h-full bg-amber-300/80"
            style={{ animation: `scam-bonus ${msgWin}s linear forwards`, animationPlayState: typing || feedback || howTo ? 'paused' : 'running' }} />
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col items-center gap-2 px-3 py-3">
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center">
          {scene && (
            <>
              {pic3d ? (
                <ScamScene3D picked={pic3d} world={round?.world ?? 1} view={view} theme={theme} big={parents} label={t('practiceLine')} deskProp={things.deskProp} still={reducedMotion}
                  pose={{ x: drag.x, y: drag.y, fly: feedback?.right ? feedback.answer : null, shake: !!feedback && !feedback.right }}
                  onFallback={() => setPic3d(null)} />
              ) : (
                <canvas ref={roomRef} aria-hidden="true" className="absolute inset-0 w-full h-full rounded-3xl" />
              )}
              <div aria-hidden="true" className="absolute inset-0 rounded-3xl pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
            </>
          )}
          <div className={`relative w-full ${scene ? 'max-w-md' : 'max-w-sm'} h-full max-h-[620px] touch-none ${feedback && !feedback.right && !light && !pic3d ? 'scam-shake' : ''}`}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            style={{
              // a right answer sends the phone off the way you swiped (Scam left, Safe right, Check first up)
              // (the 3D picture moves its own phone, so the swipe area stays put)
              transform: pic3d ? undefined : feedback?.right && scene && !reducedMotion
                ? (feedback.answer === 'check' ? 'translateY(-120%)' : `translateX(${feedback.answer === 'scam' ? -130 : 130}%) rotate(${feedback.answer === 'scam' ? -14 : 14}deg)`)
                : `translate(${drag.x}px, ${Math.min(0, drag.y)}px) rotate(${drag.x / 25}deg)`,
              transition: dragFrom.current ? 'none' : feedback?.right ? 'transform 0.45s ease-in 0.15s' : 'transform 0.2s',
            }}>
            <style>{SLIDE_CSS}</style>
            <canvas ref={canvasRef} role="img" className={`w-full h-full ${phase === 'ready' ? 'blur-sm opacity-60' : ''}`}
              style={phase === 'playing' && !light && !reducedMotion ? { animation: `${index % 2 ? 'scam-in-a' : 'scam-in-b'} 0.32s ease-out` } : undefined}
              aria-label={shown ? `${t('practiceLine')}. ${shown.from}: ${shown.body}` : ''} />
            {lean && (
              <div className={`absolute top-8 ${lean === 'scam' ? 'right-6 border-red-400 text-red-300' : lean === 'safe' ? 'left-6 border-lime-400 text-lime-300' : 'left-1/2 -translate-x-1/2 border-amber-300 text-amber-200'} px-3 py-1 rounded-xl border-4 font-black text-xl bg-black/50 rotate-[-8deg]`}>
                {lean === 'scam' ? '✗ ' : lean === 'safe' ? '✓ ' : '? '}{t(lean)}
              </div>
            )}
            {feedback?.right && (
              // "Scam spotted!" for a caught scam, and the streak once three are right in a row
              <div role="status" className="absolute top-16 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-lime-500 text-black font-black text-lg shadow-lg text-center whitespace-nowrap"
                style={reducedMotion ? undefined : { animation: 'scam-pop 0.3s ease-out' }}>
                {feedback.answer === 'scam' ? `🛡 ${t('spotted')}` : feedback.answer === 'check' ? `🛡 ${t('spottedCheck')}` : `✓ ${t('rightSafe')}`}
                {streakNow >= STREAK_FROM && <span className="block text-xs font-bold">🔥 {t('streak', { n: streakNow })} · {t('streakBonus', { p: STREAK_BONUS })}</span>}
              </div>
            )}
            {stamp && scene && feedback?.right && (
              // the answer stamped on the phone: a red SCAM, a green SAFE tick or an amber CHECK FIRST
              <div aria-hidden="true" key={stamp.n} className={`absolute left-1/2 top-[42%] px-5 py-2 rounded-2xl border-[5px] font-black text-3xl tracking-wide pointer-events-none ${stamp.a === 'scam' ? 'border-red-500 text-red-500' : stamp.a === 'safe' ? 'border-lime-400 text-lime-400' : 'border-amber-300 text-amber-300'}`}
                style={{ transform: 'translate(-50%, -50%) rotate(-12deg)', background: 'rgba(0,0,0,0.35)', animation: reducedMotion ? undefined : 'scam-stamp 0.28s ease-out' }}>
                {stamp.a === 'safe' ? '✓ ' : stamp.a === 'scam' ? '✗ ' : '↑ '}{t(stamp.a).toUpperCase()}
              </div>
            )}
          </div>
          {scene && (
            // the colour of the moment: green after a right answer, red after a wrong one (the colour grade look)
            <div aria-hidden="true" className="absolute inset-0 rounded-3xl pointer-events-none transition-colors duration-300"
              style={{ background: moodWash(feedback ? (feedback.right ? 'right' : 'wrong') : 'calm'), mixBlendMode: 'soft-light' }} />
          )}
          {phase === 'ready' && !help && fresh.length > 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <div className="w-full max-w-xs max-h-full overflow-y-auto rounded-2xl bg-[#0f1a24]/95 border border-amber-300/40 p-4 text-left">
                <p className="text-amber-200 font-black text-sm mb-2">🆕 {t('newTitle')}</p>
                {fresh.map((k) => <p key={k} className="text-white/85 text-sm mb-2 leading-snug">• {t(`new_${k}`)}</p>)}
                <button onClick={seenFresh} className="w-full mt-1 py-2.5 rounded-xl bg-sky-300 text-black font-black text-sm">{t('gotIt')}</button>
              </div>
            </div>
          )}
          {phase === 'ready' && !help && fresh.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-white/90 text-sm max-w-xs bg-black/50 rounded-2xl px-4 py-3">{t('tapToStart', { s: totalTime })}{parents ? ` ${t('parentsOn')}` : ''}</p>
              <button onClick={start} className="px-8 py-3 rounded-2xl bg-sky-300 text-black font-black">{t('start')}</button>
            </div>
          )}
          {bestToBeat !== null && bestToBeat !== undefined && phase !== 'result' && <div className="absolute top-1 left-0 px-3 py-1 rounded-full bg-black/60 text-amber-200 text-xs font-bold">🎯 {t('toBeat', { n: fmt(bestToBeat) })}</div>}
        </div>
        {checkHow && item && (
          <div className="w-full shrink-0 max-h-[46%] overflow-y-auto">
            <CheckHow kind={patternOf(item.pid).kind} seed={(round.seed ?? 1) * 13 + index} onDone={() => goNext(checkHow)} />
          </div>
        )}
        {feedback && !feedback.right && shown && item && (
          // the clue sits under the message (never on top of it), scrolls when long, and keeps its button in view
          <div role="status" className="w-full max-w-sm shrink-0 max-h-[46%] flex flex-col rounded-2xl bg-[#2a1414]/95 border border-red-400/50">
            <div className="min-h-0 overflow-y-auto overscroll-contain p-4 pb-2">
              <p className="font-black text-lg text-white">✗ {t('wrong')}</p>
              <p className="text-white/85 text-sm mt-1">{t('itWas', { v: verdictWord(rightAnswer(round, item)) })}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">{shown.clues.map((c) => <span key={c} className="px-2 py-1 rounded-lg bg-white/10 text-white text-[11px] font-bold">🔎 {t(`clue_${c}`)}</span>)}</div>
              <p className={`text-white/75 mt-2 ${parents ? 'text-sm' : 'text-xs'}`}>{shown.why}</p>
              <button onClick={() => setLearnOpen(true)} className="mt-2 text-sky-300 text-xs font-bold underline">📘 {t('learnMore')}</button>
            </div>
            <div className="p-3 pt-1 shrink-0">
              <button onClick={() => goNext(given)} className="w-full py-2.5 rounded-xl bg-white text-black font-black text-sm">{t('nextMsg')} ›</button>
            </div>
          </div>
        )}
      </div>
      <div className={`grid ${round.check ? 'grid-cols-3' : 'grid-cols-2'} gap-2 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shrink-0 w-full max-w-md mx-auto`}>
        <button disabled={phase !== 'playing' || !!feedback} onClick={() => answer('scam')} className={`${parents ? 'py-6 text-xl' : 'py-4 text-base'} rounded-2xl bg-red-600 text-white font-black disabled:opacity-40`}>← ✗ {t('scam')}</button>
        {round.check && <button disabled={phase !== 'playing' || !!feedback} onClick={() => answer('check')} className={`${parents ? 'py-6 text-base' : 'py-4 text-sm'} rounded-2xl bg-amber-400 text-black font-black disabled:opacity-40`}>↑ ? {t('check')}</button>}
        <button disabled={phase !== 'playing' || !!feedback} onClick={() => answer('safe')} className={`${parents ? 'py-6 text-xl' : 'py-4 text-base'} rounded-2xl bg-lime-500 text-black font-black disabled:opacity-40`}>✓ {t('safe')} →</button>
      </div>
      {result && shareLink && (
        <ShareScam open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          id={String(round.id)} title={title} world={t(`world_${round.world}`)} stars={result.stars} right={result.right} total={round.items.length} score={result.score}
          link={shareLink.link} linkText={shareLink.text} worldNo={round.world} rank={t(rankFor(totalCaught(loadAlbum())).key)} />
      )}
      {learnOpen && <LearnSheet start={learnForWorld(item ? worldOfPattern(item.pid, round.world) : round.world)?.id} onClose={() => setLearnOpen(false)} cardText={(c) => cardText(lang, c.id)} />}

      {(help || practice) && <Tutorial onDone={finishHelp} onClose={finishHelp} />}
      {howTo && <HowToSheet onClose={closeHowTo} onPractice={phase !== 'playing' ? () => { setHowTo(false); setPractice(true); } : undefined} />}

      {phase === 'result' && result && (
        <div role="dialog" aria-modal="true" className="absolute inset-0 z-20 bg-black/70 flex items-end sm:items-center justify-center">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-[#0f1a24] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 text-center">
            <p className="text-white font-black text-xl">{result.stars > 0 ? t('won') : t('lost')}</p>
            {timeLeft <= 0 && given.length < round.items.length && <p className="text-amber-200 text-xs font-bold mt-1">⏱ {t('timeUpLine', { n: round.items.length - given.length })}</p>}
            <div className="flex justify-center gap-1 my-2">
              {[1, 2, 3].map((s) => <Star key={s} className={`w-8 h-8 ${s <= result.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}
            </div>
            {result.stars > 0 && !special && levelNo === 10 * WORLD_SIZE && <p className="text-amber-200 text-sm my-2">{t('gameEnd')}</p>}
            {result.stars > 0 && !special && levelNo % WORLD_SIZE === 0 && levelNo < 10 * WORLD_SIZE && <p className="text-amber-200 text-sm my-2">{t('worldEnd')}</p>}
            <p className="text-white/80 text-sm">{t('rightOf', { r: result.right, n: round.items.length })}</p>
            {result.stars === 0 && <p className="text-white/60 text-xs mt-1">{t('lostLine')}</p>}
            <p className="text-white font-bold mt-2">{t('score', { n: fmt(result.score) })}</p>
            {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {isFamily && family && (
              <div className="mt-3 rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <p className="text-white font-black text-sm mb-1.5">👪 {t('familyBoard')}</p>
                {family.entries.map((e, i) => (
                  <div key={e.name} className="flex items-center gap-2 text-sm text-white py-0.5">
                    <span className="w-5 text-white/50 text-xs">{i + 1}.</span><span className="flex-1 font-bold truncate">{e.name}</span>
                    <span className="text-white/60 text-xs">{e.right}/{family.total}</span><span className="w-14 text-right tabular-nums">{fmt(e.score)}</span>
                  </div>
                ))}
                {!added && (
                  <div className="flex gap-2 mt-2">
                    <input value={myName} onChange={(e) => setMyName(e.target.value)} maxLength={12} placeholder={t('yourName')} aria-label={t('yourName')}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/10 text-white text-sm outline-none" />
                  </div>
                )}
                <p className="text-white/50 text-[11px] mt-2">{t('familyNoCoins')}</p>
              </div>
            )}
            {albumNews && (albumNews.cards.length > 0 || albumNews.gold.length > 0) && (
              <div className="mt-3 rounded-2xl bg-sky-300/10 border border-sky-300/30 p-3 text-left">
                <p className="text-sky-200 text-[11px] font-bold">📒 {t('albumNew', { n: albumNews.cards.length, g: albumNews.gold.length })}</p>
                <p className="text-white text-sm font-black">{[...albumNews.gold, ...albumNews.cards].slice(0, 4).map((id) => patternOf(id).title).join(' · ')}</p>
              </div>
            )}
            {newUnlock && (
              <div className="mt-3 rounded-2xl bg-amber-300/10 border border-amber-300/30 p-3 text-left flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">{newUnlock.kind === 'trick' ? '🆕' : newUnlock.kind === 'wallpaper' ? '🖼️' : '🏅'}</span>
                <span className="flex-1">
                  <span className="block text-amber-200 text-[11px] font-bold">{t(`new_${newUnlock.kind}`)}</span>
                  <span className="block text-white text-sm font-black">{newUnlock.kind === 'trick' ? newUnlock.title : newUnlock.kind === 'wallpaper' ? newUnlock.item.name : newUnlock.name}</span>
                </span>
              </div>
            )}
            <div className="mt-3 text-left">
              <p className="text-white/70 text-xs font-bold mb-1.5">{t('review')}</p>
              {round.items.map((it, i) => {
                const g = given[i], r = show(it), right = !!g?.answer && isRight(round, it, g.answer);
                return (
                  <div key={i} className={`rounded-xl p-2.5 mb-1.5 border ${right ? 'border-lime-400/30 bg-lime-400/5' : 'border-red-400/30 bg-red-400/5'}`}>
                    <p className="text-white text-xs font-black">{right ? '✓' : '✗'} {r.title} · {verdictWord(rightAnswer(round, it))}</p>
                    <p className="text-white/55 text-[11px]">{g?.answer ? t('yourAnswer', { a: verdictWord(g.answer) }) : t('noAnswer')}{g?.answer && right ? ` · +${pointsAt(round, given, i, speedWindow)}` : ''}</p>
                    {!right && <p className="text-white/70 text-[11px] mt-0.5">{r.why}</p>}
                  </div>
                );
              })}
            </div>
            {!isFamily && !added && (
              <div className="mt-2 flex gap-2">
                <input value={myName} onChange={(e) => setMyName(e.target.value)} maxLength={12} placeholder={t('yourName')} aria-label={t('yourName')}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/10 text-white text-sm outline-none" />
              </div>
            )}
            <button onClick={sendToFamily} className="w-full mt-2 py-2.5 rounded-2xl bg-sky-300 text-black text-sm font-black">👪 {isFamily ? (added ? t('familySendAgain') : t('familyAddMe')) : t('familySend')}</button>
            {!isFamily && <button onClick={sendBeat} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}</button>}
            <button onClick={() => setLearnOpen(true)} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📘 {t('learn')}</button>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button onClick={() => {
                // trying again: the same messages in a new order, with new names and wordings, so you read again
                const n = replays.current + 1; replays.current = n;
                setRound(replayRound(firstRound.current ?? round, n));
                setPhase('ready'); setResult(null); setGiven([]); setIndex(0); setTimeLeft(totalTime);
              }} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('replay')}</button>
              {result.stars > 0 && nextOpen
                ? <button onClick={onNext} className="py-3 rounded-2xl bg-sky-300 text-black font-black">{t('next')}</button>
                : <button onClick={onMap} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ScamBusterScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<WorldProgress>(cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'family' ? levelParam : undefined;
  const beat = readBeat(params.get('beat'));
  // a family challenge link from a chat: play the same round and add your score to its board
  const [invite, setInvite] = useState<{ fam: Family | null } | null>(() => (params.get('family') ? { fam: readFamily(params.get('family')) } : null));
  // round 9: a board that comes back counts the family members you helped to practise
  useEffect(() => { if (invite?.fam) noteHelped(invite.fam.entries.map((e) => e.name), loadMyName()); }, [invite]);
  const playing = special ? 1 : Number(levelParam) || 0;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t, lang } = useScamT();
  // the SkrimChat tab bar sat on top of Scam, Safe and the instructions' button on phones
  useHideBottomTabs(true);
  const [settingsOpen, setSettingsOpenState] = useState(false);
  // round 10: higher contrast, read again when Settings closes
  const [contrast, setContrast] = useState(loadContrast);
  const setSettingsOpen = (o: boolean) => { setSettingsOpenState(o); if (!o) setContrast(loadContrast()); };
  // on the page itself, so the sheets drawn outside the game get it too
  useEffect(() => { document.body.classList.toggle('scam-contrast', contrast); return () => document.body.classList.remove('scam-contrast'); }, [contrast]);
  const [learnOpen, setLearnOpen] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);

  return (
    <div className="h-[100dvh] bg-[#0a121a] flex flex-col overflow-hidden">
      {contrast && <style>{CONTRAST_CSS}</style>}
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} onHowTo={() => { setSettingsOpen(false); setHowToOpen(true); }} />}
      {howToOpen && <HowToSheet onClose={() => setHowToOpen(false)} onPractice={() => { setHowToOpen(false); setPracticeOpen(true); }} />}
      {practiceOpen && <Tutorial onDone={() => { setPracticeOpen(false); saveTutorialDone(); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} onClose={() => setPracticeOpen(false)} />}
      {learnOpen && <LearnSheet onClose={() => setLearnOpen(false)} cardText={(c) => cardText(lang, c.id)} />}
      {playing > 0 ? (
        <RoundView key={levelParam ?? playing} levelNo={playing} special={special} beat={beat} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="text-center">
              <p className="text-white font-black text-lg">{t('title')} 🛡️</p>
              <p className="text-white/50 text-[11px]">{t('tagline')}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setHowToOpen(true)} aria-label={t('howTo')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white"><HelpCircle className="w-5 h-5" /></button>
              <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-white">⚙️</button>
              <button onClick={() => navigate('/games/leaderboard')} aria-label={t('board')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
            </div>
          </div>
          {invite && (
            <div className="mx-4 mb-3 rounded-2xl bg-sky-300/10 border border-sky-300/30 p-4 text-center">
              {invite.fam ? (
                <>
                  <p className="text-white font-black">👪 {t('familyFrom')}</p>
                  <p className="text-white/70 text-xs mt-1">{t('familyFromLine', { n: invite.fam.entries.length, s: fmt(invite.fam.entries[0]?.score ?? 0) })}</p>
                  <button onClick={() => { saveFamily(invite.fam); setInvite(null); nav.openLevel({ level: 'family' }); }} className="mt-3 px-6 py-2.5 rounded-xl bg-sky-300 text-black font-black text-sm">{t('familyStart')}</button>
                </>
              ) : <p className="text-white/70 text-sm">{t('familyBad')}</p>}
            </div>
          )}
          <RoundMap all={all} onPlay={play} onSpecial={(w) => nav.openLevel({ level: w })} onLearn={() => setLearnOpen(true)} />
        </>
      )}
    </div>
  );
}
