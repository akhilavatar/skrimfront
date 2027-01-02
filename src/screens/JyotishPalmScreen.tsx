/**
 * Palm reading (palmistry, Jan 2027). Own hand only (the "self" profile).
 *
 * Round P2: take a photo of your palm (or pick one from the gallery). The hand
 * is found and measured on the phone (MediaPipe Hand Landmarker, served by this
 * app, loaded only here). We keep three numbers: palm length to width, middle
 * finger to palm, index to ring finger. The photo stays in memory for this
 * screen only and is never uploaded or saved. If the hand isn't found, or the
 * camera isn't available (for example a phone on a laptop's http address),
 * the basics are picked from a short quiz instead.
 *
 * Round P4: the heart, head and life lines (and the fate line when clear) are
 * found on the same photo with plain image maths (palmLines.ts, no AI, nothing
 * uploaded), so picking the hand is enough for a full reading. Any line can be
 * checked or changed in the guided steps.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Camera, ChevronLeft, Hand, ImagePlus, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  EMPTY_PALM, getPalm, getTexts, listProfiles, PALM_OPTIONS, savePalm,
  type BirthProfile, type ExplainText, type PalmAnswers, type PalmReading,
} from '../lib/jyotishApi';
import { useJyotishLang, useJyotishUi } from '../hooks/useJyotishUi';
import type { HandFound } from '../lib/palmMeasure';
import type { FoundLines } from '../lib/palmLines';
import { autoOf, Choice, FOUND_COLOR, FOUND_FIELDS, FoundLinesSvg, HandPhoto, PalmLineQuiz, PalmReadingView } from '../components/jyotish/PalmParts';
import { photoMap } from '../components/jyotish/palmDrawings';

type Step = 'loading' | 'not_self' | 'error' | 'start' | 'camera' | 'measuring' | 'basics' | 'lines' | 'reading';

const SHAPE_LABEL: Record<string, string> = { earth: 'Earth hand', air: 'Air hand', fire: 'Fire hand', water: 'Water hand' };
const FINGER_LABEL: Record<string, string> = { index_long: 'Index finger longer', equal: 'Index and ring about equal', ring_long: 'Ring finger longer' };
const LINE_NAME: Record<string, string> = { heart: 'Heart line', head: 'Head line', life: 'Life line', fate: 'Fate line' };
const THUMB_LABEL: Record<string, string> = { long: 'Long thumb', medium: 'Medium thumb', short: 'Short thumb' };

/** Same rules as the server (palm.ts), so the app can show the result at once. */
const shapeOf = (m: NonNullable<PalmAnswers['measures']>): PalmAnswers['shape'] =>
  m.palmRatio >= 1.15 ? (m.fingerRatio >= 0.8 ? 'water' : 'fire') : m.fingerRatio >= 0.8 ? 'air' : 'earth';
const fingersOf = (m: NonNullable<PalmAnswers['measures']>): PalmAnswers['fingers'] =>
  m.indexRing > 1.03 ? 'index_long' : m.indexRing < 0.97 ? 'ring_long' : 'equal';

