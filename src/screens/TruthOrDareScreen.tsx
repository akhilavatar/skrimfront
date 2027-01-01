/**
 * Truth or Dare — one page, three ways to play (Jan 2027: Classic and levels
 * became one page):
 * - Pick a question pack once (Fun + Family, Fun, Friends, Family, Couples
 *   18+, Spicy 18+), saved as `truthdare_pack`. Spicy is Together only: Solo
 *   and Online use Fun + Family while it's picked. Together doesn't ask again.
 * - Solo: 10,000 levels against bots (this screen's level map: continue, a
 *   saved half-played level, pages of 100, go-to, stars). Each pack has its
 *   own levels, stars and saved game (lib/truthdare/progress.ts packStore):
 *   the same difficulty curve with its own goals and bots (engine PACK_SALT).
 * - Together: one phone, pass & play (TruthOrDareTogetherScreen, ?together=1;
 *   old ?classic=1 links and chat challenges open it too).
 * - Online: a room for 2–8 by code (TodFriends.tsx, ?friends=1).
 * - The game (lib/truthdare/engine.ts): a bottle spins between you and the
 *   bots in a 3D room. Your turn: TRUTH (a Fun/Family question, honour
 *   system, +40) or DARE — a mini challenge the game checks itself (spot the
 *   odd one / memory / quick-fire / reaction / word scramble, +100–150). A
 *   failed dare costs a heart; chicken out uses a skip. Goals: complete
 *   dares / a streak / a score / beat the boss (every 50th). 3D or 2D.
 * - A half-played level is saved on the server + this phone (levelSave.ts).
 * - "Challenge a friend" after a win: beat my score on this level.
 * - Keys: T / D choose, Space tap (reaction), 1–8 pick, Esc pause.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Trophy, RefreshCw, Lock, Star, Pause, Play, Users, Volume2, VolumeX, Swords } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { readChallengeContext } from '../lib/challengeFlow';
import TruthOrDareTogetherScreen from './TruthOrDareTogetherScreen';
import { packsFor, savedTogetherPack, saveTogetherPack, soloPackOf, type TogetherPack } from '../lib/truthdare/together';
import TodFriends from './TodFriends';
import { chicken, chLetter, chPick, chTap, choose, done, memoryGotIt, skipResult, upgradeOldDare, GOAL_TEXT, levelConfig, MAX_LEVEL, newGame, scoreOf, SOLO_PACKS, starsFor, tick, type Ev, type LevelConfig, type SoloPack, type State } from '../lib/truthdare/engine';
import { MODES } from '../lib/truthdare/modes';
import { amAdult } from '../lib/truthdare/partyApi';
import { playChallenge } from '../lib/truthdare/autoPlayer';
import { loadBank } from '../lib/truthdare/loadBank';
import type { P } from '../lib/truthdare/bank';
import { BOT_AVATARS, BOSS_AVATAR, attemptOf, featuresOf, markSeen, nextAttempt, playEvents, seenFeatures, sfx } from '../lib/truthdare/ui';
import { packStore, starsOf, type Progress, type SavedState } from '../lib/truthdare/progress';
import { myPartyName } from '../lib/quiz/partyApi';
import type { LevelSave } from '../lib/levelSave';
import { TodStage, hasWebGL, type ViewMode } from '../components/truthdare/TodStage';
import { TodPanel } from '../components/truthdare/TodPanel';
import { GameInviteModal } from '../components/GameInviteModal';
import { useGameNav } from '../lib/gameNav';
import { ViewWalletLink } from '../components/games/ViewWalletLink';
import { LevelRewardNote } from '../components/games/LevelRewardNote';
import { currentLevelProps, useScrollToCurrentLevel, useQuickStart } from '../lib/games/round11';

const PAGE = 100;
const VIEW_KEY = 'truthdare_view';
type LoadedBank = P[];
function initialMode(): ViewMode {
  try { const v = localStorage.getItem(VIEW_KEY); if (v === '2d') return '2d'; if (v === '3d') return hasWebGL() ? '3d' : '2d'; } catch { /* ignore */ }
  return hasWebGL() ? '3d' : '2d';
}
const PACK_INFO: Record<SoloPack, { icon: string; name: string; blurb: string }> = {
  mixed: { icon: '🎲', name: 'Fun + Family', blurb: 'A mix of light, friendly questions' },
  fun: { icon: MODES.fun.icon, name: MODES.fun.name, blurb: MODES.fun.blurb },
  friends: { icon: MODES.friends.icon, name: MODES.friends.name, blurb: MODES.friends.blurb },
  family: { icon: MODES.family.icon, name: MODES.family.name, blurb: 'Extra gentle — fine with kids and parents' },
  couples: { icon: MODES.couples.icon, name: 'Couples 18+', blurb: 'Sweet, flirty and romantic — never explicit' },
};
/** Each pack's levels have their own colour on the map (Jan 2027: levels per pack). */
const PACK_LOOK: Record<SoloPack, string> = {
  mixed: 'from-orange-500/30 via-pink-500/10 to-sky-500/30',
  fun: 'from-fuchsia-500/35 via-purple-500/10 to-amber-400/25',
  friends: 'from-sky-500/35 via-indigo-500/10 to-cyan-400/25',
  family: 'from-emerald-500/35 via-lime-500/10 to-teal-400/25',
  couples: 'from-rose-500/40 via-pink-500/15 to-red-400/25',
};
const PICK_INFO: Record<TogetherPack, { icon: string; name: string; blurb: string }> = {
  ...PACK_INFO,
  spicy: { icon: '🌶️', name: 'Spicy 18+', blurb: 'Flirty and bold, never explicit. Together only: Solo and Online use Fun + Family' },
};
/** The pack picked once for the whole page (Couples and Spicy only for 18+ accounts — the server says). */
function usePack(): [TogetherPack, (p: TogetherPack) => void, boolean] {
  const [pack, setPackState] = useState<TogetherPack>(savedTogetherPack);
  const [adult, setAdult] = useState(false);
  useEffect(() => { void amAdult().then((a) => { setAdult(a); if (!a) setPackState((p) => (p === 'couples' || p === 'spicy' ? 'mixed' : p)); }); }, []);
  const setPack = (p: TogetherPack) => { setPackState(p); saveTogetherPack(p); };
  return [!adult && (pack === 'couples' || pack === 'spicy') ? 'mixed' : pack, setPack, adult];
}

