import { useRef, useState } from 'react';
import { friendlyError } from '../../lib/friendlyError';
import { Camera, Trash2, Video, Loader2, Lock } from 'lucide-react';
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

function Section({ title, help, children }: { title: string; help?: string; children: React.ReactNode }) {
  return (
    <section className="tap-targets-44 rounded-3xl glass-panel border border-white/10 p-4 space-y-3">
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
  const [draft, setDraft] = useState({
    firstName: profile.firstName,
    bio: profile.bio,
    interests: profile.interests.join(', '),
    prompts: profile.prompts.length ? profile.prompts : [{ promptId: catalog.prompts[0].id, answer: '' }],
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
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
  const patch = (p: ProfilePatch, key = 'settings') => run(key, () => updateLoveProfile(p));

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
    run(`q_${questionId}`, () => saveLoveAnswers([{ questionId, answer: value, importance: importance ?? answers.get(questionId)?.importance ?? 2 }]));

  const answeredCount = profile.answers.length;
  const pickedCount = Object.keys(profile.vibePicks).length;

  return (
    <div className="tap-targets-44 space-y-4">
      {profile.missing.filter((m) => m !== 'consent').length > 0 && (
        <div className="rounded-2xl border border-orange-400/30 bg-orange-500/10 p-3 text-xs">
          <p className="font-bold text-orange-300 mb-1">Before others can see you:</p>
          <ul className="space-y-0.5 text-white/80">
            {profile.missing.filter((m) => m !== 'consent').map((m) => <li key={m}>• {missingLabel(m)}</li>)}
          </ul>
        </div>
      )}
      {error && errorKey !== 'delete' && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-2">{error}</p>}
      {saved && <p className="text-xs text-green-400">{saved}</p>}

      <Section title="Photos" help={`Up to ${catalog.limits.maxPhotos}. Every photo is checked before anyone else can see it.`}>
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
      </Section>

      <Section title="About you">
        <label className="block text-xs text-white/60">First name
          <input value={draft.firstName} onChange={(e) => setDraft({ ...draft, firstName: e.target.value.slice(0, 30) })} className="mt-1 w-full bg-black/40 rounded-xl px-3 py-2 text-sm border border-white/10 outline-none" />
        </label>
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

      <Section title={`Vibe Check (${pickedCount}/${catalog.vibePicks.length})`} help="Quick this-or-that picks, just for fun. Pick at least 5 to show up in Vibe Check scores.">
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

      <Section title="Discovery settings">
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
        <label className="flex items-center justify-between text-sm">
          <span>
            Pause Love mode
            <span className="block text-[11px] text-white/40">Hide your profile. Your matches and chats stay.</span>
          </span>
          <input type="checkbox" checked={profile.paused} onChange={(e) => patch({ paused: e.target.checked })} className="w-5 h-5 accent-neon-purple" />
        </label>
      </Section>

      <Section title="Your privacy" help="Others see only your first name, age, photos, prompts and city — never your username — until you both like each other.">
        <p className="text-[11px] text-white/50 flex items-center gap-1"><Lock className="w-3 h-3" /> Your answers are never shown to anyone.</p>
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="w-full py-2.5 rounded-xl bg-red-500/15 text-red-400 font-bold text-sm border border-red-500/30">
            Delete my dating data
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-red-300">This removes your dating profile, photos, video, answers, likes and matches. Chats made by matches are removed unless you already follow each other. This can't be undone.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDelete(false)} className="flex-1 py-2 rounded-xl bg-white/10 text-sm font-bold">Cancel</button>
              <button onClick={() => run('delete', async () => { await deleteLoveData(); onDeleted(); })} className="flex-1 py-2 rounded-xl bg-red-500 text-white text-sm font-black">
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
