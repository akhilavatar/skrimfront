/**
 * Sanjeevani: Bharat Reborn — lead survivors through an India hit by an
 * outbreak, rescue people, rebuild, and find the herb for the cure. Round 1:
 * one survivor with a lathi in the lanes of Deccan Nagar (a made-up city
 * inspired by Hyderabad), walkers and runners, rescue and supply missions.
 * Round 2: the team — doctor, farmer and engineer, each with a special move;
 * tap a portrait (or Q) to lead with another, and the others follow and help.
 *
 * Two views: the mission map, and one mission. All rules are in
 * lib/sanj/engine.ts (the same code the level checker uses). The picture is
 * 2.5D isometric with Three.js (lib/sanj/render3d.ts, downloaded only when
 * used), or a plain 2D drawing where WebGL doesn't work.
 *
 * Controls: a joystick on the left (drag anywhere on the left half), and
 * Swing, Roll and special buttons on the right, team portraits on the left.
 * Keys: arrows or WASD to move, J or Space to swing, K or Shift to roll, L for
 * the special move, Q to lead with the next survivor. "Up" always means up
 * the screen, whichever way the camera looks at the map.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Heart, Lock, Settings, Star, Volume2, VolumeX } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { DT, HEARTS, ROLE_EMOJI, SPECIALS, WEAPON_EMOJI, newState, scoreFor, starsFor, step, weaponsOpen, type Input, type LevelDef, type Role, type State, type WeaponId } from '../lib/sanj/engine';
import { getLevel, levelsAvailable, MADE_REGIONS, REGION_SIZE } from '../lib/sanj/levels';
import { encode, fromCode, hordeFor, hordeWeek, outbreakDay, outbreakFor, quantize } from '../lib/sanj/outbreak';
import { endlessMission } from '../lib/sanj/maker';
import { fetchOutbreakToday, sendOutbreak, type OutbreakResult, type OutbreakToday } from '../lib/sanj/outbreakApi';
import { REGIONS, regionTheme } from '../lib/sanj/theme';
import { cachedAll, highestDone, levelOpen, loadAll, nextInRegion, regionOpen, saveLevel, starsAt, UNLOCK_AFTER, type RegionProgress } from '../lib/sanj/progress';
import { SanjMusic, SanjSound, loadSound, saveSound } from '../lib/sanj/sound';
import { ageSeen, loadCalm, loadMusic, loadQuality, markAgeSeen, saveCalm } from '../lib/sanj/settings';
import { SettingsSheet } from '../components/sanj/SettingsSheet';
import { ShareSanj } from '../components/sanj/ShareSanj';
import { GIFT_SUPPLIES, beatLink, claimGift, readBeat } from '../lib/sanj/share';
import { useSanjT } from '../lib/sanj/i18n';
import { screenToMap, type Fx, type Renderer, type View } from '../lib/sanj/view';
import { create2D } from '../lib/sanj/render2d';
import Settlement from '../components/sanj/Settlement';
import RegionMap from '../components/sanj/RegionMap';
import StoryScene from '../components/sanj/StoryScene';
import { markScene, sceneFor, type Scene } from '../lib/sanj/story';
import { DISTRICT_SIZE, districtFirst, districtName, districtOf, regionDistricts } from '../lib/sanj/districts';
import { boostLevel, countMission, loadSettlement, saveSettlement } from '../lib/sanj/settlement';

const fmt = (n: number) => n.toLocaleString('en-IN');
const HELP_KEY = 'sanj_help_seen';
const ENDLESS_KEY = 'sanj_endless_done';
const SEEN_KEY = 'sanj_seen_v1';

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function quality(): 'low' | 'medium' | 'high' {
  const picked = loadQuality();
  if (picked !== 'auto') return picked;
  const cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory || 4;
  if (cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}
const now = () => performance.now() / 1000;
/** Things in this mission the player hasn't been told about yet. */
function newThings(l: LevelDef): string[] {
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { /* ignore */ }
  const kinds = [...l.khokhle.map((g) => g.kind), ...(l.waves?.groups.map((g) => g.kind) ?? [])];
  const here = [...new Set([...l.team.filter((r) => r !== 'doctor'), ...kinds, ...(l.goal === 'supply' || l.goal === 'survive' ? [l.goal] : []), ...(l.items ? ['items'] : []), ...(l.weather ? [l.weather] : []), ...(l.night ? ['night'] : []), ...(l.puddles ? ['puddles'] : []), ...(l.vehicles ? ['vehicle'] : [])])];
  return here.filter((k) => !seen.includes(k));
}
const WEAPON_KEY = 'sanj_weapon';
/** The weapon picked last time, if it is open. */
function pickedWeapon(open: WeaponId[]): WeaponId {
  try { const w = localStorage.getItem(WEAPON_KEY) as WeaponId | null; if (w && open.includes(w)) return w; } catch { /* ignore */ }
  return 'lathi';
}
/** What the guide says on the first missions, from what is happening now. */
function guideFor(n: number, s: State, l: LevelDef): string | null {
  const h = s.team[s.active];
  const near = s.khokhle.filter((k) => k.state !== 'crumble' && Math.hypot(k.x - h.x, k.z - h.z) < 3);
  if (n === 1) {
    if (Math.hypot(h.x - l.map.start.x, h.z - l.map.start.z) < 1.5 && s.t < 6) return 'guide_move';
    if (s.people.some((p) => p.state === 'following')) return 'guide_home';
    if (s.people.some((p) => p.state === 'waiting')) return 'guide_person';
    return null;
  }
  if (n === 2 || n === 3) {
    if (near.some((k) => k.state === 'windup')) return 'guide_roll';
    if (near.length) return 'guide_swing';
    if (n === 3 && s.crates.some((c) => !c.taken) && s.t < 12) return 'guide_crate';
    return null;
  }
  if (n === 4 && s.t < 8) return 'guide_swap';
  return null;
}
function markSeen(keys: string[]) {
  try { const seen: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen, ...keys])])); } catch { /* ignore */ }
}
/** Regions that have missions so far (players never see a total). */
const regionsMade = () => Math.ceil(levelsAvailable() / REGION_SIZE);

