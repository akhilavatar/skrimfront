/**
 * Kheti Duniya — the bus stand (pick a farm to visit, or go home) and the
 * farmer you visit (their farm, its water, its festival, its crops and their
 * two lessons, and making that region your home).
 */
import { CROPS } from '../../lib/kheti/crops';
import { REGION_CROPS } from '../../lib/kheti/calendar';
import { lessonOf, mayShow, type LessonGate } from '../../lib/kheti/lessons';
import { regionTheme } from '../../lib/kheti/regions';
import { TRIPS, tripLesson, tripOf } from '../../lib/kheti/trips';
import type { Tf } from '../../lib/kheti/i18n';
import type { WorldState } from '../../lib/kheti/state';
import { Btn } from './Sheet';

export function BusSheet({ t, world, visit, onGo }: { t: Tf; world: WorldState; visit: number | null; onGo: (region: number | null) => void }) {
  if (visit) return <div className="space-y-3 text-sm"><p className="text-white/70">{t('visiting', { region: t(`region_${visit}`) })}</p><Btn kind="main" onClick={() => onGo(null)}>🚌 {t('busHome')}</Btn></div>;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-white/70">{t('busIntro')}</p>
      <ul className="space-y-2">
        {TRIPS.map((tr) => {
          const th = regionTheme(tr.region);
          return (
            <li key={tr.region} className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3">
              <span className="text-2xl" aria-hidden>{th.emoji}</span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{t(`region_${tr.region}`)} {world.visited.includes(tr.region) && <span className="text-[11px] text-lime-300">✓ {t('visited')}</span>}</p>
                <p className="text-xs text-white/60 truncate">{t(`host_${tr.region}`)} · {t(`farm_${tr.region}`)}</p>
              </div>
              <Btn small kind="main" onClick={() => onGo(tr.region)}>{t('takeBus')}</Btn>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function HostSheet({ t, region, world, gate, onLesson, onMakeHome }: {
  t: Tf; region: number; world: WorldState; gate: LessonGate; onLesson: (id: string) => void; onMakeHome: () => void;
}) {
  const tr = tripOf(region);
  if (!tr) return null;
  const next = tripLesson(tr, world.learn.met, gate);
  const taught = tr.lessons.filter((id) => world.learn.met.includes(id) && mayShow(id, gate));
  return (
    <div className="space-y-3 text-sm">
      <p className="text-white/70">{t(`farm_${region}`)}</p>
      {next ? <Btn kind="main" onClick={() => onLesson(next)}>{t('newLesson')}: {lessonOf(next)!.emoji} {lessonOf(next)!.title}</Btn>
        : <p className="text-white/60">{gate.known || gate.showDrafts ? t('noNewLesson') : t('lessonsWaiting')}</p>}
      {taught.length > 0 && <div className="flex flex-wrap gap-1.5">{taught.map((id) => <Btn key={id} small onClick={() => onLesson(id)}>{lessonOf(id)!.emoji} {lessonOf(id)!.title}</Btn>)}</div>}
      <div className="rounded-xl bg-sky-500/10 p-3"><p className="font-semibold text-sky-200">💧 {t('waterSystem')}</p><p className="text-white/80">{t(`water_${region}`)}</p></div>
      <div className="rounded-xl bg-amber-500/10 p-3"><p className="font-semibold text-amber-200">🎉 {t('festival')}</p><p className="text-white/80">{t(`fest_${region}`)}</p></div>
      <div><p className="text-xs text-white/60 mb-1">{t('regionCrops')}</p><p>{(REGION_CROPS[region] ?? []).map((c) => `${CROPS[c].emoji} ${CROPS[c].name}`).join(' · ')}</p></div>
      <div className="border-t border-white/10 pt-3">
        {world.home === region ? <p className="text-xs text-lime-300">{t('isHome')}</p> : <Btn kind="soft" onClick={onMakeHome}>🏡 {t('makeHome', { region: t(`region_${region}`) })}</Btn>}
        <p className="text-[11px] text-white/45 mt-1">{t('homeNote')}</p>
      </div>
    </div>
  );
}
