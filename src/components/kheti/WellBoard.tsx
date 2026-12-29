/**
 * Kheti Duniya — the board at the well: the season by today's date in India,
 * what to sow now in your region, and the weather for the next world days.
 */
import { CROPS } from '../../lib/kheti/crops';
import { forecast, SEASON_EMOJI, seasonNow, sowNow, weatherEmoji } from '../../lib/kheti/calendar';
import { regionTheme } from '../../lib/kheti/regions';
import type { Tf } from '../../lib/kheti/i18n';
import type { DayWeather } from '../../lib/kheti/farm';

export const wxWord = (t: Tf, w: DayWeather) => (w.rain >= 0.7 ? t('wx_storm') : w.rain > 0 ? t('wx_rain') : w.heat ? t('wx_heat') : t('wx_clear'));

export function WellBoard({ t, home, now }: { t: Tf; home: number; now: number }) {
  const s = seasonNow(now);
  const list = sowNow(home, now);
  const fc = forecast(now, home);
  const region = regionTheme(home);
  return (
    <div className="space-y-4 text-sm">
      <div className="rounded-2xl bg-lime-500/10 border border-lime-400/20 p-3">
        <p className="font-semibold">{SEASON_EMOJI[s]} {t(`season_${s}`)}</p>
        <p className="text-white/70 text-xs mt-0.5">{t('boardSeason', { season: t(`season_${s}`), months: t(`months_${s}`) })}</p>
      </div>
      <div>
        <h3 className="font-semibold mb-2">{t('boardNow', { region: `${region.emoji} ${region.name}` })}</h3>
        {list.now.length ? (
          <ul className="grid grid-cols-2 gap-2">{list.now.map((c) => <li key={c} className="bg-white/5 rounded-xl px-3 py-2">{CROPS[c].emoji} {CROPS[c].name}</li>)}</ul>
        ) : <p className="text-white/60">{t('boardNone')}</p>}
        {list.later.length > 0 && <p className="text-xs text-white/50 mt-2">{t('boardLater')}: {list.later.map((c) => CROPS[c].name).join(', ')}</p>}
      </div>
      <div>
        <h3 className="font-semibold mb-2">{t('forecast')}</h3>
        <div className="grid grid-cols-4 gap-2">
          {fc.map((w, k) => (
            <div key={k} className="bg-white/5 rounded-xl p-2 text-center">
              <p className="text-[11px] text-white/60">{k === 0 ? t('wx_today') : t('wx_in', { h: k * 4 })}</p>
              <p className="text-2xl" aria-hidden>{weatherEmoji(w)}</p>
              <p className="text-[11px]">{wxWord(t, w)}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-white/50">{t('boardNote')}</p>
    </div>
  );
}
