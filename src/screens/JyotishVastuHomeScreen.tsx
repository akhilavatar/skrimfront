/**
 * Jyotish Mitra — Check my home (home Vastu check, Jan 2027, round 2).
 *
 * The user picks flat, house or plot, tells us which way the main door faces
 * (by the phone's compass or by picking it), and taps each room into a 3x3
 * compass grid (eight directions and the centre). Boxes that aren't part of
 * the home can be marked (cut corners, L-shapes). A photo or PDF of the
 * floor or building plan can be shown behind the grid to trace over.
 *
 * Round 4: detailed mode. Instead of the grid, draw the home to scale (rooms
 * as boxes, cut areas, the main door's spot), over the plan picture if
 * added. The server then also reads the 16 zones, the door's pada (32 door
 * positions) and, for plots, a road hitting the plot.
 *
 * Round 3: pick a birth profile to also see whether the home suits that
 * person: Moon sign and Lagna directions, the running period's direction,
 * the name's direction, the main door against them, and desk and sleep tips.
 * Worded as tradition, never as a verdict.
 *
 * Privacy: the layout is kept on this phone only (localStorage). The plan
 * picture stays in memory on this screen, is never uploaded or saved, and no
 * AI reads it. The server scores the layout and forgets it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Compass, ImagePlus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import {
  checkHome, getTexts, getVastu, listProfiles, NAKSHATRA_NAMES, RASHI_NAMES,
  type BirthProfile, type ExplainText, type GrahaId, type HomeDrawing, type HomeFindingRating, type HomeFit, type HomeLayout, type HomeReading, type VastuDirection, type VastuGuide, type VastuZone,
} from '../lib/jyotishApi';
import { useJyotishLang } from '../hooks/useJyotishUi';
import { cleanLayout, DIR_NAME, EIGHT_DIRS, EMPTY_HOME, GRID_ORDER, loadLastMode, loadSavedHome, saveHome, saveLastMode, toggleMissing, toggleRoom } from '../lib/vastu/homeGrid';
import { directionFromHeading, startCompass } from '../lib/vastu/compass';
import { loadPlanPicture } from '../lib/vastu/planPicture';
import { EMPTY_DRAWING, loadSavedDrawing, saveDrawing } from '../lib/vastu/drawing';
import { VastuDrawingEditor } from '../components/jyotish/VastuDrawingEditor';

const KINDS: Array<[HomeLayout['kind'], string]> = [['flat', 'Flat or apartment'], ['house', 'Independent house'], ['plot', 'Plot or land']];
const RATING_WORD: Record<HomeFindingRating, string> = { good: 'Good', fine: 'Fine', avoid: 'Usually avoided', note: 'Note' };
const RATING_CLS: Record<HomeFindingRating, string> = { good: 'text-emerald-300', fine: 'text-amber-200', avoid: 'text-rose-300', note: 'text-white/70' };
const BAND_WORD: Record<HomeReading['band'], string> = { good: 'Good Vastu', fairly_good: 'Fairly good Vastu', mixed: 'Mixed Vastu', needs_care: 'Needs care' };

const PLANET: Record<GrahaId, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const SOURCE_WORD: Record<string, string> = { moon: 'Moon sign', lagna: 'Lagna', name: 'name', mahadasha: 'running period', antardasha: 'sub-period' };
const FIT_WORD: Record<HomeFit['band'], string> = { good: 'Traditionally a good fit', mixed: 'A mixed fit', less: 'Traditionally less supportive' };

const shortLabel = (label: string) => label.replace(/\s*\(.*\)\s*$/, '');

function useTexts(keys: string[]): Record<string, ExplainText> {
  const lang = useJyotishLang();
  const [t, setT] = useState<Record<string, ExplainText>>({});
  const sig = keys.join(',');
  useEffect(() => {
    if (!keys.length) return;
    getTexts(keys).then(setT).catch(() => { /* show without */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, lang]);
  return t;
}

