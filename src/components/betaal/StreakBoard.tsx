/** Vikram aur Betaal — the longest daily-riddle streaks today (from the server's streak scores). */
import { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import { getLeaderboard, type LeaderboardEntry } from '../../lib/gamesApi';

export function StreakBoard({ t }: { t: (k: string, v?: Record<string, string | number>) => string }) {
  const [rows, setRows] = useState<LeaderboardEntry[] | null>(null);
  useEffect(() => { getLeaderboard('betaal_daily', { window: 'daily', limit: 10 }).then(setRows).catch(() => setRows([])); }, []);
  if (rows === null) return null;
  return (
    <div className="mt-4 rounded-2xl bg-white/5 p-3">
      <p className="text-sm font-semibold mb-2 flex items-center gap-1"><Flame className="w-4 h-4 text-amber-300" />{t('streakBoard')}</p>
      {rows.length === 0 && <p className="text-xs text-indigo-200">{t('boardEmpty')}</p>}
      {rows.map((r) => (
        <div key={r.rank} className={`flex items-center gap-2 py-1 text-sm ${r.isMe ? 'text-amber-200 font-semibold' : ''}`}>
          <span className="w-6 text-right text-indigo-200">{r.rank}</span>
          <span className="flex-1 truncate">{r.isMe ? t('you') : r.displayName || r.username || t('player')}</span>
          <span>🔥 {r.score}</span>
        </div>
      ))}
    </div>
  );
}