// ---------------------------------------------------------------- the map

function MissionMap({ all, onPlay, onSpecial }: { all: RegionProgress; onPlay: (n: number) => void; onSpecial: (k: 'daily' | 'horde' | 'endless') => void }) {
  const { t } = useSanjT();
  const [region, setRegion] = useState(1);
  const [page, setPage] = useState(0);
  const th = regionTheme(region);
  const next = nextInRegion(all, region);
  const first = (region - 1) * REGION_SIZE + 1;
  const last = Math.min(region * REGION_SIZE, levelsAvailable());
  // the mission grid shows one district at a time, 25 missions to a page
  const PER = 25;
  const [district, setDistrict] = useState(1);
  const dFirst = districtFirst(region, district), dLast = Math.min(dFirst + DISTRICT_SIZE - 1, last);
  const from = dFirst + page * PER, to = Math.min(dLast, from + PER - 1);
  useEffect(() => {
    const at = Math.min(next, last), d = districtOf(at);
    setDistrict(d); setPage(Math.max(0, Math.floor((at - districtFirst(region, d)) / PER)));
  }, [region, next, first, last]);
  const info = useMemo(() => regionDistricts((n) => starsAt(all, n), region), [all, region]);
  // the daily outbreak opens after the first district's boss; the weekly horde after mission 20
  const done = highestDone(all);
  const [today, setToday] = useState<OutbreakToday | null>(null);
  useEffect(() => { if (done >= 100) fetchOutbreakToday().then(setToday).catch(() => setToday(null)); }, [done]);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--bottom-nav-h)+3rem)] w-full">
      <div className="max-w-xl mx-auto w-full">
        <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
          {REGIONS.slice(0, Math.max(1, regionsMade())).map((r) => {
            const isOpen = regionOpen(all, r.region);
            return (
              <button key={r.region} onClick={() => isOpen && setRegion(r.region)} disabled={!isOpen}
                className={`shrink-0 w-32 rounded-2xl p-3 text-left border ${region === r.region ? 'border-lime-300' : 'border-white/10'}`} style={{ background: `linear-gradient(160deg, ${r.roofs[0]}, ${r.road})` }}>
                <p className="text-2xl leading-none">{isOpen ? r.emoji : '🔒'}</p>
                <p className="text-white font-black text-sm mt-1 drop-shadow">{t(`region_${r.region}`)}</p>
                <p className="text-white/85 text-[11px] font-bold drop-shadow">{isOpen ? `★ ${fmt(all[r.region - 1]?.totalStars ?? 0)}` : t('regionLocked', { n: fmt((r.region - 2) * REGION_SIZE + UNLOCK_AFTER) })}</p>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button disabled={done < 100} onClick={() => onSpecial('daily')} className="rounded-2xl p-3 text-left bg-gradient-to-br from-red-900/70 to-black/40 border border-red-300/20 disabled:opacity-40">
            <p className="text-white font-black text-sm">🦠 {t('dailyTitle')}</p>
            <p className="text-white/70 text-[11px] leading-snug">{done < 100 ? t('dailyLocked') : today?.mine ? t('outbreakYours', { n: fmt(today.mine.score) }) : t('dailyLine')}</p>
          </button>
          <button disabled={done < 20} onClick={() => onSpecial('horde')} className="rounded-2xl p-3 text-left bg-gradient-to-br from-amber-900/70 to-black/40 border border-amber-300/20 disabled:opacity-40">
            <p className="text-white font-black text-sm">🛡️ {t('hordeTitle')}</p>
            <p className="text-white/70 text-[11px] leading-snug">{done < 20 ? t('hordeLocked') : t('hordeLine')}</p>
          </button>
        </div>
        {done >= 10000 && (
          <button onClick={() => onSpecial('endless')} className="w-full rounded-2xl p-3 mb-3 text-left bg-gradient-to-br from-lime-800/70 to-black/40 border border-lime-300/30">
            <p className="text-white font-black text-sm">♾️ {t('endlessTitle')}</p>
            <p className="text-white/70 text-[11px] leading-snug">{t('endlessLine')}</p>
          </button>
        )}
        {next <= last && (
          <button onClick={() => onPlay(next)} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left" style={{ background: `linear-gradient(135deg, ${th.roofs[1]}, #111a14)` }}>
            <span className="text-3xl" aria-hidden="true">🌿</span>
            <span className="flex-1"><span className="block text-white font-black">{t('level', { n: fmt(next) })}</span><span className="block text-white/80 text-xs">{t(`region_${region}`)}{region === 1 ? ` · ${t('region_1_line')}` : ''}</span></span>
            <span className="px-4 py-2 rounded-xl bg-lime-300 text-black text-sm font-black">{t('play')}</span>
          </button>
        )}
        <RegionMap region={region} info={info} current={district} made={(d) => districtFirst(region, d) <= last} ground={th.ground} road={th.road}
          onPick={(d) => { setDistrict(d); setPage(0); }} />
        <p className="text-white/45 text-[11px] leading-snug mb-3">{t('districtTip')}</p>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((n) => {
            const open = levelOpen(all, n);
            const stars = starsAt(all, n);
            const challenge = n % 10 === 0, boss = n % 100 === 0;
            return (
              <button key={n} disabled={!open} onClick={() => onPlay(n)} aria-label={t('level', { n: fmt(n) })}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center border ${open ? (challenge ? 'bg-lime-300/15 border-lime-300/50' : 'bg-white/5 border-white/10') : 'bg-white/[0.02] border-white/5'}`}>
                {open ? <span className="text-white font-black text-sm">{boss ? '🏆' : challenge ? '⭐' : fmt(n)}</span> : <Lock className="w-4 h-4 text-white/50" />}
                <span className="text-[10px] text-amber-300 leading-none mt-0.5">{stars ? '★'.repeat(stars) : ' '}</span>
              </button>
            );
          })}
        </div>
        <div className="flex justify-between mt-3">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">‹</button>
          <button disabled={to >= dLast} onClick={() => setPage((p) => p + 1)} className="px-3 py-2 rounded-xl bg-white/5 text-white/80 text-xs font-bold disabled:opacity-30">›</button>
        </div>
        {to >= levelsAvailable() && <p className="text-center text-white/40 text-xs mt-4">{t('moreSoon')}</p>}
        <p className="text-white/45 text-[11px] leading-snug mt-6 text-center">ℹ️ {t('madeUp')}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- one mission

type Phase = 'ready' | 'playing' | 'result';
interface Hud { hearts: number; rescued: number; people: number; crates: number; cratesAll: number; time: number; special: number; active: number; team: { role: Role; hp: number }[]; crackers: number; traps: number; mist: number; restored: number }

function Mission({ levelNo, special, beat = null, all, onSaved, onMap, onNext }: { levelNo: number; special?: 'daily' | 'horde' | 'endless'; beat?: number | null; all: RegionProgress; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const navigate = useNavigate();
  const [shareOpen, setShareOpen] = useState(false);
  /** every press of this run, for the replay clip */
  const inputsRef = useRef<Input[]>([]);
  const { t } = useSanjT();
  // the daily outbreak and the weekly horde are made from the date; the outbreak is played as it is (lathi, no camp help) so the server can replay it
  const day = useMemo(() => outbreakDay(Date.now()), []), week = useMemo(() => hordeWeek(Date.now()), []);
  const baseLevel = (() => { try { return special === 'daily' ? outbreakFor(day, MADE_REGIONS) : special === 'horde' ? hordeFor(week, MADE_REGIONS) : special === 'endless' ? endlessMission(levelNo) : getLevel(levelNo); } catch { return null; } })();
  // the leader's weapon: any weapon opened so far (every mission can be won with the lathi)
  const opened = weaponsOpen(highestDone(all));
  const [weapon, setWeapon] = useState<WeaponId>(() => pickedWeapon(opened));
  const pickWeapon = (w: WeaponId) => { setWeapon(w); try { localStorage.setItem(WEAPON_KEY, w); } catch { /* ignore */ } };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // the camp's buildings add a little help (first aid charges faster, more firecrackers and traps, crawlers seen farther)
  const level = useMemo(() => (!baseLevel ? null : special === 'daily' ? baseLevel : boostLevel({ ...baseLevel, weapon }, loadSettlement())), [levelNo, weapon, special]);
  const open = special ? true : levelOpen(all, levelNo);
  /** the daily outbreak: every press, kept for the server to replay */
  const codes = useRef<number[]>([]);
  const [checked, setChecked] = useState<{ state: 'sending' | 'done' | 'failed'; res?: OutbreakResult; error?: string } | null>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const phaseRef = useRef<Phase>('ready');
  phaseRef.current = phase;
  const stateRef = useRef<State | null>(null);
  const [hud, setHud] = useState<Hud>({ hearts: HEARTS, rescued: 0, people: level?.people.length ?? 0, crates: 0, cratesAll: level?.crates.length ?? 0, time: level?.time ?? 0, special: 0, active: 0, team: (level?.team ?? []).map((role) => ({ role, hp: HEARTS })), crackers: level?.items?.crackers ?? 0, traps: level?.items?.traps ?? 0, mist: level?.items?.mist ?? 0, restored: 0 });
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const [intro, setIntro] = useState<string[]>(() => (level ? newThings(level) : []));
  // a story scene before the mission (shown once), and one after a win if the story goes on there
  const [scene, setScene] = useState<Scene | null>(() => (special ? null : sceneFor(levelNo, 'before')));
  const closeScene = () => { if (scene) markScene(scene.id); setScene(null); };
  const [soundOn, setSoundOn] = useState(loadSound);
  const soundRef = useRef<SanjSound | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [loading, setLoading] = useState(true);
  const scorePlay = useGameScoreSession(special === 'horde' ? 'sanj_weekly' : 'sanj_play');
  const [result, setResult] = useState<{ stars: number; score: number; won: boolean; outOfTime: boolean } | null>(null);
  const nextOpen = !special && levelNo < levelsAvailable();
  const calm = useMemo(loadCalm, []);
  const sound = () => { if (!soundRef.current) { soundRef.current = new SanjSound(soundOn); soundRef.current.calm = calm; } return soundRef.current; };
  // background music (tabla and bansuri), only while a mission is being played
  const music = useRef<SanjMusic | null>(null);
  useEffect(() => () => music.current?.dispose(), []);
  /** the guide's hint for the first missions (null when there is nothing to say) */
  const [hint, setHint] = useState<string | null>(null);
  const fx = useRef<Fx[]>([]);
  const clock = useRef(0);
  /** a portrait tapped: lead with that survivor (pressing swap until they lead) */
  const swapTo = useRef<number | null>(null);

  // input: joystick, buttons and keys all feed one Input (turned from screen directions to map directions)
  const keys = useRef(new Set<string>());
  const stick = useRef<{ id: number; ox: number; oy: number; x: number; y: number } | null>(null);
  const [stickUi, setStickUi] = useState<{ ox: number; oy: number; x: number; y: number } | null>(null);
  const btn = useRef({ attack: false, dodge: false, special: false, swap: false, cracker: false, trap: false, mist: false });
  const readInput = (): Input => {
    const k = keys.current;
    let sx = (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0);
    let sy = (k.has('ArrowDown') || k.has('s') ? 1 : 0) - (k.has('ArrowUp') || k.has('w') ? 1 : 0);
    const st = stick.current;
    if (st) { const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy); if (d > 6) { const m = Math.min(1, d / 50); sx = (dx / d) * m; sy = (dy / d) * m; } }
    const { mx, mz } = screenToMap(sx, sy);
    return {
      mx, mz,
      attack: btn.current.attack || k.has('j') || k.has(' '),
      dodge: btn.current.dodge || k.has('k') || k.has('Shift'),
      special: btn.current.special || k.has('l'),
      cracker: btn.current.cracker || k.has('f'),
      trap: btn.current.trap || k.has('t'),
      mist: btn.current.mist || k.has('m'),
      swap: btn.current.swap || k.has('q') || (swapTo.current !== null && swapTo.current !== stateRef.current?.active && (stateRef.current?.prev.swap === false)),
    };
  };

  const finish = useCallback(() => {
    const s = stateRef.current;
    if (!level || !s || phaseRef.current !== 'playing') return;
    const stars = starsFor(s, level), score = scoreFor(s, level), won = s.status === 'won';
    setResult({ stars, score, won, outOfTime: !won && s.team.some((v) => v.hp > 0) });
    setPhase('result');
    music.current?.stop();
    sound().end(stars);
    if (special === 'daily') {
      // the server replays the presses and keeps the day's best
      setChecked({ state: 'sending' });
      sendOutbreak(day, encode(codes.current)).then((res) => setChecked({ state: 'done', res })).catch((e: Error) => setChecked({ state: 'failed', error: e.message }));
      if (won) confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 }, colors: ['#84cc16', '#facc15', '#22c55e', '#fef3c7'] });
      return;
    }
    if (special === 'endless') {
      // endless outbreaks: no coins, no board, just a count on this phone
      if (won) { try { localStorage.setItem(ENDLESS_KEY, String(Math.max(levelNo, Number(localStorage.getItem(ENDLESS_KEY) || 0)))); } catch { /* ignore */ } confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } }); }
      return;
    }
    void scorePlay.submitFinalScore(score, { level: special ? 0 : levelNo, won });
    if (won && special) confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 }, colors: ['#84cc16', '#facc15', '#22c55e', '#fef3c7'] });
    if (won && !special) {
      const after = sceneFor(levelNo, 'after');
      if (after) setTimeout(() => setScene(after), 1200);
      confetti({ particleCount: stars === 3 ? 120 : 70, spread: 70, origin: { y: 0.6 }, colors: ['#84cc16', '#facc15', '#22c55e', '#fef3c7'] });
      void saveLevel(levelNo, stars as 1 | 2 | 3, score).then(onSaved);
      // the first win of a mission brings its people and crates to the camp
      const c = countMission(loadSettlement(), levelNo, s.rescued, s.supplies);
      if (c.people || c.supplies) { saveSettlement(c.st); setToast({ text: t('campAdded', { p: fmt(c.people), s: fmt(c.supplies) }), key: Date.now() }); }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, levelNo, onSaved, scorePlay, special]);

  const start = useCallback(() => {
    if (!level) return;
    stateRef.current = newState(level);
    fx.current = []; codes.current = []; inputsRef.current = []; setChecked(null); setShareOpen(false);
    setResult(null); setToast(null);
    scorePlay.beginSession();
    setPhase('playing');
    if (!music.current) music.current = new SanjMusic(soundOn && loadMusic(), calm);
    music.current.start();
  }, [level, scorePlay]);
  const nextEndless = special === 'endless';

  // a new weapon picked before the start shows in the survivor's hands
  useEffect(() => { if (phaseRef.current === 'ready' && level) stateRef.current = newState(level); }, [level]);

  // picture: 3D where possible, 2D otherwise
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !open || !level) return;
    let cancelled = false;
    setLoading(true);
    const use2D = () => { if (!cancelled) { rendererRef.current = create2D(cv, level); setLoading(false); } };
    if (hasWebGL()) {
      import('../lib/sanj/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, level, { quality: quality() }); setLoading(false); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    if (!stateRef.current) stateRef.current = newState(level);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, levelNo]);

  // the game loop: fixed steps of 1/60 s, drawn every frame
  useEffect(() => {
    if (!level) return;
    let raf = 0, last = now(), acc = 0, hudAt = 0;
    const loop = () => {
      const tNow = now();
      const dt = Math.min(0.1, tNow - last); last = tNow;
      const s = stateRef.current;
      if (s && phaseRef.current === 'playing' && !help && !intro.length && !scene) {
        acc += dt;
        while (acc >= DT && s.status === 'playing') {
          if (special === 'daily') { const c = quantize(readInput()); codes.current.push(c); const inp = fromCode(c); inputsRef.current.push(inp); step(s, level, inp); }
          else { const inp = readInput(); inputsRef.current.push(inp); step(s, level, inp); }
          if (swapTo.current !== null && (swapTo.current === s.active || s.team[swapTo.current]?.hp <= 0)) swapTo.current = null;
          acc -= DT; clock.current += DT;
          for (const e of s.events) {
            const snd = sound();
            const at = (kind: Fx['kind']) => fx.current.push({ kind, x: e.x, z: e.z, at: clock.current });
            if (e.kind === 'swing') snd.swing();
            else if (e.kind === 'hit') { snd.hit(); at('hit'); }
            else if (e.kind === 'crumble') { snd.crumble(); at('crumble'); }
            else if (e.kind === 'hurt') { snd.hurt(); if (!calm) navigator.vibrate?.(50); }
            else if (e.kind === 'smash') { snd.smash(); at('smash'); }
            else if (e.kind === 'spin' || e.kind === 'flare') { snd.special(); at(e.kind); }
            else if (e.kind === 'heal') { snd.heal(); at('heal'); }
            else if (e.kind === 'down') { snd.hurt(); setToast({ text: t('downLine'), key: Date.now() }); }
            else if (e.kind === 'up') { snd.join(); at('up'); setToast({ text: t('upLine'), key: Date.now() }); }
            else if (e.kind === 'swap') snd.swap();
            else if (e.kind === 'dodge') snd.dodge();
            else if (e.kind === 'join') { snd.join(); at('join'); setToast({ text: t('joined'), key: Date.now() }); }
            else if (e.kind === 'safe') { snd.safe(); at('safe'); setToast({ text: t('madeSafe'), key: Date.now() }); }
            else if (e.kind === 'crate') { snd.crate(); at('crate'); }
            else if (e.kind === 'scared') { snd.scared(); setToast({ text: t('scaredLine'), key: Date.now() }); }
            else if (e.kind === 'horde') { snd.horde(); setToast({ text: t('horde'), key: Date.now() }); }
            else if (e.kind === 'shoot') snd.shoot();
            else if (e.kind === 'block') { snd.block(); at('block'); setToast({ text: t('clang'), key: Date.now() }); }
            else if (e.kind === 'burst') { snd.burst(); at('burst'); }
            else if (e.kind === 'scream') { snd.scream(); at('scream'); setToast({ text: t('screamLine'), key: Date.now() }); }
            else if (e.kind === 'throw') snd.throw();
            else if (e.kind === 'pop') { snd.pop(); at('pop'); }
            else if (e.kind === 'trap') snd.trap();
            else if (e.kind === 'snare') { snd.snare(); at('snare'); }
            else if (e.kind === 'ride') { snd.ride(); setToast({ text: t('rideLine'), key: Date.now() }); }
            else if (e.kind === 'bump') snd.bump();
            else if (e.kind === 'mist') { snd.mist(); at('heal'); }
            else if (e.kind === 'restore') { snd.restore(); at('safe'); setToast({ text: t('restoredLine'), key: Date.now() }); }
          }
          s.events.length = 0;
        }
        fx.current = fx.current.filter((f) => clock.current - f.at < 2);
        if (s.status !== 'playing') finish();
      } else { acc = 0; clock.current += dt; }
      if (s && rendererRef.current) rendererRef.current.render({ s, t: clock.current, fx: fx.current } as View);
      if (s && tNow - hudAt > 0.1) {
        hudAt = tNow;
        if (!special && levelNo <= 4 && phaseRef.current === 'playing') setHint(guideFor(levelNo, s, level));
        const h = s.team[s.active];
        setHud({ hearts: h.hp, rescued: s.rescued, people: s.people.length, crates: s.supplies, cratesAll: s.crates.length, time: Math.max(0, Math.ceil(level.time - s.t)), special: h.special / SPECIALS[h.role].charge, active: s.active, team: s.team.map((v) => ({ role: v.role, hp: v.hp })), crackers: s.items.crackers, traps: s.items.traps, mist: s.items.mist, restored: s.restored });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelNo, help, intro.length, finish, level, scene]);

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
  const toggleSound = () => { const on = !soundOn; setSoundOn(on); saveSound(on); soundRef.current?.setOn(on); if (!on) { music.current?.dispose(); music.current = null; } else if (phaseRef.current === "playing" && loadMusic()) { music.current = new SanjMusic(true, calm); music.current.start(); } };
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 1500); return () => window.clearTimeout(id); }, [toast]);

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
  // a made mission has its own title ("The rice mill"); the first hand-made ones show their goal
  const named = !!level.title && (level.title.startsWith('mk_') || level.title === 'boss' || level.title === 'finale');
  const base = named ? t(level.title!) : t(`goal_${level.goal}`);
  const kindLabel = level.kind === 'normal' || level.kind === 'story' || named ? base : `${base} · ${t(`kind_${level.kind}`)}`;
  type BtnKey = 'attack' | 'dodge' | 'special' | 'swap' | 'cracker' | 'trap' | 'mist';
  const press = (k: BtnKey, v: boolean) => { btn.current[k] = v; };
  const holdBtn = (k: BtnKey) => ({
    onPointerDown: (e: RPointerEvent) => { e.preventDefault(); e.stopPropagation(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); press(k, true); },
    onPointerUp: () => press(k, false), onPointerCancel: () => press(k, false), onPointerLeave: () => press(k, false),
  });
  const par = Math.round(level.time * 0.6);

  return (
    <div className="flex-1 min-h-0 flex flex-col relative select-none">
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 px-3 pt-3 pb-2 z-10">
        <button onClick={onMap} aria-label={t('back')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center"><ChevronLeft className="w-5 h-5 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm leading-tight drop-shadow">{special === 'endless' ? t('endlessNo', { n: fmt(levelNo) }) : special ? t(special === 'daily' ? 'dailyTitle' : 'hordeTitle') : t('level', { n: fmt(levelNo) })} · {kindLabel}</p>
          <p className="text-white/85 text-[11px] leading-tight drop-shadow">{t(`role_${hud.team[hud.active]?.role ?? level.team[0]}`)} · {WEAPON_EMOJI[level.weapon]} {t(`weapon_${level.weapon}`)} · {special ? t(`region_${level.region}`) : districtName(level.region, districtOf(level.id))}{level.night ? ` · 🌙 ${t('night')}` : ''}{level.weather ? ` · ${({ rain: '🌧️', fog: '🌫️', sand: '🌪️', snow: '❄️' })[level.weather]} ${t(`weather_${level.weather}`)}` : ''}</p>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-black/55 text-right">
          <p className="text-lime-300 font-black text-sm leading-tight">⏱ {t('timeLeft', { s: hud.time })}</p>
          <p className="text-white text-[11px] leading-tight">
            {hud.people > 0 ? t('rescued', { n: hud.rescued, of: hud.people }) : ''}{hud.people > 0 && hud.cratesAll > 0 ? ' · ' : ''}{hud.cratesAll > 0 ? t('crates', { n: hud.crates, of: hud.cratesAll }) : ''}
          </p>
        </div>
        <button onClick={toggleSound} aria-label={t('sound')} className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center">{soundOn ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white" />}</button>
      </div>
      <div className="absolute left-3 top-[3.9rem] z-10 flex gap-0.5" aria-label={t('hearts')}>
        {Array.from({ length: HEARTS }, (_, i) => <Heart key={i} className={`w-5 h-5 ${i < hud.hearts ? 'text-red-500 fill-red-500' : 'text-white/25'}`} />)}
      </div>
      {hud.team.length > 1 && (
        <div className="absolute left-3 top-[5.6rem] z-10 flex flex-col gap-1.5">
          {hud.team.map((m, i) => (
            <button key={i} disabled={phase !== 'playing' || i === hud.active || m.hp <= 0}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); if (phase === 'playing' && i !== hud.active && m.hp > 0) { swapTo.current = i; } }}
              aria-label={t('leadWith', { name: t(`role_${m.role}`) })}
              className={`w-11 h-11 rounded-full text-lg border-2 relative ${i === hud.active ? 'bg-lime-300 border-black/40' : m.hp <= 0 ? 'bg-black/30 border-white/10 opacity-50' : 'bg-black/45 border-white/20'}`}>
              {ROLE_EMOJI[m.role]}
              <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-black/80 text-[9px] font-black text-red-300">{m.hp}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 min-h-0 relative touch-none"
        onPointerDown={(e) => {
          if (phase === 'ready') { if (!help && !intro.length && !scene) start(); return; }
          if (phase !== 'playing' || stick.current) return;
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
        {loading && <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">…</div>}
        {stickUi && (
          <div className="absolute pointer-events-none" style={{ left: stickUi.ox - 50, top: stickUi.oy - 50 }}>
            <div className="w-[100px] h-[100px] rounded-full border-2 border-white/40 bg-black/20" />
            <div className="absolute w-11 h-11 rounded-full bg-lime-200/80 border-2 border-black/40"
              style={{ left: 50 - 22 + Math.max(-50, Math.min(50, stickUi.x - stickUi.ox)), top: 50 - 22 + Math.max(-50, Math.min(50, stickUi.y - stickUi.oy)) }} />
          </div>
        )}
        {hint && phase === 'playing' && <div className="absolute left-1/2 top-[13%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-lime-300/90 text-black text-xs font-black text-center max-w-[85%] pointer-events-none shadow-lg">👉 {t(hint)}</div>}
        {toast && <div key={toast.key} className="absolute left-1/2 top-[22%] -translate-x-1/2 px-4 py-2 rounded-2xl bg-black/60 text-lime-200 text-sm font-black text-center max-w-[85%] pointer-events-none">{toast.text}</div>}
        {phase === 'ready' && !help && !intro.length && (
          <div className="absolute inset-x-0 bottom-36 text-center pointer-events-none px-6">
            <p className="inline-block px-4 py-2 rounded-2xl bg-black/60 text-white/90 text-sm mb-2 max-w-sm">{t(`goalLine_${level.goal}`)}</p><br />
            <p className="inline-block px-4 py-2 rounded-2xl bg-black/60 text-white font-black">{t('tapToStart')}</p>
          </div>
        )}
        {phase === 'ready' && !help && !intro.length && opened.length > 1 && special !== 'daily' && (
          <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-10 px-4" onPointerDown={(e) => e.stopPropagation()}>
            <p className="text-white/80 text-xs font-bold text-center mb-1.5 drop-shadow">{t('weaponPick')}</p>
            <div className="flex justify-center gap-2 flex-wrap">
              {opened.map((w) => (
                <button key={w} onClick={(e) => { e.stopPropagation(); pickWeapon(w); }} aria-pressed={w === weapon} title={t(`wdesc_${w}`)}
                  className={`px-3 py-2 rounded-xl text-xs font-black border ${w === weapon ? 'bg-lime-300 text-black border-black/30' : 'bg-black/55 text-white border-white/20'}`}>
                  {WEAPON_EMOJI[w]} {t(`weapon_${w}`)}
                </button>
              ))}
            </div>
            <p className="text-white/70 text-[11px] text-center mt-1 drop-shadow">{t(`wdesc_${weapon}`)}</p>
          </div>
        )}
      </div>

      {phase === 'playing' && (
        <div className="absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-10 flex items-end gap-3">
          <div className="flex flex-col gap-3 items-center">
            <button {...holdBtn('special')} disabled={hud.special < 1} aria-label={t('special')}
              className={`w-14 h-14 rounded-full font-black text-[11px] border-2 ${hud.special >= 1 ? 'bg-lime-300 text-black border-black/40 animate-pulse' : 'bg-black/40 text-white/60 border-white/20'}`}
              style={hud.special < 1 ? { background: `conic-gradient(rgba(190,242,100,0.55) ${hud.special * 360}deg, rgba(0,0,0,0.4) 0)` } : undefined}>{t(`special_${SPECIALS[hud.team[hud.active]?.role ?? 'doctor'].kind}`)}</button>
            <button {...holdBtn('dodge')} aria-label={t('dodge')} className="w-14 h-14 rounded-full bg-sky-300/90 text-black font-black text-xs border-2 border-black/40">{t('dodge')}</button>
          </div>
          {(hud.crackers > 0 || hud.mist > 0 || (hud.traps > 0 && hud.team[hud.active]?.role === 'engineer')) && (
            <div className="flex flex-col gap-3 items-center">
              {hud.mist > 0 && (
                <button {...holdBtn('mist')} aria-label={t('mist')} className="w-12 h-12 rounded-full bg-lime-200 text-black font-black text-[10px] border-2 border-lime-500 leading-tight animate-pulse">🌿<br />{hud.mist}</button>
              )}
              {hud.traps > 0 && hud.team[hud.active]?.role === 'engineer' && (
                <button {...holdBtn('trap')} aria-label={t('trap')} className="w-12 h-12 rounded-full bg-amber-200/90 text-black font-black text-[10px] border-2 border-black/40 leading-tight">🪤<br />{hud.traps}</button>
              )}
              {hud.crackers > 0 && (
                <button {...holdBtn('cracker')} aria-label={t('cracker')} className="w-12 h-12 rounded-full bg-red-400/90 text-black font-black text-[10px] border-2 border-black/40 leading-tight">🧨<br />{hud.crackers}</button>
              )}
            </div>
          )}
          <button {...holdBtn('attack')} aria-label={t('attack')} className="w-20 h-20 rounded-full bg-amber-600 text-white font-black text-sm border-4 border-lime-300 shadow-lg">{t('attack')}</button>
        </div>
      )}

      {scene && <StoryScene key={scene.id} scene={scene} onDone={closeScene} />}
      {help && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#111a14] border border-lime-300/30 p-5">
            <p className="text-white font-black text-lg mb-2">🌿 {t('howTitle')}</p>
            <ul className="space-y-1.5 text-white/85 text-sm">{['how1', 'how2', 'how3', 'how4', 'how5', 'how7', 'how6'].map((k) => <li key={k}>• {t(k)}</li>)}</ul>
            <p className="text-white/55 text-xs mt-3">{t('keysHint')}</p>
            <button onClick={() => { setHelp(false); try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } }} className="w-full mt-4 py-3 rounded-2xl bg-lime-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}
      {!help && intro.length > 0 && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#111a14] border border-lime-300/30 p-5">
            <p className="text-lime-300 font-black text-lg mb-2">✨ {t('newTitle')}</p>
            <ul className="space-y-2 text-white/90 text-sm">{intro.map((k) => <li key={k}>• {t(`intro_${k}`)}</li>)}</ul>
            <button onClick={() => { markSeen(intro); setIntro([]); }} className="w-full mt-4 py-3 rounded-2xl bg-lime-300 text-black font-black">{t('gotIt')}</button>
          </div>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="absolute inset-0 z-20 bg-black/60 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#111a14] border border-white/10 p-5 text-center">
            <p className="text-white font-black text-xl">{result.won ? t('won') : result.outOfTime ? t('outOfTime') : t('lost')}</p>
            <div className="flex justify-center gap-1 my-3">
              {[1, 2, 3].map((s) => <Star key={s} className={`w-8 h-8 ${s <= result.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}
            </div>
            <ul className="text-left text-xs space-y-1 mb-3">
              {([['starWin', result.won], ['starHearts', result.won && (stateRef.current?.hurt ?? 9) <= 1], level.goal === 'survive' ? ['starSurvive', result.won && (stateRef.current?.hurt ?? 9) === 0] : ['starTime', result.won && (stateRef.current?.t ?? 1e9) <= par]] as [string, boolean][]).map(([k, done]) => (
                <li key={k} className={done ? 'text-amber-200' : 'text-white/45'}>{done ? '★' : '☆'} {t(k, { s: par })}</li>
              ))}
            </ul>
            {(level.people.length > 0) && <p className="text-lime-200 text-sm font-bold">{t('rescued', { n: stateRef.current?.rescued ?? 0, of: level.people.length })}</p>}
            {(stateRef.current?.restored ?? 0) > 0 && <p className="text-lime-200 text-sm font-bold">🌿 {t('restoredCount', { n: stateRef.current?.restored ?? 0 })}</p>}
            <p className="text-white font-black mt-1">{t('score', { n: fmt(result.score) })}</p>
            {checked?.state === 'sending' && <p className="text-white/50 text-xs mt-1">{t('outbreakChecking')}</p>}
            {checked?.state === 'done' && checked.res && (
              <p className="text-lime-200 text-xs mt-1">{t(checked.res.improved ? 'outbreakBest' : 'outbreakSaved', { n: fmt(checked.res.mine?.score ?? 0) })}{checked.res.rank ? ` · ${t('outbreakRank', { n: fmt(checked.res.rank), of: fmt(checked.res.players) })}` : ''}{checked.res.coinsAwarded ? ` · +${fmt(checked.res.coinsAwarded)} 🪙` : ''}</p>
            )}
            {checked?.state === 'failed' && <p className="text-red-300 text-xs mt-1">{t('outbreakFailed')}</p>}
            {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
            {scorePlay.saveState === 'failed' && scorePlay.canRetry && (
              <button onClick={() => scorePlay.retry(result.score)} className="text-red-300 text-xs font-bold mt-1 underline">{t('saveFailed')} {t('retry')}</button>
            )}
            {scorePlay.coinsAwarded ? <p className="text-lime-300 text-xs font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            <div className="flex gap-2 mt-4">
              <button onClick={start} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('replay')}</button>
              {result.won && (nextOpen || nextEndless)
                ? <button onClick={onNext} className="flex-1 py-3 rounded-2xl bg-lime-300 text-black font-black text-sm">{t('next')}</button>
                : <button onClick={onMap} className="flex-1 py-3 rounded-2xl bg-white/10 text-white font-bold text-sm">{t('map')}</button>}
            </div>
            {special !== 'endless' && <button onClick={() => setShareOpen(true)} className="w-full mt-3 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {t('share')}</button>}
          </div>
        </div>
      )}
      {shareOpen && result && (
        <ShareSanj onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')} t={t}
          id={String(special ?? levelNo)} mission={special ? t(special === 'daily' ? 'dailyTitle' : 'hordeTitle') : `${t('level', { n: fmt(levelNo) })} · ${kindLabel}`}
          place={special ? t(`region_${level.region}`) : `${districtName(level.region, districtOf(level.id))}, ${t(`region_${level.region}`)}`}
          rescued={stateRef.current?.rescued ?? 0} stars={result.stars} score={result.score}
          link={beatLink(special === 'endless' ? 0 : special ?? levelNo, result.score)} linkText={t('beatLine', { n: fmt(result.score) })}
          replay={stateRef.current ? { level, inputs: inputsRef.current, label: result.won ? t('won') : t('lost') } : null} />
      )}
      {beat !== null && phase !== 'result' && <div className="absolute right-3 top-[3.9rem] z-10 px-3 py-1 rounded-full bg-black/60 text-lime-200 text-xs font-bold pointer-events-none">🎯 {t('toBeat', { n: fmt(beat) })}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- the screen

export default function SanjeevaniScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const [all, setAll] = useState<RegionProgress>(cachedAll);
  const levelParam = params.get('level');
  const special = levelParam === 'daily' || levelParam === 'horde' || levelParam === 'endless' ? levelParam : undefined;
  // endless outbreaks are numbered on from the last one won on this phone
  const [endlessRun, setEndlessRun] = useState(() => { try { return Number(localStorage.getItem(ENDLESS_KEY) || 0) + 1; } catch { return 1; } });
  const playing = special === 'endless' ? endlessRun : special ? 0 : Number(levelParam) || 0;
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number | 'daily' | 'horde' | 'endless') => nav.openLevel({ level: String(n) });
  const { t } = useSanjT();
  const [tab, setTab] = useState<'missions' | 'camp'>('missions');
  const [settings, setSettings] = useState(false);
  const [age, setAge] = useState(() => !ageSeen());
  // a supply gift link from a friend: opened once, adds supplies to the camp (no coins)
  const [giftNote, setGiftNote] = useState<string | null>(null);
  useEffect(() => {
    const code = params.get('gift');
    if (!code) return;
    const ans = claimGift(code);
    if (ans === 'ok') { const st = loadSettlement(); saveSettlement({ ...st, supplies: st.supplies + GIFT_SUPPLIES }); }
    setGiftNote(`gift_${ans}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="h-[100dvh] bg-[#111a14] flex flex-col overflow-hidden">
      {playing > 0 || special ? (
        <Mission key={special === 'endless' ? `endless-${endlessRun}` : special ?? playing} levelNo={playing} special={special} beat={readBeat(params.get('beat'))} all={all} onSaved={reload} onMap={() => nav.toMap()} onNext={() => (special === 'endless' ? setEndlessRun((n) => n + 1) : play(playing + 1))} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">🌿 {t('title')} <span className="ml-1 align-middle px-1.5 py-0.5 rounded-md bg-white/10 text-white/70 text-[10px] font-bold">{t('ageNote')}</span></h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setSettings(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5 text-white" /></button>
          </div>
          <div className="flex gap-2 px-4 pb-3 max-w-xl mx-auto w-full" role="tablist">
            {(['missions', 'camp'] as const).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`flex-1 py-2 rounded-xl text-sm font-black ${tab === k ? 'bg-lime-300 text-black' : 'bg-white/5 text-white/70'}`}>
                {k === 'missions' ? `🗺️ ${t('tabMissions')}` : `🏕️ ${t('tabCamp')}`}
              </button>
            ))}
          </div>
          {settings && <SettingsSheet onClose={() => setSettings(false)} />}
          {giftNote && !age && (
            <div className="mx-4 mb-3 max-w-xl sm:mx-auto rounded-2xl bg-lime-300/15 border border-lime-300/40 p-3 flex items-center gap-3">
              <span className="text-2xl" aria-hidden>📦</span>
              <p className="flex-1 text-lime-100 text-sm font-bold">{t(giftNote)}</p>
              <button onClick={() => setGiftNote(null)} className="text-white/70 text-xs font-bold">{t('close')}</button>
            </div>
          )}
          {age && (
            <div className="fixed inset-0 z-[310] bg-black/80 flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('ageTitle')}>
              <div className="w-full max-w-sm rounded-3xl bg-[#111a14] border border-lime-300/30 p-5">
                <p className="text-white font-black text-lg mb-1">🌿 {t('ageTitle')} <span className="ml-1 px-1.5 py-0.5 rounded-md bg-white/10 text-white/80 text-xs">{t('ageNote')}</span></p>
                <p className="text-white/85 text-sm leading-relaxed">{t('ageBody')}</p>
                <p className="text-white/50 text-xs mt-2">{t('madeUp')}</p>
                <button onClick={() => { markAgeSeen(); setAge(false); }} className="w-full mt-4 py-3 rounded-2xl bg-lime-300 text-black font-black">{t('ageOk')}</button>
                <button onClick={() => { saveCalm(true); markAgeSeen(); setAge(false); }} className="w-full mt-2 py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">{t('ageCalm')}</button>
              </div>
            </div>
          )}
          {tab === 'missions' ? <MissionMap all={all} onPlay={play} onSpecial={play} /> : <Settlement gl={hasWebGL()} low={quality() === 'low'} />}
        </>
      )}
    </div>
  );
}
