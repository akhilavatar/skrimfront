/**
 * Gully Cricket round 6, on the map: your rank, your daily streak with its
 * gifts, and today's three tasks. All kept on the phone.
 */
import { GIFT_DAYS, loadStreak, loadTasks, rankOf, streakNow, tasksFor } from '../../lib/gully/habit';
import { useGullyT } from '../../lib/gully/i18n';

const fmt = (n: number) => n.toLocaleString('en-IN');
const RANK_EMOJI: Record<string, string> = { gully: '🏘️', mohalla: '🏙️', city: '🌆', champion: '🏆' };

export function RankStreak({ highest }: { highest: number }) {
  const { t } = useGullyT();
  const rank = rankOf(highest);
  const days = streakNow(loadStreak());
  const next = GIFT_DAYS.find((d) => d > days);
  return (
    <div className="grid grid-cols-2 gap-2 mb-3">
      <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
        <p className="text-white/55 text-[11px] font-bold">{t('rankTitle')}</p>
        <p className="text-white font-black text-sm mt-0.5">{RANK_EMOJI[rank.id]} {t(`rank_${rank.id}`)}</p>
        <p className="text-white/55 text-[11px] mt-0.5">{rank.next ? t('rankNext', { n: fmt(rank.next.left), r: t(`rank_${rank.next.id}`) }) : t('rankTop')}</p>
      </div>
      <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
        <p className="text-white/55 text-[11px] font-bold">{t('streakTitle')}</p>
        <p className="text-white font-black text-sm mt-0.5">🔥 {t('streakDays', { n: days })}</p>
        <div className="flex gap-1 mt-1" aria-label={t('streakGifts')}>
          {GIFT_DAYS.map((d) => (
            <span key={d} className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${days >= d ? 'bg-amber-300 text-black' : 'bg-white/10 text-white/60'}`}>🎁 {d}</span>
          ))}
        </div>
        {next !== undefined && <p className="text-white/45 text-[10px] mt-1">{t('streakNextGift', { n: next - days })}</p>}
      </div>
    </div>
  );
}

export function TasksCard() {
  const { t } = useGullyT();
  const tasks = tasksFor();
  const got = loadTasks().got;
  const done = tasks.filter((x) => (got[x.id] ?? 0) >= x.need).length;
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
      <div className="flex items-center mb-1.5">
        <p className="flex-1 text-white font-black text-sm">✅ {t('tasksTitle')}</p>
        <span className="text-white/55 text-[11px] font-bold">{done}/3</span>
      </div>
      <ul className="space-y-1.5">
        {tasks.map((x) => {
          const n = Math.min(x.need, got[x.id] ?? 0), ok = n >= x.need;
          return (
            <li key={x.id} className="flex items-center gap-2">
              <span className={`w-4 text-center text-xs ${ok ? 'text-lime-300' : 'text-white/40'}`} aria-hidden="true">{ok ? '✓' : '○'}</span>
              <span className={`flex-1 text-xs ${ok ? 'text-white/50 line-through' : 'text-white/85'}`}>{t(`task_${x.id}`, { n: x.need })}</span>
              {x.need > 1 && <span className="text-white/50 text-[10px] tabular-nums">{n}/{x.need}</span>}
            </li>
          );
        })}
      </ul>
      {done === 3 && <p className="text-lime-300 text-[11px] font-bold mt-2">{t('tasksAllDone')}</p>}
    </div>
  );
}
