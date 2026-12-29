/**
 * Vikram aur Betaal — the weekly riddle: a harder riddle for the whole week,
 * one try, scored by how early you solve it, with this week's best players.
 */
import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { BetaalApiError, fetchWeek, sendWeekAnswer, type BetaalWeek } from '../../lib/betaal/api';
import { getLeaderboard, type LeaderboardEntry } from '../../lib/gamesApi';

type T = (key: string, vars?: Record<string, string | number>) => string;

export function WeeklyCard({ t, onRight, onWrong, onPick }: { t: T; onRight?: () => void; onWrong?: () => void; onPick?: () => void }) {
  const [week, setWeek] = useState<BetaalWeek | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [coins, setCoins] = useState(0);
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  useEffect(() => {
    fetchWeek().then(setWeek).catch(() => setWeek(null));
    getLeaderboard('betaal_weekly', { window: 'week', limit: 5 }).then(setBoard).catch(() => setBoard([]));
  }, []);
  if (!week) return null;

  const done = week.answered;
  const d = Math.floor(week.endsInMs / 86_400_000), h = Math.floor((week.endsInMs % 86_400_000) / 3_600_000);
  const answer = async () => {
    if (picked === null || busy) return;
    setBusy(true);
    try {
      const r = await sendWeekAnswer(week.week, picked);
      setWeek(r); setCoins(r.coinsAwarded);
      if (r.answered?.correct) onRight?.(); else onWrong?.();
      getLeaderboard('betaal_weekly', { window: 'week', limit: 5 }).then(setBoard).catch(() => {});
    } catch (e) {
      if (e instanceof BetaalApiError && (e.kind === 'done' || e.kind === 'late')) fetchWeek().then(setWeek).catch(() => {});
    } finally { setBusy(false); }
  };

  return (
    <div className="mt-4 rounded-2xl bg-gradient-to-br from-violet-900/80 to-indigo-900/80 p-3 border border-white/10">
      <div className="flex items-center gap-2">
        <CalendarDays className="w-4 h-4 text-amber-300" />
        <p className="font-semibold flex-1">{t('weekly')}</p>
        <span className="text-[11px] text-indigo-200">{t('weeklyEnds', { d, h })}</span>
      </div>
      {!open && !done && (
        <>
          <p className="text-xs text-indigo-200 mt-1">{t('weeklyLine')}</p>
          <button onClick={() => setOpen(true)} className="mt-2 w-full py-2 rounded-xl bg-amber-300 text-[#2b1d12] font-bold">{t('openWeekly')} · {t('scoreNow', { n: week.scoreNow })}</button>
        </>
      )}
      {(open || done) && (
        <div className="mt-2 rounded-xl bg-[#f4ead2] text-[#2b1d12] p-3">
          <p className="font-semibold leading-snug">{week.riddle.text}</p>
          <div className="grid gap-2 mt-2">
            {week.riddle.choices.map((c, i) => {
              const cls = done
                ? i === done.answer ? 'bg-emerald-600 text-white border-emerald-700' : i === done.choice ? 'bg-rose-600 text-white border-rose-700' : 'bg-white/50 border-[#d8c8a8] opacity-70'
                : picked === i ? 'bg-[#2b1d12] text-[#f4ead2] border-[#2b1d12]' : 'bg-white/70 border-[#d8c8a8]';
              return <button key={i} disabled={!!done || busy} onClick={() => { onPick?.(); setPicked(i); }} className={`text-left px-3 py-2 rounded-xl border-2 text-sm font-medium ${cls}`}><span className="mr-2 font-bold">{'ABCD'[i]}</span>{c}</button>;
            })}
          </div>
          {!done && <button disabled={picked === null || busy} onClick={() => void answer()} className="w-full mt-2 py-2 rounded-xl bg-[#3b2a6a] text-white font-bold disabled:opacity-40">{busy ? t('sending') : t('answer')}</button>}
          {done && (
            <div className="mt-2 text-sm">
              <p className="font-bold">{done.correct ? t('weeklyDone', { n: done.score }) : t('weeklyMissed')}</p>
              <p className="mt-1">{done.why}</p>
              {coins > 0 && <p className="font-bold text-amber-700 mt-1">{t('coins', { n: coins })}</p>}
            </div>
          )}
        </div>
      )}
      {board.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-indigo-200 mb-1">{t('weeklyBoard')}</p>
          {board.map((r) => (
            <div key={r.rank} className={`flex gap-2 text-sm ${r.isMe ? 'text-amber-200 font-semibold' : ''}`}>
              <span className="w-5 text-right text-indigo-300">{r.rank}</span>
              <span className="flex-1 truncate">{r.isMe ? t('you') : r.displayName || r.username || t('player')}</span>
              <span>{r.score}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
