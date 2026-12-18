/**
 * Improvements round 8, Privacy & Safety pieces:
 *  - SET-I24 PeopleTabs: Blocked, Muted, Restricted and Close Friends as tabs
 *    with one search box and a "Why?" line for each.
 *  - SET-I24 CloseFriendSuggestions: people you chat with and mutual follows,
 *    one tap to add.
 *  - SET-I08 PermissionStatusList: camera, microphone and location as this
 *    browser reports them, how to change them, and "Stop sharing location".
 */
import { useEffect, useState } from 'react';
import { Camera, Mic, MapPin, HelpCircle, Search, X } from 'lucide-react';
import {
  BLOCK_EXPLANATION, MUTE_EXPLANATION, RESTRICT_EXPLANATION, CLOSE_FRIENDS_EXPLANATION,
  peopleSuggestions, type PersonSuggestion,
} from '../../lib/settings/round8';
import { listConversations } from '../../lib/conversationsApi';
import { getFollowers, getFollowing } from '../../lib/userProfileApi';
import { resolveMyUserId } from '../../lib/mock/skrimAlgorithm';
import { stopOrbitPresence } from '../../lib/orbitApi';

export type PeopleTab = 'blocked' | 'muted' | 'restricted' | 'close_friends';

const TABS: { id: PeopleTab; label: string; why: string }[] = [
  { id: 'blocked', label: 'Blocked', why: BLOCK_EXPLANATION },
  { id: 'muted', label: 'Muted', why: MUTE_EXPLANATION },
  { id: 'restricted', label: 'Restricted', why: RESTRICT_EXPLANATION },
  { id: 'close_friends', label: 'Close Friends', why: CLOSE_FRIENDS_EXPLANATION },
];

export function isPeopleTab(v: string | null): v is PeopleTab {
  return v === 'blocked' || v === 'muted' || v === 'restricted' || v === 'close_friends';
}

export function PeopleTabs({ tab, counts, query, onTab, onQuery }: {
  tab: PeopleTab;
  counts: Record<PeopleTab, number>;
  query: string;
  onTab: (t: PeopleTab) => void;
  onQuery: (q: string) => void;
}) {
  const [showWhy, setShowWhy] = useState(false);
  const current = TABS.find((t) => t.id === tab)!;
  return (
    <div className="flex flex-col gap-2" data-testid="people-tabs">
      <div role="tablist" aria-label="People" className="flex gap-1 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={tab === t.id}
            onClick={() => { onTab(t.id); setShowWhy(false); }}
            className={`min-h-11 px-3 rounded-full text-sm font-semibold whitespace-nowrap border ${tab === t.id ? 'bg-neon-purple/20 border-neon-purple/50 text-white' : 'bg-white/5 border-white/10 text-white/60'}`}>
            {t.label}{counts[t.id] ? ` ${counts[t.id]}` : ''}
          </button>
        ))}
      </div>
      {tab !== 'close_friends' && (
        <div className="relative">
          <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search by name or @username"
            aria-label="Search this list"
            className="w-full min-h-11 bg-white/5 border border-white/10 rounded-xl pl-9 pr-10 text-sm text-white placeholder:text-white/30 outline-none focus:border-neon-purple/40" />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => onQuery('')} className="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-white/50">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
      <button type="button" onClick={() => setShowWhy((v) => !v)} aria-expanded={showWhy}
        className="self-start min-h-9 flex items-center gap-1.5 text-xs text-white/60 hover:text-white">
        <HelpCircle className="w-4 h-4" /> What does {current.label === 'Close Friends' ? 'Close Friends' : current.label.toLowerCase()} mean?
      </button>
      {showWhy && <p className="text-xs text-white/70 bg-white/5 border border-white/10 rounded-xl p-3 leading-relaxed">{current.why}</p>}
    </div>
  );
}

