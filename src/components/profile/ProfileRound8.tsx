/**
 * Improvements round 8 — profile pieces:
 *  - IDN-I03 VisitorPreviewSheet: see your profile as a stranger or a follower.
 *  - IDN-I08 QuickEditSheet: change one field (name, bio, city, link) in place.
 *  - IDN-I10 TextPostTile: text-only posts in the Posts grid.
 *  - IDN-I11 FestivalHintCard and AccentFramePicker.
 *  - IDN-I13 VisitorIntroStrip: Joined · city · languages · Worlds in common.
 *  - IDN-I15 ProfileViewsChart: 7-day bars, today vs yesterday.
 */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { X, Lock, Eye, BarChart3, Clock3, Sparkles, MapPin, Globe, Users, Check } from 'lucide-react';
import { UserAvatar } from '../ui/UserAvatar';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { getMyProfile, getMyProfileViewsByDay, getProfileIntro, updateMyProfile, UserProfileApiError, type ProfileIntro, type ProfileViewDay, type UserProfile } from '../../lib/userProfileApi';
import {
  AVATAR_FRAMES, PROFILE_ACCENTS, festivalHint, festivalHintText, introParts, setRound8Prefs, textTile, useRound8Prefs, viewsSummary, type FestivalHint,
} from '../../lib/settings/round8';

const PROFILE_CHANGED_EVENT = 'skrimchat_profile_changed';

/** Same local copy update the full Edit Profile does, so every screen shows the new value. */
function applySavedProfile(profile: UserProfile): void {
  try {
    const current = JSON.parse(localStorage.getItem('skrimchat_user') || '{}');
    const merged = {
      ...current,
      displayName: profile.displayName ?? current.displayName,
      fullName: profile.displayName ?? current.fullName,
      bio: profile.bio ?? current.bio,
      links: profile.links ?? current.links,
      website: profile.links?.find((l) => l.url.trim().length > 0)?.url || '',
      location: profile.location ?? current.location,
    };
    localStorage.setItem('skrimchat_user', JSON.stringify(merged));
  } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
  window.dispatchEvent(new Event('skrimchat_user_updated'));
}

// ─── IDN-I08 quick edit ─────────────────────────────────────────────────────

export type QuickEditField = 'name' | 'bio' | 'location' | 'link';

const FIELD_LABEL: Record<QuickEditField, string> = { name: 'Name', bio: 'Bio', location: 'City', link: 'Link' };
const FIELD_MAX: Record<QuickEditField, number> = { name: 50, bio: 500, location: 120, link: 200 };

export function QuickEditSheet({ field, initial, onClose }: { field: QuickEditField; initial: string; onClose: () => void }) {
  useEscapeKey(true, onClose);
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const v = value.trim();
    if (field === 'name' && !v) { setError('Your name can’t be empty.'); return; }
    setSaving(true);
    setError(null);
    try {
      let profile: UserProfile;
      if (field === 'name') profile = await updateMyProfile({ displayName: v });
      else if (field === 'bio') profile = await updateMyProfile({ bio: v });
      else if (field === 'location') profile = await updateMyProfile({ location: v });
      else {
        // The first link is the one people see first; the others stay.
        const me = await getMyProfile();
        const rest = (me.links || []).slice(1);
        profile = await updateMyProfile({ links: v ? [{ label: me.links?.[0]?.label || '', url: v }, ...rest] : rest });
      }
      applySavedProfile(profile);
      onClose();
    } catch (e) {
      setError(e instanceof UserProfileApiError ? e.message : 'Couldn’t save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end md:items-center md:justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        role="dialog" aria-modal="true" aria-label={`Edit ${FIELD_LABEL[field]}`}
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        className="sheet-panel relative z-10 w-full md:max-w-md bg-[#0A0A0A]/95 border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white">Edit {FIELD_LABEL[field]}</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 flex items-center justify-center text-white/70 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        {field === 'bio' ? (
          <textarea
            autoFocus value={value} maxLength={FIELD_MAX.bio} rows={4}
            onChange={(e) => setValue(e.target.value)}
            className="w-full rounded-2xl bg-white/5 border border-white/10 p-3 text-white text-sm focus:outline-none focus:border-neon-blue/60 resize-none"
            placeholder="Tell people a little about you"
          />
        ) : (
          <input
            autoFocus value={value} maxLength={FIELD_MAX[field]}
            inputMode={field === 'link' ? 'url' : 'text'}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void save(); }}
            className="w-full min-h-12 rounded-2xl bg-white/5 border border-white/10 px-3 text-white text-sm focus:outline-none focus:border-neon-blue/60"
            placeholder={field === 'link' ? 'yoursite.com' : field === 'location' ? 'City, State' : 'Your name'}
          />
        )}
        <div className="flex justify-between text-xs text-white/40 mt-1.5 mb-3">
          <span role="alert" className="text-red-300">{error}</span>
          <span>{value.length}/{FIELD_MAX[field]}</span>
        </div>
        <button
          onClick={() => void save()} disabled={saving}
          className="w-full min-h-12 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] text-white font-bold disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </motion.div>
    </div>
  );
}

