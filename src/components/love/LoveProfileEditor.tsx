import { useEffect, useRef, useState } from 'react';
import { friendlyError } from '../../lib/friendlyError';
import { Camera, Trash2, Video, Loader2, Lock, Check, ChevronLeft } from 'lucide-react';
import {
  addLovePhoto, removeLovePhoto, setLoveVideo, removeLoveVideo, updateLoveProfile, saveLoveAnswers, saveVibePicks, deleteLoveData,
  type LoveCatalog, type MyLoveProfile, type LoveGender, type ProfilePatch,
} from '../../lib/loveApi';

const GENDERS: { id: LoveGender; label: string }[] = [
  { id: 'woman', label: 'Woman' },
  { id: 'man', label: 'Man' },
  { id: 'nonbinary', label: 'Non-binary' },
];

const MISSING_LABEL: Record<string, string> = {
  consent: 'Turn on Love mode',
  name: 'Add your first name',
  gender: 'Choose your gender',
  interested_in: 'Choose who you want to meet',
  photo: 'Add at least one photo (it must pass our photo check)',
};
export const missingLabel = (m: string) => MISSING_LABEL[m] || m;

// Round 9 (ORB-I08): first-time setup goes step by step, with a draft kept
// on this phone so leaving halfway loses nothing.
const SETUP_MISSING = ['name', 'gender', 'interested_in', 'photo'];
export const LOVE_SETUP_STEPS = ['Photo', 'Basics', 'Prompts', 'Who can see you'] as const;
export const LOVE_SETUP_PROMPTS = 3;
const setupDraftKey = (publicId: string) => `skrim_love_setup_draft_${publicId}`;
interface SetupDraft { step: number; firstName: string; bio: string; interests: string; prompts: { promptId: string; answer: string }[] }
export function loadLoveSetupDraft(publicId: string): SetupDraft | null {
  try {
    const raw = localStorage.getItem(setupDraftKey(publicId));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || !Array.isArray(d.prompts)) return null;
    return {
      step: Math.max(0, Math.min(LOVE_SETUP_STEPS.length - 1, Number(d.step) || 0)),
      firstName: String(d.firstName ?? '').slice(0, 30),
      bio: String(d.bio ?? '').slice(0, 500),
      interests: String(d.interests ?? ''),
      prompts: d.prompts.filter((x: any) => x && typeof x.promptId === 'string').map((x: any) => ({ promptId: x.promptId, answer: String(x.answer ?? '').slice(0, 200) })),
    };
  } catch {
    return null;
  }
}
function saveLoveSetupDraft(publicId: string, d: SetupDraft) {
  try { localStorage.setItem(setupDraftKey(publicId), JSON.stringify(d)); } catch { /* private mode */ }
}
function clearLoveSetupDraft(publicId: string) {
  try { localStorage.removeItem(setupDraftKey(publicId)); } catch { /* ignore */ }
}

function Section({ id, title, help, children }: { id?: string; title: string; help?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="tap-targets-44 rounded-3xl glass-panel border border-white/10 p-4 space-y-3 scroll-mt-4">
      <div>
        <h3 className="font-black">{title}</h3>
        {help && <p className="text-[11px] text-white/50 mt-0.5">{help}</p>}
      </div>
      {children}
    </section>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`tap-44 px-3 py-1.5 rounded-full text-xs font-bold border transition ${active ? 'bg-neon-purple text-black border-neon-purple' : 'bg-white/5 border-white/10 text-white/80'}`}>
      {children}
    </button>
  );
}

