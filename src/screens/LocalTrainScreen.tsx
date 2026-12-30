/**
 * Local Train Rush — the doors are open for a few seconds: get your commuter
 * fully inside, kindly. Built-in game at /games/localtrain (also
 * /games/local-train).
 *
 * The rules are in lib/train/sim.ts and step 60 times a second; every move
 * and squeeze is recorded with its frame, so the same station can be
 * replayed (the server checks the daily rush this way from round 3).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Settings, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import GearSheet from '../components/train/GearSheet';
import { loadGear, MOVES, moveOpen, outfitOf, qualityOf, withGear, type Gear } from '../lib/train/gear';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { useTrainT } from '../lib/train/i18n';
import { getStation, stationsAvailable, LINE_SIZE, LINES_MADE } from '../lib/train/levels';
import { dailyStation, encode, trainDay, trainWeek, weeklyStation } from '../lib/train/daily';
import { addEntry, beatLink, groupLink, groupStation, loadGroup, loadMyName, readBeat, readGroup, saveGroup, saveMyName, type Group, type StationRef } from '../lib/train/share';
import { ShareTrain } from '../components/train/ShareTrain';
import { unlockAfter, type Unlock } from '../lib/train/unlocks';
import { fetchDailyToday, sendDaily, type DailyResult, type DailyToday } from '../lib/replayDailyApi';
import { cachedAll, levelOpen, lineOpen, loadAll, nextInLine, saveLevel, starsAt, stationsDone, totalStars, UNLOCK_AFTER, type TrainProgress } from '../lib/train/progress';
import { LINES, lineLook, stationName } from '../lib/train/lines';
import { DT, dirOf, initState, justMadeIt, result as resultOf, step, timeLeft, type Input, type StationDef, type TrainState, type Result } from '../lib/train/sim';
import type { Renderer } from '../lib/train/render3d';
import { announce, stopAnnouncing } from '../lib/train/announce';
import { loadSound, saveSound, TrainSound } from '../lib/train/sound';
import { SlowMo } from '../lib/soft/spring';
import { CodeMusic, type Style } from '../lib/feel/music';
import { buzz } from '../lib/feel/haptics';
import { rememberSlow, SpeedCheck, tierFor } from '../lib/look3d/base';

/** Each line's music: mood, tempo and key (code-made placeholder until real music is chosen). */
const LINE_MUSIC: Style[] = [
  { mood: 'bright', bpm: 104, root: 62 }, { mood: 'drive', bpm: 112, root: 64 }, { mood: 'rain', bpm: 88, root: 60 },
  { mood: 'festival', bpm: 120, root: 62 }, { mood: 'drive', bpm: 124, root: 65 }, { mood: 'calm', bpm: 96, root: 67 },
  { mood: 'calm', bpm: 84, root: 62 }, { mood: 'bright', bpm: 108, root: 64 }, { mood: 'night', bpm: 80, root: 57 },
  { mood: 'festival', bpm: 128, root: 60 },
];

const HELP_KEY = 'train_help_seen_v1';

function goalText(t: (k: string, v?: Record<string, string | number>) => string, s: StationDef): string {
  const g = s.goal;
  return g.kind === 'timeLeft' ? t('goal_timeLeft', { n: g.s }) : t(`goal_${g.kind}`);
}

// ---------------------------------------------------------------- one station

type Special = 'daily' | 'weekly' | 'group';