// ─── IDN-I03 view as visitor ────────────────────────────────────────────────

export function VisitorPreviewSheet({ user, postsCount, onClose }: { user: { displayName?: string; fullName?: string; username?: string; bio?: string; avatar?: string; location?: string }; postsCount: number; onClose: () => void }) {
  useEscapeKey(true, onClose);
  const [as, setAs] = useState<'stranger' | 'follower'>('stranger');
  const [isPrivate, setIsPrivate] = useState<boolean | null>(null);
  useEffect(() => {
    getMyProfile().then((p) => setIsPrivate(!!p.isPrivate)).catch(() => setIsPrivate(false));
  }, []);
  const name = user.fullName || user.displayName || (user.username || '').replace(/^@/, '');
  const handle = (user.username || '').startsWith('@') ? user.username : `@${user.username || ''}`;
  const locked = as === 'stranger' && isPrivate === true;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end md:items-center md:justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        role="dialog" aria-modal="true" aria-label="View your profile as a visitor"
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        className="sheet-panel relative z-10 w-full md:max-w-md bg-[#0A0A0A]/95 border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl p-5 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><Eye className="w-5 h-5 text-neon-blue" /> View as visitor</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 flex items-center justify-center text-white/70 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <div role="tablist" aria-label="Who is looking" className="grid grid-cols-2 p-1 rounded-2xl bg-white/5 border border-white/10 mb-4">
          {(['stranger', 'follower'] as const).map((k) => (
            <button key={k} role="tab" aria-selected={as === k} onClick={() => setAs(k)}
              className={`min-h-11 rounded-xl text-sm font-bold ${as === k ? 'bg-white/15 text-white' : 'text-white/50'}`}>
              {k === 'stranger' ? 'Someone new' : 'A follower'}
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-3 mb-3">
            <UserAvatar src={user.avatar} name={name || '?'} size={56} />
            <div className="min-w-0">
              <p className="text-white font-bold truncate">{name || 'No name'}</p>
              <p className="text-neon-purple text-sm truncate">{handle}</p>
            </div>
          </div>
          {locked ? (
            <div className="flex flex-col items-center text-center py-6 gap-2">
              <Lock className="w-7 h-7 text-white/60" />
              <p className="text-white font-semibold">This account is private</p>
              <p className="text-white/50 text-xs max-w-[260px]">They see your name and photo only, until you approve their follow request.</p>
            </div>
          ) : (
            <>
              {user.bio && <p className="text-sm text-gray-300 mb-2">{user.bio}</p>}
              {user.location && <p className="text-xs text-gray-400 flex items-center gap-1 mb-2"><MapPin className="w-3.5 h-3.5" /> {user.location}</p>}
              <p className="text-xs text-white/50">{postsCount} {postsCount === 1 ? 'post' : 'posts'} visible</p>
            </>
          )}
        </div>
        <p className="text-xs text-white/40 mt-3">
          {isPrivate === null ? 'Checking your privacy…' : isPrivate
            ? (as === 'stranger' ? 'Your account is private.' : 'Followers see your posts, Vibes and Sparks.')
            : 'Your account is public: anyone can see your posts.'}
          {' '}Close Friends Sparks show only to people on that list.
        </p>
      </motion.div>
    </div>
  );
}

// ─── IDN-I10 text-only tile ─────────────────────────────────────────────────

export function TextPostTile({ post }: { post: any }) {
  const t = textTile({ ...post, caption: post.text ?? post.caption, unlockAt: post.unlockAt ?? post.unlock_at ?? null });
  const Icon = t.kind === 'poll' ? BarChart3 : t.kind === 'capsule' ? Clock3 : null;
  return (
    <div className="w-full h-full relative flex items-center justify-center p-3 text-center" style={{ backgroundImage: post.bgColor ? undefined : t.background, backgroundColor: post.bgColor || undefined }}>
      <span className="text-white font-bold text-xs sm:text-sm line-clamp-4 break-words leading-tight drop-shadow">{t.snippet}</span>
      {Icon && (
        <span className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center" aria-label={t.kind === 'poll' ? 'Poll' : 'Time Capsule'}>
          <Icon className="w-3.5 h-3.5 text-white" />
        </span>
      )}
      {t.reactions > 0 && (
        <span className="absolute bottom-1.5 right-1.5 px-1.5 h-5 rounded-full bg-black/50 text-[11px] font-semibold text-white flex items-center" aria-label={`${t.reactions} reactions`}>
          ✦ {t.reactions}
        </span>
      )}
    </div>
  );
}

// ─── IDN-I11 festival hint ──────────────────────────────────────────────────

export function FestivalHintCard({ onTry }: { onTry: (themeId: string) => void }) {
  const prefs = useRound8Prefs();
  const [hint, setHint] = useState<FestivalHint | null>(null);
  useEffect(() => { setHint(festivalHint(prefs.festivalHintsSeen)); }, [prefs.festivalHintsSeen]);
  if (!hint) return null;
  const done = () => {
    const seen = [...(prefs.festivalHintsSeen || []), hint.hintKey].slice(-40);
    setHint(null);
    void setRound8Prefs({ festivalHintsSeen: seen }).catch(() => {});
  };
  return (
    <div className="mx-6 mb-4 rounded-2xl border border-[#FFC83D]/30 bg-gradient-to-r from-[#FF7A1A]/15 to-[#B026FF]/15 p-3 flex items-center gap-3" role="status">
      <span className="text-2xl" aria-hidden="true">{hint.emoji}</span>
      <p className="flex-1 text-sm text-white">{festivalHintText(hint)}</p>
      <button className="min-h-11 px-3 rounded-xl bg-white/15 text-white text-sm font-semibold" onClick={() => { onTry(hint.themeId); done(); }}>Try it</button>
      <button className="w-11 h-11 flex items-center justify-center text-white/60" aria-label="Not now" onClick={done}><X className="w-4 h-4" /></button>
    </div>
  );
}

// ─── IDN-I11 accent colour + avatar frame ───────────────────────────────────

export function AccentFramePicker({ accent, frame, onAccent, onFrame }: { accent: string; frame: string; onAccent: (id: string) => void; onFrame: (id: string) => void }) {
  return (
    <div className="mb-6">
      <div className="text-white/50 text-xs font-bold uppercase tracking-wider mb-3">Accent colour</div>
      <div className="flex flex-wrap gap-3 mb-5">
        <button onClick={() => onAccent('')} aria-pressed={!accent} aria-label="Default colour"
          className={`w-11 h-11 rounded-full border-2 bg-gradient-to-br from-neon-purple to-neon-blue ${!accent ? 'border-white' : 'border-transparent'}`} />
        {PROFILE_ACCENTS.map((a) => (
          <button key={a.id} onClick={() => onAccent(a.id)} aria-pressed={accent === a.id} aria-label={a.label}
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center ${accent === a.id ? 'border-white' : 'border-transparent'}`} style={{ backgroundColor: a.color }}>
            {accent === a.id && <Check className="w-4 h-4 text-black" />}
          </button>
        ))}
      </div>
      <div className="text-white/50 text-xs font-bold uppercase tracking-wider mb-3">Avatar frame</div>
      <div className="grid grid-cols-4 gap-3">
        <button onClick={() => onFrame('')} aria-pressed={!frame}
          className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border ${!frame ? 'border-neon-purple bg-white/10' : 'border-transparent hover:bg-white/5'}`}>
          <span className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center"><X className="w-4 h-4 text-white/70" /></span>
          <span className="text-xs text-white/80">None</span>
        </button>
        {AVATAR_FRAMES.map((f) => (
          <button key={f.id} onClick={() => onFrame(f.id)} aria-pressed={frame === f.id}
            className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border ${frame === f.id ? 'border-neon-purple bg-white/10' : 'border-transparent hover:bg-white/5'}`}>
            <span className="w-11 h-11 rounded-full p-[3px]" style={{ background: f.background }}><span className="block w-full h-full rounded-full bg-[#0A0A0A]" /></span>
            <span className="text-xs text-white/80">{f.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── IDN-I13 visitor intro ──────────────────────────────────────────────────

export function VisitorIntroStrip({ userId }: { userId: string | null | undefined }) {
  const [intro, setIntro] = useState<ProfileIntro | null>(null);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    getProfileIntro(userId).then((i) => { if (alive) setIntro(i); }).catch(() => {});
    return () => { alive = false; };
  }, [userId]);
  if (!intro) return null;
  const parts = introParts(intro);
  if (!parts.length) return null;
  const icons = [Sparkles, MapPin, Globe, Users];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60 mb-3" data-testid="visitor-intro">
      {parts.map((p, i) => {
        const isWorlds = p.endsWith('in common');
        const isJoined = p.startsWith('Joined');
        const Icon = isJoined ? icons[0] : isWorlds ? icons[3] : i === 1 && intro.city ? icons[1] : icons[2];
        return (
          <span key={p} className={`flex items-center gap-1 ${isWorlds ? 'text-neon-blue font-semibold' : ''}`}>
            <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {p}
          </span>
        );
      })}
    </div>
  );
}

// ─── IDN-I15 profile views chart ────────────────────────────────────────────

export function ProfileViewsChart() {
  const [days, setDays] = useState<ProfileViewDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getMyProfileViewsByDay(7).then(setDays).catch(() => setFailed(true));
  }, []);
  if (failed) return <p className="text-xs text-white/40 my-3">Couldn’t load the last 7 days right now.</p>;
  if (!days) return <div className="h-28 my-3 rounded-2xl bg-white/5 animate-pulse" aria-label="Loading views" />;
  const s = viewsSummary(days);
  return (
    <div className="my-4 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="profile-views-chart">
      <div className="flex items-baseline justify-between mb-3">
        <p className="text-white text-sm font-semibold">Today <span className="text-neon-blue text-lg font-black ml-1">{s.today}</span></p>
        <p className="text-xs text-white/50">{s.change}</p>
      </div>
      <div className="flex items-end gap-2 h-24" role="img" aria-label={`Profile views for the last 7 days: ${days.map((d) => d.views).join(', ')}`}>
        {days.map((d, i) => (
          <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
            <div className="w-full rounded-t-md" style={{ height: `${Math.max(4, (d.views / s.max) * 80)}px`, background: i === days.length - 1 ? 'linear-gradient(to top,#B026FF,#00F0FF)' : 'rgba(255,255,255,0.18)' }} />
            <span className="text-[11px] text-white/50">{new Date(`${d.day}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'narrow', timeZone: 'UTC' })}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-white/40 mt-2">{s.total} in 7 days. One visit per person per day is counted.</p>
    </div>
  );
}