export function LoveProfileEditor({
  catalog,
  profile,
  onChange,
  onDeleted,
}: {
  catalog: LoveCatalog;
  profile: MyLoveProfile;
  onChange: (p: MyLoveProfile) => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [setupMode, setSetupMode] = useState(() => profile.missing.some((m) => SETUP_MISSING.includes(m)));
  const savedDraft = setupMode ? loadLoveSetupDraft(profile.publicId) : null;
  const [step, setStep] = useState(savedDraft?.step ?? 0);
  const [draft, setDraft] = useState(() => {
    const base = {
      firstName: profile.firstName,
      bio: profile.bio,
      interests: profile.interests.join(', '),
      prompts: profile.prompts.length ? profile.prompts : [{ promptId: catalog.prompts[0].id, answer: '' }],
    };
    if (!savedDraft) return base;
    return {
      firstName: base.firstName || savedDraft.firstName,
      bio: base.bio || savedDraft.bio,
      interests: base.interests || savedDraft.interests,
      prompts: profile.prompts.length ? base.prompts : (savedDraft.prompts.length ? savedDraft.prompts : base.prompts),
    };
  });
  useEffect(() => {
    if (setupMode) saveLoveSetupDraft(profile.publicId, { step, ...draft });
  }, [setupMode, step, draft, profile.publicId]);
  // Round 9 (ORB-I09): a short "Saved" toast after each change.
  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(null), 2000);
    return () => window.clearTimeout(t);
  }, [saved]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteWord, setDeleteWord] = useState('');
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const answers = new Map(profile.answers.map((a) => [a.questionId, a]));

  // Low round 7 (ORB-B30): remember which button failed, so the message can
  // sit right next to it instead of only at the top of a long page.
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<MyLoveProfile | void>, okText?: string) => {
    setBusy(key);
    setError(null);
    setErrorKey(null);
    setSaved(null);
    try {
      const p = await fn();
      if (p) onChange(p);
      if (okText) setSaved(okText);
    } catch (e: any) {
      setErrorKey(key);
      setError(friendlyError(e, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(null);
    }
  };
  const patch = (p: ProfilePatch, key = 'settings') => run(key, () => updateLoveProfile(p), 'Saved');

  const saveBasics = () =>
    run('basics', () => updateLoveProfile({
      firstName: draft.firstName.trim(),
      bio: draft.bio,
      interests: draft.interests.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12),
      prompts: draft.prompts.filter((p) => p.answer.trim()),
    }), 'Saved');

  const onPhoto = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setError('Please choose a photo.');
    run('photo', async () => {
      const r = await addLovePhoto(profile.publicId, f);
      if (r.photo.status === 'rejected') setError(r.photo.reason || "This photo can't be used.");
      return r.profile;
    });
  };
  const onVideo = (f: File | undefined) => {
    if (!f) return;
    run('video', async () => (await setLoveVideo(profile.publicId, f)).profile);
  };

  const answer = (questionId: string, value: string | null, importance?: number) =>
    run(`q_${questionId}`, () => saveLoveAnswers([{ questionId, answer: value, importance: importance ?? answers.get(questionId)?.importance ?? 2 }]), 'Saved');

  const answeredCount = profile.answers.length;
  const pickedCount = Object.keys(profile.vibePicks).length;

  const photoGrid = (
    <>
      <div className="grid grid-cols-3 gap-2">
        {profile.photos.map((p) => (
          <div key={p.id} className="relative aspect-[3/4] rounded-xl overflow-hidden bg-white/5">
            <img src={p.url} alt="" className={`w-full h-full object-cover ${p.status !== 'approved' ? 'opacity-50' : ''}`} />
            {p.status !== 'approved' && (
              <span className={`absolute bottom-1 left-1 right-1 text-[9px] font-bold rounded px-1 py-0.5 text-center ${p.status === 'pending' ? 'bg-yellow-500/80 text-black' : 'bg-red-500/80'}`}>
                {p.status === 'pending' ? 'Checking…' : 'Not allowed'}
              </span>
            )}
            <button onClick={() => run(`rm_${p.id}`, () => removeLovePhoto(p.id))} className="absolute top-1 right-1 p-1 rounded-full bg-black/60" aria-label="Remove photo">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {profile.photos.length < catalog.limits.maxPhotos && (
          <button onClick={() => photoInput.current?.click()} disabled={busy === 'photo'} className="aspect-[3/4] rounded-xl border-2 border-dashed border-white/15 flex flex-col items-center justify-center gap-1 text-white/50 text-xs">
            {busy === 'photo' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
            Add photo
          </button>
        )}
      </div>
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );

  const toast = saved ? (
    <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-[calc(var(--bottom-nav-h,0px)+1.5rem)] z-[300] px-4 py-2 rounded-full bg-green-500/90 text-black text-xs font-black flex items-center gap-1.5 shadow-lg">
      <Check className="w-3.5 h-3.5" /> {saved}
    </div>
  ) : null;

  const genderChips = (
    <>
      <div>
        <p className="text-xs text-white/60 mb-1.5">I am</p>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => <Chip key={g.id} active={profile.gender === g.id} onClick={() => patch({ gender: g.id })}>{g.label}</Chip>)}
        </div>
      </div>
      <div>
        <p className="text-xs text-white/60 mb-1.5">I want to meet</p>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => {
            const on = profile.interestedIn.includes(g.id);
            const next = on ? profile.interestedIn.filter((x) => x !== g.id) : [...profile.interestedIn, g.id];
            return <Chip key={g.id} active={on} onClick={() => next.length && patch({ interestedIn: next })}>{g.label}</Chip>;
          })}
        </div>
      </div>
      <div>
        <p className="text-xs text-white/60 mb-1.5">Looking for</p>
        <div className="flex flex-wrap gap-2">
          {catalog.intents.map((i) => <Chip key={i.id} active={profile.intent === i.id} onClick={() => patch({ intent: profile.intent === i.id ? null : i.id })}>{i.label}</Chip>)}
        </div>
      </div>
    </>
  );

  const safetyChips = (
    <div>
      <p className="text-xs text-white/60 mb-1.5">Who can see me</p>
      <div className="flex flex-wrap gap-2">
        <Chip active={profile.safetyMode === 'off'} onClick={() => patch({ safetyMode: 'off' })}>Everyone I match with</Chip>
        <Chip active={profile.safetyMode === 'women_only'} onClick={() => patch({ safetyMode: 'women_only' })}>Women only</Chip>
        <Chip active={profile.safetyMode === 'verified_only'} onClick={() => patch({ safetyMode: 'verified_only' })}>Verified only</Chip>
        <Chip active={profile.safetyMode === 'liked_only'} onClick={() => patch({ safetyMode: 'liked_only' })}>Only people I like</Chip>
      </div>
      <p className="text-[11px] text-white/40 mt-1">"Only people I like": you stay hidden until you like someone first.</p>
    </div>
  );

  if (setupMode) {
    const setupPrompts = Array.from({ length: LOVE_SETUP_PROMPTS }, (_, i) => draft.prompts[i] ?? { promptId: catalog.prompts.find((cp) => !draft.prompts.some((x) => x.promptId === cp.id))?.id || catalog.prompts[0].id, answer: '' });
    const setPrompt = (idx: number, patchP: Partial<{ promptId: string; answer: string }>) => {
      const next = setupPrompts.map((x, i) => (i === idx ? { ...x, ...patchP } : x));
      setDraft({ ...draft, prompts: next });
    };
    const canNext =
      step === 0 ? profile.photos.some((p) => p.status !== 'rejected')
      : step === 1 ? draft.firstName.trim().length > 0 && !!profile.gender && profile.interestedIn.length > 0
      : true;
    const goNext = async () => {
      if (step === 1) {
        await run('basics', () => updateLoveProfile({ firstName: draft.firstName.trim() }));
      }
      if (step === 2) {
        await run('basics', () => updateLoveProfile({
          bio: draft.bio,
          interests: draft.interests.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12),
          prompts: setupPrompts.filter((p) => p.answer.trim()),
        }));
      }
      if (step < LOVE_SETUP_STEPS.length - 1) {
        setStep(step + 1);
      } else {
        clearLoveSetupDraft(profile.publicId);
        setSetupMode(false);
        setSaved('Your dating profile is set up');
      }
    };
    return (
      <div className="tap-targets-44 space-y-4">
        {toast}
        <div>
          <div className="flex items-center justify-between text-[11px] text-white/50 mb-1.5">
            <span>Step {step + 1} of {LOVE_SETUP_STEPS.length}: {LOVE_SETUP_STEPS[step]}</span>
            <button onClick={() => setSetupMode(false)} className="text-white/50 underline">Show everything</button>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-neon-purple transition-all" style={{ width: `${((step + 1) / LOVE_SETUP_STEPS.length) * 100}%` }} />
          </div>
        </div>
        {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-2">{error}</p>}
        {step === 0 && (
          <Section title="Add a photo" help="At least one. Every photo is checked before anyone else can see it.">{photoGrid}</Section>
        )}
        {step === 1 && (
          <Section title="The basics">
            <label className="block text-xs text-white/60">First name
              <input value={draft.firstName} onChange={(e) => setDraft({ ...draft, firstName: e.target.value.slice(0, 30) })} className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none" />
            </label>
            {genderChips}
          </Section>
        )}
        {step === 2 && (
          <Section title="Three prompts" help="Answer any you like. These help people start a chat.">
            {setupPrompts.map((p, idx) => (
              <div key={idx} className="rounded-xl bg-white/5 p-2 space-y-1.5">
                <select value={p.promptId} onChange={(e) => setPrompt(idx, { promptId: e.target.value })} className="w-full bg-black/40 rounded-lg px-2 py-1.5 text-xs border border-white/10">
                  {catalog.prompts.map((cp) => <option key={cp.id} value={cp.id}>{cp.text}</option>)}
                </select>
                <input value={p.answer} onChange={(e) => setPrompt(idx, { answer: e.target.value.slice(0, 200) })} placeholder="Your answer" className="w-full bg-black/40 rounded-lg px-2 py-1.5 text-sm border border-white/10 outline-none" />
              </div>
            ))}
            <label className="block text-xs text-white/60">Bio (optional)
              <textarea value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value.slice(0, 500) })} rows={2} className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none resize-none" />
            </label>
          </Section>
        )}
        {step === 3 && (
          <Section title="Who can see you" help="You can change this any time in My profile.">{safetyChips}</Section>
        )}
        <div className="flex gap-2">
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} className="min-h-11 px-4 rounded-xl bg-white/10 text-sm font-bold flex items-center gap-1"><ChevronLeft className="w-4 h-4" /> Back</button>
          )}
          <button onClick={() => { void goNext(); }} disabled={!canNext || busy !== null} className="min-h-11 flex-1 py-2.5 rounded-xl bg-neon-purple text-black font-black text-sm disabled:opacity-40">
            {busy === 'basics' ? 'Saving…' : step === LOVE_SETUP_STEPS.length - 1 ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    );
  }

  const SECTION_LINKS: [string, string][] = [['love-photos', 'Photos'], ['love-about', 'About'], ['love-answers', 'Questions'], ['love-vibe', 'Vibe'], ['love-discovery', 'Discovery'], ['love-privacy', 'Privacy']];

  return (
    <div className="tap-targets-44 space-y-4">
      {toast}
      {/* Round 9 (ORB-I09): Pause sits at the top, with quick links to each section. */}
      <label className="flex items-center justify-between text-sm rounded-2xl glass-panel border border-white/10 px-4 py-3">
        <span>
          {profile.paused ? 'Love mode is paused' : 'Pause Love mode'}
          <span className="block text-[11px] text-white/40">Hide your profile. Your matches and chats stay.</span>
        </span>
        <input type="checkbox" checked={profile.paused} onChange={(e) => patch({ paused: e.target.checked })} className="w-5 h-5 accent-neon-purple" />
      </label>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {SECTION_LINKS.map(([id, label]) => (
          <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })} className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold whitespace-nowrap">{label}</button>
        ))}
      </div>
      {profile.missing.filter((m) => m !== 'consent').length > 0 && (
        <div className="rounded-2xl border border-orange-400/30 bg-orange-500/10 p-3 text-xs">
          <p className="font-bold text-orange-300 mb-1">Before others can see you:</p>
          <ul className="space-y-0.5 text-white/80">
            {profile.missing.filter((m) => m !== 'consent').map((m) => <li key={m}>• {missingLabel(m)}</li>)}
          </ul>
        </div>
      )}
      {error && errorKey !== 'delete' && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-2">{error}</p>}

      <Section id="love-photos" title="Photos" help={`Up to ${catalog.limits.maxPhotos}. Every photo is checked before anyone else can see it.`}>
        {photoGrid}
      </Section>
      <Section id="love-about" title="About you">
        <label className="block text-xs text-white/60">First name
          <input value={draft.firstName} onChange={(e) => setDraft({ ...draft, firstName: e.target.value.slice(0, 30) })} className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none" />
        </label>
        {genderChips}
        <label className="block text-xs text-white/60">Bio
          <textarea value={draft.bio} onChange={(e) => setDraft({ ...draft, bio: e.target.value.slice(0, 500) })} rows={3} className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none resize-none" />
        </label>
        <label className="block text-xs text-white/60">Interests (comma separated)
          <input value={draft.interests} onChange={(e) => setDraft({ ...draft, interests: e.target.value })} placeholder="cricket, music, travel" className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none" />
        </label>
        <div className="space-y-2">
          <p className="text-xs text-white/60">Prompts (up to {catalog.limits.maxPrompts})</p>
          {draft.prompts.map((p, idx) => (
            <div key={idx} className="rounded-xl bg-white/5 p-2 space-y-1.5">
              <select
                value={p.promptId}
                onChange={(e) => setDraft({ ...draft, prompts: draft.prompts.map((x, i) => (i === idx ? { ...x, promptId: e.target.value } : x)) })}
                className="w-full bg-black/40 rounded-lg px-2 py-1.5 text-xs border border-white/10"
              >
                {catalog.prompts.map((cp) => <option key={cp.id} value={cp.id}>{cp.text}</option>)}
              </select>
              <input
                value={p.answer}
                onChange={(e) => setDraft({ ...draft, prompts: draft.prompts.map((x, i) => (i === idx ? { ...x, answer: e.target.value.slice(0, 200) } : x)) })}
                placeholder="Your answer"
                className="w-full bg-black/40 rounded-lg px-2 py-1.5 text-sm border border-white/10 outline-none"
              />
              <button onClick={() => setDraft({ ...draft, prompts: draft.prompts.filter((_, i) => i !== idx) })} className="text-[11px] text-white/40">Remove</button>
            </div>
          ))}
          {draft.prompts.length < catalog.limits.maxPrompts && (
            <button
              onClick={() => setDraft({ ...draft, prompts: [...draft.prompts, { promptId: catalog.prompts.find((cp) => !draft.prompts.some((x) => x.promptId === cp.id))?.id || catalog.prompts[0].id, answer: '' }] })}
              className="text-xs font-bold text-neon-blue"
            >
              + Add a prompt
            </button>
          )}
        </div>
        <button onClick={saveBasics} disabled={busy === 'basics'} className="w-full py-2.5 rounded-xl bg-neon-purple text-black font-black text-sm">
          {busy === 'basics' ? 'Saving…' : 'Save'}
        </button>
      </Section>

      <Section title="Short video (optional)" help="Up to 30 seconds. We check it like photos before anyone sees it.">
        {profile.video ? (
          <div className="space-y-2">
            <video src={profile.video.url} controls playsInline className="w-full max-h-64 rounded-xl bg-black" />
            {profile.video.status !== 'approved' && (
              <p className={`text-xs ${profile.video.status === 'pending' ? 'text-yellow-300' : 'text-red-400'}`}>
                {profile.video.status === 'pending' ? 'Still checking — it will show once approved.' : profile.video.reason || "This video can't be used."}
              </p>
            )}
            <button onClick={() => run('rmvideo', () => removeLoveVideo())} className="text-xs text-red-400">Remove video</button>
          </div>
        ) : (
          <button onClick={() => videoInput.current?.click()} disabled={busy === 'video'} className="w-full py-3 rounded-xl border-2 border-dashed border-white/15 text-white/60 text-sm flex items-center justify-center gap-2">
            {busy === 'video' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />} Add a short video
          </button>
        )}
        <input ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => { onVideo(e.target.files?.[0]); e.target.value = ''; }} />
      </Section>

      <Section
        id="love-answers"
        title={`Compatibility questions (${answeredCount}/${catalog.questions.length})`}
        help="Private — nobody sees your answers. Others only see a score and plain reasons. Answer at least 4 to get scores. Skip anything you like."
      >
        {catalog.questions.map((q) => {
          const a = answers.get(q.id);
          return (
            <div key={q.id} className="rounded-2xl bg-white/5 p-3 space-y-2">
              <p className="text-sm font-bold flex items-center gap-1.5">
                {q.text}
                {q.sensitive && <span className="text-[9px] font-bold text-white/40 border border-white/15 rounded px-1">optional</span>}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {q.options.map((o) => <Chip key={o.id} active={a?.answer === o.id} onClick={() => answer(q.id, a?.answer === o.id ? null : o.id)}>{o.label}</Chip>)}
              </div>
              {a && (
                <div className="flex items-center gap-2 text-[11px] text-white/50">
                  How much it matters:
                  {[1, 2, 3].map((n) => (
                    <button key={n} onClick={() => answer(q.id, a.answer, n)} className={`px-2 py-0.5 rounded-full ${a.importance === n ? 'bg-white/20 text-white' : 'bg-white/5'}`}>
                      {n === 1 ? 'A little' : n === 2 ? 'Some' : 'A lot'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </Section>

      <Section id="love-vibe" title={`Vibe Check (${pickedCount}/${catalog.vibePicks.length})`} help="Quick this-or-that picks, just for fun. Pick at least 5 to show up in Vibe Check scores.">
        <div className="space-y-2">
          {catalog.vibePicks.map((p) => {
            const v = profile.vibePicks[p.id];
            return (
              <div key={p.id} className="grid grid-cols-2 gap-2">
                {(['a', 'b'] as const).map((side) => (
                  <button
                    key={side}
                    onClick={() => run(`v_${p.id}`, () => saveVibePicks({ [p.id]: v === side ? null : side }))}
                    className={`py-2 rounded-xl text-sm font-bold border ${v === side ? 'bg-pink-500/80 border-pink-400' : 'bg-white/5 border-white/10'}`}
                  >
                    {p[side]}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </Section>

      <Section id="love-discovery" title="Discovery settings">
        <div>
          <p className="text-xs text-white/60 mb-1.5">Show me first</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={profile.discoveryMode === 'compatibility'} onClick={() => patch({ discoveryMode: 'compatibility' })}>Compatibility first</Chip>
            <Chip active={profile.discoveryMode === 'vibe'} onClick={() => patch({ discoveryMode: 'vibe' })}>Vibe Check first</Chip>
            <Chip active={profile.discoveryMode === 'both'} onClick={() => patch({ discoveryMode: 'both' })}>Both together</Chip>
          </div>
        </div>
        <div>
          <p className="text-xs text-white/60 mb-1.5">Distance</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={profile.distance === 'nearby'} onClick={() => patch({ distance: 'nearby' })}>Nearby</Chip>
            <Chip active={profile.distance === 'city'} onClick={() => patch({ distance: 'city' })}>My city{profile.city ? ` (${profile.city})` : ''}</Chip>
            <Chip active={profile.distance === 'india'} onClick={() => patch({ distance: 'india' })}>All India</Chip>
          </div>
          {profile.distance === 'nearby' && !profile.hasOrbitPresence && (
            <p className="text-[11px] text-yellow-300 mt-1">Turn on location in Orbit to see people nearby.</p>
          )}
          {profile.distance === 'city' && !profile.city && (
            <p className="text-[11px] text-yellow-300 mt-1">Add your city in your profile to use "My city".</p>
          )}
        </div>
        <div>
          <p className="text-xs text-white/60 mb-1.5">Age range: {profile.ageMin}–{profile.ageMax}</p>
          <div className="flex items-center gap-2">
            <input type="number" min={18} max={profile.ageMax} defaultValue={profile.ageMin} onBlur={(e) => { const v = Math.max(18, Math.min(profile.ageMax, Number(e.target.value) || 18)); if (v !== profile.ageMin) patch({ ageMin: v }); }} className="w-20 bg-black/40 rounded-lg px-2 py-1.5 text-sm border border-white/10" />
            <span className="text-white/40">to</span>
            <input type="number" min={profile.ageMin} max={99} defaultValue={profile.ageMax} onBlur={(e) => { const v = Math.min(99, Math.max(profile.ageMin, Number(e.target.value) || 60)); if (v !== profile.ageMax) patch({ ageMax: v }); }} className="w-20 bg-black/40 rounded-lg px-2 py-1.5 text-sm border border-white/10" />
          </div>
        </div>
        {safetyChips}
      </Section>

      <Section id="love-privacy" title="Your privacy" help="Others see only your first name, age, photos, prompts and city — never your username — until you both like each other.">
        <p className="text-[11px] text-white/50 flex items-center gap-1"><Lock className="w-3 h-3" /> Your answers are never shown to anyone.</p>
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="w-full py-2.5 rounded-xl bg-red-500/15 text-red-400 font-bold text-sm border border-red-500/30">
            Delete my dating data
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-red-300">This removes your dating profile, photos, video, answers, likes and matches. Chats made by matches are removed unless you already follow each other. This can't be undone.</p>
            {/* Round 9 (ORB-I09): type DELETE to confirm. */}
            <label className="block text-[11px] text-white/60">Type DELETE to confirm
              <input value={deleteWord} onChange={(e) => setDeleteWord(e.target.value)} autoCapitalize="characters" className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-red-500/30 outline-none" />
            </label>
            <div className="flex gap-2">
              <button onClick={() => { setConfirmDelete(false); setDeleteWord(''); }} className="flex-1 py-2 rounded-xl bg-white/10 text-sm font-bold">Cancel</button>
              <button disabled={deleteWord.trim().toUpperCase() !== 'DELETE' || busy === 'delete'} onClick={() => run('delete', async () => { await deleteLoveData(); onDeleted(); })} className="flex-1 py-2 rounded-xl bg-red-500 text-white text-sm font-black disabled:opacity-40">
                {busy === 'delete' ? 'Deleting…' : 'Delete everything'}
              </button>
            </div>
            {errorKey === 'delete' && error && <p role="alert" className="text-xs text-red-400">{error}</p>}
          </div>
        )}
      </Section>
    </div>
  );
}
