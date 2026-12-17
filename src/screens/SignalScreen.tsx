import React, { useState, useEffect, useRef } from 'react';
import { WelcomeCard } from '../components/WelcomeCard';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, MessageCircle, UserPlus, CheckCircle, Zap, Settings as SettingsIcon, X, Megaphone, Calendar, RefreshCw, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AvatarWithRing } from '../components/ui';
import { useSignalStore, type Signal } from '../store/signalStore';
import { TimePicker } from '../components/ui/SkrimDatePicker';
import { SettingsHeader } from '../components/settings/SettingsHeader';
import { approveFollowRequest, denyFollowRequest } from '../lib/userProfileApi';
import { loadQuiet, saveQuiet, nextMorning, isQuiet, type QuietSettings } from '../lib/settings/quietHours';

/** "5m ago" from the real time, refreshed every minute. */
// Low round 8 (SIG-B06): times read in the phone's own language
// ("5 मिनट पहले" on a Hindi phone); English stays as it was.
const userLang = typeof navigator !== 'undefined' ? navigator.language || 'en' : 'en';
const isEnglish = /^en\b/i.test(userLang);
let rtf: Intl.RelativeTimeFormat | null = null;
try { rtf = new Intl.RelativeTimeFormat(userLang, { numeric: 'auto', style: 'short' }); } catch { rtf = null; }
export function timeAgo(createdAt?: number, fallback?: string): string {
  if (!createdAt) return fallback || '';
  const s = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (!isEnglish && rtf && d < 7) {
    if (s < 60) return rtf.format(0, 'second');
    if (m < 60) return rtf.format(-m, 'minute');
    if (h < 24) return rtf.format(-h, 'hour');
    return rtf.format(-d, 'day');
  }
  if (s < 60) return 'Just now';
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  if (d < 7) return `${d}d ago`;
  return new Date(createdAt).toLocaleDateString(userLang, { day: 'numeric', month: 'short' });
}

function groupOf(createdAt?: number): 'Today' | 'This week' | 'Earlier' {
  if (!createdAt) return 'Earlier';
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  if (createdAt >= startOfToday.getTime()) return 'Today';
  if (createdAt >= startOfToday.getTime() - 6 * 86_400_000) return 'This week';
  return 'Earlier';
}

/** "Chrome on Android" from a browser's user-agent text. */
export function describeDevice(ua?: string | null): string {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown system';
  return `${browser} on ${os}`;
}

function Switch({ on, onToggle, label, small }: { on: boolean; onToggle: () => void; label: string; small?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={`relative ${small ? 'w-12 h-6' : 'w-14 h-8'} mt-1 rounded-full transition-colors shrink-0 ${on ? (small ? 'bg-[#1DB954]' : 'bg-neon-blue') : 'bg-white/20'}`}
    >
      <div className={`${small ? 'w-4 h-4' : 'w-6 h-6'} rounded-full bg-white absolute top-1 transition-all ${on ? 'left-7' : 'left-1'}`} />
    </button>
  );
}

function TypeBadge({ type }: { type: Signal['type'] }) {
  switch (type) {
    case 'pulse': return <Zap className="w-2.5 h-2.5 text-neon-purple fill-neon-purple" />;
    case 'vibe_like': case 'spark_like': return <Zap className="w-2.5 h-2.5 text-yellow-400" />;
    case 'comment': case 'vibe_comment': case 'vibe_reply': case 'spark_reply': return <MessageCircle className="w-2.5 h-2.5 text-blue-400" />;
    case 'mention': return <span className="text-[10px] text-neon-purple font-black">@</span>;
    case 'follow': case 'new_follower': case 'follow_request': return <UserPlus className="w-2.5 h-2.5 text-green-400" />;
    case 'message': case 'new_message': case 'message_request': return <MessageCircle className="w-2.5 h-2.5 text-emerald-400" />;
    case 'game_challenge': case 'game_invite': return <span className="text-[10px]">🎮</span>;
    case 'new_vibe': case 'grind_reminder': case 'fomo': return <span className="text-[10px]">🔥</span>;
    case 'repost': case 'spark_reshare': case 'vibe_reshare': return <span className="text-[10px]">🔁</span>;
    case 'spark_collab_accepted': case 'spark_collab_invite': case 'collab_invite': return <span className="text-[10px]">🤝</span>;
    case 'world_join': return <span className="text-[10px]">🔒</span>;
    case 'world_admin': case 'world_announcement': return <Megaphone className="w-2.5 h-2.5 text-orange-400" />;
    case 'world_event': return <Calendar className="w-2.5 h-2.5 text-orange-400" />;
    case 'calendar_reminder': return <Calendar className="w-2.5 h-2.5 text-pink-400" />;
    case 'lang_match': return <span className="text-[10px]">🌍</span>;
    case 'love_like': case 'love_match': return <span className="text-[10px]">💜</span>;
    case 'love_experiment': return <span className="text-[10px]">🧪</span>;
    case 'vyapora': return <span className="text-[10px]">🛍️</span>;
    default: return <Bell className="w-2.5 h-2.5 text-white/60" />;
  }
}

