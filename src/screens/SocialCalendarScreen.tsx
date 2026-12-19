import React, { useState, useEffect, useRef } from 'react';
import { friendlyError } from '../lib/friendlyError';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Plus, Heart, Calendar, Bell, BellOff, Trash2, X, Cake, Star, Search, Link2, Loader2, Pencil, MoreVertical, ChevronDown } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  listCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  muteCalendarEvent,
  CalendarApiError,
  type CalendarEventRow,
  type CalendarEventType,
} from '../lib/calendarApi';
import { searchDiscover, DiscoverApiError } from '../lib/discoverApi';
import { createConversation, sendMessageRequest, ConversationsApiError } from '../lib/conversationsApi';
import { cacheConversation } from '../lib/conversationDirectory';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';
import { getUpcomingFestivals, festivalInRegion, loadFestivalYears, type UpcomingFestival, type FestivalRegion } from '../lib/festivals';
import { TimePicker } from '../components/ui/SkrimDatePicker';
import { EXTRA_OFFSETS, deviceTimeZone, reminderSummary, matchesQuery, REGION_CHOICES, loadRegion, saveRegion, hasFestivalReminder } from '../lib/calendar/round10';
import { MonthGrid, BirthdayImportCard, BirthdaySharingRow } from '../components/calendar/Round10Pieces';
import { delayedAction } from '../lib/actionToast';
import { PanchangCard } from '../components/jyotish/PanchangCard';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const FULL_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function formatDateLabel(month: number, day: number): string {
  return `${FULL_MONTHS[month - 1]} ${day}`;
}

function getCountdownLabel(days: number): string {
  if (days === 0) return 'Today! 🎉';
  if (days === 1) return 'Tomorrow!';
  if (days < 14) return `In ${days} days`;
  if (days < 60) { const w = Math.floor(days / 7); return `In ${w} week${w === 1 ? '' : 's'}`; }
  const m = Math.floor(days / 30);
  return `In ${m} months`;
}

function getUrgencyColor(days: number): string {
  if (days === 0) return 'text-yellow-400';
  if (days <= 3) return 'text-orange-400';
  if (days <= 7) return 'text-purple-400';
  return 'text-white/40';
}

function typeIcon(type: CalendarEventType) {
  if (type === 'birthday') return <Cake size={14} className="text-pink-400" />;
  if (type === 'anniversary') return <Heart size={14} className="text-red-400" />;
  return <Star size={14} className="text-yellow-400" />;
}

function typeColor(type: CalendarEventType): string {
  if (type === 'birthday') return 'bg-pink-500/15 border-pink-500/30';
  if (type === 'anniversary') return 'bg-red-500/15 border-red-500/30';
  return 'bg-yellow-500/15 border-yellow-500/30';
}

function buildWishMessage(event: CalendarEventRow): string {
  if (event.eventType === 'birthday') {
    return `🎉 Happy Birthday, ${event.personName}! Hope your day is amazing! 🎂🎁`;
  }
  if (event.eventType === 'anniversary') {
    return `💖 Happy Anniversary, ${event.personName}! Wishing you continued happiness! 🥂`;
  }
  return `✨ Thinking of you today — ${event.personName}! ✨`;
}

function sortEvents(list: CalendarEventRow[]): CalendarEventRow[] {
  return [...list].sort((a, b) => a.daysUntilNext - b.daysUntilNext || a.personName.localeCompare(b.personName));
}

/**
 * Real linked-account displayName/avatar snapshot, cached locally at
 * link-selection time. The calendar backend only stores `linkedUserId`
 * (calendarSchemas.ts's own doc comment: no FK/existence check, no
 * name/avatar) and there is no `GET /users/id/:userId` route anywhere in
 * skrimchat-signaling (only `GET /users/:username`) — so a reminder linked
 * on a DIFFERENT device (or before this cache existed) falls back to a
 * deterministic placeholder, same convention as groupChatMembership.ts's
 * resolveGroupSenderDisplay / orbitReveal.ts's placeholder rows.
 */
const LINKED_PROFILE_CACHE_KEY = 'skrimchat_calendar_linked_profiles';

interface LinkedProfileSnapshot {
  userId: string;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
}

