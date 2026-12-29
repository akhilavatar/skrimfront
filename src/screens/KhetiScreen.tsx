/**
 * Kheti Duniya — a farming world where you keep learning. A small Indian
 * village you walk around in, with your own plot of land. There are no levels,
 * no scores and no race: the people of the village teach you farming as you go.
 *
 * Walking: tap a place (or any tile) to walk there; on a computer the arrow
 * keys (or WASD) take one step, Enter goes into the place you stand at, + and -
 * zoom. The picture is 2.5D with Three.js (lib/kheti/render3d.ts, downloaded
 * only when used), or plain 2D where WebGL doesn't work or "Simple" is picked.
 *
 * The world is saved on this phone and on the server (lib/kheti/save.ts).
 *
 * Farming by hand (round 2): stand at your plot, pick a job (prepare, sow,
 * water, weed, harvest) and tap the beds. Crops grow with real time (a world
 * day is 4 hours, lib/kheti/farm.ts); when you come back the farm catches up
 * for at most 3 days, and nothing dies while you are away. Tap a bed with no
 * job picked to see how it is doing. Your home keeps the harvest and seeds.
 * Keys at the plot: 1 to 5 pick a job, Escape drops it.
 *
 * The real Indian calendar (round 3): the world follows today's date in India
 * (Kharif, Rabi, Zaid; lib/kheti/calendar.ts). Rain and heat come from your
 * home region's usual pattern and water or dry the beds. The well's board
 * shows what to sow now and the weather. A crop sown out of season grows
 * slower and weaker.
 *
 * Teachers and the Pathshala (round 4): Dadi, Officer Asha from the Krishi
 * Vigyan Kendra, Kamala the seed keeper, Dr Iqbal the vet, Bhola the
 * beekeeper and Lakshmi the trader stand by their places and teach one
 * lesson at a time (lib/kheti/teachers.ts). A lesson also opens the first time
 * you do something new on your plot. Each lesson has a 3-question check:
 * passing it the first time gives 2 seed packets and a few coins (kheti_learn,
 * with a daily limit). Lessons are drafts until an agriculture expert checks
 * them; the live site shows only checked ones (GET /games/kheti/lessons).
 * The Pathshala hall lists every lesson you have met, to read again.
 *
 * Kheti Diary (round 5, the 📔 button): your learning streak (days in a row
 * with something learned), the 10 learning paths, a diary of what you
 * learned, tried and harvested, and your own notes (lib/kheti/diary.ts).
 *
 * Try-it plots (round 6): run up to 3 side-by-side tests (mulch or bare,
 * drip or flood, crops together or alone, treated seed or not) on the 6
 * try-it beds; each runs 12 world days with the same weather as your plot and
 * ends with a comparison and what research says (lib/kheti/trials.ts).
 *
 * Soil, water, pests and animals (round 7): more jobs at the plot (mulch,
 * compost, jeevamrut, neem spray, mud bunds, drip lines); the compost pit, the
 * jeevamrut drum at the cowshed, the cow, goats, hens and bees, bird perches,
 * the farm pond (watering takes from it first, then the well's buckets), the
 * seed keeper's beejamrut, neem spray at home, and the mandi where Lakshmi buys
 * your harvest for play money (lib/kheti/care.ts). Soil life rises with mulch
 * and feeds plants; pests come to weak plants and leave with neem, hens,
 * perches and a marigold border. Nothing is killed.
 *
 * Trips (rounds 8 and 9): the bus stand takes you to a farm in another region
 * (lib/kheti/trips.ts). The village takes that region's colours, its crops
 * grow on the plot, and its farmer stands by the plot to teach two lessons
 * about farming there, its old water system and its harvest festival. The
 * first visit gives seed of two of its crops. You can make a region you have
 * visited your home: its rain and crops then shape your village. Your own
 * farm keeps growing while you travel; take the bus home to work it.
 *
 * Every week (round 10): the Pathshala hall pins three lessons for the season
 * each India week, with 3 seed packets for passing all three checks; "Ask the
 * village" searches the lessons; harvest festivals (Lohri, Sankranti and
 * Pongal, Baisakhi, Bihu, Harela, Onam, Nuakhai, Puttari) show as village
 * events in their window with festival seed once a year (lib/kheti/weekly.ts).
 *
 * Friends (round 11, the 👥 button): visit the farms of friends who follow you
 * back (only their plot and a few counts; never their notes), leave them 2
 * seed packets or help water, once a day each; gifts left for you are
 * collected when you open your world. Share a picture of your farm in a chat,
 * on Vibes or anywhere, and take the pot challenge. "Friends may visit my
 * farm" in Settings turns visits off (lib/kheti/friendsApi.ts).
 *
 * Story and sound (round 12): the first time, Dadi tells in six short scenes
 * how the plot became yours; on later days she greets you with a saying
 * (lib/kheti/story.ts). Music, birds, rain and job sounds are made in code
 * (lib/kheti/sound.ts) with a switch each in Settings. Cheap phones: Automatic
 * picks the simple 2D picture on phones with 2 cores or 2 GB or less, and
 * "Save battery" draws at most 30 pictures a second. Nothing draws or plays
 * while the page is hidden.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, Minus, Plus, Settings, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGameNav } from '../lib/gameNav';
import { useKhetiT } from '../lib/kheti/i18n';
import { findPath, PLOT, plotIndex, spotCentre, spotNear, walkable, type Spot, type SpotId } from '../lib/kheti/map';
import { applyTool, catchUp, untilNextDay, type Result, type Tool } from '../lib/kheti/farm';
import { bedLook, daylight } from '../lib/kheti/look';
import { indiaDate, inSeason, SEASON_EMOJI, seasonNow, weatherAt, weatherEmoji } from '../lib/kheti/calendar';
import { WORLD_DAY_MS } from '../lib/kheti/farm';
import { WellBoard, wxWord } from '../components/kheti/WellBoard';
import { CHECK_POINTS, CHECK_SEEDS, currentGate, LESSON_FOR_ACTION, LESSON_FOR_CROP, LESSONS, lessonOf, mayShow, type LessonGate } from '../lib/kheti/lessons';
import { loadGate } from '../lib/kheti/lessonsApi';
import { nextLesson, TEACHERS, teacherNear, teacherOf, teacherOfLesson, type Teacher, type TeacherId } from '../lib/kheti/teachers';
import { LessonView } from '../components/kheti/LessonSheet';
import { useGameScoreSession } from '../hooks/useGameScoreSession';
import { sowNow } from '../lib/kheti/calendar';
import { addEntry, learnedToday } from '../lib/kheti/diary';
import { DiarySheet } from '../components/kheti/DiarySheet';
import { startTrial, stepTrial, trialDone } from '../lib/kheti/trials';
import { TrialsSheet } from '../components/kheti/TrialsSheet';
import { CareSheet, NeemMaker } from '../components/kheti/CareSheets';
import type { Farm } from '../lib/kheti/farm';
import { HOST_AT, demoBeds, tripOf, tripOfLesson } from '../lib/kheti/trips';
import { BusSheet, HostSheet } from '../components/kheti/TripSheets';
import { festivalKey, festivalsNow, WEEK_SEEDS, weekKey, type Festival } from '../lib/kheti/weekly';
import { AskVillage, FestivalCard, WeekBoard } from '../components/kheti/WeekBoard';
import { FriendsSheet } from '../components/kheti/FriendsSheet';
import { claimGifts, giveGift, type FarmView } from '../lib/kheti/friendsApi';
import { regionTheme } from '../lib/kheti/regions';
import { cropOf } from '../lib/kheti/crops';
import type { Palette } from '../lib/kheti/view';
import { newWorld, type WorldState } from '../lib/kheti/state';
import { loadWorld, localWorld, saveWorld } from '../lib/kheti/save';
import { EMPTY_BED, hasWebGL, VILLAGE, type Renderer, type View } from '../lib/kheti/view';
import { create2D } from '../lib/kheti/render2d';
import { Btn, Sheet } from '../components/kheti/Sheet';
import { BedCard, FarmBar, SeedPicker, StoreList, TOOLS } from '../components/kheti/FarmBar';
import { CROPS } from '../lib/kheti/crops';
import { KhetiSound, loadSound, saveSound, TOOL_EFFECT, type SoundSettings } from '../lib/kheti/sound';
import { STORY, sayingFor } from '../lib/kheti/story';
import { indiaHour } from '../lib/kheti/look';
import { indiaDateKey } from '../lib/kheti/calendar';

type Quality = 'auto' | 'low' | 'high';
const QKEY = 'kheti_quality';
const loadQuality = (): Quality => { try { const q = localStorage.getItem(QKEY); return q === 'low' || q === 'high' ? q : 'auto'; } catch { return 'auto'; } };
/** phones with 2 cores or 2 GB or less get the simple picture on Automatic */
export const weakDevice = (): boolean => {
  const n: any = typeof navigator !== 'undefined' ? navigator : {};
  return (typeof n.hardwareConcurrency === 'number' && n.hardwareConcurrency <= 2) || (typeof n.deviceMemory === 'number' && n.deviceMemory <= 2);
};
const SAVER_KEY = 'kheti_saver';
const SAY_KEY = 'kheti_saying_day';
const loadSaver = (): boolean => { try { return localStorage.getItem(SAVER_KEY) === '1'; } catch { return false; } };

