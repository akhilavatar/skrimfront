/**
 * Improvements round 8: the new settings panels.
 *  - SET-I18 FeedPreferencesExtra: languages, moods to see more or less of,
 *    only people I follow, the languages shown on your profile, Reset my For You.
 *  - SET-I19 WellbeingOverview + BedtimeSection: today's ring, 7-day bars and Bedtime.
 *  - SET-I25 SetupStrip: "3 things to finish" on the Settings home.
 */
import { useEffect, useState } from 'react';
import { Check, X, Moon, RotateCcw, Users, Languages } from 'lucide-react';
import { MOODS } from '../../lib/moods';
import {
  FEED_LANGUAGES, toggleInList, setMoodChoice, setRound8Prefs, useRound8Prefs, RESET_FOR_YOU,
  usageLast7Days, ringFraction, formatMinutes, DEFAULT_BEDTIME, setupChecklist, shouldShowSetupStrip,
  type SetupItem,
} from '../../lib/settings/round8';
import { getMyProfile } from '../../lib/userProfileApi';
import { getBackupCodeStatus } from '../../lib/auth/backupCodes';

const chip = (on: boolean) =>
  `min-h-11 px-3 rounded-full border text-sm font-semibold transition ${on ? 'bg-neon-purple/20 border-neon-purple/50 text-white' : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'}`;

function save(patch: Parameters<typeof setRound8Prefs>[0], onError: (m: string) => void) {
  setRound8Prefs(patch).catch(() => onError("Saved on this phone. We'll try your account again later."));
}

