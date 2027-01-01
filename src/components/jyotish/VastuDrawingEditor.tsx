/**
 * Home Vastu check, round 4: detailed mode. The user draws their home to
 * scale: the outer size in feet, which way the top of the plan points, each
 * room as a box (drag to draw), "not part of the home" boxes for cut areas,
 * and the main door's spot on the outline. A photo or PDF of the plan can
 * sit behind the drawing to trace over. The picture stays on this phone, is
 * never uploaded or saved, and no AI reads it.
 */
import React, { useEffect, useRef, useState } from 'react';
import { DoorOpen, ImagePlus, Trash2 } from 'lucide-react';
import type { HomeDrawing, VastuGuide, VastuZone16 } from '../../lib/jyotishApi';
import { addBox, boxFrom, doorOnEdge, northOnPlan, removeBox, resize, type Point } from '../../lib/vastu/drawing';
import { loadPlanPicture } from '../../lib/vastu/planPicture';

const ZONES16: VastuZone16[] = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const TOP_CHOICES: Array<[number, string]> = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
const shortLabel = (label: string) => label.replace(/\s*\(.*\)\s*$/, '');

/** A stable colour for each kind of room, so boxes are easy to tell apart. */
function fillFor(room: string): string {
  if (room === 'cut') return 'rgba(0,0,0,0.75)';
  let h = 0;
  for (const c of room) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsla(${h}, 70%, 55%, 0.35)`;
}

export function VastuDrawingEditor({ drawing, onChange, guide, showRoads }: { drawing: HomeDrawing; onChange: (d: HomeDrawing) => void; guide: VastuGuide; showRoads: boolean }) {
  const [tool, setTool] = useState<string>('living');
  const [draft, setDraft] = useState<{ a: Point; b: Point } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [plan, setPlan] = useState<{ url: string; revoke: () => void } | null>(null);
  const [size, setSize] = useState(100);
  const [see, setSee] = useState(55);
  const [note, setNote] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => () => plan?.revoke(), [plan]);

  const d = drawing;
  const toPlan = (e: React.PointerEvent): Point | null => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toPlan(e);
    if (!p) return;
    setSelected(null);
    if (tool === 'door') {
      onChange({ ...d, door: doorOnEdge(d, p) });
      return;
    }
    svgRef.current?.setPointerCapture?.(e.pointerId);
    setDraft({ a: p, b: p });
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draft) return;
    const p = toPlan(e);
    if (p) setDraft({ a: draft.a, b: p });
  };
  const up = () => {
    if (!draft) return;
    const box = boxFrom(d, draft.a, draft.b, tool);
    setDraft(null);
    if (!box) { setNote('Drag across the drawing to make a box at least 1 foot each way.'); return; }
    setNote(null);
    onChange(addBox(d, box));
  };

  const pickPlan = async (f: File | undefined) => {
    if (!f) return;
    setNote('Opening your plan…');
    const r = await loadPlanPicture(f);
    if (!r.ok) {
      setNote(r.reason === 'too_big' ? 'That file is over 25 MB. Please pick a smaller picture or PDF.' : r.reason === 'not_a_plan' ? 'Please pick a photo or a PDF of your plan.' : "We couldn't open that file. Try a photo of the plan instead.");
      return;
    }
    plan?.revoke();
    setPlan(r);
    setNote(null);
  };

  const label = (room: string) => (room === 'cut' ? 'Not part' : guide.rooms[room] ? shortLabel(guide.rooms[room].label) : room);
  const fontSize = Math.max(0.9, Math.min(d.width, d.height) / 22);
  const north = northOnPlan(d.topBearing);
  const cx = d.width / 2;
  const cy = d.height / 2;
  const arm = Math.min(d.width, d.height) * 0.18;
  const draftBox = draft ? boxFrom(d, draft.a, draft.b, tool) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs text-white/60">Width across the plan (feet)
          <input type="number" inputMode="decimal" min={1} max={5000} value={d.width} onChange={(e) => onChange(resize(d, Number(e.target.value), d.height))}
            className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60">Depth, top to bottom (feet)
          <input type="number" inputMode="decimal" min={1} max={5000} value={d.height} onChange={(e) => onChange(resize(d, d.width, Number(e.target.value)))}
            className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white" />
        </label>
      </div>

      <div className="flex flex-col gap-1" role="group" aria-label="Which way the top of the plan points">
        <span className="text-xs text-white/60">The top of my plan points to</span>
        <div className="flex flex-wrap gap-1.5">
          {TOP_CHOICES.map(([deg, l]) => (
            <button key={l} type="button" aria-pressed={Math.round(d.topBearing) === deg} onClick={() => onChange({ ...d, topBearing: deg })}
              className={`min-h-10 min-w-11 rounded-xl text-xs font-bold ${Math.round(d.topBearing) === deg ? 'bg-neon-purple/30' : 'bg-white/5'}`}>{l}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-white/60">Exact <input type="range" min={0} max={359} value={Math.round(d.topBearing)} onChange={(e) => onChange({ ...d, topBearing: Number(e.target.value) })} className="flex-1" /> {Math.round(d.topBearing)}°</label>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs text-white/60">Pick what to draw, then drag across the drawing. Tap a box to delete it.</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="What to draw">
          {Object.entries(guide.rooms).map(([id, r]) => (
            <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)}
              className={`min-h-10 px-3 rounded-full text-xs ${tool === id ? 'bg-neon-purple/30 font-bold' : 'bg-white/5'}`}>{shortLabel(r.label)}</button>
          ))}
          <button type="button" aria-pressed={tool === 'cut'} onClick={() => setTool('cut')} className={`min-h-10 px-3 rounded-full text-xs ${tool === 'cut' ? 'bg-rose-500/30 font-bold' : 'bg-white/5'}`}>Not part of my home</button>
          <button type="button" aria-pressed={tool === 'door'} onClick={() => setTool('door')} className={`min-h-10 px-3 rounded-full text-xs flex items-center gap-1 ${tool === 'door' ? 'bg-neon-blue/30 font-bold' : 'bg-white/5'}`}><DoorOpen className="w-3.5 h-3.5" />Main door</button>
        </div>
      </div>

      <div className="relative w-full self-center rounded-xl overflow-hidden border border-white/15 bg-white/[0.03]" style={{ aspectRatio: `${d.width} / ${d.height}` }}>
        {plan && (
          <img src={plan.url} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
            style={{ transform: `scale(${size / 100})`, opacity: see / 100 }} />
        )}
        <svg ref={svgRef} viewBox={`0 0 ${d.width} ${d.height}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full touch-none"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDraft(null)} role="img" aria-label="Your home drawn to scale">
          <rect x={d.width / 3} y={d.height / 3} width={d.width / 3} height={d.height / 3} fill="none" stroke="rgba(255,255,255,0.25)" strokeDasharray={`${fontSize / 2} ${fontSize / 2}`} strokeWidth={fontSize / 12} />
          <g transform={`rotate(${north} ${cx} ${cy})`} aria-hidden="true">
            <line x1={cx} y1={cy} x2={cx} y2={cy - arm} stroke="#00F0FF" strokeWidth={fontSize / 8} />
            <text x={cx} y={cy - arm - fontSize * 0.3} fontSize={fontSize} fill="#00F0FF" textAnchor="middle" fontWeight="bold">N</text>
          </g>
          {d.boxes.map((b, i) => (
            <g key={i} onPointerDown={(e) => { e.stopPropagation(); setSelected(i); }}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={fillFor(b.room)} stroke={selected === i ? '#B026FF' : 'rgba(255,255,255,0.5)'} strokeWidth={fontSize / (selected === i ? 5 : 12)} />
              <text x={b.x + b.w / 2} y={b.y + b.h / 2} fontSize={Math.min(fontSize, b.h / 2)} fill="white" textAnchor="middle" dominantBaseline="middle">{label(b.room)}</text>
            </g>
          ))}
          {draftBox && <rect x={draftBox.x} y={draftBox.y} width={draftBox.w} height={draftBox.h} fill={fillFor(tool)} stroke="#B026FF" strokeWidth={fontSize / 8} />}
          {d.door && <circle cx={d.door.x} cy={d.door.y} r={fontSize * 0.6} fill="#00F0FF" stroke="white" strokeWidth={fontSize / 10} />}
        </svg>
      </div>

      {selected !== null && d.boxes[selected] && (
        <button type="button" onClick={() => { onChange(removeBox(d, selected)); setSelected(null); }} className="self-start min-h-10 px-3 rounded-full bg-rose-500/20 text-xs flex items-center gap-1">
          <Trash2 className="w-3.5 h-3.5" />Delete {label(d.boxes[selected].room)}
        </button>
      )}
      {!d.door && <p className="text-xs text-white/50">Pick Main door, then tap where the door is on the outline.</p>}

      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { void pickPlan(e.target.files?.[0]); e.target.value = ''; }} />
      {!plan ? (
        <button type="button" onClick={() => fileRef.current?.click()} className="self-start min-h-10 px-3 rounded-full bg-white/5 text-xs flex items-center gap-1.5"><ImagePlus className="w-4 h-4" />Add your plan to trace (photo or PDF)</button>
      ) : (
        <div className="flex flex-col gap-1.5 text-xs text-white/60">
          <p>Set the outer size so the outline matches your plan, then draw over it. The plan stays on this phone.</p>
          <label className="flex items-center gap-2">Size <input type="range" min={50} max={200} value={size} onChange={(e) => setSize(Number(e.target.value))} className="flex-1" /> {size}%</label>
          <label className="flex items-center gap-2">See-through <input type="range" min={15} max={100} value={see} onChange={(e) => setSee(Number(e.target.value))} className="flex-1" /></label>
          <button type="button" onClick={() => { plan.revoke(); setPlan(null); }} className="self-start min-h-10 px-3 rounded-full bg-white/5 flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" />Remove plan</button>
        </div>
      )}

      {showRoads && (
        <label className="flex flex-col gap-1 text-xs text-white/60">Does a road run straight into the plot? From which direction?
          <select value={d.roadHits ?? ''} onChange={(e) => onChange({ ...d, roadHits: (e.target.value || undefined) as VastuZone16 | undefined })}
            className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
            <option value="">No road runs straight into it</option>
            {ZONES16.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </label>
      )}
      {note && <p className="text-xs text-amber-200">{note}</p>}
    </div>
  );
}
