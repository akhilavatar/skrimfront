/**
 * Kheti Duniya — this week's three lessons (with seed for finishing them),
 * "Ask the village" (a search across the lessons), and the festival card.
 */
import { useState } from 'react';
import { lessonOf, type LessonGate } from '../../lib/kheti/lessons';
import { askVillage, weekLessons, type Festival } from '../../lib/kheti/weekly';
import { teacherOfLesson } from '../../lib/kheti/teachers';
import { tripOfLesson } from '../../lib/kheti/trips';
import { CROPS } from '../../lib/kheti/crops';
import type { Tf } from '../../lib/kheti/i18n';
import type { WorldState } from '../../lib/kheti/state';
import { Btn } from './Sheet';

export function WeekBoard({ t, world, gate, weekKey, onLesson, onClaim }: { t: Tf; world: WorldState; gate: LessonGate; weekKey: string; onLesson: (id: string) => void; onClaim: () => void }) {
  const ids = weekLessons(Date.now(), gate);
  if (!ids.length) return null;
  const passed = ids.filter((id) => world.learn.passed.includes(id)).length;
  const claimed = world.week.key === weekKey && world.week.claimed;
  return (
    <div className="rounded-2xl bg-lime-500/10 border border-lime-400/20 p-3 space-y-2 text-sm">
      <p className="font-semibold">📌 {t('weekTitle')}</p>
      <p className="text-xs text-white/60">{t('weekIntro')}</p>
      <div className="flex flex-col gap-1.5">
        {ids.map((id) => (
          <button key={id} onClick={() => onLesson(id)} className="text-left px-3 py-2 rounded-xl bg-white/5 flex items-center gap-2">
            <span aria-hidden>{lessonOf(id)!.emoji}</span><span className="flex-1">{lessonOf(id)!.title}</span>
            {world.learn.passed.includes(id) && <span className="text-lime-300 text-xs">✓</span>}
          </button>
        ))}
      </div>
      <p className="text-xs">{t('weekProgress', { n: passed, total: ids.length })}</p>
      {claimed ? <p className="text-xs text-white/60">{t('weekClaimed')}</p> : passed === ids.length && <Btn kind="main" onClick={onClaim}>🌱 {t('weekClaim')}</Btn>}
    </div>
  );
}

export function AskVillage({ t, gate, world, onLesson }: { t: Tf; gate: LessonGate; world: WorldState; onLesson: (id: string) => void }) {
  const [q, setQ] = useState('');
  const found = askVillage(q, gate);
  return (
    <div className="space-y-2 text-sm">
      <label htmlFor="kheti-ask" className="font-semibold block">🗣️ {t('ask')}</label>
      <input id="kheti-ask" value={q} onChange={(e: any) => setQ(e.target.value)} placeholder={t('askHint')} maxLength={80}
        className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm text-white" />
      {q.trim().length > 2 && (found.length ? (
        <ul className="space-y-1.5">
          {found.map((l) => {
            const met = world.learn.met.includes(l.id), tc = teacherOfLesson(l.id), tr = tripOfLesson(l.id);
            return (
              <li key={l.id}>
                {met ? <button onClick={() => onLesson(l.id)} className="w-full text-left px-3 py-2 rounded-xl bg-white/5">{l.emoji} {l.title}</button>
                  : <p className="px-3 py-2 rounded-xl bg-white/[0.03] text-white/60">{l.emoji} {l.title} · <span className="text-[11px]">{tc ? t('learnFrom', { name: t(`t_${tc.id}`) }) : tr ? t('learnFrom', { name: `${t(`host_${tr.region}`)} (${t(`region_${tr.region}`)})` }) : ''}</span></p>}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-white/60">{t('askNone')}</p>)}
    </div>
  );
}

export function FestivalCard({ t, fest, got, onClaim }: { t: Tf; fest: Festival; got: boolean; onClaim: () => void }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-white/85">{t(`festAbout_${fest.id}`)}</p>
      {fest.lunar && <p className="text-xs text-white/50">{t('festLunar')}</p>}
      {got ? <p className="text-xs text-lime-300">{t('festDone')}</p> : <Btn kind="main" onClick={onClaim}>🎁 {t('festGift')} ({CROPS[fest.gift].emoji} {CROPS[fest.gift].name})</Btn>}
    </div>
  );
}