function PackPicker({ pack, setPack, adult }: { pack: TogetherPack; setPack: (p: TogetherPack) => void; adult: boolean }) {
  const list = packsFor(adult);
  return (
    <div className="mb-4">
      <p className="text-white/70 text-xs font-bold mb-1.5">💬 Question pack</p>
      <div className="flex flex-wrap gap-1.5 pb-1">
        {list.map((p) => (
          <button key={p} onClick={() => setPack(p)} aria-pressed={pack === p} className={`shrink-0 px-3 py-2 rounded-xl border text-xs font-black ${pack === p ? (p === 'couples' || p === 'spicy' ? 'bg-rose-400 text-black border-rose-200' : 'bg-amber-300 text-black border-amber-200') : 'bg-white/5 text-white border-white/10'}`}>
            {PICK_INFO[p].icon} {PICK_INFO[p].name}{p === 'spicy' && <span className="ml-1 text-[9px] font-black opacity-70">TOGETHER ONLY</span>}
          </button>
        ))}
      </div>
      <p className="text-white/50 text-[11px] mt-1">{PICK_INFO[pack].blurb}{pack !== 'spicy' && ' · each pack has its own levels and stars.'}{!adult && ' Couples and Spicy (18+) appear once your profile has a date of birth showing 18 or over.'}</p>
    </div>
  );
}

/** Solo / Together / Online — Solo is the level map under it. */
function ModeRow({ onTogether, onOnline }: { onTogether: () => void; onOnline: () => void }) {
  const card = 'flex-1 min-h-[76px] rounded-2xl border p-2.5 flex flex-col items-center justify-center text-center gap-0.5 active:scale-[0.97]';
  return (
    <div className="flex gap-2 mb-4" role="group" aria-label="How to play">
      <div aria-current="true" className={`${card} bg-amber-500/15 border-amber-300`}>
        <span className="text-xl">🎯</span><span className="text-white text-xs font-black">Solo</span><span className="text-white/60 text-[10px] leading-tight">Levels vs bots</span>
      </div>
      <button onClick={onTogether} className={`${card} bg-white/5 border-white/10`} data-testid="tod-together">
        <span className="text-xl">📱</span><span className="text-white text-xs font-black">Together</span><span className="text-white/60 text-[10px] leading-tight">One phone, pass &amp; play</span>
      </button>
      <button onClick={onOnline} className={`${card} bg-white/5 border-white/10`} data-testid="tod-online">
        <span className="text-xl"><Users className="w-5 h-5 inline text-white" /></span><span className="text-white text-xs font-black">Online</span><span className="text-white/60 text-[10px] leading-tight">Friends room by code</span>
      </button>
    </div>
  );
}

const GOAL_INFO: Record<LevelConfig['goal'], { icon: string; name: string }> = {
  dares: { icon: '🔥', name: 'Do the dares' }, streak: { icon: '⚡', name: 'Dare streak' }, score: { icon: '🎯', name: 'Score target' }, boss: { icon: '😈', name: 'Boss battle' },
};

// ---------------------------------------------------------------- level map