export function CloseFriendSuggestions({ onList, onAdd }: { onList: Set<string>; onAdd: (p: PersonSuggestion) => void }) {
  const [list, setList] = useState<PersonSuggestion[] | null>(null);
  useEffect(() => {
    let alive = true;
    const me = resolveMyUserId();
    Promise.all([
      listConversations().catch(() => []),
      me ? getFollowers(me, { limit: 50 }).catch(() => []) : Promise.resolve([]),
      me ? getFollowing(me, { limit: 50 }).catch(() => []) : Promise.resolve([]),
    ]).then(([convos, followers, following]) => {
      if (!alive) return;
      const partners = convos.filter((c) => !c.isGroup).flatMap((c) => c.participants)
        .map((p) => ({ userId: p.userId, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl }));
      const followerIds = new Set((followers as any[]).map((f) => f.userId));
      const mutuals = (following as any[]).filter((f) => followerIds.has(f.userId))
        .map((f) => ({ userId: f.userId, username: f.username ?? null, displayName: f.displayName ?? null, avatarUrl: f.avatarUrl ?? null }));
      setList(peopleSuggestions(partners, mutuals, new Set(), me));
    });
    return () => { alive = false; };
  }, []);
  const shown = (list ?? []).filter((p) => !onList.has(p.userId));
  if (shown.length === 0) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="close-friend-suggestions">
      <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-1">Suggestions</p>
      {shown.map((p) => (
        <div key={p.userId} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
          <img src={p.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(p.userId)}`} alt=""
            className="w-11 h-11 rounded-full object-cover border border-white/10" />
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold truncate">{p.displayName || (p.username ? '@' + p.username : 'User')}</p>
            <p className="text-white/40 text-xs truncate">{p.username ? `@${p.username} · ` : ''}{p.why}</p>
          </div>
          <button type="button" onClick={() => onAdd(p)}
            className="min-h-11 px-4 rounded-full text-xs font-bold border bg-green-500/10 hover:bg-green-500/20 text-green-400 border-green-500/20">
            Add
          </button>
        </div>
      ))}
    </div>
  );
}

type PermState = 'granted' | 'denied' | 'prompt' | 'unknown';
const STATE_TEXT: Record<PermState, string> = {
  granted: 'Allowed',
  denied: 'Blocked',
  prompt: 'Asks each time',
  unknown: "This browser doesn't say",
};

async function queryPermission(name: string): Promise<PermState> {
  try {
    const perms = (navigator as any).permissions;
    if (!perms?.query) return 'unknown';
    const r = await perms.query({ name });
    return (r?.state as PermState) || 'unknown';
  } catch {
    return 'unknown';
  }
}

export function PermissionStatusList({ onToast }: { onToast: (m: string) => void }) {
  const [states, setStates] = useState<Record<'camera' | 'microphone' | 'geolocation', PermState>>({ camera: 'unknown', microphone: 'unknown', geolocation: 'unknown' });
  const [showHelp, setShowHelp] = useState(false);
  const [stopping, setStopping] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([queryPermission('camera'), queryPermission('microphone'), queryPermission('geolocation')])
      .then(([camera, microphone, geolocation]) => { if (alive) setStates({ camera, microphone, geolocation }); });
    return () => { alive = false; };
  }, []);
  const rows = [
    { id: 'camera' as const, label: 'Camera', icon: <Camera className="w-5 h-5 text-pink-400" />, use: 'Used only while you are on a video call or recording.' },
    { id: 'microphone' as const, label: 'Microphone', icon: <Mic className="w-5 h-5 text-pink-400" />, use: 'Used only while you are on a call or recording a voice note.' },
    { id: 'geolocation' as const, label: 'Location', icon: <MapPin className="w-5 h-5 text-green-400" />, use: 'Used only while Orbit or Near me is open, or when you share a place.' },
  ];
  return (
    <div className="flex flex-col gap-3" data-testid="permission-status">
      {rows.map((r) => (
        <div key={r.id} className="bg-white/5 border border-white/5 rounded-2xl p-4 flex gap-3 items-start">
          <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center shrink-0">{r.icon}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-white font-bold text-sm">{r.label}</h5>
              <span className={`text-xs font-semibold ${states[r.id] === 'granted' ? 'text-green-400' : states[r.id] === 'denied' ? 'text-red-300' : 'text-white/50'}`}>{STATE_TEXT[states[r.id]]}</span>
            </div>
            <p className="text-white/55 text-xs mt-1 leading-relaxed">{r.use}</p>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}
        className="min-h-11 rounded-xl border border-white/10 text-white/80 text-sm font-semibold hover:bg-white/5">
        How to change these
      </button>
      {showHelp && (
        <p className="text-xs text-white/70 bg-white/5 border border-white/10 rounded-xl p-3 leading-relaxed">
          Skrim can't change these itself. In Chrome, tap the icon to the left of the web address, then Permissions or Site settings. On a phone app, open your phone's Settings, then Apps, Skrim, Permissions.
        </p>
      )}
      <button type="button" disabled={stopping} data-testid="stop-sharing-location"
        onClick={() => {
          setStopping(true);
          stopOrbitPresence()
            .then((stopped) => onToast(stopped ? 'You stopped sharing your location. Nobody nearby sees you now.' : "You weren't sharing your location."))
            .catch(() => onToast("Couldn't stop sharing just now. Try again."))
            .finally(() => setStopping(false));
        }}
        className="min-h-11 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-sm font-semibold hover:bg-red-500/20 disabled:opacity-50">
        {stopping ? 'Stopping…' : 'Stop sharing location'}
      </button>
      <p className="text-white/40 text-xs px-1">This hides you from Orbit now. You show again only when you open Orbit.</p>
    </div>
  );
}
