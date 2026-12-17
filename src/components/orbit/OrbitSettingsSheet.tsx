import { OrbitAvatar } from './OrbitAvatar';
import React from 'react';
import { X, ShieldCheck, UserX, Loader2, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MOOD_META, MoodStatus } from '../../lib/mock/mockOrbit';
import type { OrbitSettings, RadiusKm, AgeFilter, FemaleSafetyMode, BlockedOrbitUser } from '../../hooks/useOrbit';
import { getMyVerificationStatus, VerificationStatus } from '../../lib/userProfileApi';
import { validateDOB, dobInputBounds } from '../../lib/utils/age';
import { DatePicker } from '../ui/SkrimDatePicker';

interface Props {
  open: boolean;
  settings: OrbitSettings;
  hasDateOfBirth: boolean;
  blockedUsers: BlockedOrbitUser[];
  onClose: () => void;
  onUpdate: (patch: Partial<OrbitSettings>) => void;
  onUnblock: (publicId: string) => Promise<void>;
  onSubmitDateOfBirth: (dob: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  /** Opens the Orbit profile editor (nickname, interests, bio…). */
  onEditProfile?: () => void;
}

// 50 km was removed: the server caps discovery at about 18 km, so it showed
// exactly the same people as 25 km.
const RADIUS_OPTIONS: RadiusKm[] = [1, 5, 10, 25];
const PRESENCE_OPTIONS: { value: OrbitSettings['presence']; label: string }[] = [
  { value: '15m', label: '15 min' },
  { value: '1h', label: '1 hour' },
  { value: '3h', label: '3 hours' },
  { value: 'always', label: 'Always' },
];
const AGE_OPTIONS: { value: AgeFilter; label: string }[] = [
  { value: 'all', label: 'All ages' },
  { value: '18-25', label: '18–25' },
  { value: '25-35', label: '25–35' },
  { value: '35-45', label: '35–45' },
  { value: '45+', label: '45+' },
];
const SAFETY_OPTIONS: { value: FemaleSafetyMode; label: string; desc: string }[] = [
  { value: 'off', label: 'Off', desc: 'Default visibility' },
  { value: 'women_only', label: 'Women only', desc: 'Only see women, and only women can see you or message you' },
  { value: 'verified_only', label: 'Verified users only', desc: 'Hide unverified accounts' },
  { value: 'nobody_first', label: 'Nobody can message first', desc: 'You must send the first icebreaker' },
];

export function OrbitSettingsSheet({ open, settings, hasDateOfBirth, blockedUsers, onClose, onUpdate, onUnblock, onSubmitDateOfBirth, onEditProfile }: Props) {
  const [isSaving, setIsSaving] = React.useState(false);
  const [unblockingId, setUnblockingId] = React.useState<string | null>(null);

  const [verification, setVerification] = React.useState<VerificationStatus | null>(null);
  const [verificationLoading, setVerificationLoading] = React.useState(false);
  const [verificationError, setVerificationError] = React.useState<string | null>(null);

  const [dobPromptOpen, setDobPromptOpen] = React.useState(false);
  const [pendingAgeFilter, setPendingAgeFilter] = React.useState<AgeFilter | null>(null);

  // Feature: real Account Verification — fetched live each time the sheet
  // opens (replaces the old cached-only orbit_profiles.verified read).
  // Calling this also best-effort refreshes the caller's own Orbit
  // "verified" badge server-side (see getMyVerificationStatus's doc
  // comment) — no separate call needed to keep that badge in sync.
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    setVerificationLoading(true);
    setVerificationError(null);
    getMyVerificationStatus()
      .then((status) => {
        if (active) setVerification(status);
      })
      .catch((err) => {
        if (active) setVerificationError(err.message || 'Failed to load verification status.');
      })
      .finally(() => {
        if (active) setVerificationLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const handleUpdate = async (patch: Partial<OrbitSettings>) => {
    setIsSaving(true);
    try {
      await onUpdate(patch);
    } catch (err) {
      console.error("Failed to update settings", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnblock = async (publicId: string) => {
    setUnblockingId(publicId);
    try {
      await onUnblock(publicId);
    } catch (err) {
      console.error("Failed to unblock user", err);
    } finally {
      setUnblockingId(null);
    }
  };

  // Feature: real Age Filter — a real date_of_birth is what the server
  // filters candidates by (not the self-reported orbit_profiles.age), so
  // gate any non-"all" selection on having one first rather than sending a
  // filter value silently against a missing prerequisite.
  const handleAgeFilterClick = (value: AgeFilter) => {
    if (value !== 'all' && !hasDateOfBirth) {
      setPendingAgeFilter(value);
      setDobPromptOpen(true);
      return;
    }
    handleUpdate({ ageFilter: value });
  };

  const handleDobSaved = () => {
    setDobPromptOpen(false);
    if (pendingAgeFilter) {
      handleUpdate({ ageFilter: pendingAgeFilter });
      setPendingAgeFilter(null);
    }
  };

  return (
    <AnimatePresence>
      {open && <motion.div
        role="dialog" aria-modal="true" className="tap-targets-44 fixed inset-0 bg-black/60 z-[200] flex items-end justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="glass-panel fixed inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl p-5 pb-8 max-h-[85vh] overflow-y-auto"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-white text-lg">Orbit settings</h3>
              {isSaving && (
                <div className="w-3.5 h-3.5 rounded-full border border-t-transparent border-neon-blue animate-spin" />
              )}
            </div>
            <button aria-label="Close" onClick={onClose} className="min-h-11 p-1 text-white/50 min-w-11 inline-flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>

          {onEditProfile && (
            <button
              onClick={onEditProfile}
              data-testid="orbit-edit-profile"
              className="w-full mb-5 p-3 rounded-xl border border-neon-purple/40 bg-neon-purple/10 text-left"
            >
              <p className="text-sm font-bold text-white">✏️ Edit Orbit profile</p>
              <p className="text-[11px] text-white/50">Nickname, age, gender, interests and bio</p>
            </button>
          )}

          <Section title="Discovery radius">
            <div className="flex gap-2 flex-wrap">
              {RADIUS_OPTIONS.map((km) => (
                <Pill
                  key={km}
                  active={settings.radiusKm === km}
                  onClick={() => handleUpdate({ radiusKm: km })}
                  label={`${km} km`}
                />
              ))}
            </div>
            <p className="text-[11px] text-white/55 mt-2">
              Only people within this distance can see you and appear for you (up to about 18 km).
            </p>
          </Section>

          <Section title="Mood status">
            <div className="flex flex-col gap-2">
              {(Object.keys(MOOD_META) as MoodStatus[]).map((mood) => (
                <button
                  key={mood}
                  onClick={() => handleUpdate({ mood })}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition ${
                    settings.mood === mood
                      ? 'border-neon-purple bg-neon-purple/10'
                      : 'border-white/10 bg-white/[0.02]'
                  }`}
                >
                  <span>{MOOD_META[mood].emoji}</span>
                  <span className="text-sm text-white">{MOOD_META[mood].label}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Appear orbit for">
            <div className="flex gap-2 flex-wrap">
              {PRESENCE_OPTIONS.map((opt) => (
                <Pill
                  key={opt.value}
                  active={settings.presence === opt.value}
                  onClick={() => handleUpdate({ presence: opt.value })}
                  label={opt.label}
                />
              ))}
            </div>
            <p className="text-[11px] text-white/55 mt-2">
              You disappear from Orbit automatically after this time.
            </p>
          </Section>

          <Section title="Age filter">
            <div className="flex gap-2 flex-wrap">
              {AGE_OPTIONS.map((opt) => (
                <Pill
                  key={opt.value}
                  active={settings.ageFilter === opt.value}
                  onClick={() => handleAgeFilterClick(opt.value)}
                  label={opt.label}
                />
              ))}
            </div>
            <p className="text-[11px] text-white/55 mt-2">
              Uses the date of birth people saved in their account, so nobody can fake their age here.
            </p>
          </Section>

          <Section title="Female safety mode">
            <div className="flex flex-col gap-2">
              {SAFETY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handleUpdate({ femaleSafetyMode: opt.value })}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    settings.femaleSafetyMode === opt.value
                      ? 'border-neon-purple bg-neon-purple/10'
                      : 'border-white/10 bg-white/[0.02]'
                  }`}
                >
                  <p className="text-sm font-bold text-white">{opt.label}</p>
                  <p className="text-[11px] text-white/40">{opt.desc}</p>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-white/55 mt-2">
              These are enforced for everyone — hidden people can't find you or send you icebreakers.
            </p>
          </Section>

          <Section title="Account verification">
            <div className="flex items-center gap-2 p-2.5 rounded-xl border border-white/10 bg-white/[0.02]">
              {verificationLoading ? (
                <Loader2 className="w-4 h-4 text-white/40 animate-spin" />
              ) : (
                <ShieldCheck className={`w-4 h-4 ${verification?.isVerified ? 'text-neon-blue' : 'text-white/55'}`} />
              )}
              <span className="text-sm text-white flex-1">
                {verificationLoading ? 'Checking verification status…' : verification?.isVerified ? 'Verified account' : 'Not verified'}
              </span>
            </div>
            {verificationError && (
              <p className="text-[11px] text-red-400 mt-2">{verificationError}</p>
            )}
            {!verificationLoading && !verificationError && !verification?.isVerified && (
              <p className="text-[11px] text-white/55 mt-2">
                Verify your email or phone number in Account Settings to get the Verified badge. Verified accounts pass "verified only" filters.
              </p>
            )}
            {!verificationLoading && !verificationError && verification?.isVerified && (
              <p className="text-[11px] text-white/55 mt-2">
                Confirmed via your account's {verification.emailVerified && verification.phoneVerified ? 'verified email and phone number' : verification.emailVerified ? 'verified email' : 'verified phone number'}. Passes "verified only" filters.
              </p>
            )}
          </Section>

          {blockedUsers.length > 0 && (
            <Section title="Blocked users">
              <div className="flex flex-col gap-2">
                {blockedUsers.map((b) => (
                  <div
                    key={b.publicId}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-white/10 bg-white/[0.02]"
                  >
                    {b.avatar ? (
                      <OrbitAvatar src={b.avatar} name={b.nickname} size={32} />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                        <UserX className="w-4 h-4 text-white/40" />
                      </div>
                    )}
                    <span className="text-sm text-white flex-1 truncate">{b.nickname}</span>
                    <button
                      onClick={() => handleUnblock(b.publicId)}
                      disabled={unblockingId === b.publicId}
                      className="min-h-11 text-[11px] font-bold text-neon-blue disabled:opacity-50"
                    >
                      {unblockingId === b.publicId ? '...' : 'Unblock'}
                    </button>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </motion.div>
      </motion.div>}

      {dobPromptOpen && (
        <DateOfBirthPrompt
          onCancel={() => {
            setDobPromptOpen(false);
            setPendingAgeFilter(null);
          }}
          onSaved={handleDobSaved}
          onSubmit={onSubmitDateOfBirth}
        />
      )}
    </AnimatePresence>
  );
}

/**
 * Feature: real Age Filter — a simple, one-time prompt gating any non-"all"
 * Age Filter selection when this device has no cached date_of_birth yet
 * (see useOrbit.ts's hasDateOfBirth/getCachedDateOfBirth doc comments).
 * Explains why it's needed (age-range matching + Orbit's 18+ safety
 * requirement) rather than silently failing or applying the filter anyway.
 */
function DateOfBirthPrompt({
  onCancel,
  onSaved,
  onSubmit,
}: {
  onCancel: () => void;
  onSaved: () => void;
  onSubmit: (dob: string) => Promise<{ ok: true } | { ok: false; message: string }>;
}) {
  const [dob, setDob] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const bounds = React.useMemo(() => dobInputBounds(), []);

  const handleSave = async () => {
    const check = validateDOB(dob);
    if (!check.valid) {
      setError(check.error || 'Please enter a valid date of birth');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const result = await onSubmit(dob);
      if (result.ok === false) {
        setError(result.message);
        return;
      }
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <motion.div
      role="dialog" aria-modal="true" className="tap-targets-44 fixed inset-0 bg-black/70 z-[210] flex items-center justify-center px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCancel}
    >
      <motion.div
        className="glass-panel w-full max-w-sm rounded-3xl p-5"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 mb-2">
          <Calendar className="w-4 h-4 text-neon-purple" />
          <h4 className="font-bold text-white text-sm">Add your date of birth</h4>
        </div>
        <p className="text-xs text-white/60 leading-relaxed mb-4">
          Age Filter needs your date of birth to match age ranges accurately, and it's part of Orbit's 18+ safety
          requirement. It's private — never shown on your profile, and only ever used for age matching and this
          safety check.
        </p>
        <DatePicker
          label="Date of birth"
          variant="birthday"
          placeholder="Select your birthday"
          value={dob}
          onChange={(v) => setDob(v)}
          min={bounds.min}
          max={bounds.max}
          className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-neon-purple/50 mb-3"
        />
        {error && <p className="text-[11px] text-red-400 mb-3">{error}</p>}
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            disabled={isSaving}
            className="min-h-11 flex-1 py-2.5 rounded-xl text-xs font-bold text-white/60 bg-white/5 border border-white/10 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || !dob}
            className="min-h-11 flex-1 py-2.5 rounded-xl text-xs font-bold text-black bg-gradient-to-r from-neon-purple to-neon-blue disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <p className="text-[10px] font-black uppercase tracking-[0.15em] text-white/55 mb-2">{title}</p>
      {children}
    </div>
  );
}

function Pill({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
        active
          ? 'bg-gradient-to-r from-neon-purple to-neon-blue text-black border-transparent'
          : 'border-white/10 text-white/60'
      }`}
    >
      {label}
    </button>
  );
}