export function FeedPreferencesExtra() {
  const prefs = useRound8Prefs();
  const [note, setNote] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const langs = prefs.feedLanguages ?? [];
  const profileLangs = prefs.profileLanguages ?? [];
  const more = prefs.feedMoreMoods ?? [];
  const less = prefs.feedLessMoods ?? [];

  return (
    <div className="flex flex-col gap-5" data-testid="feed-prefs-round8">
      <section aria-labelledby="feed-langs">
        <h3 id="feed-langs" className="text-white font-bold text-sm mb-1 flex items-center gap-2"><Languages className="w-4 h-4 text-neon-blue" /> Languages you read</h3>
        <p className="text-white/50 text-xs mb-2">Saved for your feed. Posts don't carry a language yet, so this starts working once they do.</p>
        <div className="flex flex-wrap gap-2">
          {FEED_LANGUAGES.map((l) => (
            <button key={l.code} type="button" aria-pressed={langs.includes(l.code)} className={chip(langs.includes(l.code))}
              onClick={() => save({ feedLanguages: toggleInList(langs, l.code) }, setNote)}>
              {l.name}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="feed-moods">
        <h3 id="feed-moods" className="text-white font-bold text-sm mb-1">Moods in For You</h3>
        <p className="text-white/50 text-xs mb-2">Tap More to see a mood first, or Less to hide it from For You.</p>
        <div className="flex flex-col gap-2">
          {MOODS.map((m) => {
            const choice = more.includes(m.id) ? 'more' : less.includes(m.id) ? 'less' : 'none';
            return (
              <div key={m.id} className="flex items-center gap-2">
                <span className="flex-1 text-white text-sm">{m.emoji} {m.label}</span>
                <button type="button" aria-pressed={choice === 'more'} className={chip(choice === 'more')}
                  onClick={() => save(setMoodChoice(prefs, m.id, choice === 'more' ? 'none' : 'more'), setNote)}>More</button>
                <button type="button" aria-pressed={choice === 'less'} className={chip(choice === 'less')}
                  onClick={() => save(setMoodChoice(prefs, m.id, choice === 'less' ? 'none' : 'less'), setNote)}>Less</button>
              </div>
            );
          })}
        </div>
      </section>

      <label className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 min-h-14">
        <Users className="w-5 h-5 text-neon-purple shrink-0" />
        <span className="flex-1">
          <span className="block text-white font-bold text-sm">Only people I follow</span>
          <span className="block text-white/50 text-xs">For You shows posts from people you follow and your own.</span>
        </span>
        <input type="checkbox" className="w-5 h-5 accent-[#B026FF]" checked={!!prefs.feedFollowingOnly}
          onChange={(e) => save({ feedFollowingOnly: e.target.checked }, setNote)} data-testid="feed-following-only" />
      </label>

      <section aria-labelledby="profile-langs">
        <h3 id="profile-langs" className="text-white font-bold text-sm mb-1">Languages on your profile</h3>
        <p className="text-white/50 text-xs mb-2">Up to 5. Visitors see them in the line under your bio.</p>
        <div className="flex flex-wrap gap-2">
          {FEED_LANGUAGES.map((l) => (
            <button key={l.code} type="button" aria-pressed={profileLangs.includes(l.code)} className={chip(profileLangs.includes(l.code))}
              onClick={() => save({ profileLanguages: toggleInList(profileLangs, l.code, 5) }, setNote)}>
              {l.name}
            </button>
          ))}
        </div>
      </section>

      {confirmReset ? (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-white text-sm mb-3">Reset For You? Your mood choices and "Only people I follow" go back to the start. Your follows and posts stay.</p>
          <div className="flex gap-2">
            <button type="button" className="flex-1 min-h-11 rounded-xl bg-white/10 text-white font-semibold" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button type="button" className="flex-1 min-h-11 rounded-xl bg-neon-purple/30 text-white font-semibold"
              onClick={() => { setConfirmReset(false); save(RESET_FOR_YOU, setNote); setNote('For You is reset.'); }}>Reset</button>
          </div>
        </div>
      ) : (
        <button type="button" className="min-h-11 flex items-center justify-center gap-2 rounded-xl border border-white/10 text-white/80 hover:bg-white/5" onClick={() => setConfirmReset(true)} data-testid="feed-reset">
          <RotateCcw className="w-4 h-4" /> Reset my For You
        </button>
      )}
      {note && <p className="text-xs text-white/60" role="status">{note}</p>}
    </div>
  );
}

/** Today's ring and the last 7 days, counted on this phone. */
export function WellbeingOverview({ limitMinutes }: { limitMinutes: number | null }) {
  const [days, setDays] = useState(() => usageLast7Days());
  useEffect(() => {
    const id = window.setInterval(() => setDays(usageLast7Days()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const today = days[days.length - 1]?.minutes ?? 0;
  const frac = ringFraction(today, limitMinutes);
  const max = Math.max(1, ...days.map((d) => d.minutes));
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-center gap-5" data-testid="wellbeing-overview">
      <div className="relative w-28 h-28 shrink-0">
        <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
          <circle cx="50" cy="50" r={r} fill="none" stroke="#B026FF" strokeWidth="9" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - (limitMinutes ? frac : 0))} style={{ filter: 'drop-shadow(0 0 6px #B026FF)' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-white font-black text-base leading-tight">{formatMinutes(today)}</span>
          <span className="text-white/40 text-[10px]">{limitMinutes ? `of ${formatMinutes(limitMinutes)}` : 'today'}</span>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white/50 text-xs mb-2">Last 7 days on this phone</p>
        <div className="flex items-end gap-1.5 h-20" role="img" aria-label={`Minutes per day: ${days.map((d) => d.minutes).join(', ')}`}>
          {days.map((d, i) => (
            <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
              <div className={`w-full rounded-t ${i === days.length - 1 ? 'bg-neon-purple' : 'bg-white/20'}`} style={{ height: `${Math.max(3, Math.round((d.minutes / max) * 64))}px` }} />
              <span className="text-[10px] text-white/40">{d.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BedtimeSection() {
  const prefs = useRound8Prefs();
  const bedtime = prefs.bedtime ?? DEFAULT_BEDTIME;
  const [note, setNote] = useState<string | null>(null);
  const update = (patch: Partial<typeof bedtime>) => save({ bedtime: { ...bedtime, ...patch } }, setNote);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3" data-testid="bedtime-section">
      <label className="flex items-center gap-3 min-h-11">
        <Moon className="w-5 h-5 text-neon-blue shrink-0" />
        <span className="flex-1">
          <span className="block text-white font-bold text-sm">Bedtime</span>
          <span className="block text-white/50 text-xs">A gentle reminder to rest if you open Skrim during these hours.</span>
        </span>
        <input type="checkbox" className="w-5 h-5 accent-[#00F0FF]" checked={bedtime.enabled} onChange={(e) => update({ enabled: e.target.checked })} data-testid="bedtime-toggle" />
      </label>
      {bedtime.enabled && (
        <div className="flex gap-3">
          <label className="flex-1 text-xs text-white/50">From
            <input type="time" value={bedtime.start} onChange={(e) => e.target.value && update({ start: e.target.value })}
              className="mt-1 w-full min-h-11 bg-black/30 border border-white/10 rounded-xl px-3 text-white" />
          </label>
          <label className="flex-1 text-xs text-white/50">Until
            <input type="time" value={bedtime.end} onChange={(e) => e.target.value && update({ end: e.target.value })}
              className="mt-1 w-full min-h-11 bg-black/30 border border-white/10 rounded-xl px-3 text-white" />
          </label>
        </div>
      )}
      {note && <p className="text-xs text-white/60" role="status">{note}</p>}
    </div>
  );
}

/** "3 things to finish" on the Settings home, for new accounts. */
export function SetupStrip({ onOpen }: { onOpen: (id: 'privacy' | 'personal' | 'devices') => void }) {
  const prefs = useRound8Prefs();
  const [items, setItems] = useState<SetupItem[] | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([
      getMyProfile().catch(() => null),
      getBackupCodeStatus().catch(() => null),
    ]).then(([profile, backup]) => {
      if (!alive) return;
      setCreatedAt(profile?.createdAt ?? null);
      setItems(setupChecklist({
        // A private account, or an account that has opened Privacy & Safety, has chosen.
        privacyChosen: !!profile?.isPrivate || localStorage.getItem('skrimchat_privacy_opened') === '1',
        hasCity: !!profile?.location,
        hasBackupCodes: !!backup && backup.totalGenerated > 0,
      }));
    });
    return () => { alive = false; };
  }, []);
  if (!items || !shouldShowSetupStrip(items, prefs.setupChecklistDismissed, createdAt)) return null;
  const left = items.filter((i) => !i.done).length;
  const target = { privacy: 'privacy', city: 'personal', backup: 'devices' } as const;
  return (
    <div className="rounded-2xl border border-neon-purple/30 bg-neon-purple/10 p-3 mb-3" data-testid="setup-strip">
      <div className="flex items-center justify-between mb-2">
        <p className="text-white font-bold text-sm">{left === 1 ? '1 thing to finish' : `${left} things to finish`}</p>
        <button type="button" aria-label="Hide this" className="w-11 h-11 -mr-2 flex items-center justify-center text-white/50 hover:text-white"
          onClick={() => { setRound8Prefs({ setupChecklistDismissed: true }).catch(() => {}); }}>
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((i) => (
          <button key={i.id} type="button" disabled={i.done} onClick={() => onOpen(target[i.id])}
            className={`min-h-11 px-3 rounded-full border text-sm font-semibold flex items-center gap-1.5 ${i.done ? 'border-white/10 text-white/40' : 'border-neon-purple/40 text-white bg-black/20 hover:bg-white/10'}`}>
            {i.done && <Check className="w-4 h-4 text-[#1DB954]" />} {i.label}
          </button>
        ))}
      </div>
    </div>
  );
}