export default function JyotishPalmScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const lang = useJyotishLang();
  const { t: ui } = useJyotishUi();
  const [step, setStep] = useState<Step>('loading');
  const [profile, setProfile] = useState<BirthProfile | null>(null);
  const [answers, setAnswers] = useState<PalmAnswers>(EMPTY_PALM);
  const [reading, setReading] = useState<PalmReading | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [photo, setPhoto] = useState<string | null>(null);
  const [found, setFound] = useState<HandFound | null>(null);
  const [lines, setLines] = useState<FoundLines | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  // The photo lives only in this screen's memory.
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  useEffect(() => {
    let live = true;
    setStep('loading');
    (async () => {
      const { profiles } = await listProfiles();
      const p = profiles.find((x) => x.id === id) ?? null;
      if (!live) return;
      setProfile(p);
      if (!p || p.relation !== 'self') { setStep('not_self'); return; }
      const [saved, t] = await Promise.all([
        getPalm(id),
        getTexts(['palm.intro', 'palm.privacy', 'palm.disclaimer', 'palm.life_note', ...Object.entries(PALM_OPTIONS).flatMap(([f, vs]) => vs.map((v) => `palm.${f}.${v}`)), ...['nature', 'mind', 'love', 'work', 'energy'].map((s) => `palm.section.${s}`), ...['life', 'head', 'heart', 'fate', 'sun', 'marriage'].map((f) => `palm.general.${f}`)], lang).catch(() => ({})),
      ]);
      if (!live) return;
      setTexts(t);
      if (saved.answers) {
        setAnswers(saved.answers);
        setReading(saved.reading);
        setStep('reading');
      } else setStep('start');
    })().catch((e) => { if (live) { setError(e.message); setStep('error'); } });
    return () => { live = false; };
  }, [id, lang, reload]);

  const say = (k: string) => texts[k];

  const measure = async (img: HTMLCanvasElement | HTMLImageElement, url: string) => {
    setPhoto((old) => { if (old) URL.revokeObjectURL(old); return url; });
    setStep('measuring');
    setNote('');
    try {
      const { findHand } = await import('../lib/palmMeasure');
      const f = await findHand(img);
      if (!f) {
        setFound(null);
        setLines(null);
        setNote(ui('ui.palm.not_found', "We couldn't find a hand in this photo. Try again with your open palm filling the frame, or pick the basics below."));
        setAnswers((a) => ({ ...a, source: 'quiz', measures: null, auto: [] }));
      } else {
        setFound(f);
        // The main lines, found on the same photo in memory; a line that isn't clear stays empty.
        let fl: FoundLines = {};
        try {
          const { findPalmLinesInImage } = await import('../lib/palmLines');
          fl = findPalmLinesInImage(img, f.points);
        } catch { /* the user picks the lines instead */ }
        setLines(fl);
        setAnswers((a) => {
          const next: PalmAnswers = { ...a, source: 'photo', measures: f.measures, shape: shapeOf(f.measures), fingers: fingersOf(f.measures), hand: f.side ?? a.hand };
          for (const k of FOUND_FIELDS) (next as unknown as Record<string, string | null>)[k] = fl[k]?.value ?? null;
          return { ...next, auto: autoOf(next, fl) };
        });
      }
    } catch {
      setFound(null);
      setLines(null);
      setNote(ui('ui.palm.engine_failed', "The hand finder couldn't start on this phone. You can pick the basics below instead."));
      setAnswers((a) => ({ ...a, source: 'quiz', measures: null, auto: [] }));
    }
    setStep('basics');
  };

  const fromFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => void measure(img, url);
    img.onerror = () => { URL.revokeObjectURL(url); setNote(ui('ui.palm.bad_image', "That picture couldn't be opened.")); };
    img.src = url;
  };

  const save = async (next: PalmAnswers, then: Step) => {
    setSaving(true);
    setError('');
    try {
      const r = await savePalm(id, next);
      setAnswers(r.answers);
      setReading(r.reading);
      setStep(then);
    } catch (e) {
      setError((e as Error).message);
    } finally { setSaving(false); }
  };

  const restart = () => {
    setFound(null);
    setLines(null);
    setPhoto((old) => { if (old) URL.revokeObjectURL(old); return null; });
    setStep('start');
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}`)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold truncate">{ui('ui.screen.palm', 'Palm reading')}</h1>
          {profile && <p className="text-xs text-white/50 truncate">{profile.name} · {ui('ui.palm.own_only', 'your own hand only')}</p>}
        </div>
      </header>
      <div className="p-4 flex flex-col gap-4">
        {step === 'loading' && <p className="text-sm text-white/50">{ui('ui.palm.loading', 'Loading…')}</p>}
        {step === 'error' && <EmptyState title="Couldn't load palm reading" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {step === 'not_self' && <EmptyState title={ui('ui.palm.self_only', 'Palm reading is for your own hand')} line={ui('ui.palm.self_only_line', 'Open it from your own profile. A photo of someone else\'s hand needs their consent, so we only read yours.')} actionLabel="Go back" onAction={() => navigate(-1)} />}

        {step === 'start' && (
          <>
            <p className="text-sm text-white/75 rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex gap-2">
              <Hand className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
              <span>{say('palm.intro')?.simple ?? 'Palmistry reads character and tendencies from the shape of the hand and its lines.'}</span>
            </p>
            <p className="text-xs text-emerald-100/85 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-3 flex gap-2">
              <Lock className="w-4 h-4 shrink-0" aria-hidden />
              <span>{say('palm.privacy')?.simple ?? 'The hand photo is measured on your phone and then dropped. We save only a few numbers and the line shapes you pick.'}</span>
            </p>
            <p className="text-xs text-white/60">{ui('ui.palm.how', 'Use your main hand (the one you write with), palm open, fingers together, in good light against a plain background.')}</p>
            <button type="button" onClick={() => setStep('camera')} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold flex items-center justify-center gap-2">
              <Camera className="w-5 h-5" aria-hidden />{ui('ui.palm.camera', 'Take a photo of my palm')}
            </button>
            <label className="min-h-12 rounded-2xl bg-white/[0.06] border border-white/15 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer">
              <ImagePlus className="w-5 h-5" aria-hidden />{ui('ui.palm.gallery', 'Choose a photo from my gallery')}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ''; }} />
            </label>
            <button type="button" onClick={() => { setAnswers((a) => ({ ...a, source: 'quiz', measures: null, auto: [] })); setStep('basics'); }} className="min-h-11 text-sm text-white/70 underline">
              {ui('ui.palm.no_photo', 'Skip the photo and answer a short quiz')}
            </button>
          </>
        )}

        {step === 'camera' && <PalmCamera onShot={(canvas, url) => void measure(canvas, url)} onCancel={() => setStep('start')} onUnavailable={() => { setNote(ui('ui.palm.no_camera', "The camera isn't available here (it needs https or this phone's own app). Choose a photo from your gallery or answer the quiz.")); setStep('start'); }} />}

        {step === 'measuring' && <p className="text-sm text-white/60">{ui('ui.palm.measuring', 'Finding your hand… this happens on your phone.')}</p>}

        {note && (step === 'start' || step === 'basics') && <p role="status" className="text-xs text-amber-100/85 rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3">{note}</p>}

        {step === 'basics' && (
          <>
            {photo && (
              <HandPhoto url={photo} found={lines && Object.values(lines).some((l) => l?.value) ? null : found}>
                {found && lines && <FoundLinesSvg lines={lines} map={photoMap(found.points)} />}
              </HandPhoto>
            )}
            {found && <p className="text-xs text-white/60">{ui('ui.palm.measured', 'Measured on your phone. Change anything that looks wrong.')}</p>}
            {found && lines && (
              <ul className="text-xs rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
                {FOUND_FIELDS.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className="w-3 h-1 rounded-full shrink-0" style={{ background: lines[f]?.value ? FOUND_COLOR[f] : 'rgba(255,255,255,0.2)' }} aria-hidden />
                    <span className="font-bold">{ui(`ui.palm.line.${f}`, LINE_NAME[f])}:</span>
                    <span className="text-white/70">{lines[f]?.value ? (say(`palm.${f}.${lines[f]!.value}`)?.title ?? lines[f]!.value!.replace(/_/g, ' ')) : ui('ui.palm.line_not_clear', 'not clear, general meaning for now')}</span>
                  </li>
                ))}
              </ul>
            )}
            <Choice label={ui('ui.palm.which_hand', 'Which hand is this?')} value={answers.hand} options={['right', 'left']} labels={{ right: ui('ui.palm.right', 'Right hand'), left: ui('ui.palm.left', 'Left hand') }} onPick={(v) => setAnswers((a) => ({ ...a, hand: v as PalmAnswers['hand'] }))} />
            <Choice label={ui('ui.palm.shape_q', 'Hand type')} hint={found ? undefined : ui('ui.palm.shape_hint', 'Square or long palm, short or long fingers.')} value={answers.shape} options={[...PALM_OPTIONS.shape]} labels={Object.fromEntries(PALM_OPTIONS.shape.map((v) => [v, say(`palm.shape.${v}`)?.title ?? SHAPE_LABEL[v]]))} onPick={(v) => setAnswers((a) => ({ ...a, shape: v as PalmAnswers['shape'] }))} />
            <Choice label={ui('ui.palm.fingers_q', 'Index and ring fingers')} value={answers.fingers} options={[...PALM_OPTIONS.fingers]} labels={Object.fromEntries(PALM_OPTIONS.fingers.map((v) => [v, say(`palm.fingers.${v}`)?.title ?? FINGER_LABEL[v]]))} onPick={(v) => setAnswers((a) => ({ ...a, fingers: v as PalmAnswers['fingers'] }))} />
            <Choice label={ui('ui.palm.thumb_q', 'Thumb (held against the index finger, where does its tip reach?)')} value={answers.thumb} options={[...PALM_OPTIONS.thumb]} labels={Object.fromEntries(PALM_OPTIONS.thumb.map((v) => [v, say(`palm.thumb.${v}`)?.title ?? THUMB_LABEL[v]]))} onPick={(v) => setAnswers((a) => ({ ...a, thumb: v as PalmAnswers['thumb'] }))} />
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            {found ? (
              <>
                <button type="button" disabled={saving || !answers.shape} onClick={() => void save({ ...answers, auto: autoOf(answers, lines) }, 'reading')} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold disabled:opacity-50">
                  {saving ? ui('ui.palm.saving', 'Saving…') : ui('ui.palm.see_reading', 'See my palm reading')}
                </button>
                <button type="button" disabled={saving || !answers.shape} onClick={() => void save({ ...answers, auto: autoOf(answers, lines) }, 'lines')} className="min-h-11 rounded-2xl bg-white/[0.06] border border-white/15 text-sm font-bold disabled:opacity-50">
                  {ui('ui.palm.check_lines', 'Check or change my palm lines')}
                </button>
              </>
            ) : (
              <button type="button" disabled={saving || !answers.shape} onClick={() => void save(answers, 'lines')} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold disabled:opacity-50">
                {saving ? ui('ui.palm.saving', 'Saving…') : ui('ui.palm.next_lines', 'Next: your palm lines')}
              </button>
            )}
            <button type="button" onClick={restart} className="min-h-11 text-sm text-white/70 flex items-center justify-center gap-1"><RotateCcw className="w-4 h-4" aria-hidden />{ui('ui.palm.retake', 'Start again')}</button>
          </>
        )}

        {step === 'lines' && (
          <PalmLineQuiz photo={photo} found={found} lines={lines} answers={answers} say={say} saving={saving} error={error}
            onDone={(next) => void save(next, 'reading')} onBack={() => setStep('basics')} />
        )}

        {step === 'reading' && reading && (
          <PalmReadingView profileId={id} answers={answers} reading={reading} say={say}
            onEdit={() => setStep('lines')} onRetake={restart} onDeleted={() => { setAnswers(EMPTY_PALM); setReading(null); restart(); }} />
        )}

        <p className="text-[11px] text-white/40 flex gap-1.5"><ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden />{say('palm.disclaimer')?.simple ?? 'Palmistry is a belief-based tradition, not science.'}</p>
      </div>
    </div>
  );
}

function PalmCamera({ onShot, onCancel, onUnavailable }: { onShot: (c: HTMLCanvasElement, url: string) => void; onCancel: () => void; onUnavailable: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const { t: ui } = useJyotishUi();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let live = true;
    if (!navigator.mediaDevices?.getUserMedia) { onUnavailable(); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (!live) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        if (video.current) { video.current.srcObject = s; void video.current.play(); }
      })
      .catch(() => { if (live) onUnavailable(); });
    return () => { live = false; stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shoot = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) onShot(c, URL.createObjectURL(b)); }, 'image/jpeg', 0.9);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative rounded-2xl overflow-hidden bg-black aspect-[3/4]">
        <video ref={video} playsInline muted onLoadedData={() => setReady(true)} className="w-full h-full object-cover" />
        <svg viewBox="0 0 100 133" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <path d="M30 120 C22 100 20 88 22 74 L20 44 C20 38 28 38 29 44 L31 66 L31 30 C31 24 39 24 39 30 L40 62 L41 24 C41 18 50 18 50 24 L50 62 L52 30 C52 24 60 24 60 30 L59 66 L63 52 C65 46 73 48 71 55 L64 84 C60 102 58 110 54 120 Z"
            fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="0.8" strokeDasharray="2 2" />
        </svg>
        <p className="absolute bottom-2 inset-x-2 text-center text-xs text-white/85 bg-black/40 rounded-lg p-1.5">{ui('ui.palm.line_up', 'Line up your open palm with the outline')}</p>
      </div>
      <button type="button" disabled={!ready} onClick={shoot} className="min-h-12 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold disabled:opacity-50">{ui('ui.palm.shoot', 'Take photo')}</button>
      <button type="button" onClick={onCancel} className="min-h-11 text-sm text-white/70">{ui('ui.palm.cancel', 'Cancel')}</button>
    </div>
  );
}
