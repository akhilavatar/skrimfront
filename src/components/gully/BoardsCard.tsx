/**
 * Gully Cricket round 6, on the map: the boards. Today's super over, this
 * week's challenge and the weekend Gully League, each for your friends (you
 * and the people you follow), your city, or everyone. The league board
 * refreshes itself while you look at it on a league day.
 */
import { useEffect, useState } from 'react';
import { getLeaderboard, type LeaderboardEntry } from '../../lib/gamesApi';
import { leagueOpen, leagueOpensAt } from '../../lib/gully/habit';
import { useGullyT } from '../../lib/gully/i18n';

type Board = 'league' | 'daily' | 'weekly';
type Scope = 'friends' | 'city' | 'all';
const fmt = (n: number) => n.toLocaleString('en-IN');
const TYPE = { league: 'gully_league', daily: 'gully_daily', weekly: 'gully_weekly' } as const;

export function BoardsCard({ onLeague }: { onLeague: () => void }) {
  const { t } = useGullyT();
  const open = leagueOpen();
  const [board, setBoard] = useState<Board>(open ? 'league' : 'daily');
  const [scope, setScope] = useState<Scope>('friends');
  const [rows, setRows] = useState<LeaderboardEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () => {
      getLeaderboard(TYPE[board], { limit: 10, window: board === 'daily' ? 'daily' : 'week', scope })
        .then((r) => { if (live) { setRows(r); setFailed(false); } })
        .catch(() => { if (live) setFailed(true); });
    };
    setRows(null); load();
    // the league table updates while you watch it on Saturday and Sunday
    const id = board === 'league' && open ? window.setInterval(() => { if (document.visibilityState === 'visible') load(); }, 20_000) : 0;
    return () => { live = false; if (id) window.clearInterval(id); };
  }, [board, scope, open]);
  const opensAt = leagueOpensAt();
  const empty = scope === 'friends' ? t('boardFriendsEmpty') : scope === 'city' ? t('boardCityEmpty') : t('boardEmpty');
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
      {/* the league itself: play it on a weekend, or see when it opens */}
      <div className="rounded-xl bg-gradient-to-r from-emerald-500/25 to-sky-500/25 border border-emerald-300/30 p-3 mb-3 flex items-center gap-3">
        <span className="text-2xl" aria-hidden="true">🏟️</span>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm">{t('league')}</p>
          <p className="text-white/70 text-[11px]">{open ? t('leagueOpenNow') : t('leagueOpens', { d: opensAt.toLocaleDateString(undefined, { weekday: 'long' }), h: opensAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) })}</p>
        </div>
        {open && <button onClick={onLeague} className="px-3 py-2 rounded-xl bg-emerald-300 text-black text-xs font-black">{t('play')}</button>}
      </div>
      <p className="text-white font-black text-sm mb-2">📋 {t('boards')}</p>
      <div className="flex gap-1.5 mb-2" role="tablist">
        {(['league', 'daily', 'weekly'] as Board[]).map((b) => (
          <button key={b} role="tab" aria-selected={board === b} onClick={() => setBoard(b)} className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${board === b ? 'bg-white text-black' : 'bg-white/10 text-white/80'}`}>{t(b === 'league' ? 'league' : b)}</button>
        ))}
      </div>
      <div className="flex gap-1.5 mb-2">
        {(['friends', 'city', 'all'] as Scope[]).map((s) => (
          <button key={s} aria-pressed={scope === s} onClick={() => setScope(s)} className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${scope === s ? 'border-amber-300 text-amber-200' : 'border-white/10 text-white/60'}`}>{t(`scope_${s}`)}</button>
        ))}
      </div>
      {failed ? <p className="text-white/50 text-xs py-2">{t('boardError')}</p>
        : rows === null ? <p className="text-white/40 text-xs py-2">…</p>
          : rows.length === 0 ? <p className="text-white/50 text-xs py-2">{empty}</p>
            : (
              <ol className="space-y-1">
                {rows.map((r) => (
                  <li key={`${r.rank}-${r.username ?? ''}`} className={`flex items-center gap-2 text-xs py-1 px-2 rounded-lg ${r.isMe ? 'bg-amber-300/15 text-amber-100' : 'text-white/85'}`}>
                    <span className="w-5 text-white/50 tabular-nums">{r.rank}.</span>
                    <span className="flex-1 truncate font-bold">{r.isMe ? t('you') : r.displayName || r.username || t('player')}</span>
                    <span className="tabular-nums">{fmt(r.score)}</span>
                  </li>
                ))}
              </ol>
            )}
    </div>
  );
}
