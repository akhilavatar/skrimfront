/**
 * Vikram aur Betaal — the longest daily-riddle streaks today (from the server's streak scores),
 * and (round 8) a Friends tab: your streak beside the people you follow.
 */
import { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { getLeaderboard, type LeaderboardEntry } from '../../lib/gamesApi';
import { fetchFriendStreaks } from '../../lib/betaal/api';

type Row = { rank: number; isMe: boolean; name: string; streak: number };

export function StreakBoard({ t }: { t: (k: string, v?: Record<string, string | number>) => string }) {
  const [tab, setTab] = useState<'all' | 'friends'>('all');
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    setRows(null);
    const name = (r: { displayName?: string | null; username?: string | null }) => r.displayName || r.username || t('player');
    if (tab === 'all') getLeaderboard('betaal_daily', { window: 'daily', limit: 10 }).then((xs: LeaderboardEntry[]) => setRows(xs.map((r) => ({ rank: r.rank, isMe: !!r.isMe, name: name(r), streak: r.score })))).catch(() => setRows([]));
    else fetchFriendStreaks().then((xs) => setRows(xs.map((r) => ({ rank: r.rank, isMe: r.isMe, name: name(r), streak: r.streak })))).catch(() => setRows([]));
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mt-4 rounded-2xl bg-white/5 p-3">
      <div className="flex items-center gap-2 mb-2">
        <p className="text-sm font-semibold flex items-center gap-1 flex-1"><Flame className="w-4 h-4 text-amber-300" />{tab === 'all' ? t('streakBoard') : t('friendsBoard')}</p>
        {(['all', 'friends'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-2 py-0.5 rounded-lg text-xs ${tab === k ? 'bg-amber-300 text-[#2b1d12] font-semibold' : 'bg-white/10'}`}>{k === 'all' ? t('boardAll') : t('boardFriends')}</button>
        ))}
      </div>
      {rows === null && <p className="text-xs text-indigo-200">…</p>}
      {rows?.length === 0 && <p className="text-xs text-indigo-200">{tab === 'all' ? t('boardEmpty') : t('friendsEmpty')}</p>}
      {rows?.map((r) => (
        <div key={`${r.rank}-${r.name}`} className={`flex items-center gap-2 py-1 text-sm ${r.isMe ? 'text-amber-200 font-semibold' : ''}`}>
          <span className="w-6 text-right text-indigo-200">{r.rank}</span>
          <span className="flex-1 truncate">{r.isMe ? t('you') : r.name}</span>
          <span>🔥 {r.streak}</span>
        </div>
      ))}
    </div>
  );
}