function DirButtons({ value, onPick, label, allowFlat }: { value: string | undefined; onPick: (d: VastuDirection | 'flat' | undefined) => void; label: string; allowFlat?: boolean }) {
  return (
    <div className="flex flex-col gap-1" role="group" aria-label={label}>
      <span className="text-xs text-white/60">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {[...EIGHT_DIRS, ...(allowFlat ? (['flat'] as const) : [])].map((d) => (
          <button key={d} type="button" aria-pressed={value === d} onClick={() => onPick(value === d ? undefined : d)}
            className={`min-h-10 min-w-11 px-2 rounded-xl text-xs font-bold ${value === d ? 'bg-neon-purple/30' : 'bg-white/5'}`}>
            {d === 'flat' ? 'Level' : d}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function JyotishVastuHomeScreen() {
  const navigate = useNavigate();
  // Round 5: Ask Jyotish Mitra opens this screen with ?profile=<id> to pick that person.
  const [params] = useSearchParams();
  const askedFor = params.get('profile');
  const [guide, setGuide] = useState<VastuGuide | null>(null);
  const [home, setHome] = useState<HomeLayout>(() => loadSavedHome() ?? EMPTY_HOME);
  const [box, setBox] = useState<VastuZone | null>(null);
  const [drawing, setDrawing] = useState<HomeDrawing>(() => loadSavedDrawing() ?? EMPTY_DRAWING);
  const [mode, setMode] = useState<'grid' | 'draw'>(() => loadLastMode() ?? (loadSavedDrawing()?.boxes.length ? 'draw' : 'grid'));
  const [reading, setReading] = useState<HomeReading | null>(null);
  const [fit, setFit] = useState<HomeFit | null>(null);
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [who, setWho] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { getVastu().then(setGuide).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    listProfiles().then((x) => {
      setProfiles(x.profiles);
      const s = x.profiles.find((p) => p.id === askedFor) ?? x.profiles.find((p) => p.relation === 'self') ?? x.profiles[0];
      if (s) setWho(s.id);
    }).catch(() => { /* the fit is optional */ });
  }, [askedFor]);
  useEffect(() => { saveHome(home); }, [home]);
  useEffect(() => { saveDrawing(drawing); }, [drawing]);
  // A changed layout makes the old reading out of date.
  useEffect(() => { setReading(null); setFit(null); }, [home, who, drawing, mode]);

  const baseTexts = useTexts(['vastu.home.intro', 'vastu.home.privacy']);
  const readingTexts = useTexts(reading ? [...reading.keys, ...(fit?.keys ?? [])] : []);
  const roomLabel = (id: string) => (guide?.rooms[id] ? shortLabel(guide.rooms[id].label) : id);
  const roomsPlaced = mode === 'draw' ? drawing.boxes.filter((b) => b.room !== 'cut').length : GRID_ORDER.reduce((n, z) => n + (home.cells[z]?.length ?? 0), 0);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      // In draw mode the drawing's outer size stands in for length and width when they weren't typed.
      const sized = mode === 'draw' && !home.lengthFt && !home.widthFt ? { ...home, lengthFt: drawing.height, widthFt: drawing.width } : home;
      const r = await checkHome(cleanLayout(sized), who || undefined, mode === 'draw' ? drawing : undefined);
      setReading(r.home);
      setFit(r.fit);
      saveLastMode(mode);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const clearAll = () => { setHome(EMPTY_HOME); setBox(null); saveHome(null); setDrawing(EMPTY_DRAWING); saveDrawing(null); };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><ChevronLeft className="w-5 h-5" /></button>
        <h1 className="flex-1 text-lg font-bold">Check my home</h1>
        <button type="button" onClick={clearAll} aria-label="Start again" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><RotateCcw className="w-4 h-4" /></button>
      </header>

      <div className="p-4 flex flex-col gap-4">
        <p className="text-sm text-white/70">{baseTexts['vastu.home.intro']?.simple ?? 'Lay out your home on the compass grid, put each room in its box, and answer a few quick questions. You get a Vastu score and simple tips for each room.'}</p>
        <p className="text-xs text-white/50 flex gap-1.5 items-start"><ShieldCheck className="w-4 h-4 shrink-0 text-emerald-300" />{baseTexts['vastu.home.privacy']?.simple ?? 'Your home layout and any plan picture stay on your phone. The server works out the reading and keeps nothing.'}</p>

        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3" aria-label="Your home">
          <h2 className="text-sm font-bold">1. Your home</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type of home">
            {KINDS.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={home.kind === k} onClick={() => setHome({ ...home, kind: k })}
                className={`min-h-10 px-3 rounded-full text-xs font-bold ${home.kind === k ? 'bg-neon-purple/30' : 'bg-white/5'}`}>{label}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-white/60">Length in feet (optional)
              <input type="number" inputMode="decimal" min={1} max={2000} value={home.lengthFt ?? ''} onChange={(e) => setHome({ ...home, lengthFt: e.target.value ? Number(e.target.value) : undefined })}
                className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white" />
            </label>
            <label className="flex flex-col gap-1 text-xs text-white/60">Width in feet (optional)
              <input type="number" inputMode="decimal" min={1} max={2000} value={home.widthFt ?? ''} onChange={(e) => setHome({ ...home, widthFt: e.target.value ? Number(e.target.value) : undefined })}
                className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white" />
            </label>
          </div>
        </section>

        <DoorSection value={home.doorFacing} onPick={(d) => setHome({ ...home, doorFacing: d })} />

        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3" aria-label="Rooms">
          <h2 className="text-sm font-bold">3. Put your rooms in place</h2>
          <div className="flex gap-1.5" role="tablist" aria-label="How to lay out your home">
            <button type="button" role="tab" aria-selected={mode === 'grid'} onClick={() => setMode('grid')} className={`min-h-10 px-3 rounded-full text-xs font-bold ${mode === 'grid' ? 'bg-neon-purple/30' : 'bg-white/5'}`}>Quick grid</button>
            <button type="button" role="tab" aria-selected={mode === 'draw'} onClick={() => setMode('draw')} className={`min-h-10 px-3 rounded-full text-xs font-bold ${mode === 'draw' ? 'bg-neon-purple/30' : 'bg-white/5'}`}>Draw to scale</button>
          </div>
          {mode === 'draw' && guide && <VastuDrawingEditor drawing={drawing} onChange={setDrawing} guide={guide} showRoads={home.kind !== 'flat'} />}
          {mode === 'grid' && <>
          <p className="text-xs text-white/60">North is at the top. Tap a box, then pick what is in that part of your home. Mark corners that aren't part of your home.</p>
          <HomeGrid home={home} selected={box} onSelect={(z) => setBox(box === z ? null : z)} roomLabel={roomLabel} />
          {box && guide && (
            <div className="flex flex-col gap-2 rounded-xl bg-black/20 p-2">
              <p className="text-xs font-bold">{DIR_NAME[box]}</p>
              {box !== 'C' && (
                <button type="button" aria-pressed={(home.missing ?? []).includes(box)} onClick={() => setHome(toggleMissing(home, box))}
                  className={`self-start min-h-10 px-3 rounded-full text-xs ${(home.missing ?? []).includes(box) ? 'bg-rose-500/25' : 'bg-white/5'}`}>
                  Not part of my home
                </button>
              )}
              {!(box !== 'C' && (home.missing ?? []).includes(box)) && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Rooms in the ${DIR_NAME[box]}`}>
                  {Object.entries(guide.rooms).map(([id, r]) => {
                    const on = (home.cells[box] ?? []).includes(id);
                    return (
                      <button key={id} type="button" aria-pressed={on} onClick={() => setHome(toggleRoom(home, box, id))}
                        className={`min-h-10 px-3 rounded-full text-xs ${on ? 'bg-neon-purple/30 font-bold' : 'bg-white/5'}`}>{shortLabel(r.label)}</button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          </>}
        </section>

        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3" aria-label="Quick questions">
          <h2 className="text-sm font-bold">4. A few quick questions (optional)</h2>
          <DirButtons label="When you sleep, which way does your head point?" value={home.habits?.sleepHead} onPick={(d) => setHome({ ...home, habits: { ...home.habits, sleepHead: d === 'flat' ? undefined : d } })} />
          <DirButtons label="Which way do you face while cooking?" value={home.habits?.cookFacing} onPick={(d) => setHome({ ...home, habits: { ...home.habits, cookFacing: d === 'flat' ? undefined : d } })} />
          <DirButtons label="Which way do you face at your desk?" value={home.habits?.workFacing} onPick={(d) => setHome({ ...home, habits: { ...home.habits, workFacing: d === 'flat' ? undefined : d } })} />
          {home.kind !== 'flat' && (
            <>
              <DirButtons label="Which side of the land is higher?" allowFlat value={home.plot?.higherSide} onPick={(d) => setHome({ ...home, plot: { ...home.plot, higherSide: d } })} />
              <div className="flex flex-col gap-1" role="group" aria-label="Sides with a road">
                <span className="text-xs text-white/60">Which sides have a road?</span>
                <div className="flex gap-1.5">
                  {(['N', 'E', 'S', 'W'] as VastuDirection[]).map((d) => {
                    const on = (home.plot?.roads ?? []).includes(d);
                    return (
                      <button key={d} type="button" aria-pressed={on} onClick={() => setHome({ ...home, plot: { ...home.plot, roads: on ? (home.plot?.roads ?? []).filter((x) => x !== d) : [...(home.plot?.roads ?? []), d] } })}
                        className={`min-h-10 min-w-11 rounded-xl text-xs font-bold ${on ? 'bg-neon-purple/30' : 'bg-white/5'}`}>{d}</button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="For whom">
          <h2 className="text-sm font-bold">5. Does it suit you? (optional)</h2>
          {profiles.length ? (
            <>
              <p className="text-xs text-white/60">Pick a birth profile to see how this home lines up with that person's chart and name.</p>
              <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="For whom" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
                <option value="">Just the home, no chart</option>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </>
          ) : (
            <p className="text-xs text-white/60">Add a birth profile in Jyotish Mitra to also see whether the home suits you.</p>
          )}
        </section>

        {error && <p className="text-xs text-rose-300" role="alert">{error}</p>}
        <button type="button" disabled={busy || roomsPlaced === 0} onClick={run}
          className="min-h-12 rounded-2xl bg-neon-purple/40 font-bold disabled:opacity-40">
          {busy ? 'Checking…' : roomsPlaced === 0 ? 'Put at least one room on the grid' : 'Check my home'}
        </button>

        <div ref={resultRef}>
          {reading && <HomeResult reading={reading} texts={readingTexts} roomLabel={roomLabel} onMuhurat={() => navigate('/jyotish/muhurat')} />}
          {reading && fit && <FitResult fit={fit} texts={readingTexts} />}
        </div>
      </div>
    </div>
  );
}

/** Step 2: which way the main door faces, by the phone's compass or by picking it. */
function DoorSection({ value, onPick }: { value: VastuDirection | undefined; onPick: (d: VastuDirection | undefined) => void }) {
  const [heading, setHeading] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);
  const useCompass = async () => {
    setNote(null);
    stopRef.current?.();
    const r = await startCompass(setHeading);
    if (r.ok) stopRef.current = r.stop;
    else setNote(r.reason === 'denied' ? "The compass wasn't allowed. You can pick the direction below instead." : 'No compass on this device. Please pick the direction below.');
  };
  const live = heading === null ? null : directionFromHeading(heading);
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Main door">
      <h2 className="text-sm font-bold">2. Your main door</h2>
      <p className="text-xs text-white/60">Stand in your main doorway looking out. Which way are you facing?</p>
      <button type="button" onClick={useCompass} className="self-start min-h-10 px-3 rounded-full bg-white/5 text-xs flex items-center gap-1.5"><Compass className="w-4 h-4" />Use my phone's compass</button>
      {live && (
        <div className="flex items-center gap-2 text-sm">
          <span>Facing {DIR_NAME[live]} ({Math.round(heading!)}°)</span>
          <button type="button" onClick={() => { onPick(live); stopRef.current?.(); stopRef.current = null; setHeading(null); }} className="min-h-10 px-3 rounded-full bg-neon-purple/30 text-xs font-bold">Use this</button>
        </div>
      )}
      {live && <p className="text-[11px] text-white/45">Keep the phone flat and away from steel doors and wiring, and check twice in different spots.</p>}
      {note && <p className="text-xs text-amber-200">{note}</p>}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Door facing">
        {EIGHT_DIRS.map((d) => (
          <button key={d} type="button" aria-pressed={value === d} onClick={() => onPick(value === d ? undefined : d)}
            className={`min-h-10 min-w-11 rounded-xl text-xs font-bold ${value === d ? 'bg-neon-purple/30' : 'bg-white/5'}`}>{d}</button>
        ))}
      </div>
    </section>
  );
}

/** The compass grid, with the user's plan picture (if any) behind it to trace over. */
function HomeGrid({ home, selected, onSelect, roomLabel }: { home: HomeLayout; selected: VastuZone | null; onSelect: (z: VastuZone) => void; roomLabel: (id: string) => string }) {
  const [plan, setPlan] = useState<{ url: string; revoke: () => void } | null>(null);
  const [turn, setTurn] = useState(0);
  const [size, setSize] = useState(100);
  const [see, setSee] = useState(55);
  const [planNote, setPlanNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => () => plan?.revoke(), [plan]);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setPlanNote('Opening your plan…');
    const r = await loadPlanPicture(f);
    if (!r.ok) {
      setPlanNote(r.reason === 'too_big' ? 'That file is over 25 MB. Please pick a smaller picture or PDF.' : r.reason === 'not_a_plan' ? 'Please pick a photo or a PDF of your plan.' : "We couldn't open that file. Try a photo of the plan instead.");
      return;
    }
    plan?.revoke();
    setPlan(r);
    setTurn(0);
    setSize(100);
    setPlanNote(null);
  };
  const missing = new Set(home.missing ?? []);
  return (
    <div className="flex flex-col gap-2">
      <div className="relative w-full max-w-sm aspect-square self-center rounded-xl overflow-hidden border border-white/15">
        {plan && (
          <img src={plan.url} alt="Your plan, shown only on this phone" aria-hidden="true"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
            style={{ transform: `rotate(${turn}deg) scale(${size / 100})`, opacity: see / 100 }} />
        )}
        <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-neon-blue z-10">N ▲</span>
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
          {GRID_ORDER.map((z) => {
            const gone = z !== 'C' && missing.has(z as VastuDirection);
            const rooms = home.cells[z] ?? [];
            return (
              <button key={z} type="button" aria-pressed={selected === z} onClick={() => onSelect(z)} aria-label={`${DIR_NAME[z]}: ${gone ? 'not part of the home' : rooms.length ? rooms.map(roomLabel).join(', ') : 'empty'}`}
                className={`border border-white/15 p-1 flex flex-col items-center justify-center gap-0.5 text-center ${selected === z ? 'ring-2 ring-neon-purple ring-inset' : ''} ${gone ? 'bg-black/70' : plan ? 'bg-black/10' : 'bg-white/[0.03]'}`}>
                <span className="text-[10px] text-white/50">{z === 'C' ? 'Centre' : z}</span>
                {gone ? <span className="text-[10px] text-rose-300">Not part</span> : rooms.slice(0, 3).map((r) => <span key={r} className="text-[10px] leading-tight rounded bg-black/50 px-1">{roomLabel(r)}</span>)}
                {!gone && rooms.length > 3 && <span className="text-[10px] text-white/50">+{rooms.length - 3}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      {!plan ? (
        <button type="button" onClick={() => fileRef.current?.click()} className="self-start min-h-10 px-3 rounded-full bg-white/5 text-xs flex items-center gap-1.5"><ImagePlus className="w-4 h-4" />Add your plan to trace (photo or PDF)</button>
      ) : (
        <div className="flex flex-col gap-1.5 text-xs text-white/60">
          <p>Turn the plan so its north is at the top, then tap each box to say what is there. The plan stays on this phone.</p>
          <label className="flex items-center gap-2">Turn <input type="range" min={0} max={359} value={turn} onChange={(e) => setTurn(Number(e.target.value))} className="flex-1" /> {turn}°</label>
          <label className="flex items-center gap-2">Size <input type="range" min={50} max={200} value={size} onChange={(e) => setSize(Number(e.target.value))} className="flex-1" /> {size}%</label>
          <label className="flex items-center gap-2">See-through <input type="range" min={15} max={100} value={see} onChange={(e) => setSee(Number(e.target.value))} className="flex-1" /></label>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setTurn((turn + 90) % 360)} className="min-h-10 px-3 rounded-full bg-white/5">Turn 90°</button>
            <button type="button" onClick={() => { plan.revoke(); setPlan(null); }} className="min-h-10 px-3 rounded-full bg-white/5 flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" />Remove plan</button>
          </div>
        </div>
      )}
      {planNote && <p className="text-xs text-amber-200">{planNote}</p>}
    </div>
  );
}

function HomeResult({ reading, texts, roomLabel, onMuhurat }: { reading: HomeReading; texts: Record<string, ExplainText>; roomLabel: (id: string) => string; onMuhurat: () => void }) {
  const band = texts[`vastu.home.band.${reading.band}`];
  const worst = useMemo(() => {
    const m = new Map<VastuZone, HomeFindingRating | 'missing'>();
    for (const z of reading.zones) {
      if (z.missing) m.set(z.zone, 'missing');
      else if (z.rooms.some((r) => r.rating === 'avoid')) m.set(z.zone, 'avoid');
      else if (z.rooms.some((r) => r.rating === 'fine')) m.set(z.zone, 'fine');
      else if (z.rooms.length) m.set(z.zone, 'good');
    }
    return m;
  }, [reading]);
  const zoneCls = (z: VastuZone) => {
    const w = worst.get(z);
    return w === 'missing' ? 'bg-black/70' : w === 'avoid' ? 'bg-rose-500/25' : w === 'fine' ? 'bg-amber-400/15' : w === 'good' ? 'bg-emerald-500/20' : 'bg-white/[0.03]';
  };
  const title = (f: HomeReading['findings'][number]) =>
    f.area === 'room' && f.room && f.zone ? `${roomLabel(f.room)} in the ${DIR_NAME[f.zone]}` :
    f.area === 'centre' && f.room ? `${roomLabel(f.room)} in the centre` :
    f.id === 'door.pada' && reading.detail?.pada ? `Main door in pada ${reading.detail.pada.side}${reading.detail.pada.pada} (${reading.detail.pada.name})` :
    f.area === 'door' && f.zone ? `Main door facing ${DIR_NAME[f.zone]}` :
    texts[f.key]?.title ?? '';
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3" aria-label="Your Vastu reading">
      <div className="flex items-center gap-3">
        <div className="w-20 h-20 rounded-full border-4 border-neon-purple/60 flex flex-col items-center justify-center shrink-0">
          <span className="text-2xl font-bold">{reading.score}</span>
          <span className="text-[10px] text-white/50">out of 100</span>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-base font-bold">{band?.title ?? BAND_WORD[reading.band]}</p>
          {band && <p className="text-xs text-white/70">{band.simple}</p>}
        </div>
      </div>
      <div className="grid grid-cols-3 w-40 self-center aspect-square rounded-lg overflow-hidden border border-white/15" aria-hidden="true">
        {GRID_ORDER.map((z) => <span key={z} className={`border border-white/10 flex items-center justify-center text-[10px] ${zoneCls(z)}`}>{z === 'C' ? '•' : z}</span>)}
      </div>
      <ul className="flex flex-col gap-2">
        {reading.findings.map((f) => (
          <li key={f.id} className="rounded-xl bg-black/20 p-2 flex flex-col gap-1">
            <p className="text-sm font-bold">{title(f)} <span className={`text-xs font-normal ${RATING_CLS[f.rating]}`}>· {RATING_WORD[f.rating]}</span></p>
            {texts[f.key] && <p className="text-xs text-white/70">{texts[f.key].simple}</p>}
            {f.remedyKey && texts[f.remedyKey] && (
              <p className="text-xs text-emerald-200/90"><span className="font-bold">{texts[f.remedyKey].title}: </span>{texts[f.remedyKey].simple}</p>
            )}
          </li>
        ))}
      </ul>
      {reading.detail && reading.detail.rooms.some((r) => r.zone16) && (
        <details className="rounded-xl bg-black/20 p-2">
          <summary className="text-sm font-bold cursor-pointer">Each room in the 16 zones</summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {reading.detail.rooms.filter((r) => r.zone16).map((r) => (
              <li key={r.index} className="text-xs text-white/70"><b>{roomLabel(r.room)}</b>: {texts[`vastu.zone16.${r.zone16}`]?.title ?? r.zone16}. {texts[`vastu.zone16.${r.zone16}`]?.simple ?? ''}</li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-[11px] text-white/45">{texts['vastu.home.disclaimer']?.simple ?? 'Vastu is a tradition, not a science or a guarantee. For any building work, please ask a qualified consultant and an engineer.'}</p>
      <button type="button" onClick={onMuhurat} className="self-start min-h-10 px-3 rounded-full bg-white/5 text-xs">Find a good day to move in (Griha Pravesh)</button>
    </section>
  );
}

/** Round 3: how the home lines up with the person's chart and name. */
function FitResult({ fit, texts }: { fit: HomeFit; texts: Record<string, ExplainText> }) {
  const band = texts[`vastu.fit.band.${fit.band}`];
  const line = (key: string, fallbackTitle: string) => (
    <li key={key} className="rounded-xl bg-black/20 p-2 flex flex-col gap-1">
      <p className="text-sm font-bold">{texts[key]?.title ?? fallbackTitle}</p>
      {texts[key] && <p className="text-xs text-white/70">{texts[key].simple}</p>}
    </li>
  );
  return (
    <section className="mt-4 rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-3" aria-label="Does this home suit you?">
      <p className="text-xs text-white/60">{texts['vastu.fit.intro']?.simple ?? 'Tradition links a person to the directions of their Moon sign, Lagna, running period and name.'}</p>
      <div>
        <p className="text-base font-bold">{band?.title ?? FIT_WORD[fit.band]}</p>
        {band && <p className="text-xs text-white/70">{band.simple}</p>}
      </div>
      <div className="flex flex-wrap gap-1.5" aria-label="Your supportive directions">
        {fit.supportive.map((s) => (
          <span key={s.direction} className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs">
            <b>{DIR_NAME[s.direction]}</b> · {s.from.map((f) => SOURCE_WORD[f]).join(', ')}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-white/50">
        Moon sign {RASHI_NAMES[fit.moon.rashi - 1]}{fit.lagna ? `, Lagna ${RASHI_NAMES[fit.lagna.rashi - 1]}` : ''}
        {fit.name ? `, name star ${NAKSHATRA_NAMES[fit.name.nakshatra - 1]}${fit.name.approximate ? ' (approximate)' : ''}` : ''}
        {fit.dasha ? `, running ${PLANET[fit.dasha.mahadasha]} period (${PLANET[fit.dasha.antardasha]} sub-period)` : ''}.
      </p>
      <ul className="flex flex-col gap-2">
        {fit.door && line(`vastu.fit.door.${fit.door.match}`, `Main door facing ${DIR_NAME[fit.door.facing]}`)}
        {fit.dasha && line(`vastu.fit.dasha.${fit.dasha.mahadasha}`, `${PLANET[fit.dasha.mahadasha]} period`)}
        {fit.dashaZone && line(`vastu.fit.zone.${fit.dashaZone.state}`, `The ${DIR_NAME[fit.dashaZone.zone]} of your home`)}
        {fit.name && line('vastu.fit.name', "Your name's direction")}
        <li className="rounded-xl bg-black/20 p-2 flex flex-col gap-1">
          <p className="text-sm font-bold">{texts['vastu.fit.tip.desk']?.title ?? 'Your desk'}: face {DIR_NAME[fit.tips.deskFacing]}</p>
          {texts['vastu.fit.tip.desk'] && <p className="text-xs text-white/70">{texts['vastu.fit.tip.desk'].simple}</p>}
        </li>
        {line('vastu.fit.tip.sleep', 'Your sleep')}
        {fit.aayadi && (
          <li className="rounded-xl bg-black/20 p-2 flex flex-col gap-1">
            <p className="text-sm font-bold">{texts['vastu.fit.aayadi.intro']?.title ?? 'Aayadi: the classical house measures'}</p>
            {texts['vastu.fit.aayadi.intro'] && <p className="text-xs text-white/60">{texts['vastu.fit.aayadi.intro'].simple}</p>}
            <p className="text-[11px] text-white/50">
              Area {fit.aayadi.areaSqFt} sq ft · Aaya {fit.aayadi.aaya} · Vyaya {fit.aayadi.vyaya} · Yoni {fit.aayadi.yoni} · house star {NAKSHATRA_NAMES[fit.aayadi.houseNakshatra - 1]} · your star {NAKSHATRA_NAMES[fit.aayadi.ownerNakshatra - 1]} ({fit.aayadi.ownerFrom === 'name' ? 'from your name' : 'from your birth'})
            </p>
            {(['aaya', 'yoni', 'tara'] as const).map((k) => {
              const ok = k === 'aaya' ? fit.aayadi!.aayaOk : k === 'yoni' ? fit.aayadi!.yoniOk : fit.aayadi!.taraOk;
              const t = texts[`vastu.fit.aayadi.${k}.${ok ? 'ok' : 'low'}`];
              return t ? <p key={k} className={`text-xs ${ok ? 'text-emerald-200/90' : 'text-amber-200/90'}`}><b>{t.title}:</b> {t.simple}</p> : null;
            })}
          </li>
        )}
      </ul>
      <p className="text-[11px] text-white/45">{texts['vastu.fit.disclaimer']?.simple ?? 'This is a traditional reading, not a prediction.'}</p>
    </section>
  );
}
