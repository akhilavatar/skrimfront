/**
 * Shaadi Plate Stack — pile a wedding buffet plate as high as you dare, then
 * carry it to your table. Built-in game at /games/plate-stack.
 *
 * The rules are in lib/plate/sim.ts and step 60 times a second; every tap
 * and tilt is recorded with its frame, so the same plate can be replayed
 * (the server checks the daily plate this way from round 3).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Lock, Settings, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import GearSheet from '../components/plate/GearSheet';
import { loadGear, outfitOf, qualityOf, withGear, type Gear } from '../lib/plate/gear';
import { useGameNav } from '../lib/gameNav';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { usePlateT } from '../lib/plate/i18n';
import type { DishKind } from '../lib/plate/dishes';
import { getPlate, platesAvailable, WEDDING_SIZE, WEDDINGS_MADE } from '../lib/plate/levels';
import { dailyPlate, encode, plateDay, plateWeek, weeklyPlate } from '../lib/plate/daily';
import { addEntry, beatLink, groupLink, groupPlate, loadGroup, loadMyName, readBeat, readGroup, saveGroup, saveMyName, type Group, type PlateRef } from '../lib/plate/share';
import { SharePlate } from '../components/plate/SharePlate';
import { dishOf } from '../lib/plate/dishes';
import { unlockAfter, type Unlock } from '../lib/plate/unlocks';
import { fetchDailyToday, sendDaily, type DailyResult, type DailyToday } from '../lib/replayDailyApi';
import { cachedAll, levelOpen, loadAll, nextInWedding, platesDone, saveLevel, starsAt, totalStars, UNLOCK_AFTER, weddingOpen, type PlateProgress } from '../lib/plate/progress';
import { WEDDINGS, weddingLook } from '../lib/plate/weddings';
import { DT, goalProgress, initState, inReach, justMadeIt, maxLean, result as resultOf, step, towerHeight, type Input, type PlateDef, type PlateState, type Result } from '../lib/plate/sim';
import type { Renderer } from '../lib/plate/render3d';
import { loadSound, PlateSound, saveSound } from '../lib/plate/sound';
import { SlowMo } from '../lib/soft/spring';

const HELP_KEY = 'plate_help_seen_v1';

function goalText(t: (k: string, v?: Record<string, string | number>) => string, p: PlateDef): string {
  const g = p.goal;
  const names = (ks: DishKind[]) => ks.map((k) => t(`dish_${k}`)).join(', ');
  switch (g.kind) {
    case 'count': return t('goal_count', { n: g.n });
    case 'height': return t('goal_height', { n: g.cm });
    case 'set': return t('goal_set', { d: names(g.dishes) });
    case 'sweets': return t('goal_sweets', { n: g.n });
    case 'exact': return t('goal_exact', { d: Object.entries(g.order).map(([k, n]) => `${n} ${t(`dish_${k}`)}`).join(', ') });
  }
}

// ---------------------------------------------------------------- one plate

type Special = 'daily' | 'weekly' | 'group';

function PlateView({ levelNo, special, beat, all, gear, onSaved, onMap, onNext }: { levelNo: number; special?: Special; beat: number | null; all: PlateProgress; gear: Gear; onSaved: () => void; onMap: () => void; onNext: () => void }) {
  const navigate = useNavigate();
  const daily = special === 'daily';
  const [group, setGroup] = useState<Group | null>(() => (special === 'group' ? loadGroup() : null));
  // a "Can you carry this plate?" link to a plate you haven't reached yet plays as a friend challenge: no coins, nothing saved
  const friend = !special && !levelOpen(all, levelNo);
  const { t } = usePlateT();
  const [day] = useState(() => plateDay(Date.now()));
  // your plate and the veg switch apply here (the daily plate keeps the steel plate)
  const [week] = useState(() => plateWeek(Date.now()));
  const [plate] = useState(() => {
    const p = daily ? dailyPlate(day, WEDDINGS_MADE) : special === 'weekly' ? weeklyPlate(week, WEDDINGS_MADE) : special === 'group' ? (group ? groupPlate(group.ref) : null) : levelNo <= platesAvailable() ? getPlate(levelNo) : null;
    return p ? withGear(p, gear, platesDone(all), !!special) : null;
  });
  const [shareOpen, setShareOpen] = useState(false);
  const [myName, setMyName] = useState(loadMyName);
  const ref: PlateRef = daily ? { kind: 'daily', key: day } : special === 'weekly' ? { kind: 'weekly', key: week } : special === 'group' && group ? group.ref : { kind: 'level', n: levelNo };
  const [unlock, setUnlock] = useState<Unlock>(null);
  const [dailyRes, setDailyRes] = useState<DailyResult | null>(null);
  const [dailyErr, setDailyErr] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const stRef = useRef<PlateState | null>(plate ? initState(plate) : null);
  const queue = useRef<Input[]>([]);
  const record = useRef<Input[]>([]);
  const drag = useRef<{ x: number } | null>(null);
  const keys = useRef({ left: false, right: false });
  const lastTilt = useRef(0);
  const [, setTick] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'result'>('ready');
  const [res, setRes] = useState<Result | null>(null);
  const [help, setHelp] = useState(() => { try { return !localStorage.getItem(HELP_KEY); } catch { return true; } });
  const scorePlay = useGameScoreSession(special === 'weekly' ? 'plate_weekly' : 'plate_play');
  const [soundOn, setSoundOn] = useState(loadSound);
  const soundRef = useRef<PlateSound | null>(null);
  const sound = () => { if (!soundRef.current) soundRef.current = new PlateSound(soundOn); return soundRef.current; };
  useEffect(() => () => soundRef.current?.dispose(), []);
  const slow = useRef(new SlowMo());
  const [banner, setBanner] = useState<string | null>(null);

  // the 3D picture, downloaded when the plate opens
  useEffect(() => {
    if (!plate || !canvasRef.current) return;
    let alive = true;
    void import('../lib/plate/render3d').then((m) => {
      if (!alive || !canvasRef.current) return;
      rendererRef.current = m.create3D(canvasRef.current, plate, { quality: qualityOf(gear), outfit: outfitOf(gear.outfit) });
      if (stRef.current) rendererRef.current.render(stRef.current, 0);
    });
    return () => { alive = false; rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [plate]);

  const finish = useCallback(() => {
    if (!plate || !stRef.current) return;
    const r = resultOf(plate, stRef.current);
    setRes(r);
    setPhase('result');
    sound().table(r.stars);
    if (daily) {
      // the daily plate: the server replays the recorded taps and writes the score itself
      setDailyRes(null); setDailyErr(null);
      sendDaily('plate', day, encode(record.current)).then(setDailyRes).catch((e: Error) => setDailyErr(e.message));
      return;
    }
    // group and friend challenges pay no coins and save nothing on the server
    if (special === 'group' || friend) {
      if (special === 'group' && group && r.won) { const g = addEntry(group, { name: loadMyName() || 'Me', score: r.score, height: r.height }); setGroup(g); saveGroup(g); }
      return;
    }
    if (special === 'weekly') { void scorePlay.submitFinalScore(r.won ? r.score : 0); return; }
    void scorePlay.submitFinalScore(r.score, { level: levelNo, won: r.won });
    if (r.won) {
      if (!starsAt(all, levelNo)) setUnlock(unlockAfter(levelNo));
      void saveLevel(levelNo, r.stars as 1 | 2 | 3, r.score).then(onSaved).catch(() => {});
    }
  }, [plate, levelNo, scorePlay, onSaved, daily, day, all, special, friend, group]);

  const push = (inp: { a: 'd' } | { a: 't'; v: number }) => {
    const st = stRef.current; if (!st) return;
    queue.current.push({ ...inp, f: st.f } as Input);
  };
  const setTilt = (v: number) => {
    const q = Math.max(-1, Math.min(1, Math.round(v * 20) / 20));
    if (q === lastTilt.current) return;
    lastTilt.current = q;
    push({ a: 't', v: q });
  };

  // the game loop: fixed 1/60 s steps, whatever the phone's frame rate
  useEffect(() => {
    if (phase !== 'playing' || !plate) return;
    // on a light setting the picture is drawn at 30 frames a second (the rules still step 60 times)
    const light = qualityOf(gear) === 'low';
    let raf = 0, last = performance.now(), acc = 0, t0 = last, seen = stRef.current!.log.length, endAt = 0, wob = 0, frame = 0;
    const loop = (now: number) => {
      const secs = (now - t0) / 1000;
      acc += Math.min(0.25, (now - last) / 1000) * slow.current.rate(secs); last = now;
      const st = stRef.current!;
      if (keys.current.left !== keys.current.right) setTilt(keys.current.left ? -0.6 : 0.6);
      while (acc >= DT && !st.done) {
        const here = queue.current.filter((i) => i.f <= st.f).map((i) => ({ ...i, f: st.f }));
        queue.current = queue.current.filter((i) => i.f > st.f);
        record.current.push(...here);
        step(plate, st, here);
        acc -= DT;
      }
      // sounds and slow motion for what just happened
      for (; seen < st.log.length; seen++) {
        const e = st.log[seen], snd = sound();
        if (e.what === 'land' && e.dish !== undefined) snd.land(plate.dishes[e.dish].kind);
        else if (e.what === 'crack') snd.crack();
        else if (e.what === 'spill' || e.what === 'roll') {
          const big = towerHeight(st) > 12 || st.phase === 'walk';
          snd.spill(big);
          if (big && !slow.current.active(secs)) slow.current.start(secs, 1.1, 0.3);
        } else if (e.what === 'miss') snd.miss();
        else if (e.what === 'bump') snd.bump();
      }
      const frac = Math.abs(st.lean) / Math.max(0.01, maxLean(st));
      if (frac > 0.6 && secs - wob > 0.35) { sound().wobble(frac); wob = secs; }
      if (!light || (frame++ & 1) === 0 || st.done) { rendererRef.current?.render(st, secs); setTick((x) => (x + 1) % 1_000_000); }
      if (st.done) {
        // "just made it": the tower nearly fell in the last second — a slow, happy moment before the result
        if (!endAt) {
          endAt = secs;
          if (justMadeIt(st)) { setBanner('justMadeIt'); sound().justMadeIt(); }
        }
        if (secs - endAt < (justMadeIt(st) ? 1.4 : 0.5)) { raf = requestAnimationFrame(loop); return; }
        setBanner(null);
        finish(); return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, plate, finish]);

  // keys on a computer: Space drops, arrows balance
  useEffect(() => {
    if (phase !== 'playing') return;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); push({ a: 'd' }); }
      if (e.code === 'ArrowLeft') keys.current.left = true;
      if (e.code === 'ArrowRight') keys.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft') keys.current.left = false;
      if (e.code === 'ArrowRight') keys.current.right = false;
      if (!keys.current.left && !keys.current.right) setTilt(0);
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    if (!plate) return;
    stRef.current = initState(plate);
    queue.current = []; record.current = []; lastTilt.current = 0;
    setRes(null); setUnlock(null);
    if (!daily && special !== 'group' && !friend) scorePlay.beginSession();
    setPhase('playing');
  };

  if (!plate) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-white/70">
        <p>{t('noPlate')}</p>
        <button onClick={onMap} className="px-5 py-2 rounded-xl bg-white/10 text-white font-bold">{t('map')}</button>
      </div>
    );
  }

  const st = stRef.current!;
  const title = daily ? t('dailyTitle') : special === 'weekly' ? t('weeklyTitle') : special === 'group' ? t('groupTitle') : t('plate', { n: levelNo });
  const shareLink = group ? groupLink(group) : beatLink(daily ? 'daily' : special === 'weekly' ? 'weekly' : levelNo, res?.score ?? 0);
  const shareText = group ? t('groupText') : t('beatText', { n: (res?.score ?? 0).toLocaleString('en-IN') });
  const reach = phase === 'playing' && st.phase === 'buffet' && inReach(plate, st) >= 0;
  const leanPart = Math.min(1, Math.abs(st.lean) / Math.max(0.01, maxLean(st)));
  const look = weddingLook(plate.wedding);
  const onDown = (e: React.PointerEvent) => {
    if (phase !== 'playing') return;
    if (st.phase === 'buffet') push({ a: 'd' });
    drag.current = { x: e.clientX };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => { if (drag.current && phase === 'playing') setTilt((e.clientX - drag.current.x) / 110); };
  const onUp = () => { drag.current = null; if (phase === 'playing') setTilt(0); };

  return (
    <div className="relative flex-1 select-none touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      <div className="absolute top-0 inset-x-0 p-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] flex items-start gap-2 pointer-events-none">
        <button onClick={onMap} onPointerDown={(e) => e.stopPropagation()} aria-label={t('back')} className="pointer-events-auto w-10 h-10 rounded-full bg-black/40 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <div className="flex-1 rounded-2xl bg-black/45 px-3 py-2">
          <p className="text-white font-black text-sm">{title} · {st.phase === 'walk' || st.phase === 'done' ? t('phaseWalk') : t('phaseBuffet')}</p>
          <p className="text-white/80 text-xs">{goalText(t, plate)}</p>
          <div className="mt-1 h-1.5 rounded-full bg-white/15 overflow-hidden"><div className="h-full bg-amber-300" style={{ width: `${goalProgress(plate, st) * 100}%` }} /></div>
        </div>
      </div>
      {banner && <p className="absolute inset-x-0 top-1/3 text-center text-amber-200 font-black text-3xl drop-shadow-lg animate-bounce pointer-events-none">{t(banner)}</p>}
      <button onClick={() => { const on = !soundOn; setSoundOn(on); saveSound(on); soundRef.current?.setOn(on); }} onPointerDown={(e) => e.stopPropagation()} aria-label={t('sound')} className="absolute right-3 top-[calc(env(safe-area-inset-top)+4.75rem)] w-10 h-10 rounded-full bg-black/40 flex items-center justify-center">
        {soundOn ? <Volume2 className="w-5 h-5 text-white" /> : <VolumeX className="w-5 h-5 text-white/60" />}
      </button>
      {phase === 'playing' && (
        <>
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] w-48 h-2 rounded-full bg-black/40 overflow-hidden pointer-events-none" aria-hidden>
            <div className="absolute top-0 bottom-0 w-1/2 left-1/2 origin-left" style={{ transform: `scaleX(${st.lean >= 0 ? leanPart : 0})`, background: leanPart > 0.7 ? '#ef4444' : '#fbbf24' }} />
            <div className="absolute top-0 bottom-0 w-1/2 right-1/2 origin-right" style={{ transform: `scaleX(${st.lean < 0 ? leanPart : 0})`, background: leanPart > 0.7 ? '#ef4444' : '#fbbf24' }} />
          </div>
          <p className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center text-white font-bold text-sm drop-shadow pointer-events-none">
            {st.phase === 'buffet' ? (reach ? `👇 ${t('drop')}!` : t('tapDrop')) : st.phase === 'walk' ? t('walkHint') : ''}
          </p>
        </>
      )}
      {phase === 'ready' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 p-6" onPointerDown={(e) => e.stopPropagation()}>
          <div className="w-full max-w-sm rounded-3xl bg-[#1c1917] border border-white/10 p-5 text-center">
            <p className="text-white/60 text-xs">{look.hall}</p>
            <h2 className="text-white font-black text-xl mt-1">{title}</h2>
            {daily && <p className="text-white/60 text-xs mt-1">{t('dailyLine')}</p>}
            {special === 'weekly' && <p className="text-white/60 text-xs mt-1">{t('weeklyLine')}</p>}
            {special === 'group' && <p className="text-white/60 text-xs mt-1">{t('groupLine')}</p>}
            {friend && <p className="text-white/60 text-xs mt-1">{t('friendLine')}</p>}
            {beat !== null && <p className="text-amber-200 text-sm font-bold mt-2">🎯 {t('beatTarget', { n: beat.toLocaleString('en-IN') })}</p>}
            <p className="text-amber-200 text-sm mt-2">{goalText(t, plate)}</p>
            {plate.kind === 'challenge' && <p className="text-pink-300 text-xs mt-1">{t('challenge')}</p>}
            {plate.kind === 'boss' && <p className="text-pink-300 text-xs mt-1">{t('boss')}</p>}
            {plate.kind === 'finale' && <p className="text-pink-300 text-xs mt-1">{t('finale')}</p>}
            {help && (
              <div className="mt-4 text-left text-white/75 text-xs space-y-1.5">
                <p className="font-bold text-white">{t('helpTitle')}</p>
                <p>1. {t('help1')}</p><p>2. {t('help2')}</p><p>3. {t('help3')}</p>
                <p className="text-white/50">{t('keysHint')}</p>
              </div>
            )}
            <button onClick={() => { if (help) { try { localStorage.setItem(HELP_KEY, '1'); } catch { /* ignore */ } setHelp(false); } start(); }} className="mt-5 w-full py-3 rounded-2xl bg-amber-300 text-black font-black">{help ? t('helpOk') : t('play', { n: levelNo })}</button>
          </div>
        </div>
      )}
      {phase === 'result' && res && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-6" onPointerDown={(e) => e.stopPropagation()}>
          <div className="w-full max-w-sm rounded-3xl bg-[#1c1917] border border-white/10 p-5 text-center">
            <h2 className="text-white font-black text-xl">{res.won ? t('won') : t('lost')}</h2>
            {!res.won && st.done && <p className="text-white/60 text-xs mt-1">{t('lostGoal')}</p>}
            <div className="flex justify-center gap-1 mt-3">{[1, 2, 3].map((i) => <Star key={i} className={`w-8 h-8 ${i <= res.stars ? 'text-amber-300 fill-amber-300' : 'text-white/20'}`} />)}</div>
            <p className="text-white/80 text-sm mt-3">{t('onPlate', { n: res.onPlate })} · {t('height', { n: res.height })}</p>
            <p className="text-white/55 text-xs mt-1">{t('spilled', { n: res.spilled })} · {t('missed', { n: res.missed })}</p>
            <p className="text-white font-black mt-2">{t('score', { n: res.score.toLocaleString('en-IN') })}</p>
            {daily && !dailyRes && !dailyErr && <p className="text-white/50 text-xs mt-1">{t('dailyChecking')}</p>}
            {daily && dailyRes && <p className="text-white/80 text-xs mt-1">{dailyRes.won ? t('dailyChecked', { r: dailyRes.rank ?? '–', n: dailyRes.players }) : t('dailyNotWon')}</p>}
            {daily && dailyRes?.coinsAwarded ? <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: dailyRes.coinsAwarded })}</p> : null}
            {daily && dailyErr && <p className="text-red-300 text-xs mt-1">{dailyErr === 'offline' ? t('dailyOffline') : dailyErr === 'signin' ? t('dailySignin') : dailyErr}</p>}
            {beat !== null && res.won && <p className="text-amber-200 text-sm font-bold mt-1">{res.score > beat ? t('beatWon') : t('beatLost', { n: beat.toLocaleString('en-IN') })}</p>}
            {special === 'group' && group && (
              <div className="mt-3 text-left rounded-xl bg-white/5 p-2">
                <p className="text-white text-xs font-bold mb-1">👥 {t('groupBoard')}</p>
                {group.entries.map((e, i) => <p key={e.name} className="text-white/80 text-xs">{i + 1}. {e.name} · {e.score.toLocaleString('en-IN')} · {t('height', { n: e.height })}</p>)}
              </div>
            )}
            {unlock && <p className="mt-3 rounded-xl bg-amber-300/15 text-amber-100 text-xs p-2">🎁 {unlock.kind === 'dish' ? t('newDish', { d: t(`dish_${unlock.dish}`) }) : t('newHall', { w: t(`who_${unlock.who}`) })}</p>}
            {scorePlay.saveState === 'saving' && <p className="text-white/50 text-xs mt-1">{t('saving')}</p>}
            {scorePlay.coinsAwarded ? <p className="text-amber-300 text-sm font-bold mt-1">{t('coins', { n: scorePlay.coinsAwarded })}</p> : null}
            {scorePlay.saveState === 'failed' && <p className="text-red-300 text-xs mt-1">{scorePlay.saveMessage ?? t('saveFailed')}</p>}
            {special === 'group' && (
              <input value={myName} onChange={(e) => { setMyName(e.target.value); saveMyName(e.target.value); }} placeholder={t('yourName')} maxLength={12} className="mt-3 w-full rounded-xl bg-white/10 px-3 py-2 text-white text-sm" />
            )}
            <button onClick={() => setShareOpen(true)} className="mt-3 w-full py-2.5 rounded-2xl bg-white/10 text-white text-sm font-bold">📤 {special === 'group' ? t('sendBoard') : t('share')}</button>
            {!special && !friend && res.won && (
              <button onClick={() => { const g = addEntry({ ref, entries: [] }, { name: myName || loadMyName() || 'Me', score: res.score, height: res.height }); setGroup(g); saveGroup(g); setShareOpen(true); }} className="mt-2 w-full py-2.5 rounded-2xl bg-white/5 text-white/80 text-sm font-bold">👥 {t('startGroup')}</button>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={start} className="py-3 rounded-2xl bg-white/10 text-white font-bold">{t('again')}</button>
              {!special && !friend && res.won && levelNo < platesAvailable() ? <button onClick={onNext} className="py-3 rounded-2xl bg-amber-300 text-black font-black">{t('next')}</button>
                : <button onClick={onMap} className="py-3 rounded-2xl bg-amber-300 text-black font-black">{t('map')}</button>}
            </div>
          </div>
        </div>
      )}
      {res && (
        <SharePlate open={shareOpen} onClose={() => setShareOpen(false)} onOpenVibes={() => navigate('/vibes?create=1')}
          id={daily ? `d${day}` : special === 'weekly' ? `w${week}` : String(levelNo)} title={title}
          line={t('cardLine', { n: res.onPlate, h: res.height })} sub={t(`wed_${plate.wedding}`)} stars={res.stars} score={res.score}
          tower={st.stack.map((it) => dishOf(it.kind).c[0])} link={shareLink} linkText={shareText}
          run={{ plate, inputs: record.current, collapsed: res.spilled > 0 }} look={outfitOf(gear.outfit)} />
      )}
      {/* keeps the level map's numbers in step after a save */}
      <span hidden>{all.length}</span>
    </div>
  );
}