function StationView({ levelNo, special, beat, all, gear, onSaved, onMap, onNext }: { levelNo: number; special?: Special; beat: number | null; all: TrainProgress; gear: Gear; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const { t, lang } = useTrainT();
  const navigate = useNavigate();
  const daily = special === 'daily';
  const [group, setGroup] = useState<Group | null>(() => (special === 'group' ? loadGroup() : null));
  // a "Can you get in?" link to a station you haven't reached yet plays as a friend challenge: no coins, nothing saved
  const friend = !special && !levelOpen(all, levelNo);
  const [week] = useState(() => trainWeek(Date.now()));
  const [shareOpen, setShareOpen] = useState(false);
  const [myName, setMyName] = useState(loadMyName);
  const [day] = useState(() => trainDay(Date.now()));
  // your bag applies here (the daily rush keeps the tiffin)
  const [station] = useState<StationDef | null>(() => { const s = daily ? dailyStation(day, LINES_MADE) : special === 'weekly' ? weeklyStation(week, LINES_MADE) : special === 'group' ? (group ? groupStation(group.ref) : null) : levelNo <= stationsAvailable() ? getStation(levelNo) : null; return s ? withGear(s, gear, stationsDone(all), !!special) : null; });
  const ref: StationRef = daily ? { kind: 'daily', key: day } : special === 'weekly' ? { kind: 'weekly', key: week } : special === 'group' && group ? group.ref : { kind: 'level', n: levelNo };
  const myMoves = MOVES.filter((m) => moveOpen(m, stationsDone(all)));
  const [unlock, setUnlock] = useState<Unlock>(null);
  const [dailyRes, setDailyRes] = useState<DailyResult | null>(null);
  const [dailyErr, setDailyErr] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<TrainState | null>(station ? initState(station) : null);
  const queue = useRef<Input[]>([]);
  const record = useRef<Input[]>([]);
  const touch = useRef<{ x: number; y: number; at: number; moved: boolean } | null>(null);
  const keys = useRef({ l: false, r: false, u: false, d: false });
  const lastDir = useRef(0);
  const [, setTick] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const [res, setRes] = useState<Result | null>(null);
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const scorePlay = useGameScoreSession(special === 'weekly' ? 'train_weekly' : 'train_play');
  const [soundOn, setSoundOn] = useState(loadSound);
  const soundRef = useRef<TrainSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new TrainSound(soundOn); return soundRef.current; };
  useEffect(() => () => soundRef.current?.dispose(), []);
  const slow = useRef(new SlowMo());
  const music = useRef<CodeMusic | null>(null);
  useEffect(() => () => { music.current?.stop(); music.current = null; }, []);
  // the game loop calls finish through this ref, so a new finish (made on every redraw) never restarts the loop
  const finishRef = useRef<() => void>(() => {});
  // little words that pop up over the platform: a kind moment, a hard push, a snagged bag
  const [pops, setPops] = useState<{ id: number; text: string; tone: string }[]>([]);
  const pop = (text: string, tone: string) => { const id = Math.random(); setPops((p) => [...p.slice(-2), { id, text, tone }]); setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1200); };
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!station || !canvasRef.current) return;
    let alive = true;
    void import('../lib/train/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, station, { quality: tierFor('train', qualityOf(gear), (gear.quality ?? 'auto') === 'auto'), outfit: outfitOf(gear.outfit) });
      if (stRef.current) rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [station]);

  const finish = useCallback(() => {
    if (!station || !stRef.current) return;
    const r = resultOf(station, stRef.current);
    setRes(r);
    setPhase('result');
    if (r.won) sound().inside(r.stars); else sound().missed();
    buzz(r.won ? (r.stars >= 3 ? 'perfect' : 'win') : 'fail');
    music.current?.stop(); music.current = null;
    if (daily) {
      // the daily rush: the server replays the recorded moves and writes the score itself
      setDailyRes(null); setDailyErr(null);
      sendDaily('train', day, encode(record.current)).then(setDailyRes).catch((e: Error) => setDailyErr(e.message));
      return;
    }
    // group and friend challenges pay no coins and save nothing on the server
    if (special === 'group' || friend) {
      if (special === 'group' && group && r.won) { const g = addEntry(group, { name: loadMyName() || 'Me', score: r.score, secs: r.secondsLeft }); setGroup(g); saveGroup(g); }
      return;
    }
    if (special === 'weekly') { void scorePlay.submitFinalScore(r.won ? r.score : 0); return; }
    void scorePlay.submitFinalScore(r.score, { level: levelNo, won: r.won });
    if (r.won) {
      if (!starsAt(all, levelNo)) setUnlock(unlockAfter(levelNo));
      void saveLevel(levelNo, r.stars as 1 | 2 | 3, r.score).then(onSaved).catch(() => {});
    }
  }, [station, levelNo, scorePlay, onSaved, daily, day, all, special, friend, group]);
  finishRef.current = finish;

  const push = (inp: { a: 'm'; d: number } | { a: 's' } | { a: 'k'; k: 1 | 2 | 3 }) => { const st = stRef.current; if (st) queue.current.push({ ...inp, f: st.f } as Input); };
  const setDir = (d: number) => { if (d === lastDir.current) return; lastDir.current = d; push({ a: 'm', d }); };

  useEffect(() => {
    if (phase !== 'playing' || !station) return;
    // on a light setting the picture is drawn at 30 frames a second (the rules still step 60 times)
    const light = qualityOf(gear) === 'low';
    let raf = 0, last = performance.now(), acc = 0, t0 = last, endAt = 0, seen = 0, frame = 0;
    const speed = new SpeedCheck();
    sound().horn(); sound().murmur();
    if (!music.current) { music.current = new CodeMusic(LINE_MUSIC[(station.line - 1) % LINE_MUSIC.length]); music.current.start(); }
    if (gear.announce !== false && soundOn) { music.current?.duck(2.5); announce(t('ann_arrive', { s: daily ? t('dailyTitle') : stationName(station.id) }), lang); }
    const loop = (now: number) => {
      const secs0 = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs0); last = now;
      const st = stRef.current!;
      const k = keys.current;
      if (k.l || k.r || k.u || k.d) setDir(dirOf((k.r ? 1 : 0) - (k.l ? 1 : 0), (k.d ? 1 : 0) - (k.u ? 1 : 0)));
      while (acc >= DT && !st.done) {
        const here = queue.current.filter((i) => i.f <= st.f).map((i) => ({ ...i, f: st.f }));
        queue.current = queue.current.filter((i) => i.f > st.f);
        record.current.push(...here);
        step(station, st, here);
        acc -= DT;
      }
      const secs = secs0;
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen], snd = sound();
        if (e.what === 'open') snd.chime();
        else if (e.what === 'closing') { snd.closing(); if (gear.announce !== false && soundOn) { music.current?.duck(2); announce(t('ann_closing'), lang); } }
        else if (e.what === 'squeeze') { snd.squeeze(); buzz('tick'); }
        else if (e.what === 'push') { snd.oof(); buzz('bump'); pop(t('popPush'), 'text-red-300'); }
        else if (e.what === 'kind') { snd.kind(); pop(t('popKind'), 'text-emerald-300'); }
        else if (e.what === 'snag') { snd.snag(); if (e.who === 0) { buzz('bump'); pop(t('popSnag'), 'text-amber-200'); } }
        else if (e.what === 'door') { snd.squish(); buzz('hit'); slow.current.start(secs, 1, 0.35); }
        else if (e.what === 'in' && timeLeft(station, st) < 1.2) { slow.current.start(secs, 1, 0.35); }
      }
      if (!light || (frame++ & 1) === 0 || st.done) { rendererRef.current?.render(st, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (speed.frame(now) && (gear.quality ?? 'auto') === 'auto') rememberSlow('train', qualityOf(gear));
      if (st.done) {
        if (!endAt) { endAt = secs; if (justMadeIt(station, st)) { setBanner('justMadeIt'); sound().justMadeIt(); } }
        if (secs - endAt < (st.outcome === 'in' ? 2.2 : 1.2)) { raf = requestAnimationFrame(loop); return; }
        setBanner(null);
        finishRef.current(); return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); stopAnnouncing(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, station]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const map: Record<string, 'l' | 'r' | 'u' | 'd'> = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); push({ a: 's' }); }
      const mv = e.code === 'KeyE' ? 1 : e.code === 'KeyZ' ? 2 : e.code === 'KeyQ' ? 3 : 0;
      if (mv && myMoves.some((m) => m.id === mv)) push({ a: 'k', k: mv as 1 | 2 | 3 });
      const k = map[e.code]; if (k) { e.preventDefault(); keys.current[k] = true; }
    };
    const up = (e: KeyboardEvent) => {
      const k = map[e.code]; if (k) keys.current[k] = false;
      const ks = keys.current; if (!ks.l && !ks.r && !ks.u && !ks.d) setDir(0);
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    if (!station) return;
    stRef.current = initState(station);
    queue.current = []; record.current = []; lastDir.current = 0;
    setRes(null); setUnlock(null);
    if (!daily && special !== 'group' && !friend) scorePlay.beginSession();
    setPhase('playing');
  };

  if (!station) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-white/70">
        <p>{t('noStation')}</p>
        <button onClick={onMap} className="px-5 py-2 rounded-xl bg-white/10 text-white font-bold">{t('map')}</button>
      </div>
    );
  }

  const st = stRef.current!;
  const left = timeLeft(station, st);
  const title = daily ? t('dailyTitle') : special === 'weekly' ? t('weeklyTitle') : special === 'group' ? t('groupTitle') : `${t('station', { n: levelNo })} · ${stationName(levelNo)}`;
  const shareLink = group ? groupLink(group) : beatLink(daily ? 'daily' : special === 'weekly' ? 'weekly' : levelNo, res?.score ?? 0);
  const shareText = group ? t('groupText') : t('beatText', { n: (res?.score ?? 0).toLocaleString('en-IN') });
  const alighting = st.bodies.some((b) => b.kind === 'alighter' && b.y < 0.3);
  // the on-screen stick: drag anywhere; a quick tap squeezes
  const onDown = (e: React.PointerEvent) => {
    if (phase !== 'playing') return;
    touch.current = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const tc = touch.current; if (!tc || phase !== 'playing') return;
    const dx = e.clientX - tc.x, dy = e.clientY - tc.y;
    if (dx * dx + dy * dy > 144) tc.moved = true;
    if (tc.moved) setDir(dirOf(dx / 40, dy / 40));
  };
  const onUp = (e: React.PointerEvent) => {
    const tc = touch.current; touch.current = null;
    if (phase !== 'playing' || !tc) return;
    const ms = performance.now() - tc.at, dx = e.clientX - tc.x, dy = e.clientY - tc.y;
    if (!tc.moved && ms < 300) push({ a: 's' });
    // a quick flick: up is a shoulder dip, sideways a side step (when you have them)
    else if (ms < 250 && dy < -50 && Math.abs(dy) > Math.abs(dx) && myMoves.some((m) => m.id === 1)) push({ a: 'k', k: 1 });
    else if (ms < 250 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && myMoves.some((m) => m.id === 2)) { setDir(dirOf(Math.sign(dx), 0)); push({ a: 'k', k: 2 }); }
    setDir(0);
  };
  const look = lineLook(station.line);

  return (
    <div className="relative flex-1 select-none touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <div className="absolute top-0 inset-x-0 p-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] flex items-start gap-2 pointer-events-none">
        <button onClick={onMap} onPointerDown={(e) => e.stopPropagation()} aria-label={t('back')} className="pointer-events-auto w-10 h-10 rounded-full bg-black/40 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <div className="flex-1 rounded-2xl bg-black/45 px-3 py-2">
          <p className="text-white font-black text-sm">{title}</p>
          <p className="text-white/80 text-xs">{goalText(t, station)}</p>
          {phase === 'playing' && (
            <div className="mt-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div className={`h-full ${left < 3 ? 'bg-red-400' : 'bg-emerald-300'}`} style={{ width: `${st.phase === 'arrive' ? 100 : Math.min(100, (left / station.door) * 100)}%` }} />
            </div>
          )}
        </div>
      </div>
      {banner && <p className="absolute inset-x-0 top-1/3 text-center text-emerald-200 font-black text-3xl drop-shadow-lg animate-bounce pointer-events-none">{t(banner)}</p>}
      <div className="absolute inset-x-0 top-1/4 flex flex-col items-center gap-1 pointer-events-none">
        {pops.map((p) => <span key={p.id} className={`font-black text-lg drop-shadow ${p.tone}`}>{p.text}</span>)}
      </div>
      <button onClick={() => { const on = !soundOn; setSoundOn(on); saveSound(on); soundRef.current?.setOn(on); }} onPointerDown={(e) => e.stopPropagation()} aria-label={t('sound')} className="absolute right-3 top-[calc(env(safe-area-inset-top)+4.75rem)] w-10 h-10 rounded-full bg-black/40 flex items-center justify-center">
        {soundOn ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white/60" />}
      </button>
      {phase === 'playing' && myMoves.length > 0 && (
        <div className="absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
          {myMoves.map((m) => <button key={m.id} onClick={() => push({ a: 'k', k: m.id })} className="w-14 h-14 rounded-full bg-black/50 border border-white/20 text-white text-[11px] font-black">{t(m.key)}</button>)}
        </div>
      )}
      {phase === 'playing' && (
        <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] flex flex-col items-center pointer-events-none">
          {/* the door timer: a big ring that empties as the doors get ready to close */}
          {st.phase !== 'arrive' && (
            <div className="relative w-16 h-16 mb-1" aria-hidden>
              <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                <circle cx="32" cy="32" r="27" fill="rgba(0,0,0,0.45)" stroke="rgba(255,255,255,0.15)" strokeWidth="6" />
                <circle cx="32" cy="32" r="27" fill="none" stroke={left < 3 ? '#f87171' : '#6ee7b7'} strokeWidth="6" strokeLinecap="round"
                  strokeDasharray={`${(2 * Math.PI * 27).toFixed(1)}`} strokeDashoffset={`${(2 * Math.PI * 27 * (1 - Math.max(0, Math.min(1, left / station.door)))).toFixed(1)}`} />
              </svg>
              <span className={`absolute inset-0 flex items-center justify-center font-black text-lg ${left < 3 ? 'text-red-200' : 'text-white'}`}>{Math.max(0, left).toFixed(left < 3 ? 1 : 0)}</span>
            </div>
          )}
          <p className="text-center text-white font-bold text-sm drop-shadow">
            {st.phase === 'arrive' ? t('doorsIn') : st.phase === 'closing' ? t('doorsClosing') : alighting ? t('letOff') : t('doorsOpen', { n: left.toFixed(1) })}
          </p>
          {/* the how-to-move hint shows for the first 3 seconds only */}
          {st.f < 180 && <span className="block text-white/70 text-xs font-normal">{t('moveHint')}</span>}
        </div>
      )}
      {phase === 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 p-6" onPointerDown={(e) => e.stopPropagation()}>
          <div className="w-full max-w-sm rounded-3xl bg-[#18181b] border border-white/10 p-5 text-center">
            <p className="text-white/60 text-xs">{look.name} · {t(`lt_${look.n}`)}</p>
            <h2 className="text-white font-black text-xl mt-1">{title}</h2>
            {daily && <p className="text-white/60 text-xs mt-1">{t('dailyLine')}</p>}
            {special === 'weekly' && <p className="text-white/60 text-xs mt-1">{t('weeklyLine')}</p>}
            {special === 'group' && <p className="text-white/60 text-xs mt-1">{t('groupLine')}</p>}
            {friend && <p className="text-white/60 text-xs mt-1">{t('friendLine')}</p>}
            {beat !== null && <p className="text-emerald-200 text-sm font-bold mt-2">🎯 {t('beatTarget', { n: beat.toLocaleString('en-IN') })}</p>}
            <p className="text-emerald-200 text-sm mt-2">{goalText(t, station)}</p>
            {station.kind === 'challenge' && <p className="text-pink-300 text-xs mt-1">{t('challenge')}</p>}
            {station.kind === 'boss' && <p className="text-pink-300 text-xs mt-1">{t('boss')}</p>}
            {station.kind === 'finale' && <p className="text-pink-300 text-xs mt-1">{t('finale')}</p>}
            {help && (
              <div className="mt-4 text-left text-white/75 text-xs space-y-1.5">
                <p className="font-bold text-white">{t('helpTitle')}</p>
                <p>1. {t('help1')}</p><p>2. {t('help2')}</p><p>3. {t('help3')}</p>
                <p className="text-white/50">{t('keysHint')}</p>
              </div>
            )}
            <p className="text-white/40 text-[10px] mt-3">{t('madeUp')}</p>
            <button onClick={() => { if (help) { try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } setHelp(false); } start(); }} className="mt-4 w-full py-3 rounded-2xl bg-emerald-300 text-black font-black">{help ? t('helpOk') : t('play', { n: levelNo })}</button>
          </div>
        </div>
      )}
      {res && (
        <ShareTrain open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          id={daily ? `d${day}` : special === 'weekly' ? `w${week}` : String(levelNo)} title={title}
          line={res.won ? t('cardIn', { n: res.secondsLeft }) : t('cardFail')} sub={look.name} stars={res.stars} score={res.score} stripe={look.stripe}
          link={shareLink} linkText={shareText} run={{ station, inputs: record.current, failed: !res.won }} look={outfitOf(gear.outfit)} />
      )}
      {phase === 'result' && res && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-6" onPointerDown={(e) => e.stopPropagation()}>
          <div className="w-full max-w-sm rounded-3xl bg-[#18181b] border border-white/10 p-5 text-center">
            <h2 className="text-white font-black text-xl">{res.won ? t('won') : res.outcome === 'door' ? t('door') : t('missed')}</h2>
            {!res.won && <p className="text-white/70 text-xs mt-1">{res.outcome === 'door' ? t('doorTip') : t('missedTip')}</p>}
            <div className="flex justify-center gap-1 mt-3">{[1, 2, 3].map((i) => <Star key={i} className={`w-8 h-8 ${i <= res.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}</div>
            {res.won && <p className="text-white/80 text-sm mt-3">{t('timeLeft', { n: res.secondsLeft })} · {t('pushes', { n: res.pushes })}</p>}
            {res.priority > 0 && <p className="text-white/60 text-xs mt-1">{t('kindness', { k: res.kind, n: res.priority })}</p>}
            <p className="text-white font-black mt-2">{t('score', { n: res.score.toLocaleString('en-IN') })}</p>
            {daily && !dailyRes && !dailyErr && <p className="text-white/50 text-xs mt-1">{t('dailyChecking')}</p>}
            {daily && dailyRes && <p className="text-white/80 text-xs mt-1">{dailyRes.won ? t('dailyChecked', { r: dailyRes.rank ?? '–', n: dailyRes.players }) : t('dailyNotWon')}</p>}
            {daily && dailyRes?.coinsAwarded ? <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: dailyRes.coinsAwarded })}</p> : null}
            {daily && dailyErr && <p className="text-red-300 text-xs mt-1">{dailyErr === 'offline' ? t('dailyOffline') : dailyErr === 'signin' ? t('dailySignin') : dailyErr}</p>}
            {beat !== null && res.won && <p className="text-emerald-200 text-sm font-bold mt-1">{res.score > beat ? t('beatWon') : t('beatLost', { n: beat.toLocaleString('en-IN') })}</p>}
            {special === 'group' && group && (
              <div className="mt-3 text-left rounded-xl bg-white/5 p-2">
                <p className="text-white text-xs font-bold mb-1">👥 {t('groupBoard')}</p>
                {group.entries.map((e, i) => <p key={e.name} className="text-white/80 text-xs">{i + 1}. {e.name} · {e.score.toLocaleString('en-IN')} · {t('timeLeft', { n: e.secs })}</p>)}
              </div>
            )}
            {unlock && <p className="mt-3 rounded-xl bg-emerald-300/15 text-emerald-100 text-xs p-2">🎁 {unlock.kind === 'goal' ? t('newGoal', { g: t(`goal_${unlock.goal}`, { n: 2 }) }) : t('newThing', { w: t(`thing_${unlock.thing}`) })}</p>}
            {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
            {scorePlay.coinsAwarded ? <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {scorePlay.saveState === 'failed' && <p className="text-red-300 text-xs mt-1">{scorePlay.saveMessage ?? t('saveFailed')}</p>}
            {special === 'group' && (
              <input value={myName} onChange={(e) => { setMyName(e.target.value); saveMyName(e.target.value); }} placeholder={t('yourName')} maxLength={12} className="mt-3 w-full rounded-xl bg-white/10 px-3 py-2 text-white text-sm" />
            )}
            <button onClick={() => setShareOpen(true)} className="mt-3 w-full py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {special === 'group' ? t('sendBoard') : t('share')}</button>
            {!special && !friend && res.won && (
              <button onClick={() => { const g = addEntry({ ref, entries: [] }, { name: myName || loadMyName() || 'Me', score: res.score, secs: res.secondsLeft }); setGroup(g); saveGroup(g); setShareOpen(true); }} className="mt-2 w-full py-2.5 rounded-2xl bg-white/5 text-white/80 text-sm font-bold">👥 {t('startGroup')}</button>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={start} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('again')}</button>
              {!special && !friend && res.won && levelNo < stationsAvailable() ? <button onClick={onNext} className="py-3 rounded-2xl bg-emerald-300 text-black font-black">{t('next')}</button>
                : <button onClick={onMap} className="py-3 rounded-2xl bg-emerald-300 text-black font-black">{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the map

function StationMap({ all, onPlay, onDaily, onWeekly }: { all: TrainProgress; onPlay: (n: number) => void; onDaily: () => void; onWeekly: () => void }) {
  const { t } = useTrainT();
  const [today, setToday] = useState<DailyToday | null>(null);
  useEffect(() => { fetchDailyToday('train').then(setToday).catch(() => {}); }, []);
  return (
    <div className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] max-w-xl mx-auto w-full space-y-4">
      <button onClick={onDaily} className="w-full text-left rounded-2xl bg-gradient-to-r from-violet-500/40 to-emerald-400/30 border border-emerald-200/30 p-4">
        <p className="text-white font-black">🚉 {t('dailyTitle')}</p>
        <p className="text-white/70 text-xs mt-0.5">{today?.mine ? t('dailyBest', { s: today.mine.score.toLocaleString('en-IN'), r: today.rank ?? '–', n: today.players }) : t('dailyLine')}</p>
      </button>
      <button onClick={onWeekly} className="w-full text-left rounded-2xl bg-gradient-to-r from-sky-500/40 to-pink-400/30 border border-pink-200/30 p-4">
        <p className="text-white font-black">🏆 {t('weeklyTitle')}</p>
        <p className="text-white/70 text-xs mt-0.5">{t('weeklyLine')}</p>
      </button>
      <p className="text-emerald-200 text-sm font-bold">{t('totalStars', { n: totalStars(all) })}</p>
      {LINES.map((l) => {
        const open = lineOpen(all, l.n);
        const next = nextInLine(all, l.n);
        const first = (l.n - 1) * LINE_SIZE + 1;
        const from = Math.max(first, next - 7);
        const nums = Array.from({ length: 10 }, (_, i) => from + i).filter((n) => n <= stationsAvailable() && n < first + LINE_SIZE);
        return (
          <div key={l.n} className="rounded-2xl border border-white/10 p-3" style={{ background: `linear-gradient(135deg, ${l.stripe}33, transparent)` }}>
            <div className="flex items-center gap-2">
              <p className="text-white font-black text-sm flex-1">{t('line', { n: l.n })} · {l.name}</p>
              {!open && <Lock className="w-4 h-4 text-white/50" />}
            </div>
            <p className="text-white/55 text-xs">{t(`lt_${l.n}`)}</p>
            {!open ? <p className="text-white/50 text-xs mt-1">{t('locked', { n: UNLOCK_AFTER })}</p> : (
              <div className="mt-2 grid grid-cols-5 gap-2">
                {nums.map((n) => {
                  const ok = levelOpen(all, n), s = starsAt(all, n);
                  return (
                    <button key={n} disabled={!ok} onClick={() => onPlay(n)} className={`aspect-square rounded-xl flex flex-col items-center justify-center text-sm font-black ${n === next ? 'bg-emerald-300 text-black' : ok ? 'bg-white/10 text-white' : 'bg-white/5 text-white/30'}`}>
                      {n.toLocaleString('en-IN')}
                      <span className="text-[9px] leading-none">{s ? '⭐'.repeat(s) : ''}</span>
                    </button>
                  );
                })}
                {!nums.length && <p className="col-span-5 text-white/50 text-xs">{t('noStation')}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- the screen

export default function LocalTrainScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<TrainProgress>(cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'group' ? levelParam : undefined;
  const playing = special ? 1 : Number(levelParam) || 0;
  const beat = readBeat(params.get('beat'));
  const [invite, setInvite] = useState<{ g: Group | null } | null>(() => (params.get('group') ? { g: readGroup(params.get('group')) } : null));
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = useTrainT();
  const [gear, setGear] = useState<Gear>(loadGear);
  const [gearOpen, setGearOpen] = useState(false);
  return (
    <div className="h-[100dvh] bg-[#111113] flex flex-col overflow-hidden">
      {gearOpen && <GearSheet gear={gear} done={stationsDone(all)} onChange={setGear} onClose={() => setGearOpen(false)} />}
      {playing > 0 ? (
        <StationView key={levelParam ?? playing} levelNo={playing} special={special} beat={beat} all={all} gear={gear} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">🚆 {t('title')}</h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setGearOpen(true)} aria-label={t('gearTitle')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5 text-white" /></button>
            <button onClick={() => navigate('/games/leaderboard')} aria-label={t('leaderboard')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
          </div>
          {invite && (
            <div className="mx-4 mb-3 max-w-xl sm:mx-auto rounded-2xl bg-sky-300/10 border border-sky-300/30 p-4 text-center">
              {invite.g ? (
                <>
                  <p className="text-white font-black">👥 {t('groupFrom')}</p>
                  <p className="text-white/70 text-xs mt-1">{t('groupFromLine', { n: invite.g.entries.length, s: (invite.g.entries[0]?.score ?? 0).toLocaleString('en-IN') })}</p>
                  <button onClick={() => { saveGroup(invite.g); setInvite(null); nav.openLevel({ level: 'group' }); }} className="mt-3 px-6 py-2.5 rounded-xl bg-sky-300 text-black font-black text-sm">{t('groupStart')}</button>
                </>
              ) : <p className="text-white/70 text-sm">{t('groupBad')}</p>}
            </div>
          )}
          <StationMap all={all} onPlay={play} onDaily={() => nav.openLevel({ level: 'daily' })} onWeekly={() => nav.openLevel({ level: 'weekly' })} />
        </>
      )}
    </div>
  );
}
