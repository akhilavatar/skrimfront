/**
 * Dharmakshetra — train and fight with the Pandava brothers, in a painted
 * 3D arena. Round 1: Bhima with the gada at the practice field of
 * Hastinapur, against straw targets and practice soldiers.
 *
 * Two views: the level map, and one battle. All rules are in
 * lib/dharma/engine.ts (the same code the level checker uses). The picture is
 * 3D with Three.js (lib/dharma/render3d.ts, downloaded only when used), or a
 * plain 2D drawing where WebGL doesn't work.
 *
 * Controls: a joystick on the left (drag anywhere on the left half), and
 * Strike, Roll and Smash buttons on the right. Keys: arrows or WASD to move,
 * J or Space to strike, K or Shift to roll, L to smash.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, Heart, Lock, Settings, Star, Volume2, VolumeX } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { DT, foesIn, HEARTS, kitWeapon, newState, NO_INPUT, scoreFor, starsFor, step, weaponOf, type BrotherId, type Input, type LevelDef, type State } from '../lib/dharma/engine';
import { getLevel, levelsAvailable, PART_SIZE } from '../lib/dharma/levels';
import { PARTS, partTheme } from '../lib/dharma/theme';
import { cachedAll, levelOpen, loadAll, nextInPart, partOpen, saveLevel, starsAt, UNLOCK_AFTER, type PartProgress } from '../lib/dharma/progress';
import { DharmaSound, loadSound, saveSound } from '../lib/dharma/sound';
import { useDharmaT } from '../lib/dharma/i18n';
import type { Fx, Renderer, View } from '../lib/dharma/view';
import { create2D } from '../lib/dharma/render2d';
import { FishEye, type FishResult } from '../components/dharma/FishEye';
import { PunyaSheet } from '../components/dharma/PunyaSheet';
import { kitFor, loadSaved, punyaLeft, type Saved } from '../lib/dharma/astras';
import { highestDone, totalStars } from '../lib/dharma/progress';
import { dailyKey, dailyLevel, endlessDone, endlessLevel, markEndlessWon, weekKey, weeklyLevel } from '../lib/dharma/maker';
import { bannerFor, unlockForLevel, type Unlock } from '../lib/dharma/unlocks';
import { markSceneSeen, sceneAt, sceneSeen, visible, type Scene } from '../lib/dharma/story';
import { loadStoryGate } from '../lib/dharma/storyApi';
import { StoryScene } from '../components/dharma/StoryScene';
import { RiddleCard, type RiddleResult } from '../components/dharma/Riddle';
import { StoryBook } from '../components/dharma/StoryBook';
import { Chakravyuha } from '../components/dharma/Chakravyuha';
import { SettingsSheet } from '../components/dharma/SettingsSheet';
import { ShareDharma } from '../components/dharma/ShareDharma';
import { PandavaCard, countBattle } from '../components/dharma/PandavaCard';
import { beatLink, readBeat } from '../lib/dharma/share';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { guideDone, loadLight, loadMusic, loadQuality, markGuideDone } from '../lib/dharma/settings';

const fmt = (n: number) => n.toLocaleString('en-IN');
const BROTHER_EMOJI: Record<BrotherId, string> = { yudhishthira: '🔱', bhima: '🔨', arjuna: '🏹', nakula: '🐎', sahadeva: '👁️' };
const HELP_KEY = 'dharma_help_seen';
type Special = 'daily' | 'weekly' | 'endless';
const specialKey = (w: Special) => (w === 'daily' ? `dharma_daily_${dailyKey()}` : `dharma_weekly_${weekKey()}`);
const specialStars = (w: Special) => { try { return Number(localStorage.getItem(specialKey(w)) || 0); } catch { return 0; } };
const SEEN_KEY = 'dharma_seen_v1';

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function quality(): 'low' | 'medium' | 'high' {
  const q = loadQuality();
  if (q !== 'auto') return q;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}
const now = () => performance.now() / 1000;
/** Foe kinds in this level the player hasn't been told about yet. */
function newThings(l: LevelDef): string[] {
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { /* ignore */ }
  if (l.fisheye) return ['fisheye'].filter((k) => !seen.includes(k));
  if (l.riddle && visible(l.riddle.id).show) return [];
  const here = [...new Set([...(l.brother === 'arjuna' ? ['bow'] : ['yudhishthira', 'nakula', 'sahadeva'].includes(l.brother) ? [l.brother] : []), ...((l.brothers?.length ?? 0) > 1 ? ['switch'] : []), ...l.waves.flat().map((w) => w.kind).filter((k) => k !== 'dummy')])];
  return here.filter((k) => !seen.includes(k));
}
function markSeen(keys: string[]) {
  try { const seen: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen, ...keys])])); } catch { /* ignore */ }
}
/** Parts that have levels so far (players never see a total). */
const partsMade = () => Math.ceil(levelsAvailable() / PART_SIZE);

// ---------------------------------------------------------------- the map