function LevelMap({ progress, saved, pack, picked, setPack, adult, onPlay, onFriends, onTogether }: { progress: Progress; saved: LevelSave<SavedState> | null; pack: SoloPack; picked: TogetherPack; setPack: (p: TogetherPack) => void; adult: boolean; onPlay: (level: number) => void; onFriends: () => void; onTogether: () => void }) {
  useScrollToCurrentLevel(); // Improvements round 11 (GAM-I02)
  const next = Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const [page, setPage] = useState(Math.floor((next - 1) / PAGE));
  useEffect(() => { setPage(Math.floor((next - 1) / PAGE)); }, [next]);
  const [jump, setJump] = useState('');
  // Players never see a total: the map only goes as far as the page with their next level.
  const pages = Math.floor((next - 1) / PAGE) + 1;
  const first = page * PAGE + 1;
  const [jumpMsg, setJumpMsg] = useState<string | null>(null);
  const go = () => {
    const n = Math.floor(Number(jump));
    if (!n || n < 1) return;
    // Low round 9 (GAM-B18): a locked level says so instead of quietly opening another one.
    if (n > next) { setPage(Math.floor((next - 1) / PAGE)); setJumpMsg(`Level ${n.toLocaleString('en-IN')} is locked. Play level ${next.toLocaleString('en-IN')} to keep going.`); return; }
    setJumpMsg(null);
    const lvl = n;
    setPage(Math.floor((lvl - 1) / PAGE)); setJump(''); onPlay(lvl);
  };
  const c = levelConfig(next, pack), gi = GOAL_INFO[c.goal];
  const canResume = saved && saved.level <= next;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <PackPicker pack={picked} setPack={setPack} adult={adult} />
        <ModeRow onTogether={onTogether} onOnline={onFriends} />
        {canResume && (
          <button onClick={() => onPlay(saved!.level)} className="w-full mb-3 rounded-2xl bg-gradient-to-r from-emerald-500/25 to-lime-400/10 border border-emerald-300/40 p-3 flex items-center gap-3 text-left active:scale-[0.98]">
            <span className="text-2xl">▶️</span>
            <span className="flex-1 min-w-0">
              <span className="block text-white font-black text-sm">Continue Level {saved!.level.toLocaleString('en-IN')}</span>
              <span className="block text-white/60 text-xs">Your saved game — spin {saved!.state.turn ?? 1}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-white/60" />
          </button>
        )}
        <div className={`rounded-3xl bg-gradient-to-br ${PACK_LOOK[pack]} border border-white/10 p-4 mb-3 flex items-center gap-3`} data-testid="tod-next-up">
          <div className="flex-1 min-w-0">
            <p className="text-white/60 text-xs font-bold uppercase tracking-widest">{PACK_INFO[pack].icon} {PACK_INFO[pack].name} levels · {progress.highestLevel >= MAX_LEVEL ? 'All done!' : 'Next up'}</p>
            <p className="text-white text-2xl font-black">Level {next.toLocaleString('en-IN')}</p>
            <p className="text-white/60 text-xs font-bold truncate">{gi.icon} {gi.name} · {c.mine} turns · {c.bots} bots</p>
            <p className="text-yellow-300 text-xs font-bold flex items-center gap-1 mt-0.5"><Star className="w-3 h-3 fill-yellow-300" /> {progress.totalStars.toLocaleString('en-IN')} {progress.totalStars === 1 ? 'star' : 'stars'} · {progress.highestLevel.toLocaleString('en-IN')} {progress.highestLevel === 1 ? 'level' : 'levels'} cleared</p>
          </div>
          <button onClick={() => onPlay(next)} className="btn-primary px-6">Play</button>
        </div>
        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronLeft className="w-4 h-4 text-white" /></button>
          <p className="flex-1 text-center text-white font-black text-sm">Levels {first.toLocaleString('en-IN')}–{Math.min(first + PAGE - 1, MAX_LEVEL).toLocaleString('en-IN')}</p>
          <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30"><ChevronRight className="w-4 h-4 text-white" /></button>
        </div>
        <div className="flex gap-2 mb-3">
          <input value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, '').slice(0, 5))} onKeyDown={(e) => e.key === 'Enter' && go()} inputMode="numeric" placeholder="Go to level…"
            className="flex-1 min-h-11 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none" aria-label="Level number" />
          <button onClick={go} aria-label="Go to this level" className="px-4 min-h-11 min-w-11 rounded-xl bg-white/10 text-white text-sm font-bold">Go</button>
        </div>
        {jumpMsg && <p role="status" className="text-amber-200 text-xs -mt-1 mb-3">{jumpMsg}</p>}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.min(PAGE, MAX_LEVEL - first + 1) }, (_, i) => first + i).map((lvl) => {
            const locked = lvl > next, st = starsOf(progress, lvl);
            const mark = lvl % 50 === 0 ? '👑' : lvl % 10 === 0 ? '🔥' : '';
            return (
              <button key={lvl} {...currentLevelProps(lvl === next)} disabled={locked} onClick={() => onPlay(lvl)} aria-label={`Level ${lvl}${locked ? ', locked' : st ? `, ${st} of 3 stars` : lvl === next ? ', play next' : ''}`}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95
                  ${locked ? 'bg-white/[0.02] border-white/5 text-white/20' : lvl === next ? 'bg-amber-500/15 border-amber-300 text-white' : 'bg-white/5 border-white/10 text-white'}`}>
                {locked ? <Lock className="w-3.5 h-3.5" /> : <span className="text-sm font-black leading-none">{mark}{lvl}</span>}
                {!locked && <span className="text-[10px] leading-none text-yellow-300">{st ? '★'.repeat(st) + '☆'.repeat(3 - st) : saved?.level === lvl ? 'saved' : lvl === next ? 'play' : ''}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-center text-white/60 text-xs mt-4">🔥 every 10th level is tough · 👑 every 50th is a boss battle · new questions every level</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- screen

export default function TruthOrDareScreen() {
  const [params, setParams] = useSearchParams();
  const nav = useGameNav(); // back buttons: one step, never out of SkrimChat (lib/gameNav.ts)
  const chatChallenge = readChallengeContext(params);
  const [picked, setPack, adult] = usePack();
  const myPack = soloPackOf(picked); // Solo's levels (Spicy is Together only)
  // A friend's "beat my score" link opens their level in their pack (Couples only for 18+ accounts).
  const linkPack = params.get('pack') as SoloPack | null;
  const challengePack: SoloPack = linkPack && SOLO_PACKS.includes(linkPack) && (linkPack !== 'couples' || adult) ? linkPack : 'mixed';
  const [bank, setBank] = useState<LoadedBank | null>(null);
  const [bankError, setBankError] = useState(false);
  const playing = Number(params.get('level')) || 0;
  const challengeLevel = Math.min(MAX_LEVEL, Math.max(0, Math.floor(Number(params.get('challenge')) || 0)));
  const challenge = challengeLevel ? { by: (params.get('by') || 'Your friend').slice(0, 24), score: Math.max(0, Math.floor(Number(params.get('score')) || 0)) } : null;
  // Jan 2027: each pack has its own levels, stars and saved game.
  const pack = challenge ? challengePack : myPack;
  const [progress, setProgress] = useState<Progress>(() => packStore(pack).cachedProgress());
  const [saved, setSaved] = useState<LevelSave<SavedState> | null>(() => packStore(pack).todSave.local());
  useEffect(() => {
    const store = packStore(pack);
    let live = true; // a slow answer for the pack you just left must not show under the new one
    setProgress(store.cachedProgress()); setSaved(store.todSave.local());
    store.loadProgress().then((p) => { if (live) setProgress(p); });
    store.todSave.load().then((sv) => { if (live) setSaved(sv); });
    return () => { live = false; };
  }, [playing, pack]);
  const lvl = challenge ? challengeLevel : playing;
  useEffect(() => { if (lvl && !bank) loadBank().then(setBank).catch(() => setBankError(true)); }, [lvl, bank]);
  // Together (one phone): its own link, the old Classic links, and challenges sent in chat.
  if (chatChallenge || params.get('together') === '1' || params.get('classic') === '1') return <TruthOrDareTogetherScreen />;
  if (params.get('friends') === '1' || params.get('party')) return <TodFriends />;
  const play = (l: number) => nav.openLevel({ level: String(l) });
  const toMap = () => nav.toMap();
  return (
    <div className="h-[100dvh] bg-[#140a14] flex flex-col overflow-hidden select-none">
      {lvl ? (
        bank ? (
          <Game key={`${lvl}-${pack}-${challenge ? 'c' : 'l'}`} bank={bank} level={lvl} pack={pack} challenge={challenge} progress={progress} saved={!challenge && saved?.level === lvl ? saved : null}
            onProgress={setProgress} onMap={toMap} onNext={() => play(Math.min(MAX_LEVEL, playing + 1))} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-6">
            {bankError ? (
              <>
                <p className="text-white font-black">Couldn't load the truths & dares</p>
                <button onClick={() => { setBankError(false); loadBank().then(setBank).catch(() => setBankError(true)); }} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold">Try again</button>
                <button onClick={toMap} className="text-white/60 text-sm underline">Back to levels</button>
              </>
            ) : (
              <>
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }} className="text-4xl">🍾</motion.div>
                <p className="text-white/70 font-bold text-sm">Setting up the room…</p>
              </>
            )}
          </div>
        )
      ) : (
        <>
          <div className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
            <button onClick={nav.exit} aria-label="Back" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <p className="text-white font-black text-lg">Truth or Dare 🍾</p>
            <div className="w-10" />
          </div>
          <LevelMap progress={progress} saved={saved} pack={myPack} picked={picked} setPack={setPack} adult={adult} onPlay={play} onFriends={() => nav.openView({ friends: '1' })} onTogether={() => nav.openView({ together: '1' })} />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the game

function restore(level: number, pack: SoloPack, sv: SavedState): State {
  const s = upgradeOldDare({ ...(sv as unknown as State), cfg: levelConfig(level, pack), events: [] });
  // a game saved before packs had their own levels follows the pack whose levels it's now in
  if (pack === 'mixed') delete s.pack; else s.pack = pack;
  return s;
}
function snapshot(s: State): SavedState { const { cfg: _c, events: _e, ...rest } = s; void _c; void _e; return JSON.parse(JSON.stringify(rest)) as SavedState; }
const playing = (s: State) => !(s.phase === 'won' || s.phase === 'lost' || s.phase === 'over');

function Game({ bank, level, pack, challenge, progress, saved, onProgress, onMap, onNext }: {
  bank: LoadedBank; level: number; pack: SoloPack; challenge: { by: string; score: number } | null; progress: Progress; saved: LevelSave<SavedState> | null;
  onProgress: (p: Progress) => void; onMap: () => void; onNext: () => void;
}) {
  const unlocked = !!challenge || level <= Math.min(MAX_LEVEL, progress.highestLevel + 1);
  const resumedRef = useRef(!!saved && Array.isArray(saved.state.order) && saved.state.order.length > 0 && Array.isArray(saved.state.players));
  const attemptRef = useRef(challenge ? Math.floor(Math.random() * 1e6) : attemptOf(level));
  const fresh = useCallback(() => newGame(level, attemptRef.current, 'You', pack), [level, pack]);
  const stateRef = useRef<State>(resumedRef.current ? restore(level, pack, saved!.state) : fresh());
  const { todSave, saveLevel } = packStore(pack);
  const cfg = stateRef.current.cfg;
  const hue = cfg.goal === 'boss' ? 350 : cfg.tough ? 20 : 300 - (level % 7) * 25;
  const avatars = useMemo(() => ['😎', ...stateRef.current.players.slice(1).map((_, i) => (cfg.goal === 'boss' && i === 0 ? BOSS_AVATAR : BOT_AVATARS[(level + i) % BOT_AVATARS.length]))], [cfg.goal, level]);
  const clock = useRef(0);
  const lastNow = useRef(0);
  const lastUi = useRef(0);
  const scoreSave = useGameScoreSession('truthdare');
  const scoreSaveRef = useRef(scoreSave); scoreSaveRef.current = scoreSave;
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [rebuild, setRebuild] = useState(0);
  const switchMode = useCallback((m: ViewMode) => { setMode(m); try { localStorage.setItem(VIEW_KEY, m); } catch { /* ignore */ } }, []);
  const startedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(sfx.muted);
  const finishedRef = useRef(false);
  const autoRef = useRef(false);
  const autoPlan = useRef<{ turn: number; plan: Record<string, number> }>({ turn: -1, plan: {} });
  const [banner, setBanner] = useState<null | { text: string; tone: string; id: number }>(null);
  const [result, setResult] = useState<null | { won: boolean; stars: number; score: number }>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [, force] = useState(0);
  const newFeatures = useMemo(() => { const seen = seenFeatures(); return featuresOf(cfg).filter((f) => !seen.has(f.key)); }, [cfg]);
  const gi = GOAL_INFO[cfg.goal];
  const say = (text: string, tone = 'text-white') => setBanner({ text, tone, id: Date.now() + Math.random() });

  const setPause = useCallback((p: boolean) => {
    const s = stateRef.current;
    if (p && (!startedRef.current || !playing(s))) return;
    pausedRef.current = p; setPaused(p);
    if (p && !finishedRef.current && !challenge) todSave.save(level, snapshot(s), true);
  }, [level, challenge]);
  const begin = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true; setStarted(true);
    markSeen(featuresOf(stateRef.current.cfg).map((f) => f.key));
    if (!challenge) scoreSaveRef.current.beginSession();
    sfx.play('turn');
    say(resumedRef.current ? '▶️ Continuing your saved game' : '🍾 Spin the bottle!', 'text-amber-200');
  }, [challenge]);
  useQuickStart(begin); // Improvements round 11 (GAM-I01)
  const restart = useCallback(() => {
    if (!challenge) todSave.clear();
    resumedRef.current = false;
    stateRef.current = fresh();
    autoPlan.current = { turn: -1, plan: {} };
    setRebuild((n) => n + 1);
    finishedRef.current = false;
    pausedRef.current = false; setPaused(false);
    startedRef.current = false; setStarted(false);
    setResult(null); setBanner(null);
    begin();
  }, [begin, challenge, fresh]);
  const finish = useCallback((s: State) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const won = s.phase === 'won', stars = starsFor(s), score = scoreOf(s);
    if (!challenge) {
      todSave.clear();
      nextAttempt(level); attemptRef.current = attemptOf(level);
      if (score > 0) void scoreSaveRef.current.submitFinalScore(score, { level, won, ...(pack !== 'mixed' ? { pack } : {}) });
      if (won) void saveLevel(level, stars as 1 | 2 | 3, score).then(onProgress);
    }
    if (won) setTimeout(() => confetti({ particleCount: 170, spread: 100, origin: { y: 0.45 } }), 300);
    try { navigator.vibrate?.(won ? [20, 40, 20] : 140); } catch { /* ignore */ }
    setTimeout(() => setResult({ won, stars, score }), 1900);
  }, [level, onProgress, challenge]);

  // ---- your moves
  const act = useCallback((fn: (s: State) => boolean | void) => {
    if (!startedRef.current) { begin(); return; }
    if (pausedRef.current) return;
    if (fn(stateRef.current) !== false) force((n) => n + 1);
  }, [begin]);
  const vib = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* ignore */ } };
  const doChoose = (k: 'T' | 'D') => act((s) => choose(s, 0, k, bank));
  const doDone = () => act((s) => done(s, 0));
  const doChicken = () => act((s) => chicken(s, 0));
  const doTap = () => act((s) => { if (!s.ch) return false; const ok = chTap(s.ch); if (ok) { vib(8); sfx.play('tap'); } return ok; });
  const doPick = (i: number) => act((s) => (s.ch ? chPick(s.ch, i) : false));
  const doGotIt = () => act((s) => (s.ch ? memoryGotIt(s.ch) : false));
  const doSkip = () => act((s) => skipResult(s));
  const doLetter = (i: number, undo?: boolean) => act((s) => (s.ch ? chLetter(s.ch, i, undo) : false));
  const toggleMute = () => { const m = !sfx.muted; sfx.setMuted(m); setMuted(m); };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const k = e.key;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (k === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); return; }
    if (result) { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (result.won && level < MAX_LEVEL && !challenge) onNext(); else restart(); } return; }
    if (pausedRef.current) { if (k === ' ' || k === 'Enter') { e.preventDefault(); setPause(false); } return; }
    if ((k === ' ' || k === 'Enter') && !startedRef.current) { e.preventDefault(); begin(); return; }
    const s = stateRef.current;
    if (s.phase === 'choose' && s.who === 0) { if (k.toLowerCase() === 't') doChoose('T'); else if (k.toLowerCase() === 'd') doChoose('D'); return; }
    if (s.phase === 'truth' && s.who === 0 && k === 'Enter') { doDone(); return; }
    if (s.phase === 'dare' && s.ch) {
      if (k === ' ' && s.ch.type === 'reaction') { e.preventDefault(); if (!e.repeat) doTap(); return; }
      if (/^[1-8]$/.test(k) && (s.ch.type === 'quick' || s.ch.type === 'memory' || s.ch.type === 'spot')) { doPick(Number(k) - 1); return; }
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    const onHide = () => { if (document.hidden) setPause(true); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onHide);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onHide); };
  }, [setPause]);
  useEffect(() => () => {
    const s = stateRef.current;
    if (!challenge && startedRef.current && !finishedRef.current && playing(s)) todSave.save(level, snapshot(s), true);
  }, [level, challenge]);

  // ---- per frame: time moves on; autoplay plays like a person
  const before = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, now - lastNow.current)); lastNow.current = now;
    const s = stateRef.current;
    if (!startedRef.current || !playing(s)) return;
    if (autoRef.current) {
      if (autoPlan.current.turn !== s.turn) autoPlan.current = { turn: s.turn, plan: {} };
      if (s.phase === 'choose' && s.who === 0 && s.t > 1) choose(s, 0, Math.random() < 0.85 ? 'D' : 'T', bank);
      else if (s.phase === 'truth' && s.t > 2.5) done(s, 0);
      else if (s.phase === 'dare' && s.ch) playChallenge(s.ch, Math.random, autoPlan.current.plan);
    }
    // small steps so taps and reaction times are measured finely
    // Round 11 (GAM-I10): in solo play the memory row waits for "Got it".
    if (!s.cfg.friends && s.ch?.type === 'memory' && s.ch.hold === undefined) s.ch.hold = true;
    for (let left = dt; left > 0; left -= 0.02) tick(s, Math.min(0.02, left), bank);
    if (now - lastUi.current > 0.06) { lastUi.current = now; force((n) => (n + 1) % 1e6); }
  };
  const after = (_now: number, evs: Ev[]) => {
    const s = stateRef.current;
    playEvents(evs, 0);
    for (const e of evs) {
      if (e.k === 'spin' && e.who === 0) setTimeout(() => say('👉 Your turn!', 'text-amber-200'), 2400);
      else if (e.k === 'result' && e.who === 0) {
        if (e.chicken) say('🐔 Chickened out · −20', 'text-white/80');
        else if (e.ok) say(e.kind === 'D' ? `🔥 Dare done! +${e.gained}${s.players[0].streak >= 2 ? ` · ${s.players[0].streak} in a row` : ''}` : `💬 +${e.gained}`, 'text-emerald-300');
        else if (e.kind === 'D') { say('💥 Dare failed', 'text-red-300'); vib(140); }
        else say('⏰ No answer in time', 'text-white/80');
      } else if (e.k === 'heart') say(e.left > 0 ? `💔 ${e.left} ${e.left === 1 ? 'heart' : 'hearts'} left` : '💔 Out of hearts', 'text-red-300');
      else if (e.k === 'goal') say('🎯 Goal reached!', 'text-yellow-200');
    }
    if (!challenge && evs.some((e) => e.k === 'result') && playing(s)) todSave.save(level, snapshot(s));
    if ((s.phase === 'won' || s.phase === 'lost') && !finishedRef.current) finish(s);
    force((n) => (n + 1) % 1e6);
  };
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 1900); return () => clearTimeout(t); }, [banner]);

  useEffect(() => {
    if (!(import.meta as any).env?.DEV) return;
    (window as any).__tod = { state: () => stateRef.current, start: begin, choose: doChoose, done: doDone, chicken: doChicken, tap: doTap, pick: doPick,
      autoplay: (on: boolean) => { autoRef.current = on; if (on) begin(); }, retry: restart };
    return () => { delete (window as any).__tod; };
  });

  if (!unlocked) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-10 h-10 text-white/40" />
        <p className="text-white font-black text-xl">Level {level.toLocaleString('en-IN')} is locked</p>
        <p className="text-white/50 text-sm">Finish level {(progress.highestLevel + 1).toLocaleString('en-IN')} first.</p>
        <button onClick={onMap} className="px-5 py-3 rounded-2xl bg-white/10 text-white font-bold">Back to levels</button>
      </div>
    );
  }

  const s = stateRef.current;
  const you = s.players[0];
  const myName = myPartyName();
  const challengeLink = `/games/truthdare?challenge=${level}&score=${you.score}&by=${encodeURIComponent(myName)}${pack !== 'mixed' ? `&pack=${pack}` : ''}`;
  const beat = challenge && result && you.score > challenge.score;
  const myTurns = s.order.slice(0, s.turn).filter((x) => x === 0).length;
  const goalLine = cfg.goal === 'dares' ? `🔥 ${you.done} / ${cfg.need} dares` : cfg.goal === 'streak' ? `⚡ best ${you.best} / ${cfg.need} in a row` : cfg.goal === 'score' ? `🎯 ${you.score.toLocaleString('en-IN')} / ${cfg.target.toLocaleString('en-IN')}` : `😈 ${s.players[1].score.toLocaleString('en-IN')}`;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col pb-4">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0 gap-1">
        <button onClick={onMap} aria-label="Back to levels" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center shrink-0"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="text-center min-w-0 flex-1">
          <p className="text-white font-black text-lg tracking-wide truncate">{challenge ? '⚔️ ' : cfg.superTough ? '😈 ' : cfg.tough ? '💪 ' : ''}Level {level.toLocaleString('en-IN')}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{challenge ? `Beat ${challenge.by}'s ${challenge.score.toLocaleString('en-IN')} points` : `${gi.icon} ${gi.name} · ${cfg.bots} bots`}</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button onClick={toggleMute} aria-label={muted ? 'Sound on' : 'Sound off'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">{muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-white" />}</button>
          <button onClick={() => setPause(!paused)} disabled={!started || !!result} aria-label={paused ? 'Resume' : 'Pause'} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center disabled:opacity-30">
            {paused ? <Play className="w-4 h-4 text-white" /> : <Pause className="w-4 h-4 text-white" />}
          </button>
          <button onClick={restart} aria-label="Restart level" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><RotateCcw className="w-4 h-4 text-white" /></button>
          <button onClick={() => switchMode(mode === '3d' ? '2d' : '3d')} disabled={mode === '2d' && !hasWebGL()} aria-label={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'} title={mode === '3d' ? 'Switch to 2D' : 'Switch to 3D'}
            className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-[11px] font-black text-white disabled:opacity-30">{mode === '3d' ? '2D' : '3D'}</button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-1.5 px-3 pb-2 text-[11px] font-bold shrink-0">
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">🍾 Your turn {Math.min(myTurns, cfg.mine)} / {cfg.mine}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-red-300">{'❤️'.repeat(Math.max(0, s.hearts))}{'🖤'.repeat(Math.max(0, cfg.hearts - s.hearts))}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-white/80">🐔 ×{s.skips}</span>
        <span className="px-2.5 py-1 rounded-full bg-white/5 text-amber-200">⭐ {you.score.toLocaleString('en-IN')}</span>
        {!challenge && cfg.goal !== 'score' && <span className="px-2.5 py-1 rounded-full bg-white/5 text-emerald-200">{goalLine}</span>}
        {challenge && <span className="px-2.5 py-1 rounded-full bg-white/5 text-orange-300">⚔️ {you.score.toLocaleString('en-IN')} / {challenge.score.toLocaleString('en-IN')}</span>}
      </div>

      <div className="flex flex-col items-center px-3 shrink-0">
        <TodStage stateRef={stateRef} clockRef={clock} pausedRef={pausedRef} mode={mode} onFail3d={() => switchMode('2d')} rebuild={rebuild}
          avatars={avatars} hue={hue} me={0} before={before} after={after}>
          <AnimatePresence>
            {banner && started && !result && (
              <motion.div key={banner.id} initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
                className={`absolute left-1/2 bottom-2 -translate-x-1/2 px-4 py-1.5 rounded-2xl bg-black/75 text-[13px] font-black pointer-events-none border border-white/15 max-w-[94%] text-center ${banner.tone}`}>{banner.text}</motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {!started && !result && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.08 }} transition={{ duration: 0.35 }}
                className="absolute inset-0 bg-black/80 flex flex-col items-center justify-start gap-1 p-2.5 text-center overflow-y-auto z-10 [&>*:first-child]:mt-auto [&>*:last-child]:mb-auto">
                <motion.p initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="text-white text-2xl font-black">
                  {challenge ? `⚔️ ${challenge.by}'s challenge` : cfg.superTough ? '😈 Boss battle!' : cfg.tough ? '💪 Tough level' : `Level ${level.toLocaleString('en-IN')}`}
                </motion.p>
                <motion.p initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="text-amber-300 text-sm font-black">🍾 {cfg.mine} turns · {cfg.bots} bots · {cfg.hearts} ❤️ · {cfg.skips} 🐔</motion.p>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.32 }}>
                  <p className="text-white text-base font-black">{gi.icon} {gi.name}</p>
                  <p className="text-white/85 text-[13px]">{challenge ? `Score more than ${challenge.score.toLocaleString('en-IN')} points.` : `${GOAL_TEXT[cfg.goal](cfg)}.`}</p>
                  <p className="text-white/60 text-[11px] mt-0.5">💬 truth = +40 · 🔥 dare = a mini challenge, +100–150</p>
                  <p className="text-white/60 text-[11px]">Truths: {PACK_INFO[stateRef.current.pack ?? 'mixed'].icon} {PACK_INFO[stateRef.current.pack ?? 'mixed'].name}</p>
                </motion.div>
                {newFeatures.slice(0, 2).map((f, i) => (
                  <motion.div key={f.key} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4 + i * 0.12, type: 'spring' }}
                    className="w-full max-w-[320px] rounded-2xl bg-amber-400/15 border border-amber-300/50 px-3 py-1.5 text-left">
                    <p className="text-amber-200 text-[11px] font-black tracking-widest">NEW! {f.icon} {f.title.toUpperCase()}</p>
                    <p className="text-white/85 text-[12px] leading-snug">{f.text}</p>
                  </motion.div>
                ))}
                {newFeatures.length > 2 && <p className="text-amber-200/90 text-[11px] font-bold">Also new: {newFeatures.slice(2).map((f) => `${f.icon} ${f.title}`).join(' · ')}</p>}
                {resumedRef.current && <button onClick={restart} className="text-white/70 text-xs underline">Start the level again</button>}
              </motion.div>
            )}
          </AnimatePresence>
          {paused && !result && (
            <button onClick={() => setPause(false)} className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-2 z-10">
              <Play className="w-12 h-12 text-white" />
              <span className="text-white font-black text-lg">Paused</span>
              <span className="text-white/50 text-xs">{challenge ? 'Tap to continue' : 'Saved — tap to continue'}</span>
            </button>
          )}
        </TodStage>

        {started && !result && !paused && (
          <TodPanel s={s} me={0} avatars={avatars} onChoose={doChoose} onDone={doDone} onChicken={doChicken} onTap={doTap} onPick={doPick} onLetter={doLetter} onGotIt={doGotIt} onSkip={doSkip} />
        )}
        {!started && !challenge && <LevelRewardNote level={level} />}
        {!started && <button onClick={begin} className="mt-3 px-8 py-4 rounded-2xl font-black text-black text-lg bg-gradient-to-r from-amber-300 to-orange-400 active:scale-95">{resumedRef.current ? '▶ CONTINUE' : "🍾 LET'S PLAY"}</button>}
        <p className="text-white/35 text-[10px] text-center hidden sm:block mt-2">⌨️ <b>T</b>/<b>D</b> choose · <b>Space</b> tap · <b>1–8</b> pick · <b>Enter</b> answered · <b>Esc</b> pause</p>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 16 }}
              className="bg-gradient-to-b from-[#3a1430] to-[#140a14] border border-amber-400/30 p-6 rounded-3xl max-w-xs w-full text-center shadow-2xl">
              {challenge ? (
                <>
                  <div className="text-5xl mb-2">{beat ? '🏆' : '⚔️'}</div>
                  <h3 className="text-2xl font-black text-white mb-1">{beat ? `You beat ${challenge.by}!` : `${challenge.by} wins this time`}</h3>
                  <p className="text-white/60 text-sm mb-3">You: {you.score.toLocaleString('en-IN')} · {challenge.by}: {challenge.score.toLocaleString('en-IN')}</p>
                </>
              ) : result.won ? (
                <>
                  <Trophy className="w-14 h-14 mx-auto text-yellow-400 mb-2" />
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-3xl font-black text-white mb-1">Bindaas! 🎉</h3>
                  {level < MAX_LEVEL && <p className="text-green-400 text-sm font-bold mb-1">You're now on Level {(level + 1).toLocaleString('en-IN')}</p>}
                  <motion.p initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.25, type: 'spring' }} className="text-3xl tracking-widest text-yellow-300 mb-1"><span className="sr-only">{result.stars} of 3 stars</span><span aria-hidden="true">{'★'.repeat(result.stars)}</span><span aria-hidden="true" className="text-white/20">{'☆'.repeat(3 - result.stars)}</span></motion.p>
                  <p className="text-white/50 text-xs mb-2">★★★ = no failed dares and no skips</p>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">🍾</div>
                  <p className="text-sm font-bold text-white/50 uppercase tracking-widest">Level {level.toLocaleString('en-IN')}</p>
                  <h3 className="text-2xl font-black text-red-400 mb-1">{s.hearts <= 0 ? 'Out of hearts' : cfg.goal === 'dares' ? `${you.done} of ${cfg.need} dares` : cfg.goal === 'streak' ? `Best streak ${you.best} of ${cfg.need}` : cfg.goal === 'score' ? `${you.score.toLocaleString('en-IN')} of ${cfg.target.toLocaleString('en-IN')} points` : 'The Dare Devil scored more'}</h3>
                  <p className="text-white/60 text-xs mb-3">Tip: truths are safe points; dares score more. Skip (🐔) a dare you're unsure of when you're down to one heart.</p>
                </>
              )}
              {!challenge && (
                <div className="bg-black/30 rounded-2xl p-3 mb-4 border border-white/5 flex justify-around">
                  <div><div className="text-[10px] text-white/50 uppercase">Score</div><div className="text-lg font-black text-white">{result.score.toLocaleString('en-IN')}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Dares</div><div className="text-lg font-black text-orange-300">{you.done}</div></div>
                  <div><div className="text-[10px] text-white/50 uppercase">Truths</div><div className="text-lg font-black text-sky-300">{you.truths}</div></div>
                  {result.score > 0 && (
                    <div><div className="text-[10px] text-white/50 uppercase">Coins</div><div className="text-lg font-black text-[#FFD54A]">
                      {scoreSave.saveState === 'saved' ? `+${(scoreSave.coinsAwarded ?? 0).toLocaleString('en-IN')}` : scoreSave.saveState === 'failed' ? '—' : '…'}
                      {scoreSave.saveState === 'saved' && <ViewWalletLink />}
                    </div></div>
                  )}
                </div>
              )}
              {!challenge && scoreSave.saveState === 'failed' && (
                <div className="text-red-400 text-[11px] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-3">
                  {scoreSave.saveMessage}
                  {scoreSave.canRetry && <button onClick={() => scoreSave.retry(result.score)} className="ml-2 underline font-bold">Retry</button>}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                {!challenge && result.won && level < MAX_LEVEL && (
                  <button onClick={onNext} className="w-full py-3.5 font-black text-black bg-gradient-to-r from-amber-300 to-orange-400 rounded-xl active:scale-95">PLAY LEVEL {(level + 1).toLocaleString('en-IN')} →</button>
                )}
                {!challenge && result.won && level >= MAX_LEVEL && <p className="text-lime-300 font-black text-sm">🎉 You've finished every level! 🎉</p>}
                {result.won && (
                  <button onClick={() => setInviteOpen(true)} className="w-full py-3 font-black text-white bg-gradient-to-r from-orange-500 to-pink-500 rounded-xl flex justify-center items-center gap-2 active:scale-95"><Swords className="w-4 h-4" /> CHALLENGE A FRIEND</button>
                )}
                {(!result.won || challenge) && (
                  <button onClick={restart} className="w-full py-3.5 font-black text-white bg-gradient-to-r from-[#ea580c] to-[#db2777] rounded-xl flex justify-center items-center gap-2 active:scale-95"><RefreshCw className="w-4 h-4" /> TRY AGAIN</button>
                )}
                <div className="flex gap-2">
                  {!challenge && result.won && <button onClick={restart} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">Replay</button>}
                  <button onClick={onMap} className="flex-1 py-2.5 font-bold bg-white/5 border border-white/10 text-white/70 rounded-xl text-xs">{challenge ? 'My levels' : 'All levels'}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <GameInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} gameId="truthdare" gameLabel="Truth or Dare" gameEmoji="🍾"
        link={challengeLink} message={`⚔️ Can you beat me on Truth or Dare Level ${level}? I scored ${you.score.toLocaleString('en-IN')} points!`} />
    </div>
  );
}