// ---------------------------------------------------------------- the map

function PlateMap({ all, onPlay, onDaily, onWeekly }: { all: PlateProgress; onPlay: (n: number) => void; onDaily: () => void; onWeekly: () => void }) {
  const { t } = usePlateT();
  const [today, setToday] = useState<DailyToday | null>(null);
  useEffect(() => { fetchDailyToday('plate').then(setToday).catch(() => {}); }, []);
  return (
    <div className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] max-w-xl mx-auto w-full space-y-4">
      <button onClick={onDaily} className="w-full text-left rounded-2xl bg-gradient-to-r from-rose-500/40 to-amber-400/30 border border-amber-200/30 p-4">
        <p className="text-white font-black">🍽️ {t('dailyTitle')}</p>
        <p className="text-white/70 text-xs mt-0.5">{today?.mine ? t('dailyBest', { s: today.mine.score.toLocaleString('en-IN'), r: today.rank ?? '–', n: today.players }) : t('dailyLine')}</p>
      </button>
      <button onClick={onWeekly} className="w-full text-left rounded-2xl bg-gradient-to-r from-violet-500/40 to-pink-400/30 border border-pink-200/30 p-4">
        <p className="text-white font-black">🏆 {t('weeklyTitle')}</p>
        <p className="text-white/70 text-xs mt-0.5">{t('weeklyLine')}</p>
      </button>
      <p className="text-amber-200 text-sm font-bold">{t('totalStars', { n: totalStars(all) })}</p>
      {WEDDINGS.map((w) => {
        const open = weddingOpen(all, w.n);
        const next = nextInWedding(all, w.n);
        const first = (w.n - 1) * WEDDING_SIZE + 1;
        // the plates around your next one (the total is never shown)
        const from = Math.max(first, next - 7);
        const nums = Array.from({ length: 10 }, (_, i) => from + i).filter((n) => n <= platesAvailable() && n < first + WEDDING_SIZE);
        return (
          <div key={w.n} className="rounded-2xl border border-white/10 p-3" style={{ background: `linear-gradient(135deg, ${w.cloth}33, transparent)` }}>
            <div className="flex items-center gap-2">
              <p className="text-white font-black text-sm flex-1">{t('wedding', { n: w.n })} · {t(`wed_${w.n}`)}</p>
              {!open && <Lock className="w-4 h-4 text-white/50" />}
            </div>
            {!open ? <p className="text-white/50 text-xs mt-1">{t('locked', { n: UNLOCK_AFTER })}</p> : (
              <div className="mt-2 grid grid-cols-5 gap-2">
                {nums.map((n) => {
                  const ok = levelOpen(all, n), s = starsAt(all, n);
                  return (
                    <button key={n} disabled={!ok} onClick={() => onPlay(n)} className={`aspect-square rounded-xl flex flex-col items-center justify-center text-sm font-black ${n === next ? 'bg-amber-300 text-black' : ok ? 'bg-white/10 text-white' : 'bg-white/5 text-white/30'}`}>
                      {n.toLocaleString('en-IN')}
                      <span className="text-[9px] leading-none">{s ? '⭐'.repeat(s) : ''}</span>
                    </button>
                  );
                })}
                {!nums.length && <p className="col-span-5 text-white/50 text-xs">{t('noPlate')}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- the screen

export default function PlateStackScreen() {
  const [params] = useSearchParams();
  const nav = useGameNav();
  const navigate = useNavigate();
  const [all, setAll] = useState<PlateProgress>(cachedAll);
  const levelParam = params.get('level');
  const special: Special | undefined = levelParam === 'daily' || levelParam === 'weekly' || levelParam === 'group' ? levelParam : undefined;
  const playing = special ? 1 : Number(levelParam) || 0;
  const beat = readBeat(params.get('beat'));
  // a group challenge link from a chat: play the same plate and add your score to its board
  const [invite, setInvite] = useState<{ g: Group | null } | null>(() => (params.get('group') ? { g: readGroup(params.get('group')) } : null));
  const reload = useCallback(() => { loadAll().then(setAll); }, []);
  useEffect(() => { reload(); }, [reload]);
  const play = (n: number) => nav.openLevel({ level: String(n) });
  const { t } = usePlateT();
  const [gear, setGear] = useState<Gear>(loadGear);
  const [gearOpen, setGearOpen] = useState(false);
  return (
    <div className="h-[100dvh] bg-[#1c1310] flex flex-col overflow-hidden">
      {gearOpen && <GearSheet gear={gear} done={platesDone(all)} onChange={setGear} onClose={() => setGearOpen(false)} />}
      {playing > 0 ? (
        <PlateView key={levelParam ?? playing} levelNo={playing} special={special} beat={beat} all={all} gear={gear} onSaved={reload} onMap={() => nav.toMap()} onNext={() => play(playing + 1)} />
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 max-w-xl mx-auto w-full">
            <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
            <div className="flex-1 min-w-0">
              <h1 className="text-white font-black text-lg leading-tight">🍛 {t('title')}</h1>
              <p className="text-white/55 text-xs">{t('tagline')}</p>
            </div>
            <button onClick={() => setGearOpen(true)} aria-label={t('gearTitle')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5 text-white" /></button>
            <button onClick={() => navigate('/games/leaderboard')} aria-label={t('leaderboard')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Trophy className="w-4 h-4 text-white" /></button>
          </div>
          {invite && (
            <div className="mx-4 mb-3 max-w-xl sm:mx-auto rounded-2xl bg-pink-300/10 border border-pink-300/30 p-4 text-center">
              {invite.g ? (
                <>
                  <p className="text-white font-black">👥 {t('groupFrom')}</p>
                  <p className="text-white/70 text-xs mt-1">{t('groupFromLine', { n: invite.g.entries.length, s: (invite.g.entries[0]?.score ?? 0).toLocaleString('en-IN') })}</p>
                  <button onClick={() => { saveGroup(invite.g); setInvite(null); nav.openLevel({ level: 'group' }); }} className="mt-3 px-6 py-2.5 rounded-xl bg-pink-300 text-black font-black text-sm">{t('groupStart')}</button>
                </>
              ) : <p className="text-white/70 text-sm">{t('groupBad')}</p>}
            </div>
          )}
          <PlateMap all={all} onPlay={play} onDaily={() => nav.openLevel({ level: 'daily' })} onWeekly={() => nav.openLevel({ level: 'weekly' })} />
        </>
      )}
    </div>
  );
}