function LevelMap({ all, onPlay, onSpecial, onChakra }: { all: PartProgress; onPlay: (n: number) => void; onSpecial: (w: Special) => void; onChakra: () => void }) {
  const { t } = useDharmaT();
  const [saved, setSaved] = useState<Saved>(loadSaved);
  const [punyaOpen, setPunyaOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const navigate = useNavigate();
  const stars = totalStars(all), cleared = highestDone(all);
  const [part, setPart] = useState(1);
  const [page, setPage] = useState(0);
  const th = partTheme(part);
  const next = nextInPart(all, part);
  const first = (part - 1) * PART_SIZE + 1;
  const last = Math.min(part * PART_SIZE, levelsAvailable());
  const PER = 30;
  const from = first + page * PER, to = Math.min(last, from + PER - 1);
  useEffect(() => { setPage(Math.max(0, Math.floor((Math.min(next, last) - first) / PER))); }, [part, next, first, last]);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {PARTS.slice(0, Math.max(1, partsMade())).map((p) => {
            const isOpen = partOpen(all, p.part);
            return (
              <button key={p.part} onClick={() => isOpen && setPart(p.part)} disabled={!isOpen}
                className={`shrink-0 w-32 rounded-2xl p-3 text-left border ${part === p.part ? 'border-amber-300' : 'border-white/10'}`} style={{ background: `linear-gradient(160deg, ${p.border[0]}, ${p.border[1]})` }}>
                <p className="text-2xl leading-none">{isOpen ? p.emoji : '🔒'}</p>
                <p className="text-white font-black text-sm mt-1 drop-shadow">{t(`part_${p.part}`)}</p>
                <p className="text-white/80 text-[11px] font-bold drop-shadow">{isOpen ? `★ ${fmt(all[p.part - 1]?.totalStars ?? 0)}` : t('partLocked', { n: fmt((p.part - 2) * PART_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        {next <= last && (
          <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${th.border[0]}, #1c1410)` }}>
            <span className="text-3xl" aria-hidden="true">🪷</span>
            <span className="flex-1"><span className="block text-white font-black">{t('level', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{t(`part_${part}`)}{part === 1 ? ` · ${t('part_1_line')}` : ''}</span></span>
            <span className="px-4 py-2 rounded-xl bg-amber-300 text-black text-sm font-black">{t('play')}</span>
          </button>
        )}
        <button onClick={() => setPunyaOpen(true)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-4 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🪷</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('punyaTitle')}</span><span className="block text-white/55 text-[11px]">{t('punyaShort', { n: fmt(punyaLeft(stars, saved)) })}</span></span>
          <span className="text-white/40 text-xs">›</span>
        </button>
        <button onClick={onChakra} className="w-full rounded-2xl p-3 mb-3 flex items-center gap-3 text-left border border-amber-300/40" style={{ background: 'linear-gradient(135deg, #7f1d1d, #1c1410)' }}>
          <span className="text-2xl" aria-hidden="true">🌀</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('chakraTitle')}</span><span className="block text-white/70 text-[11px]">{t('chakraCard')}</span></span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-300 text-black text-xs font-black">{t('play')}</span>
        </button>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {(['daily', 'weekly'] as const).map((w) => {
            const done = specialStars(w);
            return (
              <button key={w} onClick={() => onSpecial(w)} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-left">
                <span className="block text-xl" aria-hidden="true">{w === 'daily' ? '📅' : '🏆'}</span>
                <span className="block text-white font-black text-sm">{t(w)}</span>
                <span className="block text-white/55 text-[11px]">{done ? `${'★'.repeat(done)} · ${t('doneToday')}` : t(`${w}Line`)}</span>
              </button>
            );
          })}
        </div>
        {highestDone(all) >= levelsAvailable() && levelsAvailable() >= 10 * 1000 && (
          <button onClick={() => onSpecial('endless')} className="w-full rounded-2xl p-3 mb-4 flex items-center gap-3 text-left border border-amber-300/30" style={{ background: 'linear-gradient(135deg, #14532d, #1c1410)' }}>
            <span className="text-2xl" aria-hidden="true">♾️</span>
            <span className="flex-1"><span className="block text-white font-black text-sm">{t('endless')}</span><span className="block text-white/70 text-[11px]">{t('endlessLine')}{endlessDone() ? ` · ${t('endlessWon', { n: fmt(endlessDone()) })}` : ''}</span></span>
            <span className="px-3 py-1.5 rounded-xl bg-amber-300 text-black text-xs font-black">{t('play')}</span>
          </button>
        )}
        <button onClick={() => setBookOpen(true)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-4 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">📜</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('storyBook')}</span><span className="block text-white/55 text-[11px]">{t('storyBookLine')}</span></span>
          <span className="text-white/40 text-xs">›</span>
        </button>
        <button onClick={() => setCardOpen(true)} className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 mb-4 flex items-center gap-3 text-left">
          <span className="text-2xl" aria-hidden="true">🃏</span>
          <span className="flex-1"><span className="block text-white font-black text-sm">{t('myPandava')}</span><span className="block text-white/55 text-[11px]">{t('myPandavaCard')}</span></span>
          <span className="text-white/40 text-xs">›</span>
        </button>
        {cardOpen && <PandavaCard stars={stars} punya={punyaLeft(stars, saved)} highest={cleared} bannerId={bannerFor(cleared)?.id} onClose={() => setCardOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')} t={t} />}
        {bookOpen && <StoryBook highest={cleared} onClose={() => setBookOpen(false)} t={t} />}
        {punyaOpen && <PunyaSheet saved={saved} setSaved={setSaved} stars={stars} cleared={cleared} onClose={() => setPunyaOpen(false)} t={t} />}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
            const open = levelOpen(all, n);
            const stars = starsAt(all, n);
            const challenge = n % 10 === 0;
            return (
              <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={t('level', { n: fmt(n) })}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center border ${open ? (challenge ? 'bg-amber-300/15 border-amber-300/50' : 'bg-white/5 border-white/10') : 'bg-white/[0.02] border-white/5'}`}>
                {open ? <span className="text-white font-black text-sm">{challenge ? '⚔️' : fmt(n)}</span> : <Lock className="w-4 h-4 text-white/50" />}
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

// ---------------------------------------------------------------- one battle

type Phase = 'ready' | 'playing' | 'result';
interface Hud { camp: number; alarm: boolean; duelHp: number; brother: BrotherId; foresight: boolean; hearts: number; wave: number; waves: number; left: number; time: number; special: number; foes: number }

function Battle({ levelNo, special, beat = null, all, onSaved, onMap, onNext }: { levelNo: number; special?: Special; beat?: number | null; all: PartProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t } = useDharmaT();
  const navigate = useNavigate();
  /** every input of this battle, for the replay clip */
  const inputsRef = useRef<Input[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  /** the guided first battle: level 1, the first time, with more time and step-by-step help */
  const [guide, setGuide] = useState<number>(() => (!special && levelNo === 1 && !guideDone() ? 0 : -1));
  const [level] = useState<LevelDef | null>(() => {
    try {
      const l = special === 'daily' ? dailyLevel() : special === 'weekly' ? weeklyLevel() : special === 'endless' ? endlessLevel(endlessDone() + 1) : getLevel(levelNo);
      return !special && levelNo === 1 && !guideDone() ? { ...l, time: 90 } : l;
    } catch { return null; }
  });
  const [light] = useState(loadLight);
  const GUIDE = ['guide_move', 'guide_strike', 'guide_combo', 'guide_roll', 'guide_special', 'guide_done'];
  const guideRef = useRef(guide);
  guideRef.current = guide;
  const advanceGuide = (from: number) => { if (guideRef.current === from) { setGuide(from + 1); if (from + 1 >= GUIDE.length - 1) { markGuideDone(); window.setTimeout(() => setGuide(-1), 2500); } } };
  const open = !!special || levelOpen(all, levelNo);
  const [unlocked, setUnlocked] = useState<Unlock | null>(null);
  /** the story scene for this level, the first time (only if the scholar's check lets it show) */
  const [scene, setScene] = useState<Scene | null>(null);
  const [afterScene, setAfterScene] = useState<Scene | null>(null);
  useEffect(() => {
    if (special) return;
    let off = false;
    void loadStoryGate().then(() => {
      if (off) return;
      const sc = sceneAt(levelNo);
      if (sc && !sceneSeen(sc.id) && visible(sc.id).show) setScene(sc);
    });
    return () => { off = true; };
  }, [levelNo, special]);
  const [phase, setPhase] = useState<Phase>('ready');
  const phaseRef = useRef<Phase>('ready');
  phaseRef.current = phase;
  const stateRef = useRef<State | null>(null);
  const [hud, setHud] = useState<Hud>({ camp: 1, alarm: false, duelHp: 1, brother: level?.brother ?? 'bhima', foresight: false, hearts: HEARTS, wave: 1, waves: level?.waves.length ?? 1, left: level ? foesIn(level) : 0, time: level?.time ?? 0, special: 0, foes: 0 });
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [intro, setIntro] = useState<string[]>(() => (level ? newThings(level) : []));
  const [soundOn, setSoundOn] = useState(loadSound);
  const soundRef = useRef<DharmaSound | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [loading, setLoading] = useState(true);
  const scorePlay = useGameScoreSession(special === 'daily' ? 'dharma_daily' : special === 'weekly' ? 'dharma_weekly' : 'dharma_play');
  const [result, setResult] = useState<{ stars: number; score: number; won: boolean; outOfTime: boolean } | null>(null);
  const [fishRun, setFishRun] = useState(0);
  /** A riddle level plays as a card once the scholar has cleared its text (or drafts show); otherwise as its battle. */
  const riddleOn = !!level?.riddle && visible(level.riddle.id).show;
  /** a level played on a card or the fish target, not in the arena */
  const card = !!level?.fisheye || riddleOn;
  const riddleDone = useCallback((r: RiddleResult) => {
    if (!level || phaseRef.current !== 'playing') return;
    setResult({ stars: r.stars, score: r.score, won: r.won, outOfTime: false });
    setPhase('result');
    sound().end(r.stars);
    record(r.stars, r.score, r.won);
    if (r.won && !light) confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 }, colors: ['#facc15', '#10b981', '#fef3c7'] });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, levelNo, onSaved, scorePlay]);
  const fishDone = useCallback((r: FishResult) => {
    if (!level || phaseRef.current !== 'playing') return;
    setResult({ stars: r.stars, score: r.score, won: r.won, outOfTime: !r.won });
    setPhase('result');
    sound().end(r.stars);
    record(r.stars, r.score, r.won);
    if (r.won && !light) confetti({ particleCount: r.eye ? 140 : 80, spread: 75, origin: { y: 0.6 }, colors: ['#facc15', '#f97316', '#b91c1c', '#fef3c7'] });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, levelNo, onSaved, scorePlay]);
  const nextOpen = special === 'endless' || (!special && levelNo < levelsAvailable());
  /** Saves a finished battle: the score (coins), the stars, and what opens. */
  const record = (stars: number, score: number, won: boolean) => {
    // endless trials: no coins, nothing on the server
    if (special === 'endless') { if (won) markEndlessWon(endlessDone() + 1); return; }
    if (special) {
      void scorePlay.submitFinalScore(won ? score : 0);
      try { if (stars > specialStars(special)) localStorage.setItem(specialKey(special), String(stars)); } catch { /* ignore */ }
      return;
    }
    void scorePlay.submitFinalScore(score, { level: levelNo, won });
    if (won) {
      if (levelNo > highestDone(all)) setUnlocked(unlockForLevel(levelNo));
      const sc = sceneAt(levelNo, true);
      if (sc && !sceneSeen(sc.id) && visible(sc.id).show) setAfterScene(sc);
      void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
    }
  };
  const sound = () => { if (!soundRef.current) soundRef.current = new DharmaSound(soundOn); return soundRef.current; };
  const fx = useRef<Fx[]>([]);
  const clock = useRef(0);

  // input: joystick, buttons and keys all feed one Input
  const keys = useRef(new Set<string>());
  const stick = useRef<{ id: number; ox: number; oy: number; x: number; y: number } | null>(null);
  const [stickUi, setStickUi] = useState<{ ox: number; oy: number; x: number; y: number } | null>(null);
  const btn = useRef({ attack: false, dodge: false, special: false });
  /** Arjuna: dragging from the Bow button aims (a direction on the screen = a direction in the arena) */
  const bowDrag = useRef<{ ox: number; oy: number; ax: number; az: number } | null>(null);
  const [drawUi, setDrawUi] = useState(0);
  const switchTo = useRef<BrotherId | null>(null);
  const readInput = (): Input => {
    const k = keys.current;
    let mx = (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0);
    let mz = (k.has('ArrowDown') || k.has('s') ? 1 : 0) - (k.has('ArrowUp') || k.has('w') ? 1 : 0);
    const st = stick.current;
    if (st) { const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy); if (d > 6) { const m = Math.min(1, d / 50); mx = (dx / d) * m; mz = (dy / d) * m; } }
    return {
      mx, mz,
      attack: btn.current.attack || k.has('j') || k.has(' '),
      dodge: btn.current.dodge || k.has('k') || k.has('Shift'),
      special: btn.current.special || k.has('l'),
      ...(switchTo.current ? { switchTo: switchTo.current } : {}),
      ...(bowDrag.current && Math.hypot(bowDrag.current.ax, bowDrag.current.az) > 18 ? { ax: bowDrag.current.ax, az: bowDrag.current.az } : {}),
    };
  };

  const finish = useCallback(() => {
    const s = stateRef.current;
    if (!level || !s || phaseRef.current !== 'playing') return;
    const stars = starsFor(s, level), score = scoreFor(s, level), won = s.status === 'won';
    setResult({ stars, score, won, outOfTime: !won && s.hero.hp > 0 });
    setPhase('result');
    sound().end(stars);
    record(stars, score, won);
    if (won && !light) confetti({ particleCount: stars === 3 ? 140 : 80, spread: 75, origin: { y: 0.6 }, colors: ['#facc15', '#f97316', '#b91c1c', '#fef3c7'] });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, levelNo, onSaved, scorePlay]);

  const start = useCallback(() => {
    if (!level) return;
    stateRef.current = newState(level, kitFor(loadSaved(), level.brother));
    inputsRef.current = [];
    countBattle(level.brother);
    setFishRun((n) => n + 1);
    fx.current = [];
    setResult(null); setToast(null);
    if (special !== 'endless') scorePlay.beginSession();
    setPhase('playing');
  }, [level, scorePlay]);

  // picture: 3D where possible, 2D otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open || !level || card) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, level); setLoading(false); } };
    if (hasWebGL()) {
      import('../lib/dharma/render3d').then(({ create3D }) => {
        if (cancelled) return;
        const banner = bannerFor(highestDone(all));
        try { rendererRef.current = create3D(cv, level, { quality: quality(), banner: banner?.colours, light }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    if (!stateRef.current) stateRef.current = newState(level, kitFor(loadSaved(), level.brother));
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, levelNo]);

  // the game loop: fixed steps of 1/60 s, drawn every frame
  useEffect(() => {
    if (!level || card) return;
    let raf = 0, last = now(), acc = 0, hudAt = 0;
    const loop = () => {
      const tNow = now();
      const dt = Math.min(0.1, tNow - last); last = tNow;
      const s = stateRef.current;
      if (s && phaseRef.current === 'playing' && !help && !intro.length) {
        acc += dt;
        while (acc >= DT && s.status === 'playing') {
          const inp = readInput();
          inputsRef.current.push(inp);
          step(s, level, inp);
          switchTo.current = null;
          acc -= DT; clock.current += DT;
          for (const e of s.events) {
            const snd = sound();
            if (e.kind === 'swing') { snd.swing(); advanceGuide(1); }
            else if (e.kind === 'hit') { snd.hit(); fx.current.push({ kind: 'hit', x: e.x, z: e.z, at: clock.current }); }
            else if (e.kind === 'block') { snd.block(); setToast({ text: t('blocked'), key: Date.now() }); }
            else if (e.kind === 'defeat') { snd.defeat(); fx.current.push({ kind: 'defeat', x: e.x, z: e.z, at: clock.current }); }
            else if (e.kind === 'hurt') { snd.hurt(); navigator.vibrate?.(60); }
            else if (e.kind === 'smash') { advanceGuide(2); snd.smash(); fx.current.push({ kind: 'smash', x: e.x, z: e.z, at: clock.current }); setToast({ text: t('combo3'), key: Date.now() }); }
            else if (e.kind === 'special') { advanceGuide(4); snd.special(); fx.current.push({ kind: 'special', x: e.x, z: e.z, at: clock.current }); }
            else if (e.kind === 'dodge') { snd.dodge(); advanceGuide(3); }
            else if (e.kind === 'shoot') snd.shoot();
            else if (e.kind === 'switch') snd.wave();
            else if (e.kind === 'alarm') { snd.wave(); setToast({ text: t('alarm'), key: Date.now() }); }
            else if (e.kind === 'heal') { snd.defeat(); setToast({ text: t('healed'), key: Date.now() }); }
            else if (e.kind === 'wave' && s.t > 0.1) snd.wave();
          }
          s.events.length = 0;
        }
        fx.current = fx.current.filter((f) => clock.current - f.at < 2);
        if (guideRef.current === 0 && Math.hypot(s.hero.x, s.hero.z) > 1.5) advanceGuide(0);
        if (s.status !== 'playing') finish();
      } else { acc = 0; clock.current += dt; }
      if (s && rendererRef.current) rendererRef.current.render({ s, t: clock.current, fx: fx.current } as View);
      if (s && tNow - hudAt > 0.1) {
        hudAt = tNow;
        const W = kitWeapon(weaponOf(level, s), s.kit, s.hero.brother);
        const alive = s.foes.filter((f) => f.state !== 'kneel').length;
        const later = level.waves.slice(s.wave + 1).reduce((a, w) => a + w.reduce((b, x) => b + x.count, 0), 0);
        setDrawUi(W.bow && s.hero.drawT >= 0 ? Math.min(1, s.hero.drawT / W.bow.draw) : 0);
        const champ = s.foes.find((f) => f.kind === 'champion');
        setHud({ camp: s.camp / 8, alarm: s.alarm, duelHp: champ ? champ.hp / s.defs.champion.hp : 0, brother: s.hero.brother, foresight: s.hero.foresight > 0, hearts: s.hero.hp, wave: s.wave + 1, waves: level.waves.length, left: alive + later, time: Math.max(0, Math.ceil(level.time - s.t)), special: s.hero.special / W.special.charge, foes: alive });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelNo, help, intro.length, finish]);

  // keys
  useEffect(() => {
    const map = (k: string) => (k.length === 1 ? k.toLowerCase() : k);
    const down = (e: KeyboardEvent) => {
      const k = map(e.key);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
      if (phaseRef.current === 'ready' && (k === ' ' || k === 'Enter') && !help && !intro.length && !scene) { start(); return; }
      keys.current.add(k);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(map(e.key));
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [start, help, intro.length, scene]);

  useEffect(() => () => soundRef.current?.dispose(), []);
  useEffect(() => {
    const on = phase === 'playing' && soundOn && loadMusic() && !card;
    sound().music(on);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, soundOn]);
  const toggleSound = () => { const on = !soundOn; setSoundOn(on); saveSound(on); soundRef.current?.setOn(on); };
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 1400); return () => window.clearTimeout(id); }, [toast]);

  if (!level) return <div className="flex-1 flex items-center justify-center text-white/60 text-sm p-6 text-center">{t('noLevel')}</div>;
  if (!open) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Lock className="w-8 h-8 text-white/50" />
        <p className="text-white/70 text-sm">{t('locked')}</p>
        <button onClick={onMap} className="px-5 py-2.5 rounded-xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>
      </div>
    );
  }
  const kindLabel = special === 'endless' ? t('endlessTrial', { n: fmt(endlessDone() + 1) }) : special ? t(special) : (level.kind === 'story' || level.kind === 'finale') && level.title ? t(`title_${level.title}`) : level.kind === 'boss' ? t('kind_boss') : level.title ? `${t(`trial_${level.title}`)}${level.kind === 'challenge' ? ` · ${t('kind_challenge')}` : ''}` : t('trial');
  const goalLine = level.goal === 'survive' ? t('goal_survive') : level.goal === 'protect' ? t('goal_protect') : level.goal === 'reach' ? t('goal_reach') : null;
  const press = (k: 'attack' | 'dodge' | 'special', v: boolean) => { btn.current[k] = v; };
  const isBow = hud.brother === 'arjuna';
  const team = level.brothers && level.brothers.length > 1 ? level.brothers : null;
  const holdBtn = (k: 'attack' | 'dodge' | 'special') => ({
    onPointerDown: (e: RPointerEvent) => {
      e.preventDefault(); e.stopPropagation(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); press(k, true);
      if (k === 'attack' && isBow) bowDrag.current = { ox: e.clientX, oy: e.clientY, ax: 0, az: 0 };
    },
    onPointerMove: (e: RPointerEvent) => { const b = bowDrag.current; if (k === 'attack' && b) { b.ax = e.clientX - b.ox; b.az = e.clientY - b.oy; } },
    onPointerUp: () => { press(k, false); if (k === 'attack') window.setTimeout(() => { bowDrag.current = null; }, 40); },
    onPointerCancel: () => { press(k, false); if (k === 'attack') bowDrag.current = null; },
    onPointerLeave: () => { if (!(k === 'attack' && isBow)) press(k, false); },
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col relative select-none">
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-3 pb-2 z-10">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm leading-tight drop-shadow">{special ? '' : `${t('level', { n: fmt(levelNo) })} · `}{level.fisheye ? t('title_fisheye') : riddleOn ? t('riddle_title') : kindLabel}</p>
          <p className="text-white/85 text-[11px] leading-tight drop-shadow">{t(`brother_${hud.brother}`)} · {t(`weapon_${hud.brother}`)} · {t(`part_${level.part}`)}</p>
        </div>
        {!card && <div className="px-3 py-1.5 rounded-xl bg-black/55 text-right">
          <p className="text-amber-300 font-black text-sm leading-tight">⏱ {t('timeLeft', { s: hud.time })}</p>
          <p className="text-white text-[11px] leading-tight">{hud.waves > 1 ? `${t('wave', { w: hud.wave, n: hud.waves })} · ` : ''}{t('foes', { n: hud.left })}</p>
        </div>}
        <button onClick={toggleSound} aria-label={t('sound')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center">{soundOn ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white" />}</button>
      </div>
      {!card && <div className="absolute left-3 top-[3.9rem] z-10 flex gap-0.5" aria-label={t('hearts')}>
        {Array.from({ length: stateRef.current?.maxHp ?? HEARTS }, (_, i) => <Heart key={i} className={`w-5 h-5 ${i < hud.hearts ? 'text-red-500 fill-red-500' : 'text-white/25'}`} />)}
      </div>}

      <div className="flex-1 min-h-0 relative touch-none"
        onPointerDown={(e) => {
          if (phase === 'ready') { if (!help && !intro.length && !scene) start(); return; }
          if (phase !== 'playing' || stick.current || card) return;
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          if (e.clientX - r.left > r.width * 0.55) return;
          stick.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
          setStickUi({ ox: e.clientX - r.left, oy: e.clientY - r.top, x: e.clientX - r.left, y: e.clientY - r.top });
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const st = stick.current; if (!st || st.id !== e.pointerId) return;
          st.x = e.clientX; st.y = e.clientY;
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          setStickUi({ ox: st.ox - r.left, oy: st.oy - r.top, x: e.clientX - r.left, y: e.clientY - r.top });
        }}
        onPointerUp={(e) => { if (stick.current?.id === e.pointerId) { stick.current = null; setStickUi(null); } }}
        onPointerCancel={() => { stick.current = null; setStickUi(null); }}>
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-label={t('title')} />
  {riddleOn && level.riddle && <RiddleCard key={fishRun} riddle={level.riddle} running={phase === 'playing' && !help && !intro.length} onDone={riddleDone} t={t} />}
  {level.fisheye && <FishEye key={fishRun} level={level.fisheye} running={phase === 'playing' && !help && !intro.length} onDone={fishDone} t={t} />}
        {loading && <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">…</div>}
        {stickUi && (
          <div className="absolute pointer-events-none" style={{ left: stickUi.ox - 50, top: stickUi.oy - 50 }}>
            <div className="w-[100px] h-[100px] rounded-full border-2 border-white/40 bg-black/20" />
            <div className="absolute w-11 h-11 rounded-full bg-amber-200/80 border-2 border-black/40"
              style={{ left: 50 - 22 + Math.max(-50, Math.min(50, stickUi.x - stickUi.ox)), top: 50 - 22 + Math.max(-50, Math.min(50, stickUi.y - stickUi.oy)) }} />
          </div>
        )}
        {toast && <div key={toast.key} className="absolute left-1/2 top-[22%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/60 text-amber-200 text-sm font-black text-center max-w-[85%] pointer-events-none">{toast.text}</div>}
        {phase === 'ready' && !help && !intro.length && !scene && (
          <div className="absolute inset-x-0 bottom-36 text-center pointer-events-none">
            <p className="inline-block px-4 py-2 rounded-2xl bg-black/60 text-white font-black">{t('tapToStart')}</p>
          </div>
        )}
      </div>

      {goalLine && phase === 'playing' && (
        <div className="absolute left-1/2 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-black/55 text-amber-100 text-[11px] font-bold pointer-events-none text-center">
          {level.goal === 'protect' ? `⛺ ${t('goal_protect')} · ${Math.round(hud.camp * 100)}%` : level.goal === 'reach' ? `🚩 ${hud.alarm ? t('alarmOn') : t('goal_reach')}` : `⏳ ${t('goal_survive')}`}
        </div>
      )}
      {level.duel && phase === 'playing' && (
        <div className="absolute left-1/2 top-[3.9rem] -translate-x-1/2 z-10 w-48 text-center pointer-events-none">
          <p className="text-amber-200 text-[11px] font-black drop-shadow">{t(`name_${level.duel.name}`)}</p>
          <div className="h-2 rounded-full bg-black/50 overflow-hidden border border-white/20"><div className="h-full bg-amber-400" style={{ width: `${Math.max(0, hud.duelHp) * 100}%` }} /></div>
          <p className="text-white/70 text-[10px] mt-0.5 drop-shadow">{t('duelGuard')}</p>
        </div>
      )}
      {guide >= 0 && phase === 'playing' && !help && !intro.length && (
        <div className="absolute inset-x-3 top-[6.2rem] z-20 flex justify-center pointer-events-none">
          <div className="max-w-sm rounded-2xl bg-amber-300 text-black px-4 py-2.5 shadow-lg pointer-events-auto flex items-center gap-3">
            <p className="flex-1 text-sm font-black">{t(GUIDE[Math.min(guide, GUIDE.length - 1)])}{guide === 4 && hud.special < 1 ? ' …' : ''}</p>
            {guide < GUIDE.length - 1 && <button onClick={() => { markGuideDone(); setGuide(-1); }} className="text-[11px] font-bold underline shrink-0">{t('guide_skip')}</button>}
          </div>
        </div>
      )}
      {hud.foresight && phase === 'playing' && <div className="absolute left-1/2 top-[3.9rem] -translate-x-1/2 z-10 px-3 py-1 rounded-full bg-violet-300 text-black text-[11px] font-black pointer-events-none">👁 {t('foresightOn')}</div>}
      {team && phase === 'playing' && (
        <div className="absolute left-3 top-[5.6rem] z-10 flex flex-col gap-1.5">
          {team.map((b) => (
            <button key={b} onClick={() => { switchTo.current = b; }} aria-label={t('switchTo', { name: t(`brother_${b}`) })}
              className={`w-11 h-11 rounded-full text-lg border-2 ${hud.brother === b ? 'bg-amber-300 border-black/40' : 'bg-black/45 border-white/20'}`}>{BROTHER_EMOJI[b]}</button>
          ))}
        </div>
      )}
      {phase === 'playing' && !card && (
        <div className="absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-10 flex items-end gap-3">
          <div className="flex flex-col gap-3 items-center">
            <button {...holdBtn('special')} disabled={hud.special < 1} aria-label={t('special')}
              className={`w-14 h-14 rounded-full font-black text-[11px] border-2 ${hud.special >= 1 ? 'bg-amber-300 text-black border-black/40 animate-pulse' : 'bg-black/40 text-white/60 border-white/20'}`}
              style={hud.special < 1 ? { background: `conic-gradient(rgba(253,230,138,0.55) ${hud.special * 360}deg, rgba(0,0,0,0.4) 0)` } : undefined}>{t(`special_${hud.brother}`)}</button>
            <button {...holdBtn('dodge')} aria-label={t('dodge')} className="w-14 h-14 rounded-full bg-sky-300/90 text-black font-black text-xs border-2 border-black/40">{t('dodge')}</button>
          </div>
          <button {...holdBtn('attack')} aria-label={isBow ? t('bow') : t('attack')} className="w-20 h-20 rounded-full bg-red-600 text-white font-black text-sm border-4 border-amber-300 shadow-lg touch-none"
            style={isBow && drawUi > 0 ? { background: `conic-gradient(#fde047 ${drawUi * 360}deg, #dc2626 0)` } : undefined}>{isBow ? (drawUi >= 1 ? '🏹' : t('bow')) : t('attack')}</button>
        </div>
      )}

      {help && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#1c1410] border border-amber-300/30 p-5">
            <p className="text-white font-black text-lg mb-2">🪷 {t('howTitle')}</p>
            <ul className="space-y-1.5 text-white/85 text-sm">{['how1', 'how2', ...(isBow ? ['how_arjuna'] : []), ...(['yudhishthira', 'nakula', 'sahadeva'].includes(hud.brother) ? [`how_${hud.brother}`] : []), 'how3', 'how4', 'how5', 'how6'].map((k) => <li key={k}>• {t(k)}</li>)}</ul>
            <p className="text-white/55 text-xs mt-3">{t('keysHint')}</p>
            <button onClick={() => { setHelp(false); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} className="w-full mt-4 py-3 rounded-2xl bg-amber-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}
      {shareOpen && result && (
        <ShareDharma onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')} t={t}
          id={String(special ?? levelNo)} title="Dharmakshetra" levelLine={special ? t(special) : t('level', { n: fmt(levelNo) })}
          brother={hud.brother} brotherName={t(`brother_${hud.brother}`)} stars={result.stars} score={result.score}
          link={beatLink(special === 'endless' ? levelNo : special ?? levelNo, result.score)} linkText={t('beatLine', { n: fmt(result.score) })}
          replay={!card && stateRef.current ? { level, kit: stateRef.current.kit, inputs: inputsRef.current, label: result.won ? t('won') : t('lost') } : null} />
      )}
      {beat !== null && phase !== 'result' && <div className="absolute right-3 top-[3.9rem] z-10 px-3 py-1 rounded-full bg-black/60 text-amber-200 text-xs font-bold pointer-events-none">🎯 {t('toBeat', { n: fmt(beat) })}</div>}
      {scene && <StoryScene scene={scene} draft={visible(scene.id).draft} onClose={() => { markSceneSeen(scene.id); setScene(null); }} t={t} />}
      {afterScene && phase === 'result' && <StoryScene scene={afterScene} draft={visible(afterScene.id).draft} onClose={() => { markSceneSeen(afterScene.id); setAfterScene(null); }} t={t} />}
      {!help && intro.length > 0 && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#1c1410] border border-amber-300/30 p-5">
            <p className="text-amber-300 font-black text-lg mb-2">✨ {t('newTitle')}</p>
            <ul className="space-y-2 text-white/90 text-sm">{intro.map((k) => <li key={k}>• {t(`intro_${k}`)}</li>)}</ul>
            <button onClick={() => { markSeen(intro); setIntro([]); }} className="w-full mt-4 py-3 rounded-2xl bg-amber-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="absolute inset-0 z-20 bg-black/60 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#1c1410] border border-white/10 p-5 text-center">
            <p className="text-white font-black text-xl">{result.won ? t('won') : result.outOfTime ? t('outOfTime') : t('lost')}</p>
            <div className="flex justify-center gap-1 my-3">
              {[1, 2, 3].map((s) => <Star key={s} className={`w-8 h-8 ${s <= result.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}
            </div>
            <ul className="text-left text-xs space-y-1 mb-3">
              {level.fisheye ? ([['starFish', result.stars >= 1], ['starHead', result.stars >= 2], ['starEye', result.stars >= 3]] as const).map(([k, done]) => (
                <li key={k} className={done ? 'text-amber-200' : 'text-white/45'}>{done ? '★' : '☆'} {t(k)}</li>
              )) : ([['starWin', result.won], ['starHearts', result.won && (stateRef.current?.hurt ?? 9) <= 1], [level.goal === 'survive' ? 'starPar' : level.goal === 'protect' ? 'starCamp' : 'starTime', result.stars >= 3 || (result.won && level.goal !== 'survive' && level.goal !== 'protect' && (stateRef.current?.t ?? 1e9) <= level.time * 0.6)]] as const).map(([k, done]) => (
                <li key={k} className={done ? 'text-amber-200' : 'text-white/45'}>{done ? '★' : '☆'} {t(k, { s: Math.round(level.time * 0.6), n: level.par ?? 0 })}</li>
              ))}
            </ul>
            <p className="text-white font-black mt-1">{t('score', { n: fmt(result.score) })}</p>
            {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
            {scorePlay.saveState === 'failed' && scorePlay.canRetry && (
              <button onClick={() => scorePlay.retry(result.score)} className="text-red-300 text-xs font-bold mt-1 underline">{t('saveFailed')} {t('retry')}</button>
            )}
            {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {unlocked && (
              <div className="mt-3 rounded-2xl bg-amber-300/10 border border-amber-300/40 p-3 flex items-center gap-3 text-left">
                <span className="text-3xl" aria-hidden="true">{unlocked.kind === 'banner' ? unlocked.banner.emoji : '✨'}</span>
                <div>
                  <p className="text-amber-200 text-[11px] font-black">{t('newItem')}</p>
                  <p className="text-white font-bold text-sm">{unlocked.kind === 'banner' ? t('newBanner', { name: t(`banner_${unlocked.banner.id}`) }) : t('newTrial', { name: t(`trial_${unlocked.id}`) })}</p>
                </div>
              </div>
            )}
            {special !== 'endless' && <button onClick={() => setShareOpen(true)} className="w-full mt-3 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}{!card ? ' · 🎬' : ''}</button>}
            <div className="flex gap-2 mt-3">
              <button onClick={start} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('replay')}</button>
              {result.won && nextOpen
                ? <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-amber-300 text-black font-black text-sm">{t('next')}</button>
                : <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the screen

export default function DharmakshetraScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const [all, setAll] = useState<PartProgress>(cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'endless' ? levelParam : undefined;
  const [endlessRun, setEndlessRun] = useState(0);
  const playing = special ? 1 : Number(levelParam) || 0;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = useDharmaT();
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className="h-[100dvh] bg-[#1c1410] flex flex-col overflow-hidden">
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
      {levelParam === 'chakra' ? (
        <Chakravyuha onBack={() => nav.toMap()} t={t} />
      ) : playing > 0 ? (
        <Battle key={special === 'endless' ? `endless-${endlessRun}` : levelParam ?? playing} levelNo={playing} special={special} beat={readBeat(params.get('beat'))} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => (special === 'endless' ? setEndlessRun((n) => n + 1) : play(playing + 1))} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">🪷 {t('title')} <span className="ml-1 align-middle px-1.5 py-0.5 rounded-md bg-white/10 text-white/70 text-[10px] font-bold">{t('ageNote')}</span></h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5 text-white" /></button>
          </div>
          <p className="max-w-xl mx-auto w-full px-4 -mt-1 mb-2 text-white/45 text-[11px]">{t('ageNote')} · {t('ageNoteLine')}</p>
          <LevelMap all={all} onPlay={play} onSpecial={(w) => nav.openLevel({ level: w })} onChakra={() => nav.openLevel({ level: 'chakra' })} />
        </>
      )}
    </div>
  );
}
