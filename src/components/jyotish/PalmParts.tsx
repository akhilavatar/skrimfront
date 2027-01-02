/**
 * Palm reading parts (palmistry, Jan 2027): the choice buttons, the photo with
 * the found hand drawn on it (memory only), the palm-line quiz and the reading.
 */
import React, { useEffect, useState } from 'react';
import { Briefcase, Brain, Heart, Sparkles, Trash2, Zap, ZoomIn, ZoomOut } from 'lucide-react';
import { deletePalm, getPalm, getTexts, PALM_OPTIONS, type ExplainText, type PalmAnswers, type PalmReading } from '../../lib/jyotishApi';
import { useJyotishUi } from '../../hooks/useJyotishUi';
import type { HandFound } from '../../lib/palmMeasure';
import type { FoundField, FoundLines } from '../../lib/palmLines';
import { DRAWINGS, PalmShapeSvg, PalmThumb, photoMap, type FrameMap } from './palmDrawings';

type Say = (k: string) => ExplainText | undefined;

export function Choice({ label, hint, value, options, labels, onPick }: { label: string; hint?: string; value: string | null; options: string[]; labels: Record<string, string>; onPick: (v: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-sm font-bold mb-1">{label}</legend>
      {hint && <p className="text-[11px] text-white/50 -mt-1">{hint}</p>}
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => onPick(o)}
            className={`min-h-11 rounded-xl border px-2 text-xs font-bold text-left ${value === o ? 'bg-neon-blue/20 border-neon-blue/40' : 'bg-white/[0.04] border-white/10 text-white/75'}`}>
            {labels[o] ?? o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** A box on the photo, 0–1 across and down. */
export interface PhotoBox { x: number; y: number; w: number; h: number }

/** The user's photo with the found hand drawn on it (memory only). With `focus`, it zooms to that box. */
export function HandPhoto({ url, found, focus, className, children }: { url: string; found: HandFound | null; focus?: PhotoBox | null; className?: string; children?: React.ReactNode }) {
  const [lines, setLines] = useState<Array<[number, number]>>([]);
  useEffect(() => { if (found) void import('../../lib/palmMeasure').then((m) => setLines(m.HAND_LINES)); }, [found]);
  const k = focus ? Math.min(3.5, Math.max(1, 1 / Math.max(focus.w, focus.h))) : 1;
  const cx = focus ? focus.x + focus.w / 2 : 0.5;
  const cy = focus ? focus.y + focus.h / 2 : 0.5;
  const zoom: React.CSSProperties = k > 1
    ? { transform: `translate(${(0.5 - cx) * 100}%, ${(0.5 - cy) * 100}%) scale(${k})`, transformOrigin: `${cx * 100}% ${cy * 100}%` }
    : {};
  return (
    <div className={`relative overflow-hidden border border-white/10 bg-black ${className ?? 'mx-auto w-full max-w-xs rounded-2xl'}`}>
      <div className="relative transition-transform duration-300" style={zoom}>
        <img src={url} alt={'Your palm (stays on this phone)'} className="block w-full h-auto" />
        {(found || children) && (
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
            {found && lines.map(([a, b]) => (
              <line key={`${a}-${b}`} x1={found.points[a].x} y1={found.points[a].y} x2={found.points[b].x} y2={found.points[b].y} stroke="rgba(56,189,248,0.6)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            ))}
            {found && found.points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={0.007} fill="rgba(168,85,247,0.9)" />)}
            {children}
          </svg>
        )}
      </div>
    </div>
  );
}

/** Height over width of a photo, once it has loaded. */
function usePhotoAspect(url: string | null): number | null {
  const [aspect, setAspect] = useState<number | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    const img = new Image();
    img.onload = () => { if (live && img.naturalWidth) setAspect(img.naturalHeight / img.naturalWidth); };
    img.src = url;
    return () => { live = false; };
  }, [url]);
  return aspect;
}

/** A small square cut of the user's photo around `box`, with drawings on top (0–1 coordinates). */
function PhotoCrop({ url, aspect, box, children }: { url: string; aspect: number; box: PhotoBox; children?: React.ReactNode }) {
  return (
    <svg viewBox={`${box.x} ${box.y * aspect} ${box.w} ${box.h * aspect}`} preserveAspectRatio="xMidYMid slice" className="w-14 h-14 rounded-lg bg-black shrink-0" aria-hidden>
      <image href={url} x={0} y={0} width={1} height={aspect} preserveAspectRatio="none" />
      <g transform={`scale(1 ${aspect})`}>{children}</g>
    </svg>
  );
}

/** Colours for the lines the phone found. */
export const FOUND_COLOR: Record<FoundField, string> = { heart: 'rgb(251,113,133)', head: 'rgb(56,189,248)', life: 'rgb(74,222,128)', fate: 'rgb(250,204,21)' };
export const FOUND_FIELDS: FoundField[] = ['heart', 'head', 'life', 'fate'];

/** The lines the phone found, drawn over the photo (use inside HandPhoto). */
export function FoundLinesSvg({ lines, map, only }: { lines: FoundLines; map: FrameMap; only?: FoundField }) {
  return (
    <>
      {FOUND_FIELDS.filter((f) => (!only || f === only) && lines[f]?.value && lines[f]!.path.length > 1).map((f) => (
        <polyline key={f} points={lines[f]!.path.map((p) => map(p).join(',')).join(' ')} fill="none" stroke={FOUND_COLOR[f]}
          strokeWidth={only ? 2 : 3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={only ? '4 3' : undefined} vectorEffect="non-scaling-stroke" />
      ))}
    </>
  );
}

/** Which of the found lines the answers still match (the user may have changed some). */
export function autoOf(a: PalmAnswers, lines: FoundLines | null): NonNullable<PalmAnswers['auto']> {
  if (!lines) return [];
  return FOUND_FIELDS.filter((f) => lines[f]?.value && a[f] === lines[f]!.value);
}

/** The area on the photo where a line (or the mounts) usually sits: every drawing for it, plus what was found. */
function usualBox(field: string, map: FrameMap, lines: FoundLines | null): PhotoBox {
  const pts: Array<[number, number]> = [];
  for (const shape of Object.values(DRAWINGS[field] ?? {})) {
    for (const p of shape.paths ?? []) for (const part of p.d) for (const q of part) pts.push(map(q));
    for (const c of shape.circles ?? []) { pts.push(map([c.c[0] - c.r, c.c[1] - c.r])); pts.push(map([c.c[0] + c.r, c.c[1] + c.r])); }
  }
  for (const q of lines?.[field as FoundField]?.path ?? []) pts.push(map(q));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const pad = 0.03;
  const x = Math.max(0, Math.min(...xs) - pad);
  const y = Math.max(0, Math.min(...ys) - pad);
  return { x, y, w: Math.min(1, Math.max(...xs) + pad) - x, h: Math.min(1, Math.max(...ys) + pad) - y };
}

const LINE_FIELDS = ['life', 'head', 'heart', 'fate', 'sun', 'marriage'] as const;
type LineField = (typeof LINE_FIELDS)[number];
const LINE_Q: Record<LineField, string> = {
  life: 'Life line: the curve around the base of your thumb',
  head: 'Head line: across the middle of your palm',
  heart: 'Heart line: the top line, below your fingers',
  fate: 'Fate line: up the middle towards the middle finger',
  sun: 'Sun line: up towards the ring finger',
  marriage: 'Marriage lines: short lines on the side, below the little finger',
};

/**
 * Round P3/P4: pick each line from drawings. On a photo, the usual spot of the
 * line glows and the view zooms to it; each drawing sits beside the same spot
 * of the user's own photo; a line the phone found is marked. "Not sure" keeps
 * the line empty and the reading shows its general meaning.
 */
export function PalmLineQuiz({ photo, found, lines, answers, say, saving, error, onDone, onBack }: {
  photo: string | null; found: HandFound | null; lines: FoundLines | null; answers: PalmAnswers; say: Say; saving: boolean; error: string;
  onDone: (a: PalmAnswers) => void; onBack: () => void;
}) {
  const { t: ui } = useJyotishUi();
  const [a, setA] = useState<PalmAnswers>(answers);
  const [step, setStep] = useState(0);
  const [zoomed, setZoomed] = useState(true);
  const aspect = usePhotoAspect(photo);
  const fields = [...LINE_FIELDS, 'mounts'] as const;
  const field = fields[step];
  const title = (f: string, v: string) => say(`palm.${f}.${v}`)?.title ?? v.replace(/_/g, ' ');
  const map = found ? photoMap(found.points) : null;
  const box = map ? usualBox(field, map, lines) : null;
  const shown = field === 'mounts' ? a.mounts.map((m) => DRAWINGS.mounts[m]) : a[field] ? [DRAWINGS[field][a[field]!]] : [];
  const foundHere = field !== 'mounts' ? lines?.[field as FoundField] : undefined;
  const canFind = (FOUND_FIELDS as string[]).includes(field);
  const last = step === fields.length - 1;
  const glow = map && (
    <>
      {Object.values(DRAWINGS[field]).map((sh, i) => <PalmShapeSvg key={`g${i}`} shape={sh} map={map} color="rgba(255,255,255,0.16)" scale={5} />)}
    </>
  );
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[11px] text-white/50">{ui('ui.palm.step', 'Step')} {step + 1} / {fields.length}</p>
      <h2 className="text-base font-bold">{field === 'mounts' ? ui('ui.palm.q.mounts', 'Fleshy pads that stand out (up to 3)') : ui(`ui.palm.q.${field}`, LINE_Q[field])}</h2>
      {photo && (
        <HandPhoto url={photo} found={null} focus={zoomed ? box : null}>
          {glow}
          {map && lines && canFind && <FoundLinesSvg lines={lines} map={map} only={field as FoundField} />}
          {map && shown.map((sh, i) => <PalmShapeSvg key={i} shape={sh} map={map} />)}
        </HandPhoto>
      )}
      {photo && map && (
        <div className="flex items-center justify-between gap-2 -mt-1">
          <p className="text-[11px] text-white/55">{ui('ui.palm.glow_hint', 'Look in the lit-up area of your photo.')}</p>
          <button type="button" onClick={() => setZoomed((z) => !z)} className="min-h-10 px-3 rounded-full bg-white/[0.06] border border-white/10 text-xs flex items-center gap-1 shrink-0">
            {zoomed ? <ZoomOut className="w-4 h-4" aria-hidden /> : <ZoomIn className="w-4 h-4" aria-hidden />}
            {zoomed ? ui('ui.palm.whole_hand', 'Whole hand') : ui('ui.palm.zoom_in', 'Zoom in')}
          </button>
        </div>
      )}
      {photo && !found && <p className="text-[11px] text-white/50">{ui('ui.palm.no_overlay', 'Your hand wasn\'t found in the photo, so the drawings show on a plain palm.')}</p>}
      {canFind && foundHere?.value && (
        <p className="text-xs rounded-xl bg-white/[0.04] border border-white/10 p-2" style={{ borderColor: FOUND_COLOR[field as FoundField] }}>
          {ui('ui.palm.found_line', 'Found on your photo (dotted line):')} <b>{title(field, foundHere.value)}</b>. {ui('ui.palm.found_fix', 'Pick another drawing if it looks wrong.')}
        </p>
      )}
      {canFind && lines && !foundHere?.value && (
        <p className="text-xs text-amber-100/85 rounded-xl bg-amber-500/10 border border-amber-400/20 p-2">{ui('ui.palm.not_clear', 'This line wasn\'t clear on your photo. Compare the drawings with your hand below, or tap Not sure.')}</p>
      )}
      {field === 'life' && say('palm.life_note') && <p className="text-[11px] text-emerald-100/85 rounded-xl bg-emerald-500/10 border border-emerald-400/20 p-2">{say('palm.life_note')!.simple}</p>}
      <div className="grid grid-cols-2 gap-2">
        {PALM_OPTIONS[field].map((v) => {
          const on = field === 'mounts' ? a.mounts.includes(v as PalmAnswers['mounts'][number]) : a[field] === v;
          const full = field === 'mounts' && !on && a.mounts.length >= 3;
          const isFound = foundHere?.value === v;
          return (
            <button key={v} type="button" aria-pressed={on} disabled={full}
              onClick={() => setA((x) => field === 'mounts'
                ? { ...x, mounts: on ? x.mounts.filter((m) => m !== v) : [...x.mounts, v as PalmAnswers['mounts'][number]] }
                : { ...x, [field]: x[field] === v ? null : v })}
              className={`min-h-20 rounded-xl border p-1.5 flex flex-col gap-1 text-left disabled:opacity-40 ${on ? 'bg-pink-500/15 border-pink-400/50' : 'bg-white/[0.04] border-white/10'}`}>
              <span className="flex items-center gap-1.5">
                <PalmThumb field={field} value={v} className="w-10 h-14 shrink-0" />
                {photo && map && box && aspect && (
                  <PhotoCrop url={photo} aspect={aspect} box={box}>
                    <PalmShapeSvg shape={DRAWINGS[field][v]} map={map} />
                  </PhotoCrop>
                )}
              </span>
              <span className="text-xs font-bold leading-tight">{title(field, v)}</span>
              {isFound && <span className="text-[10px] font-bold" style={{ color: FOUND_COLOR[field as FoundField] }}>{ui('ui.palm.found_badge', 'Found on your photo')}</span>}
            </button>
          );
        })}
      </div>
      {field !== 'mounts' && (
        <button type="button" aria-pressed={a[field] === null} onClick={() => setA((x) => ({ ...x, [field]: null }))}
          className={`min-h-11 rounded-xl border px-3 text-xs font-bold text-left ${a[field] === null ? 'bg-neon-blue/20 border-neon-blue/40' : 'bg-white/[0.04] border-white/10 text-white/75'}`}>
          {ui('ui.palm.not_sure', 'Not sure: show the general meaning')}
        </button>
      )}
      {field === 'mounts' && <p className="text-[11px] text-white/45">{ui('ui.palm.skip_hint_mounts', 'Not sure? Leave them empty and go on.')}</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => (step === 0 ? onBack() : setStep(step - 1))} className="min-h-12 rounded-2xl bg-white/[0.06] border border-white/10 text-sm">{ui('ui.palm.back', 'Back')}</button>
        {last ? (
          <button type="button" disabled={saving} onClick={() => onDone({ ...a, auto: autoOf(a, lines) })} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold disabled:opacity-50">
            {saving ? ui('ui.palm.saving', 'Saving…') : ui('ui.palm.see_reading', 'See my palm reading')}
          </button>
        ) : (
          <button type="button" onClick={() => setStep(step + 1)} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold">{ui('ui.palm.next', 'Next')}</button>
        )}
      </div>
    </div>
  );
}

const SECTION_ICON: Record<string, React.ReactNode> = {
  nature: <Sparkles className="w-5 h-5 text-neon-purple" aria-hidden />,
  mind: <Brain className="w-5 h-5 text-sky-300" aria-hidden />,
  love: <Heart className="w-5 h-5 text-pink-300" aria-hidden />,
  work: <Briefcase className="w-5 h-5 text-amber-300" aria-hidden />,
  energy: <Zap className="w-5 h-5 text-emerald-300" aria-hidden />,
};

export function PalmReadingView({ profileId, answers, reading, say, onEdit, onRetake, onDeleted }: {
  profileId: string; answers: PalmAnswers; reading: PalmReading; say: Say; onEdit: () => void; onRetake: () => void; onDeleted: () => void;
}) {
  const { t: ui } = useJyotishUi();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await deletePalm(profileId); onDeleted(); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-white/55">
        {answers.hand === 'left' ? ui('ui.palm.left', 'Left hand') : ui('ui.palm.right', 'Right hand')} · {answers.source === 'photo' ? ui('ui.palm.from_photo', 'measured from your photo') : ui('ui.palm.from_quiz', 'from the quiz')}
      </p>
      {reading.sections.map((s) => (
        <section key={s.id} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">{SECTION_ICON[s.id]}{say(`palm.section.${s.id}`)?.title ?? s.id}</h2>
          {s.keys.length === 0 && <p className="text-xs text-white/50">{ui('ui.palm.section_empty', 'Pick the lines for this part to see it.')}</p>}
          {s.keys.map((k) => say(k) && (
            <div key={k}>
              <p className="text-sm font-bold">
                {say(k)!.title}
                {k.startsWith('palm.general.') && <span className="ml-1.5 text-[10px] font-bold text-white/55 rounded-full border border-white/20 px-1.5 py-0.5 align-middle">{ui('ui.palm.general_badge', 'general')}</span>}
                {(answers.auto ?? []).some((f) => k.startsWith(`palm.${f}.`)) && <span className="ml-1.5 text-[10px] font-bold text-emerald-200 rounded-full border border-emerald-300/30 px-1.5 py-0.5 align-middle">{ui('ui.palm.found_short', 'found on your photo')}</span>}
              </p>
              <p className="text-sm text-white/75">{say(k)!.simple}</p>
            </div>
          ))}
        </section>
      ))}
      {(reading.general?.length ?? 0) > 0 && <p className="text-xs text-white/55">{ui('ui.palm.general_note', 'Parts marked "general" show what that line means in general. Pick the line for a reading of your own.')}</p>}
      <button type="button" onClick={onEdit} className="min-h-11 rounded-2xl bg-white/[0.08] border border-white/15 text-sm font-bold">{ui('ui.palm.edit', 'Change my palm lines')}</button>
      <button type="button" onClick={onRetake} className="min-h-11 rounded-2xl bg-white/[0.04] border border-white/10 text-sm">{ui('ui.palm.redo', 'Measure my hand again')}</button>
      {!confirm ? (
        <button type="button" onClick={() => setConfirm(true)} className="min-h-11 text-sm text-red-300 flex items-center justify-center gap-1"><Trash2 className="w-4 h-4" aria-hidden />{ui('ui.palm.delete', 'Delete my palm reading')}</button>
      ) : (
        <div className="rounded-2xl bg-red-500/10 border border-red-400/25 p-3 flex flex-col gap-2">
          <p className="text-sm">{ui('ui.palm.delete_q', 'Delete your saved palm answers? You can measure again any time.')}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => void remove()} className="min-h-11 rounded-xl bg-red-500/30 border border-red-400/40 text-sm font-bold">{ui('ui.palm.delete_yes', 'Delete')}</button>
            <button type="button" onClick={() => setConfirm(false)} className="min-h-11 rounded-xl bg-white/[0.06] border border-white/10 text-sm">{ui('ui.palm.keep', 'Keep')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The palm reading inside the full report (own profile only). Shows nothing
 * when no palm answers are saved, so the report never waits on it.
 */
export function PalmReportSection({ profileId, lang, Section }: {
  profileId: string; lang: string;
  Section: (p: { id?: string; title: string; children: React.ReactNode }) => React.ReactElement;
}) {
  const [data, setData] = useState<{ reading: PalmReading; texts: Record<string, ExplainText> } | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const r = await getPalm(profileId);
      if (!r.reading) return;
      const texts = await getTexts(r.reading.keys, lang);
      if (live) setData({ reading: r.reading, texts });
    })().catch(() => { /* the report stands without it */ });
    return () => { live = false; };
  }, [profileId, lang]);
  if (!data) return null;
  const say = (k: string) => data.texts[k];
  return (
    <Section id="palm" title={say('palm.intro')?.title ?? 'Your palm reading'}>
      {say('palm.intro') && <p className="text-[13px] text-neutral-700">{say('palm.intro')!.simple}</p>}
      {data.reading.sections.filter((s) => s.keys.length > 0).map((s) => (
        <div key={s.id}>
          <p className="text-[13px] font-bold text-violet-800">{say(`palm.section.${s.id}`)?.title ?? s.id}</p>
          {s.keys.map((k) => say(k) && <p key={k} className="text-[13px] text-neutral-800"><b>{say(k)!.title}.</b> {say(k)!.simple}</p>)}
        </div>
      ))}
      {say('palm.disclaimer') && <p className="text-[11px] text-neutral-500">{say('palm.disclaimer')!.simple}</p>}
    </Section>
  );
}
