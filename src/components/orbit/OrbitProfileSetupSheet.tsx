import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ORBIT_INTEREST_OPTIONS } from '../../lib/mock/mockOrbit';
import type { OrbitGender } from '../../lib/orbitApi';
import type { UpsertOrbitProfileInput, OrbitProfileRow } from '../../lib/orbitApi';
import { OrbitAvatar } from './OrbitAvatar';

interface Props {
  onCreate: (input: UpsertOrbitProfileInput) => Promise<void>;
  /** Editing an existing profile (opened from Orbit settings). */
  existing?: OrbitProfileRow | null;
  onCancel?: () => void;
}

const GENDER_OPTIONS: { value: OrbitGender; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
];

const MAX_INTERESTS = 8;

/**
 * Real Orbit profiles (nickname/age/gender/interests/bio) don't exist until
 * the user creates one — POST /presence/orbit/profile is a hard prerequisite
 * for presence updates and matching to work at all (both 404 with "create a
 * profile first" otherwise). Shown once, gating the rest of OrbitScreen,
 * whenever GET /presence/orbit/profile comes back 404.
 */
export function OrbitProfileSetupSheet({ onCreate, existing, onCancel }: Props) {
  const editing = !!existing;
  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [age, setAge] = useState(existing ? String(existing.age) : '');
  // No gender is pre-selected — it decides who sees you in "Women only"
  // mode, so it must be a deliberate choice.
  const [gender, setGender] = useState<OrbitGender | null>(existing?.gender ?? null);
  const [interests, setInterests] = useState<string[]>(existing?.interests ?? []);
  const [bio, setBio] = useState(existing?.bio ?? '');
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const toggleInterest = (interest: string) => {
    setInterests((prev) => {
      if (prev.includes(interest)) return prev.filter((i) => i !== interest);
      if (prev.length >= MAX_INTERESTS) return prev;
      return [...prev, interest];
    });
  };

  const ageNum = parseInt(age, 10);
  const isValid = nickname.trim().length > 0 && !isNaN(ageNum) && ageNum >= 18 && ageNum <= 120 && gender !== null;

  const handleSubmit = async () => {
    if (!isValid || isSaving || !gender) return;
    setIsSaving(true);
    setFormError(null);
    try {
      await onCreate({
        nickname: nickname.trim(),
        age: ageNum,
        gender,
        // When editing, send empty values too so cleared interests/bio stick.
        interests: editing ? interests : interests.length > 0 ? interests : undefined,
        bio: editing ? bio.trim() : bio.trim() ? bio.trim() : undefined,
        ...(existing?.avatar ? { avatar: existing.avatar } : {}),
      });
      if (editing) setSaved(true);
    } catch (err: any) {
      setFormError(err.message || 'Failed to create your Orbit profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="tap-targets-44 p-6 flex flex-col max-w-sm mx-auto my-6 glass-panel rounded-3xl border border-white/10 shadow-xl" data-testid="orbit-profile-form">
      <div className="flex items-center gap-3 mb-1">
        <OrbitAvatar name={nickname || '?'} size={40} />
        <h3 className="text-lg font-black text-white">{editing ? 'Edit your Orbit profile' : 'Set up your Orbit profile'}</h3>
      </div>
      <p className="text-xs text-white/60 leading-relaxed mb-5">
        This is what nearby people will see. It's separate from your main
        SkrimChat profile — Orbit shows a nickname, not your real name, until
        you choose to reveal it.
      </p>

      <label className="text-[11px] font-bold text-white/50 mb-1">Nickname</label>
      <input
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        maxLength={64}
        placeholder="How you'll appear in Orbit"
        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-neon-purple/50 mb-4"
      />

      <label className="text-[11px] font-bold text-white/50 mb-1">Age</label>
      <input
        value={age}
        onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, ''))}
        inputMode="numeric"
        placeholder="18+"
        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-neon-purple/50 mb-4"
      />

      <label className="text-[11px] font-bold text-white/50 mb-1">Gender</label>
      <div className="flex gap-2 mb-4">
        {GENDER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setGender(opt.value)}
            className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
              gender === opt.value
                ? 'bg-gradient-to-r from-neon-purple to-neon-blue text-black border-transparent'
                : 'border-white/10 text-white/60'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <label className="text-[11px] font-bold text-white/50 mb-1">
        Interests <span className="text-white/55 font-normal">(optional, up to {MAX_INTERESTS})</span>
      </label>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {ORBIT_INTEREST_OPTIONS.map((interest) => (
          <button
            key={interest}
            onClick={() => toggleInterest(interest)}
            className={`text-[11px] px-2.5 py-1 rounded-full border transition ${
              interests.includes(interest)
                ? 'border-neon-purple/50 text-neon-purple bg-neon-purple/10'
                : 'border-white/10 text-white/50'
            }`}
          >
            {interest}
          </button>
        ))}
      </div>

      <label className="text-[11px] font-bold text-white/50 mb-1">
        Bio <span className="text-white/55 font-normal">(optional)</span>
      </label>
      <textarea
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        maxLength={1000}
        rows={2}
        placeholder="Say something about yourself..."
        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-neon-purple/50 resize-none mb-4"
      />

      {formError && <p className="text-xs text-red-400 mb-3">{formError}</p>}

      <button
        onClick={handleSubmit}
        disabled={!isValid || isSaving}
        className="w-full py-3 rounded-2xl font-bold text-sm text-black bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple transition active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2"
      >
        {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
        {editing ? 'Save changes' : 'Save & Continue'}
      </button>
      {editing && saved && !formError && <p className="text-[11px] text-green-400 mt-2 text-center">Saved ✓</p>}
      {editing && onCancel && (
        <button onClick={onCancel} className="w-full mt-2 py-2.5 rounded-2xl text-xs font-bold text-white/60 bg-white/5">Close</button>
      )}
      {!gender && nickname && age && <p className="text-[11px] text-white/40 mt-2">Choose your gender to continue.</p>}
      {age && (isNaN(ageNum) || ageNum < 18) && (
        <p className="text-[11px] text-amber-300 mt-2">You must be 18 or older to use Orbit.</p>
      )}
    </div>
  );
}