export default function SignalScreen() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'mentions'>('all');
  // Improvements round 2 (SET-I13): Settings → Notifications opens this
  // screen with ?settings=1, straight onto the notification settings.
  const [searchParams, setSearchParams] = useSearchParams();
  const [showNotifSettings, setShowNotifSettingsState] = useState(() => searchParams.get('settings') === '1');
  const setShowNotifSettings = (open: boolean) => {
    setShowNotifSettingsState(open);
    if (!open && searchParams.get('settings')) {
      const next = new URLSearchParams(searchParams);
      next.delete('settings');
      setSearchParams(next, { replace: true });
    }
  };
  const [quiet, setQuietState] = useState<QuietSettings>(() => loadQuiet());
  const setQuiet = (patch: Partial<QuietSettings>) => {
    setQuietState((prev) => {
      const next = { ...prev, ...patch };
      saveQuiet(next);
      return next;
    });
  };
  const snoozing = !!quiet.snoozeUntil && quiet.snoozeUntil > Date.now();
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [requestDone, setRequestDone] = useState<Record<string, 'approved' | 'denied' | 'handled'>>({});
  const [, setTick] = useState(0);
  const [pullY, setPullY] = useState(0);
  const touchStartY = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const store = useSignalStore();
  const {
    signals,
    markSignalAsRead,
    markAllAsRead,
    fetchSignals,
    loadMoreSignals,
    hasMoreSignals,
    deleteSignal,
    clearAllSignals,
    pushPermission,
    pushSubscribed,
    pushBusy,
    pushError,
    pushSubscriptions,
    pushUnavailable,
    signalsLoaded,
    signalsLoadError,
    requestPushPermission,
    hydratePushStatus,
    unsubscribePushDevice,
  } = store;

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2500); };

  useEffect(() => {
    if (showNotifSettings) hydratePushStatus();
  }, [showNotifSettings]);

  // Fresh list on open; "5m ago" labels update every minute.
  useEffect(() => {
    void fetchSignals();
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try { await fetchSignals(); } finally { setRefreshing(false); }
  };

  const filtered = signals.filter((n) => {
    if (activeTab === 'unread') return !n.isRead;
    if (activeTab === 'mentions') return n.type === 'mention';
    return true;
  });
  const groups: { label: string; items: Signal[] }[] = [];
  for (const n of filtered) {
    const label = groupOf(n.createdAt);
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(n); else groups.push({ label, items: [n] });
  }

  const openProfile = (n: Signal) => {
    if (n.profileUsername) navigate(`/profile/${n.profileUsername}`);
    // Low round 11 (JRN-B07): say so instead of doing nothing.
    else showToast("That profile isn't available any more.");
  };

  const openSignal = (notif: Signal) => {
    if (!notif.isRead) void markSignalAsRead(notif.id);
    const t = notif.type;
    if (t === 'calendar_reminder') return navigate('/calendar');
    if (t === 'grind_reminder') return navigate('/');
    if (t === 'follow_request') { if (!notif.requestId) openProfile(notif); return; }
    if (t === 'message_request') return navigate('/connect?tab=requests');
    if ((t === 'game_challenge' || t === 'game_invite' || t === 'message' || t === 'new_message') && notif.chatId) return navigate(`/chat/${notif.chatId}`);
    if (t === 'lang_match') return navigate(notif.languages?.length ? `/vibes?lang=${notif.languages[0]}` : '/vibes');
    if (notif.sparkId) return navigate(t === 'spark_reply' ? `/spark/${notif.sparkId}?insights=1` : `/spark/${notif.sparkId}`);
    if (notif.vibeId) return navigate(notif.commentId ? `/vibes?id=${notif.vibeId}&comment=${notif.commentId}` : `/vibes?id=${notif.vibeId}`);
    // Low round 6 (PUL-B14): a post notification opens that post.
    if (notif.postId) return navigate(`/post/${encodeURIComponent(notif.postId)}${notif.commentId ? `?comment=${encodeURIComponent(notif.commentId)}` : ''}`);
    if (t === 'world_admin' && notif.joinRequest && notif.worldId) return navigate(`/world/${notif.worldId}?requests=1`);
    if ((t === 'world_join' || t === 'world_admin' || t === 'world_event' || t === 'world_announcement') && notif.worldId) return navigate(`/world/${notif.worldId}`);
    if (t === 'vyapora') return notif.chatId ? navigate(`/chat/${notif.chatId}`) : navigate(`/vyapora?tab=${notif.vyaporaTab || 'browse'}`);
    if (t === 'love_like') return navigate('/orbit/love?tab=likes');
    if (t === 'love_match' || t === 'love_experiment') return navigate('/orbit/love?tab=matches');
    if (t === 'orbit_icebreaker') return navigate('/orbit?inbox=1');
    if (t === 'orbit_icebreaker_accepted') return navigate('/orbit?matches=1');
    if (t === 'new_follower' || t === 'follow' || t === 'fomo') return openProfile(notif);
    // Low round 8 (SIG-B13): anything still without a place to go lands on
    // the closest screen instead of doing nothing.
    if (t === 'new_message' || t === 'message' || t === 'game_challenge' || t === 'game_invite') return navigate('/connect');
    if (t === 'world_admin' || t === 'world_join' || t === 'world_event' || t === 'world_announcement') return navigate('/worlds');
    if (t === 'mention' || t === 'comment' || t === 'repost') return openProfile(notif);
    showToast("That item isn't available any more.");
  };

  const respondToFollow = async (notif: Signal, approve: boolean) => {
    if (!notif.requestId) return;
    try {
      if (approve) await approveFollowRequest(notif.requestId); else await denyFollowRequest(notif.requestId);
      setRequestDone((p) => ({ ...p, [notif.id]: approve ? 'approved' : 'denied' }));
      if (!notif.isRead) void markSignalAsRead(notif.id);
    } catch (err: any) {
      // SIG-B10: already answered (maybe on another device) — show that instead of an error.
      if (err?.code === 'conflict') {
        setRequestDone((p) => ({ ...p, [notif.id]: 'handled' }));
        showToast('You already answered this request.');
        return;
      }
      showToast(err?.message || "Couldn't update the request.");
    }
  };

  const onRemove = async (id: string) => {
    try { await deleteSignal(id); } catch { showToast("Couldn't delete. Try again."); }
  };
  const onClearAll = async () => {
    setConfirmClear(false);
    try { await clearAllSignals(); } catch { showToast("Couldn't clear. Try again."); }
  };

  // Pull down at the top to refresh.
  const onTouchStart = (e: React.TouchEvent) => { touchStartY.current = (scrollRef.current?.scrollTop ?? 0) <= 0 ? e.touches[0].clientY : null; };
  const onTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const d = e.touches[0].clientY - touchStartY.current;
    setPullY(d > 0 ? Math.min(d, 100) : 0);
  };
  const onTouchEnd = () => {
    if (pullY > 70) void refresh();
    setPullY(0);
    touchStartY.current = null;
  };

  return (
    <div ref={scrollRef} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
      className="w-full h-full flex flex-col pt-6 pb-[calc(var(--bottom-nav-h)+3rem)] overflow-y-auto no-scrollbar bg-black">
      {(pullY > 10 || refreshing) && (
        <div className="flex justify-center py-2 text-white/60 text-xs gap-2 items-center">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} style={{ transform: refreshing ? undefined : `rotate(${pullY * 3}deg)` }} />
          {refreshing ? 'Refreshing…' : pullY > 70 ? 'Release to refresh' : 'Pull to refresh'}
        </div>
      )}
      <header className="px-4 pb-4 border-b border-white/5 sticky top-0 bg-skrim-bg/90 backdrop-blur-md z-40">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold tracking-tight">Signal</h1>
          <div className="flex items-center gap-3">
            <button onClick={refresh} aria-label="Refresh" className="min-h-11 p-1.5 rounded-full hover:bg-white/10 text-white/60 hover:text-white min-w-11 inline-flex items-center justify-center">
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={() => markAllAsRead()} className="min-h-11 text-xs text-neon-purple font-medium flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Mark all read
            </button>
            {signals.length > 0 && (
              <button onClick={() => setConfirmClear(true)} className="min-h-11 text-xs text-red-400/80 font-medium flex items-center gap-1">
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
            <button onClick={() => setShowNotifSettings(true)} aria-label="Signal settings" className="min-h-11 p-1.5 rounded-full hover:bg-white/10 transition-colors text-white/60 hover:text-white min-w-11 inline-flex items-center justify-center">
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex gap-4">
          {(['all', 'unread', 'mentions'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`text-sm font-medium pb-2 border-b-2 transition-colors ${activeTab === tab ? 'border-neon-purple text-white' : 'border-transparent text-gray-500'}`}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </header>

      <div className="flex flex-col flex-1 px-4 py-2">
        {/* Low round 8 (SIG-B03): a failed refresh says so, with Try again. */}
        {signalsLoadError && (
          <div role="alert" className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2">
            <p className="text-xs text-red-300">{signalsLoadError}</p>
            <button onClick={() => { void fetchSignals(); }} className="min-h-11 px-3 text-xs font-bold text-white rounded-full bg-white/10 hover:bg-white/20 shrink-0">Try again</button>
          </div>
        )}
        {!signalsLoaded && filtered.length === 0 ? (
          <div className="py-16 flex justify-center" aria-label="Loading notifications">
            <div className="w-7 h-7 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin" />
          </div>
        ) : filtered.length === 0 && signalsLoadError ? null : filtered.length === 0 ? (
          <div className="p-4">
            <WelcomeCard compact title="You're all caught up" message="Likes, comments, follows and messages will show up here." />
          </div>
        ) : groups.map((g) => (
          <div key={g.label}>
            <p className="text-white/40 text-[11px] font-bold uppercase tracking-wider pt-4 pb-1">{g.label}</p>
            {g.items.map((notif) => {
              const done = requestDone[notif.id] ?? notif.requestStatus;
              return (
                <div key={notif.id} className={`flex items-center gap-3 py-4 border-b border-white/5 ${!notif.isRead ? 'bg-neon-purple/5 -mx-4 px-4' : ''}`}>
                  <div role="button" tabIndex={0}
                    className={`relative ${notif.profileUsername ? 'cursor-pointer hover:opacity-80' : ''} transition shrink-0`}
                    onClick={() => openProfile(notif)}
                  >
                    {notif.avatar
                      ? <AvatarWithRing src={notif.avatar} size="md" />
                      : <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-lg">{notif.user?.match(/\p{Extended_Pictographic}/u)?.[0] || '🔔'}</div>}
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-skrim-surface flex items-center justify-center border-2 border-black">
                      <TypeBadge type={notif.type} />
                    </div>
                  </div>
                  <div role="button" tabIndex={0} className="flex-1 min-w-0 cursor-pointer" onClick={() => openSignal(notif)}>
                    <p className="text-sm">
                      <span role="button" tabIndex={0}
                        className={`font-semibold text-white ${notif.profileUsername ? 'cursor-pointer hover:underline' : ''}`}
                        onClick={(e) => { if (notif.profileUsername) { e.stopPropagation(); openProfile(notif); } }}
                      >{notif.user}</span>{' '}
                      <span className="text-gray-400">{notif.text}</span>
                    </p>
                    <span className="text-[10px] text-neon-purple font-medium">{timeAgo(notif.createdAt, notif.time)}</span>
                    {notif.type === 'follow_request' && notif.requestId && (
                      done ? (
                        <p className="text-xs text-white/50 mt-2">{done === 'approved' ? 'Request approved ✓' : done === 'denied' ? 'Request declined' : 'Already answered'}</p>
                      ) : (
                        <div className="flex gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
                          <button onClick={() => respondToFollow(notif, true)} className="min-h-11 px-3 py-1.5 rounded-lg bg-neon-purple text-white text-xs font-bold">Approve</button>
                          <button onClick={() => respondToFollow(notif, false)} className="min-h-11 px-3 py-1.5 rounded-lg bg-white/10 text-white/80 text-xs font-bold">Decline</button>
                        </div>
                      )
                    )}
                  </div>
                  {notif.thumbnail && (
                    <img src={notif.thumbnail} alt="" className="w-12 h-16 rounded-md object-cover shadow-md border border-white/10 shrink-0" />
                  )}
                  <button onClick={() => onRemove(notif.id)} aria-label="Delete notification" className="min-h-11 p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/10 shrink-0 min-w-11 inline-flex items-center justify-center">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ))}
        {activeTab === 'all' && hasMoreSignals && signals.length >= 20 && (
          <button
            onClick={async () => { setLoadingMore(true); try { await loadMoreSignals(); } finally { setLoadingMore(false); } }}
            disabled={loadingMore}
            className="min-h-11 mt-4 mx-auto px-5 py-2 rounded-full bg-white/10 text-white/80 text-xs font-bold disabled:opacity-50"
          >
            {loadingMore ? 'Loading…' : 'Load older'}
          </button>
        )}
      </div>

      {/* Clear-all confirm */}
      <AnimatePresence>
        {confirmClear && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            role="dialog" aria-modal="true" className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm flex items-center justify-center px-6" onClick={() => setConfirmClear(false)}>
            <div className="bg-skrim-surface border border-white/10 rounded-2xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
              <p className="text-white font-bold mb-1">Clear all notifications?</p>
              <p className="text-white/50 text-sm mb-5">This removes them for good.</p>
              <div className="flex gap-3">
                <button onClick={() => setConfirmClear(false)} className="min-h-11 flex-1 py-2.5 rounded-xl border border-white/10 text-white/70 text-sm">Cancel</button>
                <button onClick={onClearAll} className="min-h-11 flex-1 py-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 text-sm font-semibold">Clear all</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[400] px-4 py-2 rounded-full bg-skrim-surface border border-white/10 text-white text-xs">{toast}</div>
      )}

      {/* SIGNAL SETTINGS */}
      <AnimatePresence>
        {showNotifSettings && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm" onClick={() => setShowNotifSettings(false)} />
            <motion.div
              initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-skrim-surface rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10"
            >
              <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
              <SettingsHeader
                title="Notifications"
                icon={<Bell className="w-5 h-5 text-neon-blue" />}
                onBack={searchParams.get('settings') === '1' ? () => { setShowNotifSettings(false); navigate('/identity?openSettings=1'); } : undefined}
                onDone={() => setShowNotifSettings(false)}
              />

              <div className="p-4 flex flex-col gap-3 overflow-y-auto pb-8">
                <Row title="🔊 Sound Effects" desc="Play a chime for new Signals while the app is open.">
                  <Switch on={store.soundEffectsEnabled} onToggle={() => store.toggleSoundEffects()} label="Sound effects" />
                </Row>

                {/* Improvements round 2 (SET-I13): quiet times. New notifications
                    still come in and show in the list; they just make no
                    sound on this device. */}
                <SectionTitle>Quiet times</SectionTitle>
                <Group>
                  <div className="p-5 border-b border-white/5" data-testid="notif-snooze">
                    <p className="font-bold text-lg text-white leading-snug">Snooze sounds</p>
                    <p className="text-white/60 text-sm mt-1.5 leading-relaxed">
                      {snoozing
                        ? `Snoozed until ${new Date(quiet.snoozeUntil!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
                        : 'Silence notification sounds on this device for a while.'}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {snoozing ? (
                        <button type="button" onClick={() => setQuiet({ snoozeUntil: null })} className="min-h-11 px-4 rounded-full bg-white/10 text-white text-sm font-semibold">Turn sounds back on</button>
                      ) : (
                        <>
                          <button type="button" onClick={() => { setQuiet({ snoozeUntil: Date.now() + 60 * 60 * 1000 }); showToast('Snoozed for 1 hour'); }} className="min-h-11 px-4 rounded-full bg-neon-blue/20 border border-neon-blue/40 text-white text-sm font-semibold">1 hour</button>
                          <button type="button" onClick={() => { setQuiet({ snoozeUntil: nextMorning(new Date()) }); showToast('Snoozed until 7 am'); }} className="min-h-11 px-4 rounded-full bg-neon-blue/20 border border-neon-blue/40 text-white text-sm font-semibold">Until 7 am</button>
                        </>
                      )}
                    </div>
                  </div>
                  <Row title="Quiet hours every night" desc={`No notification sounds from ${quiet.quietStart} to ${quiet.quietEnd}${quiet.quietHoursEnabled && isQuiet(new Date(), { ...quiet, snoozeUntil: null }) ? ' (quiet now)' : ''}.`} inner>
                    <Switch on={quiet.quietHoursEnabled} onToggle={() => setQuiet({ quietHoursEnabled: !quiet.quietHoursEnabled })} label="Quiet hours every night" />
                  </Row>
                  {quiet.quietHoursEnabled && (
                    <div className="flex flex-wrap items-center gap-3 p-5 pl-8 bg-black/20">
                      <p className="font-medium text-white text-base">From</p>
                      <TimePicker label="Quiet hours start" className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-1 outline-none text-sm min-w-[112px]" value={quiet.quietStart} onChange={(v) => setQuiet({ quietStart: v.slice(0, 5) })} />
                      <p className="font-medium text-white text-base">to</p>
                      <TimePicker label="Quiet hours end" className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-1 outline-none text-sm min-w-[112px]" value={quiet.quietEnd} onChange={(v) => setQuiet({ quietEnd: v.slice(0, 5) })} />
                    </div>
                  )}
                </Group>

                {/* Phone push (real) */}
                <div className="flex flex-col gap-0 bg-skrim-bg rounded-2xl border border-neon-purple/30 p-5 text-left">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/5">
                    <div className="flex-1 pr-4">
                      <p className="font-bold text-white text-lg leading-snug">🔔 Push Notifications</p>
                      <p className="text-white/60 text-sm mt-1.5 leading-relaxed">
                        {pushPermission === 'unsupported'
                          ? "Push notifications aren't supported in this browser."
                          : pushPermission === 'denied'
                            ? 'Blocked in your browser settings for this site.'
                            : pushPermission === 'granted' && pushSubscribed
                              ? "You'll get notifications on this device even when SkrimChat is closed."
                              : 'Get notified on this device even when SkrimChat is closed.'}
                      </p>
                    </div>
                    {pushPermission === 'granted' && pushSubscribed ? (
                      <span className="px-3 py-1.5 rounded-full bg-[#1DB954]/20 text-[#1DB954] text-xs font-bold mt-1 whitespace-nowrap">Enabled</span>
                    ) : pushPermission === 'denied' ? (
                      <span className="px-3 py-1.5 rounded-full bg-red-500/20 text-red-400 text-xs font-bold mt-1 whitespace-nowrap">Blocked</span>
                    ) : pushPermission === 'unsupported' || pushUnavailable ? null : (
                      <button onClick={() => requestPushPermission()} disabled={pushBusy} className="min-h-11 px-4 py-2 rounded-xl bg-neon-blue text-black text-xs font-bold disabled:opacity-50 mt-1 whitespace-nowrap">
                        {pushBusy ? 'Enabling…' : 'Enable'}
                      </button>
                    )}
                  </div>
                  {pushPermission === 'denied' && (
                    <p className="text-white/50 text-xs mt-3 leading-relaxed">You can re-enable notifications from your browser's site settings, then reopen this screen.</p>
                  )}
                  {pushError && <p className="text-red-400 text-xs mt-3 leading-relaxed">{pushError}</p>}
                  {pushSubscriptions.length > 0 && (
                    <div className="pt-4 flex flex-col gap-2">
                      <p className="text-[11px] font-black uppercase tracking-wider text-neon-blue mb-1">Devices with push on</p>
                      {pushSubscriptions.map((sub) => (
                        <div key={sub.id} className="flex items-center justify-between gap-2 bg-white/5 rounded-xl px-3 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-white truncate">{describeDevice(sub.userAgent)}</p>
                            <p className="text-[10px] text-white/40">Added {new Date(sub.createdAt).toLocaleDateString()}</p>
                          </div>
                          <button
                            onClick={() => {
                              unsubscribePushDevice(sub.endpoint).catch((err) => {
                                useSignalStore.setState({ pushError: err instanceof Error ? err.message : 'Failed to remove this device.' });
                              });
                            }}
                            className="min-h-11 text-[11px] text-red-400 font-bold hover:text-red-300 shrink-0 px-2 py-1"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <SectionTitle>Messages</SectionTitle>
                <Group>
                  <Row title="New messages" desc="When someone sends you a message." inner>
                    <Switch on={store.newMessagesSignalsEnabled} onToggle={() => store.toggleNewMessagesSignals(!store.newMessagesSignalsEnabled)} label="New messages" />
                  </Row>
                </Group>

                <SectionTitle>Social</SectionTitle>
                <Row title="New Vibes from people you follow" desc="When someone you follow posts a new Vibe (at most one alert per person every few hours).">
                  <Switch on={store.globalVibeSignalsEnabled} onToggle={() => store.toggleGlobalVibeSignals()} label="New Vibes from people you follow" />
                </Row>

                <Group>
                  <Row title="Likes on your posts" desc="When someone reacts to your post, Vibe or Spark." inner>
                    <Switch on={store.likesSignalsEnabled} onToggle={() => store.toggleLikesSignals(!store.likesSignalsEnabled)} label="Likes on your posts" />
                  </Row>
                  {store.likesSignalsEnabled && (
                    <Row title="Only milestone likes" desc="Only the 1st, 10th, 50th, 100th, 500th, 1000th… like." sub>
                      <Switch small on={store.likesMilestonesOnly} onToggle={() => store.toggleLikesMilestonesOnly(!store.likesMilestonesOnly)} label="Only milestone likes" />
                    </Row>
                  )}
                </Group>

                <Group>
                  <Row title="Comments on your posts" desc="When someone comments on your post, Vibe or Spark." inner>
                    <Switch on={store.commentsSignalsEnabled} onToggle={() => store.toggleCommentsSignals(!store.commentsSignalsEnabled)} label="Comments on your posts" />
                  </Row>
                  <Row title="Replies to your comments" desc="When someone replies to your comment." sub>
                    <Switch small on={store.repliesSignalsEnabled} onToggle={() => store.toggleRepliesSignals(!store.repliesSignalsEnabled)} label="Replies to your comments" />
                  </Row>
                </Group>

                <Group>
                  <Row title="New followers" desc="When someone follows you." inner>
                    <Switch on={store.newFollowersSignalsEnabled} onToggle={() => store.toggleNewFollowersSignals(!store.newFollowersSignalsEnabled)} label="New followers" />
                  </Row>
                </Group>

                <SectionTitle>Worlds</SectionTitle>
                <Group>
                  <Row title="World events" desc="New events and announcements in Worlds you've joined." inner>
                    <Switch on={store.worldEventsSignalsEnabled} onToggle={() => store.toggleWorldEventsSignals(!store.worldEventsSignalsEnabled)} label="World events" />
                  </Row>
                </Group>

                <SectionTitle>Reminders</SectionTitle>
                <Group>
                  <Row title="Blaze Run reminders" desc="If you haven't opened SkrimChat today, a reminder before your Blaze Run ends." inner>
                    <Switch on={store.blazeRunRemindersEnabled} onToggle={() => store.toggleBlazeRunReminders(!store.blazeRunRemindersEnabled)} label="Blaze Run reminders" />
                  </Row>
                  {store.blazeRunRemindersEnabled && (
                    <div className="flex items-center justify-between gap-3 p-5 pl-8 bg-black/20">
                      <p className="font-medium text-white text-base leading-snug">Reminder time</p>
                      <TimePicker
                        label="Reminder time"
                        className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-1 outline-none text-sm min-w-[112px]"
                        value={store.blazeRunReminderTime}
                        onChange={(v) => store.setBlazeRunReminderTime(v)}
                      />
                    </div>
                  )}
                </Group>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-2">{children}</p>;
}

function Group({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-0 shrink-0 bg-white/5 rounded-2xl border border-white/5 overflow-hidden">{children}</div>;
}

function Row({ title, desc, children, inner, sub }: { title: string; desc?: string; children: React.ReactNode; inner?: boolean; sub?: boolean }) {
  return (
    <div className={`flex shrink-0 items-start justify-between gap-3 p-5 ${sub ? 'pl-8 bg-black/20' : inner ? 'border-b border-white/5' : 'bg-white/5 rounded-2xl border border-white/5'}`}>
      <div className="flex-1 pr-4">
        <p className={`${sub ? 'font-medium text-base' : 'font-bold text-lg'} text-white leading-snug`}>{title}</p>
        {desc && <p className={`${sub ? 'text-white/50 text-xs' : 'text-white/60 text-sm'} mt-1.5 leading-relaxed`}>{desc}</p>}
      </div>
      {children}
    </div>
  );
}