function loadLinkedProfileCache(): Record<string, LinkedProfileSnapshot> {
  try {
    const raw = localStorage.getItem(LINKED_PROFILE_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function cacheLinkedProfile(profile: LinkedProfileSnapshot) {
  try {
    const cache = loadLinkedProfileCache();
    cache[profile.userId] = profile;
    localStorage.setItem(LINKED_PROFILE_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

/** The linked account's name/photo: from the server (works on every phone), else this phone's saved copy. No made-up names or cartoon faces. */
function getLinkedProfileDisplay(userId: string, fromServer?: CalendarEventRow['linkedProfile']): LinkedProfileSnapshot {
  if (fromServer && (fromServer.displayName || fromServer.username || fromServer.avatarUrl)) {
    return { userId, displayName: fromServer.displayName, username: fromServer.username, avatarUrl: fromServer.avatarUrl };
  }
  const cached = loadLinkedProfileCache()[userId];
  if (cached) return cached;
  return { userId, displayName: null, username: null, avatarUrl: null };
}

/** "Test User 12 · @testuser12" for a linked account, skipping a name the card already shows. */
function linkedLabel(linked: LinkedProfileSnapshot | null, shownName: string): string {
  if (!linked) return '';
  const parts: string[] = [];
  const shown = (shownName || '').trim().toLowerCase();
  if (linked.displayName && linked.displayName.trim().toLowerCase() !== shown) parts.push(linked.displayName.trim());
  if (linked.username) parts.push(`@${linked.username.replace(/^@/, '')}`);
  return parts.join(' · ');
}

function initialOf(name: string | null | undefined): string {
  return (name || '?').replace(/^@/, '').trim().charAt(0).toUpperCase() || '?';
}

// ─── Add/Edit Modal ───────────────────────────────────────────────────────────

interface EditModalProps {
  event?: CalendarEventRow | null;
  onSave: (input: {
    eventType: CalendarEventType;
    personName: string;
    linkedUserId: string | null;
    eventMonth: number;
    eventDay: number;
    note?: string;
    remindDaysBefore: number;
    remindOffsets?: number[];
    remindTime?: string | null;
    timeZone?: string | null;
    pushEnabled: boolean;
  }) => Promise<void>;
  onClose: () => void;
}

function EditModal({ event, onSave, onClose }: EditModalProps) {
  const [type, setType] = useState<CalendarEventType>(event?.eventType || 'birthday');
  const [name, setName] = useState(event?.personName || '');
  const [month, setMonth] = useState(event?.eventMonth ?? new Date().getMonth() + 1);
  const [day, setDay] = useState(event?.eventDay ?? new Date().getDate());
  const [reminderDays, setReminderDays] = useState(event?.remindDaysBefore ?? 1);
  // Improvements round 10 (CAL-I05): extra reminders and a time.
  const [extraOffsets, setExtraOffsets] = useState<number[]>(event?.remindOffsets ?? []);
  const [remindTime, setRemindTime] = useState<string>(event?.remindTime || '09:00');
  const [note, setNote] = useState(event?.note || '');
  const [pushEnabled, setPushEnabled] = useState(event?.pushEnabled ?? true);
  const [linkedProfile, setLinkedProfile] = useState<LinkedProfileSnapshot | null>(
    event?.linkedUserId ? getLinkedProfileDisplay(event.linkedUserId, event.linkedProfile) : null
  );
  const [linkQuery, setLinkQuery] = useState('');
  const [linkResults, setLinkResults] = useState<LinkedProfileSnapshot[]>([]);
  const [linkSearching, setLinkSearching] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Improvement round 3 (CAL-I02): link and note sit under "More" unless already filled.
  const [showMore, setShowMore] = useState(Boolean(event?.linkedUserId || event?.note));

  const daysInMonth = new Date(2024, month, 0).getDate();

  // Debounced real-account search (Phase 4's discoverApi.searchDiscover) —
  // same 300ms convention DiscoverScreen.tsx already established.
  useEffect(() => {
    const q = linkQuery.trim();
    if (!q) {
      setLinkResults([]);
      setLinkSearching(false);
      setLinkError(null);
      return;
    }
    setLinkSearching(true);
    setLinkError(null);
    const timer = setTimeout(async () => {
      try {
        const myUserId = resolveMyUserId();
        const result = await searchDiscover(q, { limit: 8 });
        setLinkResults(
          result.users
            .filter(u => u.userId !== myUserId)
            .map(u => ({ userId: u.userId, displayName: u.displayName, username: u.username, avatarUrl: u.avatarUrl }))
        );
      } catch (err: any) {
        setLinkResults([]);
        setLinkError(friendlyError(err, "Search didn't work. Try again."));
      } finally {
        setLinkSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [linkQuery]);

  const handlePickLinkedProfile = (profile: LinkedProfileSnapshot) => {
    cacheLinkedProfile(profile);
    setLinkedProfile(profile);
    setLinkQuery('');
    setLinkResults([]);
  };

  const handleSave = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave({
        eventType: type,
        personName: name.trim(),
        linkedUserId: linkedProfile?.userId ?? null,
        eventMonth: month,
        eventDay: Math.min(day, daysInMonth),
        note: note.trim() || undefined,
        remindDaysBefore: reminderDays,
        remindOffsets: extraOffsets.filter(d => d !== reminderDays),
        remindTime,
        timeZone: deviceTimeZone(),
        pushEnabled,
      });
    } catch (err: any) {
      setSaveError(friendlyError(err, "Couldn't save the reminder. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      role="dialog" aria-modal="true" className="fixed inset-0 z-[200] flex items-end justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
        className="w-full max-w-lg bg-[#0F0F17] border border-white/10 rounded-t-3xl p-6 pb-10 max-h-[90vh] overflow-y-auto no-scrollbar"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-white font-bold text-lg">{event ? 'Edit Reminder' : 'Add Reminder'}</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white">
            <X size={16} />
          </button>
        </div>

        {/* Type picker */}
        <div className="flex gap-2 mb-4">
          {(['birthday', 'anniversary', 'custom'] as CalendarEventType[]).map(t => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`flex-1 py-2 rounded-xl text-[12px] font-semibold capitalize border transition-all ${
                type === t
                  ? t === 'birthday' ? 'bg-pink-500/20 border-pink-500/60 text-pink-300'
                  : t === 'anniversary' ? 'bg-red-500/20 border-red-500/60 text-red-300'
                  : 'bg-yellow-500/20 border-yellow-500/60 text-yellow-300'
                  : 'bg-white/5 border-white/10 text-white/50'
              }`}
            >
              {t === 'birthday' ? '🎂' : t === 'anniversary' ? '💖' : '⭐'} {t}
            </button>
          ))}
        </div>

        {/* Date */}
        <div className="mb-4">
          <label className="text-white/40 text-[11px] uppercase tracking-wide mb-1.5 block">Date (repeats yearly)</label>
          <div className="flex gap-2">
            <select
              value={month}
              onChange={e => setMonth(Number(e.target.value))}
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-3 text-white text-sm outline-none focus:border-purple-500/60 appearance-none"
            >
              {FULL_MONTHS.map((m, i) => <option key={m} value={i + 1} className="bg-[#0F0F17]">{m}</option>)}
            </select>
            <select
              value={day}
              onChange={e => setDay(Number(e.target.value))}
              className="w-24 bg-white/5 border border-white/10 rounded-xl px-3 py-3 text-white text-sm outline-none focus:border-purple-500/60 appearance-none"
            >
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(d => (
                <option key={d} value={d} className="bg-[#0F0F17]">{d}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Name */}
        <div className="mb-4">
          <label className="text-white/40 text-[11px] uppercase tracking-wide mb-1.5 block">
            {type === 'birthday' ? "Person's Name" : type === 'anniversary' ? 'Event Label' : 'Event Name'}
          </label>
          <input
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/30 outline-none focus:border-purple-500/60"
            placeholder={type === 'birthday' ? 'e.g. Priya Sharma' : 'e.g. Parents Anniversary'}
            value={name}
            maxLength={200}
            onChange={e => setName(e.target.value.slice(0, 200))}
          />
          {name.length > 150 && <p className="text-white/40 text-[10px] mt-1 text-right">{name.length}/200</p>}
        </div>

        {/* Reminder */}
        <div className="mb-4">
          <label className="text-white/40 text-[11px] uppercase tracking-wide mb-1.5 block">Remind me</label>
          <div className="flex gap-2 flex-wrap">
            {/* Low round 8 (CAL-B06): "On the day" too, and a saved value that isn't a preset still shows. */}
            {Array.from(new Set([0, 1, 3, 5, 7, 14, reminderDays])).sort((a, b) => a - b).map(d => (
              <button
                key={d}
                onClick={() => setReminderDays(d)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-all ${
                  reminderDays === d ? 'bg-purple-500/30 border-purple-500/60 text-purple-200' : 'bg-white/5 border-white/10 text-white/50'
                }`}
              >
                {d === 0 ? 'On the day' : `${d === 1 ? '1 day' : `${d} days`} before`}
              </button>
            ))}
          </div>
          {/* Improvements round 10 (CAL-I05): more than one reminder, at your time. */}
          <p className="text-white/40 text-[11px] mt-3 mb-1.5">Also remind me</p>
          <div className="flex gap-2 flex-wrap">
            {EXTRA_OFFSETS.filter(d => d !== reminderDays).map(d => {
              const on = extraOffsets.includes(d);
              return (
                <button key={d} type="button" aria-pressed={on}
                  onClick={() => setExtraOffsets(prev => (on ? prev.filter(x => x !== d) : [...prev, d]))}
                  className={`min-h-11 px-3 rounded-lg text-[12px] font-medium border transition-all ${on ? 'bg-pink-500/25 border-pink-500/50 text-pink-100' : 'bg-white/5 border-white/10 text-white/50'}`}>
                  {d === 1 ? '1 day' : `${d} days`} before
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 mt-3">
            <p className="text-white/40 text-[11px]">At</p>
            <TimePicker label="Reminder time" value={remindTime} onChange={(v) => setRemindTime(v.slice(0, 5))}
              className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-1 outline-none text-sm min-w-[112px]" />
            <p className="text-white/35 text-[11px]">your time</p>
          </div>
        </div>

        {/* Improvement round 3 (CAL-I02): extras folded under More. */}
        <button
          type="button"
          onClick={() => setShowMore(v => !v)}
          aria-expanded={showMore}
          className="min-h-11 w-full flex items-center justify-between mb-3 text-white/60 text-[12px] font-semibold"
        >
          <span>More: link an account, add a note</span>
          <ChevronDown size={16} className={`transition-transform ${showMore ? 'rotate-180' : ''}`} />
        </button>
        {showMore && (
          <>
        {/* Link a real SkrimChat account (optional) — required for Spark Wish to actually send a message */}
        <div className="mb-4">
          <label className="text-white/40 text-[11px] uppercase tracking-wide mb-1.5 block">Link SkrimChat Account (optional)</label>
          {linkedProfile ? (
            <div className="flex items-center gap-2 bg-purple-500/10 border border-purple-500/30 rounded-xl px-3 py-2.5">
              {linkedProfile.avatarUrl
                ? <img src={linkedProfile.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                : <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white text-xs font-bold shrink-0">{initialOf(linkedProfile.displayName || linkedProfile.username || name)}</div>}
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-semibold truncate">{linkedProfile.displayName || linkedProfile.username || 'Linked SkrimChat account'}</p>
                {linkedProfile.username && <p className="text-white/40 text-[10px] truncate">@{linkedProfile.username}</p>}
              </div>
              <button onClick={() => setLinkedProfile(null)} aria-label="Unlink account" className="hit-44 w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white/50 hover:text-white shrink-0">
                <X size={12} />
              </button>
            </div>
          ) : (
            <div className="relative">
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5">
                <Search size={14} className="text-white/55 shrink-0" />
                <input
                  className="flex-1 bg-transparent text-white text-sm placeholder-white/30 outline-none"
                  placeholder="Search a real SkrimChat account..."
                  value={linkQuery}
                  onChange={e => setLinkQuery(e.target.value)}
                />
                {linkSearching && <Loader2 size={14} className="text-white/55 animate-spin shrink-0" />}
              </div>
              {(linkResults.length > 0 || linkError) && (
                <div className="mt-1.5 bg-[#15151f] border border-white/10 rounded-xl overflow-hidden">
                  {linkError ? (
                    <p className="px-3 py-2.5 text-red-400 text-[11px]">{linkError}</p>
                  ) : (
                    linkResults.map(r => (
                      <button
                        key={r.userId}
                        onClick={() => handlePickLinkedProfile(r)}
                        className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-white/5 transition-colors text-left"
                      >
                        {r.avatarUrl
                          ? <img src={r.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                          : <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white text-xs font-bold shrink-0">{initialOf(r.displayName || r.username)}</div>}
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-xs font-semibold truncate">{r.displayName || r.username || 'SkrimChat user'}</p>
                          {r.username && <p className="text-white/40 text-[10px] truncate">@{r.username}</p>}
                        </div>
                        <Link2 size={12} className="text-purple-400 shrink-0" />
                      </button>
                    ))
                  )}
                </div>
              )}
              <p className="text-white/55 text-[10px] mt-1.5">Link a real account to send them a Spark Wish later. Skip this for someone not on SkrimChat.</p>
            </div>
          )}
        </div>

        {/* Note */}
        <div className="mb-5">
          <label className="text-white/40 text-[11px] uppercase tracking-wide mb-1.5 block">Note (optional)</label>
          <input
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder-white/30 outline-none focus:border-purple-500/60"
            placeholder="Gift idea, plan, anything..."
            value={note}
            maxLength={2000}
            onChange={e => setNote(e.target.value.slice(0, 2000))}
          />
          {note.length > 1500 && <p className="text-white/40 text-[10px] mt-1 text-right">{note.length}/2000</p>}
        </div>

          </>
        )}

        {/* Push notification toggle — maps directly to pushEnabled sent to the server */}
        <div className="flex items-center justify-between mb-1">
          <span className="text-white/70 text-sm">Phone alert</span>
          <button
            onClick={() => setPushEnabled(v => !v)}
            aria-label={pushEnabled ? 'Turn phone alert off' : 'Turn phone alert on'}
            className={`w-12 h-6 rounded-full transition-colors relative ${pushEnabled ? 'bg-purple-500' : 'bg-white/10'}`}
          >
            <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${pushEnabled ? 'left-7' : 'left-1'}`} />
          </button>
        </div>

        <p className="text-white/55 text-[10px] mb-3">
          {pushEnabled ? 'You get a phone alert and a reminder in Signal.' : 'Reminder shows in Signal only — no phone alert.'} You're also reminded on the day itself. Use the bell on the reminder to turn it off completely.
        </p>

        {saveError && <p className="text-red-400 text-xs mb-3">{saveError}</p>}

        <button
          onClick={handleSave}
          disabled={!name.trim() || saving}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-sm disabled:opacity-40 hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
        >
          {saving && <Loader2 size={14} className="animate-spin" />}
          {event ? 'Save Changes' : 'Add Reminder'}
        </button>
      </motion.div>
    </motion.div>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

type Tab = 'upcoming' | 'today' | 'all';

export default function SocialCalendarScreen() {
  const navigate = useNavigate();
  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [editTarget, setEditTarget] = useState<CalendarEventRow | null>(null);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [rowMenuId, setRowMenuId] = useState<string | null>(null);
  const swipeRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const [swipedId, setSwipedId] = useState<string | null>(null);
  const [wishBusyId, setWishBusyId] = useState<string | null>(null);
  const [noContactId, setNoContactId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<any>(null);
  // Improvements round 10 (CAL-I04/I06): region, festival files, search, a picked day.
  const [region, setRegionState] = useState<FestivalRegion>(() => loadRegion());
  const setRegion = (r: FestivalRegion) => { setRegionState(r); saveRegion(r); };
  const [, setFestivalsLoaded] = useState(0);
  const [query, setQuery] = useState('');
  const [pickedDay, setPickedDay] = useState<{ month: number; day: number } | null>(null);
  const [festivalBusy, setFestivalBusy] = useState<string | null>(null);
  useEffect(() => {
    const y = new Date().getFullYear();
    let active = true;
    loadFestivalYears([y, y + 1]).then((done) => { if (active && done.length) setFestivalsLoaded(n => n + 1); });
    return () => { active = false; };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3200);
  };

  const fetchEvents = async () => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await listCalendarEvents();
      setEvents(sortEvents(loaded));
    } catch (err: any) {
      setError(friendlyError(err, "Couldn't load your reminders. Try again."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const loaded = await listCalendarEvents();
        if (!active) return;
        setEvents(sortEvents(loaded));
      } catch (err: any) {
        if (active) setError(friendlyError(err, "Couldn't load your reminders. Try again."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const todayEvents = events.filter(e => e.isToday);
  const upcomingEvents = events.filter(e => e.daysUntilNext >= 0 && e.daysUntilNext <= 30);
  // Festivals & national days (real dates — src/lib/festivals.ts).
  const inRegion = (f: UpcomingFestival) => festivalInRegion(f, region);
  const festivalsToday = getUpcomingFestivals(0).filter(inRegion);
  const festivalsUpcoming = getUpcomingFestivals(30).filter(inRegion);
  const festivalsYear = getUpcomingFestivals(364).filter(inRegion);
  const onPickedDay = (m: number, d: number) => !pickedDay || (pickedDay.month === m && pickedDay.day === d);
  const festivalsShown = tab === 'today' ? festivalsToday : tab === 'upcoming' ? festivalsUpcoming
    : festivalsYear.filter(f => onPickedDay(f.month, f.day) && (!query.trim() || f.name.toLowerCase().includes(query.trim().toLowerCase())));
  const allEvents = events;

  const displayed = tab === 'today' ? todayEvents : tab === 'upcoming' ? upcomingEvents
    : allEvents.filter(e => matchesQuery(e, query) && onPickedDay(e.eventMonth, e.eventDay));

  // CAL-I04: "Remind me" on a festival makes a reminder for that day.
  const remindFestival = async (f: UpcomingFestival) => {
    if (festivalBusy) return;
    setFestivalBusy(f.id);
    try {
      const created = await createCalendarEvent({
        eventType: 'custom', personName: f.name, eventMonth: f.month, eventDay: f.day,
        note: 'Festival. Its date changes every year, so check it next year.',
        remindDaysBefore: 1, timeZone: deviceTimeZone(),
      });
      setEvents(prev => sortEvents([...prev, created]));
      showToast(`I'll remind you about ${f.name}`);
    } catch (err: any) {
      showToast(friendlyError(err, "Couldn't add the reminder. Try again."));
    } finally {
      setFestivalBusy(null);
    }
  };

  const handleSaveEvent = async (input: {
    eventType: CalendarEventType;
    personName: string;
    linkedUserId: string | null;
    eventMonth: number;
    eventDay: number;
    note?: string;
    remindDaysBefore: number;
    remindOffsets?: number[];
    remindTime?: string | null;
    timeZone?: string | null;
    pushEnabled: boolean;
  }) => {
    if (editTarget) {
      const updated = await updateCalendarEvent(editTarget.id, input);
      setEvents(prev => sortEvents(prev.map(e => (e.id === updated.id ? updated : e))));
    } else {
      const created = await createCalendarEvent({ ...input, linkedUserId: input.linkedUserId ?? undefined });
      setEvents(prev => sortEvents([...prev, created]));
    }
    setShowModal(false);
    // Improvement round 3 (CAL-I01): say it worked.
    showToast(editTarget ? 'Saved' : 'Reminder added');
  };

  // Improvement round 3 (CAL-I01): no "are you sure" box. The reminder hides at
  // once and is only deleted after 5 seconds, so Undo really brings it back.
  const handleDelete = (id: string) => {
    setRowMenuId(null);
    const removed = events.find(e => e.id === id);
    if (!removed) return;
    delayedAction({
      message: 'Reminder deleted',
      hide: () => setEvents(p => p.filter(e => e.id !== id)),
      restore: () => setEvents(p => (p.some(e => e.id === id) ? p : sortEvents([...p, removed]))),
      commit: () => deleteCalendarEvent(id),
      failMessage: "Couldn't delete the reminder.",
    });
  };

  const toggleNotify = async (event: CalendarEventRow) => {
    const nextMuted = !event.reminderMuted;
    setEvents(prev => prev.map(e => (e.id === event.id ? { ...e, reminderMuted: nextMuted } : e)));
    try {
      const updated = await muteCalendarEvent(event.id, nextMuted);
      setEvents(prev => prev.map(e => (e.id === updated.id ? updated : e)));
    } catch (err: any) {
      setEvents(prev => prev.map(e => (e.id === event.id ? { ...e, reminderMuted: !nextMuted } : e)));
      showToast(friendlyError(err, "Couldn't update the reminder. Try again."));
    }
  };

  const handleWish = async (event: CalendarEventRow) => {
    if (!event.linkedUserId) {
      setNoContactId(event.id);
      setTimeout(() => setNoContactId(prev => (prev === event.id ? null : prev)), 2200);
      return;
    }
    setWishBusyId(event.id);
    try {
      const result = await createConversation(event.linkedUserId);
      let conversationId: string | null = null;
      if (result.ok === true) {
        cacheConversation(result.conversation);
        conversationId = result.conversation.conversationId;
      } else if (result.ok === false && result.reason === 'requires_request') {
        // Not following each other yet: the wish goes with a message
        // request (its short hello), and they see it in their requests.
        const reqResult = await sendMessageRequest(event.linkedUserId, buildWishMessage(event).slice(0, 200));
        if (reqResult.ok === true) {
          showToast(
            reqResult.alreadyAccepted
              ? "Request already accepted — tap Wish again to open the chat."
              : "Your wish was sent with a message request — they'll see it in their requests."
          );
        } else if (reqResult.ok === false) {
          showToast(reqResult.message);
        }
        return;
      } else if (result.ok === false) {
        showToast(result.message);
        return;
      }
      if (!conversationId) return;

      // Opens the chat with the wish typed in — you press send.
      navigate(`/chat/${conversationId}`, { state: { prefillMessage: buildWishMessage(event) } });
    } catch (err: any) {
      showToast(friendlyError(err, "Couldn't open the chat. Try again."));
    } finally {
      setWishBusyId(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-black overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-4 bg-black/80 backdrop-blur border-b border-white/5">
        {/* Low round 12 (VIS-B12): Calendar is a main tab, so it has no Back button. */}
        <div className="flex-1">
          <h1 className="text-white font-bold text-lg leading-tight">Social Calendar</h1>
          <p className="text-white/40 text-xs">Birthdays & anniversaries</p>
        </div>
        <button
          onClick={() => { setEditTarget(null); setShowModal(true); }}
          aria-label="Add reminder"
          className="hit-44 w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-pink-600 flex items-center justify-center text-white shadow-lg"
        >
          <Plus size={18} />
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin mb-4" />
          <p className="text-sm text-gray-400 font-mono tracking-wider">LOADING SOCIAL CALENDAR...</p>
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <p className="text-red-400 font-bold mb-2">Sync Error</p>
          <p className="text-white/60 text-xs mb-4">{error}</p>
          <button onClick={fetchEvents} className="min-h-11 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl text-xs">Retry</button>
        </div>
      ) : (
        <>
          {/* Jyotish Mitra round 6: today's Panchang (hidden if it can't load). */}
          <PanchangCard className="mx-4 mt-4" />
          {/* Today banner */}
      {(todayEvents.length > 0 || festivalsToday.length > 0) && (
        <motion.div
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mx-4 mt-4 rounded-2xl overflow-hidden bg-gradient-to-r from-yellow-500/20 to-pink-500/20 border border-yellow-500/30 p-4"
        >
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">🎉</span>
            <span className="text-yellow-300 font-bold text-sm">Today's Special Days</span>
          </div>
          <div className="flex flex-col gap-2">
            {festivalsToday.map(f => (
              <div key={`f-${f.id}`} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-yellow-500/20 flex items-center justify-center text-base">{f.emoji}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-semibold truncate">{f.name}</p>
                  <p className="text-white/50 text-[11px]">Festival</p>
                </div>
              </div>
            ))}
            {todayEvents.map(ev => {
              const linked = ev.linkedUserId ? getLinkedProfileDisplay(ev.linkedUserId, ev.linkedProfile) : null;
              return (
                <div key={ev.id} className="flex items-center gap-3">
                  {linked?.avatarUrl
                    ? <img src={linked.avatarUrl} className="w-8 h-8 rounded-full object-cover border-2 border-yellow-400/50" />
                    : <div className="w-8 h-8 rounded-full bg-yellow-500/20 flex items-center justify-center text-base">
                        {ev.eventType === 'birthday' ? '🎂' : ev.eventType === 'anniversary' ? '💖' : '⭐'}
                      </div>
                  }
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-semibold truncate">{ev.personName}</p>
                    <p className="text-white/60 text-xs capitalize truncate">{ev.eventType}{linkedLabel(linked, ev.personName) ? ` · ${linkedLabel(linked, ev.personName)}` : ''}</p>
                  </div>
                  <button
                    onClick={() => handleWish(ev)}
                    disabled={wishBusyId === ev.id}
                    className="min-h-11 px-3 py-1.5 rounded-xl bg-yellow-400/20 border border-yellow-400/40 text-yellow-300 text-[12px] font-semibold hover:bg-yellow-400/30 transition-colors disabled:opacity-50"
                  >
                    {wishBusyId === ev.id ? 'Opening…' : noContactId === ev.id ? 'No account linked' : '🎂 Wish'}
                  </button>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 px-4 mt-4 mb-2">
        {([['upcoming', `Upcoming (${upcomingEvents.length + festivalsUpcoming.length})`], ['today', `Today (${todayEvents.length + festivalsToday.length})`], ['all', `All (${allEvents.length + festivalsYear.length})`]] as [Tab, string][]).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 rounded-xl text-[12px] font-semibold transition-all ${
              tab === t ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' : 'text-white/40 bg-white/5 border border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-[calc(var(--bottom-nav-h)+3rem)]">
        {/* Improvements round 10 (CAL-I06/I07): search, month, birthdays from chats. */}
        {tab === 'all' && (
          <div className="flex flex-col gap-3 pt-2">
            <label className="relative block">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search reminders and festivals" aria-label="Search reminders"
                className="w-full min-h-11 pl-9 pr-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:border-purple-500/50" />
            </label>
            <MonthGrid
              items={[...events.map(e => ({ month: e.eventMonth, day: e.eventDay })), ...festivalsYear.map(f => ({ month: f.month, day: f.day }))]}
              selected={pickedDay}
              onSelect={setPickedDay}
            />
            {pickedDay && (
              <div className="flex items-center justify-between text-[12px] text-white/60">
                <span>Showing {formatDateLabel(pickedDay.month, pickedDay.day)}</span>
                <button onClick={() => setPickedDay(null)} className="min-h-11 px-3 text-purple-300 font-semibold">Show all</button>
              </div>
            )}
            <BirthdayImportCard onAdded={(rows) => { setEvents(prev => sortEvents([...prev, ...rows])); showToast(`Added ${rows.length} birthday${rows.length === 1 ? '' : 's'}`); }} />
          </div>
        )}
        {displayed.length === 0 && festivalsShown.length === 0 ? (
          <div className="pt-12">
            {/* Improvement round 5 (VIS-I03): the shared empty card, with one clear next step. */}
            <EmptyState
              icon={Cake}
              title={tab === 'today' ? 'No special days today' : tab === 'upcoming' ? 'Nothing in the next 30 days' : (query || pickedDay) ? 'Nothing matches' : 'No reminders yet'}
              line="Add a birthday or anniversary and Skrim will remind you ahead of time."
              actionLabel="Add a birthday"
              onAction={() => { setEditTarget(null); setShowModal(true); }}
              testId="calendar-empty"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3 pt-2">
            {/* Low round 8 (CAL-B08): with no reminders yet, the Add button shows above the festivals. */}
            {tab === 'all' && displayed.length === 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 flex items-center justify-between gap-3">
                <p className="text-white/60 text-sm">No reminders yet</p>
                <button
                  onClick={() => { setEditTarget(null); setShowModal(true); }}
                  className="min-h-11 px-4 py-2 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 text-white text-sm font-semibold shrink-0"
                >
                  Add first reminder
                </button>
              </div>
            )}
            <AnimatePresence>
              {displayed.map((ev, i) => {
                const days = ev.daysUntilNext;
                const linked = ev.linkedUserId ? getLinkedProfileDisplay(ev.linkedUserId, ev.linkedProfile) : null;
                return (
                  <motion.div
                    key={ev.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.04 }}
                    className={`relative rounded-2xl border p-4 ${typeColor(ev.eventType)}`}
                    // Improvement round 3 (CAL-I08): swipe left for Edit / Delete; right-click or ⋯ does the same.
                    onTouchStart={e => { const t = e.touches[0]; swipeRef.current = { id: ev.id, x: t.clientX, y: t.clientY }; }}
                    onTouchEnd={e => {
                      const start = swipeRef.current;
                      swipeRef.current = null;
                      if (!start || start.id !== ev.id) return;
                      const t = e.changedTouches[0];
                      const dx = t.clientX - start.x;
                      const dy = Math.abs(t.clientY - start.y);
                      if (dy > 40) return;
                      if (dx < -60) setSwipedId(ev.id);
                      else if (dx > 60 && swipedId === ev.id) setSwipedId(null);
                    }}
                    onContextMenu={e => { e.preventDefault(); setRowMenuId(ev.id); }}
                  >
                    <div className="flex items-start gap-3">
                      {/* Avatar or icon */}
                      {linked?.avatarUrl
                        ? <img src={linked.avatarUrl} className="w-11 h-11 rounded-full object-cover shrink-0" />
                        : <div className={`w-11 h-11 rounded-full flex items-center justify-center text-xl shrink-0 ${
                            ev.eventType === 'birthday' ? 'bg-pink-500/20' : ev.eventType === 'anniversary' ? 'bg-red-500/20' : 'bg-yellow-500/20'
                          }`}>
                            {ev.eventType === 'birthday' ? '🎂' : ev.eventType === 'anniversary' ? '💖' : '⭐'}
                          </div>
                      }

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          {typeIcon(ev.eventType)}
                          <span className="text-white font-semibold text-sm truncate" title={ev.personName}>{ev.personName}</span>
                        </div>
                        {/* Low round 11 (JRN-B42): show who the reminder is linked to. */}
                        {linkedLabel(linked, ev.personName) && (
                          <p className="text-white/60 text-xs truncate mb-0.5">{linkedLabel(linked, ev.personName)}</p>
                        )}
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-white/55 text-[12px] flex items-center gap-1">
                            <Calendar size={12} /> {formatDateLabel(ev.eventMonth, ev.eventDay)}
                          </span>
                          <span className={`text-[12px] font-bold ${getUrgencyColor(days)}`}>
                            {getCountdownLabel(days)}
                          </span>
                        </div>
                        {ev.note && (
                          // Low round 8 (CAL-B04): long notes stay three lines; tap to read all.
                          <p
                            className={`text-white/55 text-[12px] mt-1 leading-snug break-words ${expandedNoteId === ev.id ? '' : 'line-clamp-3'}`}
                            onClick={() => setExpandedNoteId(id => (id === ev.id ? null : ev.id))}
                          >{ev.note}</p>
                        )}
                        {(ev.eventType !== 'custom' || days === 0) && (
                          <button
                            onClick={() => handleWish(ev)}
                            disabled={wishBusyId === ev.id}
                            // Improvement round 3 (CAL-I08): Wish is the main button on the card.
                            className="min-h-11 mt-3 py-2 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-[13px] flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(236,72,153,0.45)] active:scale-95 transition-all text-left w-[160px] disabled:opacity-50"
                          >
                            <span>🎁</span>
                            <span className="truncate">
                              {wishBusyId === ev.id ? 'Opening chat…' : noContactId === ev.id ? 'No account linked' : 'Spark Wish'}
                            </span>
                          </button>
                        )}
                        <div className="flex items-center gap-1.5 mt-2">
                          <Bell size={12} className={!ev.reminderMuted ? 'text-purple-400' : 'text-white/45'} />
                          <span className="text-[12px] text-white/55">
                            {ev.reminderMuted ? 'Reminder off' : `${reminderSummary(ev)}${ev.pushEnabled ? '' : ' · in-app only'}`}
                          </span>
                        </div>
                      </div>

                      {/* Actions — Improvement round 3 (CAL-I08): 44px buttons; Edit/Delete in the ⋯ menu. */}
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={() => toggleNotify(ev)}
                          aria-label={ev.reminderMuted ? 'Turn reminder on' : 'Turn reminder off'}
                          className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center"
                        >
                          {!ev.reminderMuted
                            ? <Bell size={16} className="text-purple-400" />
                            : <BellOff size={16} className="text-white/55" />}
                        </button>
                        <button
                          onClick={() => setRowMenuId(id => (id === ev.id ? null : ev.id))}
                          aria-label="More options"
                          aria-expanded={rowMenuId === ev.id}
                          className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center"
                        >
                          <MoreVertical size={16} className="text-white/60" />
                        </button>
                      </div>
                    </div>
                    {(rowMenuId === ev.id || swipedId === ev.id) && (
                      <div className="mt-3 flex gap-2" role="group" aria-label="Reminder options">
                        <button
                          onClick={() => { setRowMenuId(null); setSwipedId(null); setEditTarget(ev); setShowModal(true); }}
                          className="min-h-11 flex-1 rounded-xl bg-white/10 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          onClick={() => { setSwipedId(null); handleDelete(ev.id); }}
                          className="min-h-11 flex-1 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-[13px] font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                        <button
                          onClick={() => { setRowMenuId(null); setSwipedId(null); }}
                          aria-label="Close options"
                          className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center text-white/60"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {festivalsShown.length > 0 && (
              <div className="mt-2">
                <p className="text-white/40 text-[11px] uppercase tracking-wide mb-2">Festivals & national days</p>
                {/* Improvements round 10 (CAL-I04): region filter. */}
                <div className="flex gap-2 overflow-x-auto no-scrollbar mb-2" role="group" aria-label="Festival region">
                  {REGION_CHOICES.map(r => (
                    <button key={r.id} onClick={() => setRegion(r.id)} aria-pressed={region === r.id}
                      className={`min-h-11 px-3 rounded-full text-[12px] font-semibold whitespace-nowrap border ${region === r.id ? 'bg-purple-500/25 border-purple-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>
                      {r.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  {festivalsShown.map((f: UpcomingFestival) => (
                    <div key={`${f.id}-${f.month}-${f.day}`} className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 flex items-center gap-3">
                      <span className="text-xl w-8 text-center">{f.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-semibold truncate">{f.name}</p>
                        <p className="text-white/40 text-[11px]">{formatDateLabel(f.month, f.day)}</p>
                      </div>
                      <span className={`text-[11px] font-bold ${getUrgencyColor(f.daysUntil)}`}>{getCountdownLabel(f.daysUntil)}</span>
                      {hasFestivalReminder(events, f) ? (
                        <span className="text-[11px] text-purple-300 shrink-0">Reminder set</span>
                      ) : (
                        <button onClick={() => { void remindFestival(f); }} disabled={festivalBusy === f.id}
                          className="min-h-11 px-3 rounded-xl bg-white/10 text-white text-[12px] font-semibold shrink-0 disabled:opacity-50">
                          {festivalBusy === f.id ? 'Adding…' : 'Remind me'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {tab === 'all' && <div className="mt-4"><BirthdaySharingRow /></div>}
      </div>
    </>
  )}

  {/* Add/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <EditModal
            event={editTarget}
            onSave={handleSaveEvent}
            onClose={() => setShowModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[400] max-w-[90vw] px-4 py-3 rounded-2xl bg-[#15151f] border border-white/10 text-white text-xs text-center shadow-xl"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