const STEP_MS = 220;

/** standing on the plot, or right next to it */
const atPlot = (p: { x: number; y: number }) => p.x >= PLOT.x - 1 && p.x <= PLOT.x + PLOT.w && p.y >= PLOT.y - 1 && p.y <= PLOT.y + PLOT.h;
const fmtTime = (ms: number) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

export default function KhetiScreen() {
  const nav = useGameNav();
  const { t } = useKhetiT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const worldRef = useRef<WorldState>(localWorld() ?? newWorld());
  const [world, setWorld] = useState<WorldState>(worldRef.current);
  const [ready, setReady] = useState(false);
  const [quality, setQuality] = useState<Quality>(loadQuality);
  const [zoom, setZoom] = useState(6);
  const zoomRef = useRef(6);
  const [near, setNear] = useState<Spot | null>(null);
  const [open, setOpen] = useState<SpotId | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sound, setSound] = useState<SoundSettings>(loadSound);
  const soundRef = useRef<KhetiSound | null>(null);
  if (!soundRef.current) soundRef.current = new KhetiSound(sound);
  const [saver, setSaver] = useState(loadSaver);
  const saverRef = useRef(saver);
  saverRef.current = saver;
  const [scene, setScene] = useState(0);
  const [saying, setSaying] = useState<string | null>(null);
  const [label, setLabel] = useState<{ px: number; py: number } | null>(null);
  // walking: the tiles still to walk, and the float position between tiles
  const walkRef = useRef<{ x: number; y: number }[]>([]);
  const targetRef = useRef<{ x: number; y: number } | null>(null);
  const floatRef = useRef({ x: worldRef.current.pos.x, y: worldRef.current.pos.y });
  const stepStartRef = useRef(0);
  const openRef = useRef<SpotId | null>(null);
  openRef.current = open;
  const [tool, setTool] = useState<Tool | null>(null);
  const [crop, setCrop] = useState<string | null>(null);
  const [seedPick, setSeedPick] = useState(false);
  const [selected, setSelected] = useState(-1);
  const selectedRef = useRef(-1);
  selectedRef.current = selected;
  const [toast, setToast] = useState<string | null>(null);
  const [, setClock] = useState(0);
  const [gate, setGateState] = useState<LessonGate>(currentGate());
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [talk, setTalk] = useState<TeacherId | null>(null);
  const [nearTeacher, setNearTeacher] = useState<Teacher | null>(null);
  const learnScore = useGameScoreSession('kheti_learn');
  const lastPassedRef = useRef<string | null>(null);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [visit, setVisit] = useState<number | null>(null);
  const visitRef = useRef<number | null>(null);
  visitRef.current = visit;
  const [travel, setTravel] = useState<string | null>(null);
  const [hostOpen, setHostOpen] = useState(false);
  const [nearHost, setNearHost] = useState(false);
  const [fest, setFest] = useState<Festival | null>(null);
  const navigate = useNavigate();
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [guest, setGuest] = useState<FarmView | null>(null);
  const guestRef = useRef<FarmView | null>(null);
  guestRef.current = guest;
  const [giftPick, setGiftPick] = useState(false);

  /** Change the world, keep it, and redraw the parts of the screen that show it. */
  const update = useCallback((fn: (w: WorldState) => void, now = false) => {
    const w: WorldState = JSON.parse(JSON.stringify(worldRef.current));
    fn(w);
    worldRef.current = w;
    saveWorld(w, now);
    setWorld(w);
  }, []);

  // load the world (the server's copy may be newer than this phone's)
  useEffect(() => {
    let alive = true;
    void loadWorld().then((w) => {
      if (!alive) return;
      worldRef.current = w; setWorld(w);
      floatRef.current = { ...w.pos };
      setReady(true);
    });
    return () => { alive = false; };
  }, []);

  // the farm grows with real time: catch up now and every minute
  const grow = useCallback(() => {
    const now = Date.now();
    const f = worldRef.current.farm;
    if (untilNextDay(f, now) > 0) return 0;
    let days = 0;
    update((w) => {
      days = catchUp(w.farm, now, (_d, at) => weatherAt(at - WORLD_DAY_MS / 2, w.home), (wx) => { for (const tr of w.trials) if (tr) stepTrial(tr, wx); });
      for (const tr of w.trials) if (tr && trialDone(tr) && !tr.logged) { tr.logged = true; addEntry(w.diary, { at: now, kind: 'trial', ref: tr.id }); }
    });
    return days;
  }, [update]);
  useEffect(() => {
    if (!ready) return;
    const days = grow();
    if (days > 1) setToast(t('caughtUp', { n: days }));
    if (worldRef.current.farm.beds.some((b) => b.plant?.thirsty)) setTimeout(() => maybeLesson(LESSON_FOR_ACTION.thirsty), 1200);
    const id = setInterval(() => { grow(); setClock((c) => c + 1); }, 60_000);
    return () => clearInterval(id);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void loadGate().then(setGateState); }, []);

  // sound: starts on the first tap, follows time of day and rain, quiet while hidden
  useEffect(() => {
    const snd = soundRef.current!;
    const first = () => snd.start();
    window.addEventListener('pointerdown', first, { once: true });
    window.addEventListener('keydown', first, { once: true });
    const vis = () => snd.pause(document.hidden);
    document.addEventListener('visibilitychange', vis);
    const tick = () => snd.scene(indiaHour(), weatherAt(Date.now(), visitRef.current ?? worldRef.current.home).rain);
    tick();
    const id = setInterval(tick, 15000);
    return () => { window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); document.removeEventListener('visibilitychange', vis); clearInterval(id); snd.dispose(); };
  }, []);
  const pickSound = (s: SoundSettings) => { setSound(s); saveSound(s); soundRef.current?.setSettings(s); };
  const pickSaver = (on: boolean) => { setSaver(on); try { localStorage.setItem(SAVER_KEY, on ? '1' : '0'); } catch { /* ignore */ } };

  // Dadi's saying, once a day after the story
  useEffect(() => {
    if (!ready || !worldRef.current.welcomed) return;
    const day = indiaDateKey(Date.now());
    let seen = '';
    try { seen = localStorage.getItem(SAY_KEY) || ''; } catch { /* ignore */ }
    if (seen === day) return;
    try { localStorage.setItem(SAY_KEY, day); } catch { /* ignore */ }
    setSaying(sayingFor(day));
  }, [ready]);

  // gifts friends left while you were away (round 11)
  useEffect(() => {
    if (!ready) return;
    claimGifts().then((gifts) => {
      if (!gifts.length) return;
      const lines: string[] = [];
      update((w) => {
        let watered = false;
        for (const g of gifts) {
          const from = g.from || t('someone');
          if (g.kind === 'seeds' && g.crop && CROPS[g.crop]) { w.farm.seeds[g.crop] = (w.farm.seeds[g.crop] ?? 0) + 2; lines.push(t('giftSeed', { from, crop: CROPS[g.crop].name })); }
          if (g.kind === 'water') { if (!watered) { for (const b of w.farm.beds) if (b.plant) b.water = Math.min(100, b.water + 30); watered = true; } lines.push(t('giftWater', { from })); }
        }
        for (const l of lines) addEntry(w.diary, { at: Date.now(), kind: 'gift', ref: l });
      }, true);
      if (lines.length) { setToast(t('giftsIn', { list: lines.join('; ') })); soundRef.current?.play('gift'); }
    }).catch(() => { /* offline or signed out: they wait on the server */ });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Open a lesson (if it may show), and remember you have met it. */
  const openLesson = useCallback((id: string) => {
    if (!lessonOf(id) || !mayShow(id)) return;
    if (!worldRef.current.learn.met.includes(id)) update((w) => { w.learn.met.push(id); addEntry(w.diary, { at: Date.now(), kind: 'met', ref: id }); w.streak = learnedToday(w.streak); });
    if (!worldRef.current.learn.passed.includes(id)) learnScore.beginSession();
    setLessonId(id);
  }, [update, learnScore]);
  /** Open a lesson the first time something happens, if you haven't met it yet. */
  const maybeLesson = useCallback((id: string | undefined) => {
    if (!id || worldRef.current.learn.met.includes(id) || !mayShow(id)) return;
    openLesson(id);
    setToast(t('lessonOpened', { title: lessonOf(id)!.title }));
  }, [openLesson, t]);
  const passLesson = (id: string) => {
    if (worldRef.current.learn.passed.includes(id)) return;
    update((w) => {
      w.learn.passed.push(id);
      addEntry(w.diary, { at: Date.now(), kind: 'passed', ref: id });
      w.streak = learnedToday(w.streak);
      const seed = sowNow(w.home).now[0] ?? 'jowar';
      w.farm.seeds[seed] = (w.farm.seeds[seed] ?? 0) + CHECK_SEEDS;
    }, true);
    lastPassedRef.current = id;
    soundRef.current?.play('pass');
    void learnScore.submitFinalScore(CHECK_POINTS);
  };

  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3500); return () => clearTimeout(id); }, [toast]);

  // the picture
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let cancelled = false;
    const use2D = () => { if (!cancelled) rendererRef.current = create2D(cv); };
    if (quality !== 'low' && hasWebGL() && !(quality === 'auto' && weakDevice())) {
      import('../lib/kheti/render3d').then(({ create3D }) => {
        if (cancelled) return;
        try { rendererRef.current = create3D(cv, { quality: quality === 'high' ? 'high' : 'medium' }); } catch { use2D(); }
      }).catch(use2D);
    } else use2D();
    const onResize = () => rendererRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => { cancelled = true; window.removeEventListener('resize', onResize); rendererRef.current?.dispose(); rendererRef.current = null; };
  }, [quality]);

  const view = useCallback((): View => {
    const gst = guestRef.current;
    if (gst) {
      return {
        player: floatRef.current, target: targetRef.current, light: daylight(), rain: weatherAt(Date.now(), gst.home).rain, zoom: zoomRef.current,
        plot: gst.beds.map((b) => { const c = b.crop ? cropOf(b.crop) : null; return { wet: b.water / 100, tilled: b.tilled, mulch: b.mulch, weeds: 0, plant: c ? { green: c.green, ripe: c.ripe, height: c.height, growth: b.growth, health: b.health, thirsty: b.thirsty } : null }; }),
        trials: Array.from({ length: 6 }, () => EMPTY_BED), selected: -1,
        palette: gst.home === 1 ? VILLAGE : regionTheme(gst.home) as Palette, people: [], pond: 0.5,
      };
    }
    const v = visitRef.current;
    if (v) {
      const th = regionTheme(v), tr = tripOf(v);
      return {
        player: floatRef.current, target: targetRef.current, light: daylight(), rain: weatherAt(Date.now(), v).rain, zoom: zoomRef.current,
        plot: demoBeds(v).map((b) => { const c = cropOf(b.crop); return { wet: 0.55, tilled: b.tilled, mulch: b.mulch, weeds: 0, plant: { green: c.green, ripe: c.ripe, height: c.height, growth: b.growth, health: 1, thirsty: false } }; }),
        trials: Array.from({ length: 6 }, () => EMPTY_BED), selected: -1,
        palette: th as Palette,
        people: tr ? [{ x: HOST_AT.x, y: HOST_AT.y, shirt: tr.host.shirt, skin: tr.host.skin, head: tr.host.head }] : [],
        pond: 0.6,
      };
    }
    return {
    player: floatRef.current,
    target: targetRef.current,
    light: daylight(),
    rain: weatherAt(Date.now(), worldRef.current.home).rain,
    zoom: zoomRef.current,
    plot: worldRef.current.farm.beds.map(bedLook),
    trials: Array.from({ length: 6 }, (_, k) => { const tr = worldRef.current.trials[k % 3]; return tr ? bedLook(k < 3 ? tr.a : tr.b) : EMPTY_BED; }),
    selected: selectedRef.current,
    palette: worldRef.current.home === 1 ? VILLAGE : regionTheme(worldRef.current.home) as Palette,
    people: TEACHERS.map((x) => ({ x: x.at.x, y: x.at.y, shirt: x.shirt, skin: x.skin, head: x.head })),
    pond: (worldRef.current.farm.care?.pond ?? 50) / 100,
  };
  }, []);

  // the loop: walk one tile every STEP_MS, then draw
  useEffect(() => {
    let raf = 0;
    let lastNear: string | null = null;
    let lastTeacher: string | null = null;
    let lastHost = false;
    let lastDraw = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      if (saverRef.current && !walkRef.current.length && now - lastDraw < 33) return;
      lastDraw = now;
      const w = worldRef.current;
      const path = walkRef.current;
      if (path.length) {
        if (!stepStartRef.current) stepStartRef.current = now;
        const k = Math.min(1, (now - stepStartRef.current) / STEP_MS);
        const next = path[0];
        floatRef.current = { x: w.pos.x + (next.x - w.pos.x) * k, y: w.pos.y + (next.y - w.pos.y) * k };
        if (k >= 1) {
          path.shift();
          worldRef.current = { ...w, pos: { ...next } };
          stepStartRef.current = path.length ? now : 0;
          if (!path.length) { targetRef.current = null; saveWorld(worldRef.current); setWorld(worldRef.current); }
        }
      } else floatRef.current = { ...w.pos };
      const p = worldRef.current.pos;
      const s = path.length ? null : spotNear(p.x, p.y);
      if ((s?.id ?? null) !== lastNear) { lastNear = s?.id ?? null; setNear(s); }
      const tc = path.length || visitRef.current || guestRef.current ? null : teacherNear(p.x, p.y);
      const hn = !path.length && !!visitRef.current && Math.max(Math.abs(p.x - HOST_AT.x), Math.abs(p.y - HOST_AT.y)) <= 1;
      if (hn !== lastHost) { lastHost = hn; setNearHost(hn); }
      if ((tc?.id ?? null) !== lastTeacher) { lastTeacher = tc?.id ?? null; setNearTeacher(tc); }
      const r = rendererRef.current;
      if (!r) return;
      r.draw(view());
      if (s) { const c = spotCentre(s); const q = r.project(c.x, c.y, 1.6); setLabel((o) => (o && Math.abs(o.px - q.px) < 0.5 && Math.abs(o.py - q.py) < 0.5 ? o : q)); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [view]);

  const walkTo = useCallback((to: { x: number; y: number }) => {
    const from = worldRef.current.pos;
    const path = findPath(from, to);
    walkRef.current = path;
    stepStartRef.current = 0;
    targetRef.current = path.length ? path[path.length - 1] : null;
  }, []);

  const say = (res: Result) => setToast(t(res.key, res.vars));
  /** take the bus to a region's farm (or home with null) */
  const go = (region: number | null) => {
    soundRef.current?.play('bus');
    setTravel(region ? t('goingTo', { region: t(`region_${region}`) }) : t('goingHome'));
    setTool(null); setSelected(-1); walkRef.current = []; targetRef.current = null;
    setTimeout(() => {
      setVisit(region);
      update((w) => {
        w.pos = { x: 13, y: 13 };
        if (region && !w.visited.includes(region)) {
          w.visited.push(region);
          const tr = tripOf(region);
          if (tr) for (const c of tr.gift) w.farm.seeds[c] = (w.farm.seeds[c] ?? 0) + 2;
          addEntry(w.diary, { at: Date.now(), kind: 'visit', ref: String(region) });
          if (tr) setToast(t('tripGift', { host: t(`host_${region}`), a: cropOf(tr.gift[0]).name, b: cropOf(tr.gift[1]).name }));
        }
      }, true);
      floatRef.current = { x: 13, y: 13 };
      setTravel(null);
    }, 1400);
  };
  /** a job away from the beds (round 7) */
  const act = (fn: (f: Farm) => Result) => {
    let res: Result = { ok: false, key: '' };
    update((w) => { res = fn(w.farm); if (res.first) addEntry(w.diary, { at: Date.now(), kind: 'tried', ref: res.first }); }, true);
    say(res);
    if (res.ok && res.first) maybeLesson(LESSON_FOR_ACTION[res.first]);
  };
  const work = (i: number) => {
    if (!tool) { setSelected((s) => (s === i ? -1 : i)); return; }
    let res: Result = { ok: false, key: '' };
    const off = tool === 'sow' && !!crop && !inSeason(crop);
    const ripeCrop = tool === 'harvest' ? worldRef.current.farm.beds[i].plant?.crop : undefined;
    update((w) => {
      res = applyTool(w.farm, tool, i, crop ?? undefined, off);
      if (res.first) addEntry(w.diary, { at: Date.now(), kind: 'tried', ref: res.first });
      if (res.ok && ripeCrop) addEntry(w.diary, { at: Date.now(), kind: 'harvest', ref: ripeCrop, n: Number(res.vars?.kg ?? 0) });
    });
    if (res.ok) soundRef.current?.play(TOOL_EFFECT[tool] ?? 'step');
    if (res.ok && off && crop) setToast(t('offSeason', { crop: CROPS[crop].name }));
    else say(res);
    if (res.ok) {
      if (off) maybeLesson(LESSON_FOR_ACTION.offSeason);
      else if (tool === 'sow' && crop) maybeLesson(LESSON_FOR_CROP[crop]);
      if (res.first) maybeLesson(LESSON_FOR_ACTION[res.first]);
    }
    setSelected(i);
    if (tool === 'sow' && crop && !(worldRef.current.farm.seeds[crop] > 0)) { setCrop(null); setTool(null); }
  };

  const onTap = (e: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }) => {
    const r = rendererRef.current;
    if (!r || openRef.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const tile = r.pick(e.clientX - box.left, e.clientY - box.top);
    if (!tile) return;
    const bed = plotIndex(tile.x, tile.y);
    if (bed >= 0 && !visitRef.current && !guestRef.current && atPlot(worldRef.current.pos) && !walkRef.current.length) { work(bed); return; }
    setSelected(-1);
    walkTo(tile);
  };

  // keyboard: arrows or WASD step, Enter goes in, + and - zoom
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (openRef.current || settingsOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const d: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      const step = d[e.key];
      if (step) {
        e.preventDefault();
        if (walkRef.current.length) return;
        const p = worldRef.current.pos;
        const n = { x: p.x + step[0], y: p.y + step[1] };
        if (walkable(n.x, n.y)) { walkRef.current = [n]; stepStartRef.current = 0; }
        return;
      }
      if (atPlot(worldRef.current.pos) && !visitRef.current && !guestRef.current) {
        const n = Number(e.key);
        if (n >= 1 && n <= TOOLS.length) { const id = TOOLS[n - 1].id; if (id === 'sow' && !crop) setSeedPick(true); else setTool(id); return; }
        if (e.key === 'Escape') { setTool(null); setSelected(-1); return; }
      }
      if (e.key === 'Enter' || e.key === ' ') { const s = spotNear(worldRef.current.pos.x, worldRef.current.pos.y); if (s) { e.preventDefault(); setOpen(s.id); } }
      if (e.key === '+' || e.key === '=') changeZoom(-1);
      if (e.key === '-') changeZoom(1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const changeZoom = (d: number) => { const z = Math.max(4, Math.min(11, zoomRef.current + d)); zoomRef.current = z; setZoom(z); };
  const pickQuality = (q: Quality) => { try { localStorage.setItem(QKEY, q); } catch { /* ignore */ } setQuality(q); };

  return (
    <div className="fixed inset-0 bg-[#0b0f0a] text-white flex flex-col select-none">
      <header className="flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 z-10">
        <button onClick={nav.exit} aria-label={t('back')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-5 h-5" /></button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold leading-tight">🌾 {t('title')}</h1>
          <p className="text-xs text-white/60 truncate">{t('tagline')}</p>
        </div>
        <button onClick={() => setFriendsOpen(true)} aria-label={t('friends')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Users className="w-5 h-5" /></button>
        <button onClick={() => setDiaryOpen(true)} aria-label={t('diary')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><BookOpen className="w-5 h-5" /></button>
        <button onClick={() => setSettingsOpen(true)} aria-label={t('settings')} className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><Settings className="w-5 h-5" /></button>
      </header>

      <div className="relative flex-1 min-h-0">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none" onPointerUp={onTap} aria-label={t('walkHint')} />
        {!ready && <div className="absolute inset-0 flex items-center justify-center text-white/70 text-sm">{t('loading')}</div>}
        {ready && !visit && festivalsNow().slice(0, 1).map((f) => (
          <button key={f.id} onClick={() => setFest(f)} className="absolute left-3 top-12 px-3 py-1.5 rounded-full bg-amber-400 text-black text-xs font-bold shadow">
            {f.emoji} {t('festNow', { name: t(`fest_${f.id}`) })}
          </button>
        ))}
        {ready && (() => {
          const now = Date.now(), d = indiaDate(now), s = seasonNow(now), wx = weatherAt(now, visit ?? world.home);
          return (
            <div className="absolute left-3 top-3 px-3 py-1.5 rounded-full bg-black/55 text-xs font-semibold flex items-center gap-2" aria-label={`${t(`season_${s}`)}, ${wxWord(t, wx)}`}>
              <span>{new Date(Date.UTC(d.y, d.m - 1, d.d)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
              <span>{SEASON_EMOJI[s]} {t(`season_${s}`).split(' ')[0]}</span>
              <span aria-hidden>{weatherEmoji(wx)}</span>
              {visit && <span className="text-sky-300">· {regionTheme(visit).emoji} {t(`region_${visit}`)}</span>}
            </div>
          );
        })()}
        {near && label && !open && (
          <div className="absolute pointer-events-none -translate-x-1/2 -translate-y-full px-2.5 py-1 rounded-full bg-black/70 text-xs font-semibold whitespace-nowrap" style={{ left: label.px, top: label.py }}>
            {near.emoji} {t(`spot_${near.id}`)}
          </div>
        )}
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button onClick={() => changeZoom(-1)} aria-label="Zoom in" className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center" disabled={zoom <= 4}><Plus className="w-4 h-4" /></button>
          <button onClick={() => changeZoom(1)} aria-label="Zoom out" className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center" disabled={zoom >= 11}><Minus className="w-4 h-4" /></button>
        </div>
        {toast && <div className="absolute left-1/2 -translate-x-1/2 top-14 max-w-[90%] z-20 px-4 py-2 rounded-2xl bg-black/80 text-sm text-center" role="status">{toast}</div>}
        {selected >= 0 && !open && (
          <div className="absolute left-3 top-24"><BedCard t={t} bed={world.farm.beds[selected]} n={selected + 1} /></div>
        )}
        {atPlot(world.pos) && !open && !visit && !guest && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[max(env(safe-area-inset-bottom),1rem)] flex flex-col items-center gap-1">
            <FarmBar t={t} tool={tool} onTool={setTool} crop={crop} onPickSeed={() => setSeedPick(true)} farm={world.farm} />
            <p className="text-[11px] text-white/60 bg-black/50 rounded-full px-3 py-0.5">{t('worldDay', { n: world.farm.day })} · {t('nextDay', { t: fmtTime(untilNextDay(world.farm, Date.now())) })}</p>
          </div>
        )}
        {nearHost && visit && !open && !hostOpen && (
          <button onClick={() => setHostOpen(true)} className="absolute right-3 bottom-[max(calc(env(safe-area-inset-bottom)+5.5rem),6.5rem)] flex items-center gap-2 px-3 py-2 rounded-2xl bg-sky-500 text-black text-sm font-semibold shadow-lg">
            <span aria-hidden>{tripOf(visit)?.host.emoji}</span>{t('talkTo', { name: t(`host_${visit}`) })}
          </button>
        )}
        {guest && !open && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[max(env(safe-area-inset-bottom),1rem)] w-[min(92vw,26rem)] rounded-2xl bg-black/80 border border-white/10 p-3 space-y-2">
            <p className="font-semibold">🏡 {t('atFriend', { name: guest.displayName || guest.username })}</p>
            <p className="text-xs text-white/60">{t('friendStats', { learned: guest.learned, streak: guest.streak, visited: guest.visited })}</p>
            <div className="flex gap-2 flex-wrap">
              <Btn small kind="main" onClick={() => setGiftPick(true)}>🌱 {t('giveSeed')}</Btn>
              <Btn small kind="soft" onClick={() => { const g = guest; giveGift(g.username, 'water').then(() => setToast(t('gaveWater', { name: g.displayName || g.username }))).catch((e: Error) => setToast(e.message)); }}>🪣 {t('helpWater')}</Btn>
              <Btn small onClick={() => { setGuest(null); floatRef.current = { ...worldRef.current.pos }; }}>🏡 {t('goHome')}</Btn>
            </div>
          </div>
        )}
        {travel && <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 text-lg font-semibold"><span className="animate-pulse">🚌 {travel}</span></div>}
        {nearTeacher && !open && !talk && (
          <button onClick={() => setTalk(nearTeacher.id)} className="absolute right-3 bottom-[max(calc(env(safe-area-inset-bottom)+5.5rem),6.5rem)] flex items-center gap-2 px-3 py-2 rounded-2xl bg-sky-500 text-black text-sm font-semibold shadow-lg">
            <span aria-hidden>{nearTeacher.emoji}</span>{t('talkTo', { name: t(`t_${nearTeacher.id}`) })}
            {nextLesson(nearTeacher, world.learn.met, gate) && <span className="w-2 h-2 rounded-full bg-amber-300" aria-label={t('newLesson')} />}
          </button>
        )}
        {near && !open && !guest && (near.id !== 'plot' || visit) && (!atPlot(world.pos) || visit) && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[max(env(safe-area-inset-bottom),1rem)] flex items-center gap-3 px-4 py-3 rounded-2xl bg-black/75 border border-white/10">
            <span className="text-2xl" aria-hidden>{near.emoji}</span>
            <span className="font-semibold">{t(`spot_${near.id}`)}</span>
            <Btn kind="main" onClick={() => setOpen(near.id)}>{t('goIn')}</Btn>
          </div>
        )}
      </div>

      <Sheet open={!!open} title={open ? t(`spot_${open}`) : ''} emoji={open ? near?.emoji : undefined} onClose={() => setOpen(null)}>
        {visit && open && open !== 'busStand' && <p className="text-sm text-white/70">{t('visitOnly', { host: t(`host_${visit}`) })}</p>}
        {!visit && open === 'home' && <div className="space-y-4"><StoreList t={t} farm={world.farm} /><NeemMaker t={t} act={act} farm={world.farm} /></div>}
        {!visit && open && ['compost', 'cowshed', 'bees', 'pond', 'mandi', 'seedKeeper'].includes(open) && <CareSheet t={t} spot={open} farm={world.farm} act={act} slot={Math.floor(Date.now() / WORLD_DAY_MS)} />}
        {!visit && open === 'well' && <WellBoard t={t} home={world.home} now={Date.now()} />}
        {!visit && open === 'pathshala' && (
          <div className="space-y-2 text-sm">
            <WeekBoard t={t} world={world} gate={gate} weekKey={weekKey()} onLesson={(id) => { setOpen(null); openLesson(id); }}
              onClaim={() => {
                const crop = sowNow(world.home).now[0] ?? 'jowar';
                update((w) => { w.week = { key: weekKey(), claimed: true }; w.farm.seeds[crop] = (w.farm.seeds[crop] ?? 0) + WEEK_SEEDS; }, true);
                setToast(t('weekGift', { crop: CROPS[crop].name }));
              }} />
            <AskVillage t={t} gate={gate} world={world} onLesson={(id) => { setOpen(null); openLesson(id); }} />
            <p className="text-white/70">{world.learn.met.length ? t('hallCount', { n: world.learn.met.length, total: LESSONS.length }) : t('hallEmpty')}</p>
            <ul className="space-y-1.5">
              {world.learn.met.filter((id) => lessonOf(id) && mayShow(id, gate)).map((id) => (
                <li key={id}><button onClick={() => openLesson(id)} className="w-full text-left px-3 py-2 rounded-xl bg-white/5 flex items-center gap-2">
                  <span aria-hidden>{lessonOf(id)!.emoji}</span><span className="flex-1">{lessonOf(id)!.title}</span>{world.learn.passed.includes(id) && <span className="text-lime-300 text-xs">✓</span>}
                </button></li>
              ))}
            </ul>
          </div>
        )}
        {!visit && open === 'trials' && (
          <TrialsSheet t={t} trials={world.trials} gate={gate}
            onStart={(slot, id) => update((w) => { w.trials[slot] = startTrial(id); }, true)}
            onClear={(slot) => update((w) => { w.trials[slot] = null; }, true)}
            onLesson={(id) => { setOpen(null); openLesson(id); }} />
        )}
        {open === 'busStand' && <BusSheet t={t} world={world} visit={visit} onGo={(r) => { setOpen(null); go(r); }} />}
      </Sheet>

      <Sheet open={!!talk} title={talk ? t(`t_${talk}`) : ''} emoji={talk ? teacherOf(talk).emoji : undefined} onClose={() => setTalk(null)}>
        {talk && (() => {
          const tc = teacherOf(talk);
          const next = nextLesson(tc, world.learn.met, gate);
          const taught = tc.lessons.filter((id) => world.learn.met.includes(id) && mayShow(id, gate));
          return (
            <div className="space-y-3 text-sm">
              <p className="text-xs text-white/60">{t(`role_${talk}`)}</p>
              <p className="italic text-white/85">“{t(`say_${talk}`)}”</p>
              {next ? <Btn kind="main" onClick={() => { setTalk(null); openLesson(next); }}>{t('newLesson')}: {lessonOf(next)!.emoji} {lessonOf(next)!.title}</Btn>
                : <p className="text-white/60">{gate.known || gate.showDrafts ? t('noNewLesson') : t('lessonsWaiting')}</p>}
              {taught.length > 0 && (
                <div>
                  <h3 className="text-xs text-white/60 mb-1">{t('taught', { name: t(`t_${talk}`) })}</h3>
                  <div className="flex flex-wrap gap-1.5">{taught.map((id) => <Btn key={id} small onClick={() => { setTalk(null); openLesson(id); }}>{lessonOf(id)!.emoji} {lessonOf(id)!.title}</Btn>)}</div>
                </div>
              )}
            </div>
          );
        })()}
      </Sheet>

      <Sheet open={!!lessonId} title={lessonId ? lessonOf(lessonId)!.title : ''} emoji={lessonId ? lessonOf(lessonId)!.emoji : undefined} onClose={() => setLessonId(null)}>
        {lessonId && (
          <LessonView t={t} lesson={lessonOf(lessonId)!} passed={world.learn.passed.includes(lessonId)} onPass={() => passLesson(lessonId)}
            coins={lastPassedRef.current === lessonId ? learnScore.coinsAwarded : null} teacher={(() => { const tc = teacherOfLesson(lessonId); if (tc) return `${tc.emoji} ${t(`t_${tc.id}`)}`; const tr = tripOfLesson(lessonId); return tr ? `${tr.host.emoji} ${t(`host_${tr.region}`)} · ${t(`region_${tr.region}`)}` : undefined; })()} />
        )}
      </Sheet>

      <Sheet open={hostOpen && !!visit} title={visit ? t(`host_${visit}`) : ''} emoji={visit ? tripOf(visit)?.host.emoji : undefined} onClose={() => setHostOpen(false)}>
        {visit && <HostSheet t={t} region={visit} world={world} gate={gate} onLesson={(id) => { setHostOpen(false); openLesson(id); }}
          onMakeHome={() => { update((w) => { w.home = visit; }, true); setToast(t('homeMoved', { region: t(`region_${visit}`) })); }} />}
      </Sheet>

      <Sheet open={!!fest} title={fest ? t(`fest_${fest.id}`) : ''} emoji={fest?.emoji} onClose={() => setFest(null)}>
        {fest && <FestivalCard t={t} fest={fest} got={world.fests.includes(festivalKey(fest))} onClaim={() => {
          const f = fest;
          update((w) => {
            if (w.fests.includes(festivalKey(f))) return;
            w.fests.push(festivalKey(f));
            w.farm.seeds[f.gift] = (w.farm.seeds[f.gift] ?? 0) + 2;
            addEntry(w.diary, { at: Date.now(), kind: 'festival', ref: f.id });
          }, true);
          setToast(t('festGot', { crop: CROPS[f.gift].name, name: t(`fest_${f.id}`) }));
        }} />}
      </Sheet>

      <Sheet open={friendsOpen} title={t('friends')} emoji="👥" onClose={() => setFriendsOpen(false)}>
        {friendsOpen && <FriendsSheet t={t} world={world} onVibes={() => navigate('/vibes?create=1')}
          onVisit={(f) => { setFriendsOpen(false); setVisit(null); setGuest(f); walkRef.current = []; targetRef.current = null; update((w) => { w.pos = { x: 3, y: 4 }; }); floatRef.current = { x: 3, y: 4 }; }} />}
      </Sheet>

      <Sheet open={giftPick && !!guest} title={t('pickGift')} emoji="🎁" onClose={() => setGiftPick(false)}>
        {guest && <SeedPicker t={t} farm={world.farm} onPick={(c) => {
          const g = guest;
          setGiftPick(false);
          if ((worldRef.current.farm.seeds[c] ?? 0) < 2) { setToast(t('r_noSeed')); return; }
          giveGift(g.username, 'seeds', c).then(() => {
            update((w) => { w.farm.seeds[c] -= 2; if (w.farm.seeds[c] <= 0) delete w.farm.seeds[c]; }, true);
            setToast(t('gaveSeed', { crop: CROPS[c].name, name: g.displayName || g.username }));
          }).catch((e: Error) => setToast(e.message));
        }} />}
      </Sheet>

      <Sheet open={diaryOpen} title={t('diary')} emoji="📔" onClose={() => setDiaryOpen(false)} wide>
        <DiarySheet t={t} world={world} gate={gate} onOpenLesson={(id) => { setDiaryOpen(false); openLesson(id); }}
          onNote={(text) => update((w) => { addEntry(w.diary, { at: Date.now(), kind: 'note', ref: text }); }, true)} />
      </Sheet>

      <Sheet open={seedPick} title={t('pickSeed')} emoji="🌱" onClose={() => setSeedPick(false)}>
        <SeedPicker t={t} farm={world.farm} okCrop={(c) => inSeason(c)} onPick={(c) => { setCrop(c); setTool('sow'); setSeedPick(false); }} />
        <p className="text-xs text-white/50 mt-3">{t('timeNote')}</p>
      </Sheet>

      <Sheet open={settingsOpen} title={t('settings')} onClose={() => setSettingsOpen(false)}>
        <p className="text-sm text-white/70 mb-2">{t('quality')}</p>
        <div className="flex gap-2 flex-wrap">
          {(['auto', 'low', 'high'] as Quality[]).map((q) => (
            <Btn key={q} kind={quality === q ? 'main' : 'plain'} onClick={() => pickQuality(q)}>{t(`q_${q}`)}</Btn>
          ))}
        </div>
        <label className="flex items-center gap-3 mt-4 text-sm">
          <input type="checkbox" checked={world.open} onChange={(e: any) => update((w) => { w.open = !!e.target.checked; }, true)} className="w-5 h-5 accent-lime-500" />
          {t('openFarm')}
        </label>
        <p className="text-xs text-white/50 mt-1">{t('openFarmNote')}</p>
        <p className="text-sm text-white/70 mt-5 mb-2">{t('sound')}</p>
        {(['music', 'nature', 'effects'] as const).map((k) => (
          <label key={k} className="flex items-center gap-3 mt-2 text-sm">
            <input type="checkbox" checked={sound[k]} onChange={(e: any) => pickSound({ ...sound, [k]: !!e.target.checked })} className="w-5 h-5 accent-lime-500" />
            {t(`snd_${k}`)}
          </label>
        ))}
        <label className="flex items-center gap-3 mt-5 text-sm">
          <input type="checkbox" checked={saver} onChange={(e: any) => pickSaver(!!e.target.checked)} className="w-5 h-5 accent-lime-500" />
          {t('saver')}
        </label>
        <p className="text-xs text-white/50 mt-1">{t('saverNote')}</p>
        <Btn small onClick={() => { setSettingsOpen(false); setScene(0); update((w) => { w.welcomed = false; }, true); }}>📖 {t('storyAgain')}</Btn>
        <p className="text-xs text-white/50 mt-4">{t('walkHint')}</p>
      </Sheet>

      <Sheet open={ready && !world.welcomed} title={t('welcome_title')} emoji={STORY[scene]?.emoji ?? '👵🏽'} onClose={() => { setScene(0); update((w) => { w.welcomed = true; }, true); }}>
        {(() => {
          const sc = STORY[Math.min(scene, STORY.length - 1)];
          const last = scene >= STORY.length - 1;
          return (
            <div className="space-y-4">
              <div className="text-6xl text-center" aria-hidden>{sc.emoji}</div>
              {sc.who === 'dadi' && <p className="text-xs uppercase tracking-wide text-lime-300">{t('t_dadi')}</p>}
              <p className={`text-sm text-white/85 leading-relaxed ${sc.who === 'dadi' ? 'italic' : ''}`}>{t(sc.key)}</p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/40 flex-1">{scene + 1} / {STORY.length}</span>
                {!last && <Btn small onClick={() => { setScene(0); update((w) => { w.welcomed = true; }, true); }}>{t('skip')}</Btn>}
                <Btn small kind="main" onClick={() => { soundRef.current?.start(); if (last) { setScene(0); update((w) => { w.welcomed = true; }, true); } else setScene(scene + 1); }}>{last ? t('welcome_go') : t('next')}</Btn>
              </div>
            </div>
          );
        })()}
      </Sheet>

      <Sheet open={!!saying && world.welcomed && !lessonId} title={t('t_dadi')} emoji="👵🏽" onClose={() => setSaying(null)}>
        {saying && <p className="text-sm text-white/85 italic leading-relaxed mb-4">“{t(saying)}”</p>}
        <Btn kind="main" onClick={() => setSaying(null)}>{t('sayingOk')}</Btn>
      </Sheet>
    </div>
  );
}
