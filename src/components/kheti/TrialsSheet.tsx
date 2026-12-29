/**
 * Kheti Duniya — the try-it plots: start a side-by-side test, watch beds A and
 * B over 12 world days, and compare them when it is done.
 */
import { mayShow, lessonOf, type LessonGate } from '../../lib/kheti/lessons';
import { TRIAL_DAYS, TRIAL_NOTES, TRIALS, trialCrops, trialDef, trialDone, trialResult, type Side, type Trial, type TrialId } from '../../lib/kheti/trials';
import type { Tf } from '../../lib/kheti/i18n';
import { Btn } from './Sheet';

const Row = ({ label, a, b, fmt, better }: { label: string; a: number; b: number; fmt: (n: number) => string; better: 'high' | 'low' }) => {
  const aWins = better === 'high' ? a > b + 0.001 : a < b - 0.001, bWins = better === 'high' ? b > a + 0.001 : b < a - 0.001;
  return (
    <tr className="border-t border-white/10">
      <td className="py-1.5 text-white/70">{label}</td>
      <td className={`py-1.5 text-right ${aWins ? 'text-lime-300 font-semibold' : ''}`}>{fmt(a)}</td>
      <td className={`py-1.5 text-right ${bWins ? 'text-lime-300 font-semibold' : ''}`}>{fmt(b)}</td>
    </tr>
  );
};

function Compare({ t, a, b, id }: { t: Tf; a: Side; b: Side; id: TrialId }) {
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <table className="w-full text-xs">
      <thead><tr className="text-white/60"><th className="text-left font-normal" />
        <th className="text-right font-semibold">A · {t(`trialA_${id}`)}</th><th className="text-right font-semibold">B · {t(`trialB_${id}`)}</th></tr></thead>
      <tbody>
        <Row label={t('growthWord')} a={a.growth} b={b.growth} fmt={pct} better="high" />
        <Row label={t('health')} a={a.health} b={b.health} fmt={pct} better="high" />
        <Row label={t('soilWater')} a={a.water / 100} b={b.water / 100} fmt={pct} better="high" />
        {id === 'drip' && <Row label={t('buckets')} a={a.buckets} b={b.buckets} fmt={(n) => String(n)} better="low" />}
        {id === 'mixed' && <Row label={t('soilFood')} a={a.food / 100} b={b.food / 100} fmt={pct} better="high" />}
        <Row label={t('kgSoFar')} a={a.kg} b={b.kg} fmt={(n) => t('kg', { n })} better="high" />
      </tbody>
    </table>
  );
}

export function TrialsSheet({ t, trials, gate, onStart, onClear, onLesson }: {
  t: Tf; trials: (Trial | null)[]; gate: LessonGate; onStart: (slot: number, id: TrialId) => void; onClear: (slot: number) => void; onLesson: (id: string) => void;
}) {
  const running = trials.filter(Boolean).map((x) => x!.id);
  return (
    <div className="space-y-3 text-sm">
      <p className="text-white/70">{t('trialsIntro')}</p>
      {trials.map((tr, slot) => (
        <div key={slot} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
          <p className="text-xs text-white/50">{t('trialSlot', { n: slot + 1 })}</p>
          {!tr && (
            <div className="grid grid-cols-2 gap-2">
              {TRIALS.filter((d) => !running.includes(d.id)).map((d) => (
                <button key={d.id} onClick={() => onStart(slot, d.id)} className="text-left p-2.5 rounded-xl bg-lime-500/10 border border-lime-400/20">
                  <p className="font-semibold">{d.emoji} {t(`trial_${d.id}`)}</p>
                  <p className="text-[11px] text-white/60">{trialCrops(d.id)}</p>
                </button>
              ))}
            </div>
          )}
          {tr && (() => {
            const d = trialDef(tr.id), r = trialResult(tr), done = trialDone(tr);
            const lesson = lessonOf(d.lesson);
            return (
              <div className="space-y-2">
                <p className="font-semibold">{d.emoji} {t(`trial_${tr.id}`)} · <span className="text-white/60 font-normal">{trialCrops(tr.id)}</span></p>
                <p className="text-xs text-white/70">{t(`trialWhy_${tr.id}`)}</p>
                <p className="text-xs">{done ? t('trialDone') : t('trialDays', { n: tr.days, total: TRIAL_DAYS })}</p>
                <Compare t={t} a={r.a} b={r.b} id={tr.id} />
                {done && mayShow(`trial_${tr.id}`, gate) && <p className="text-xs text-sky-200 bg-sky-500/10 rounded-xl p-2"><span className="font-semibold">{t('l_science')}:</span> {TRIAL_NOTES[tr.id]}</p>}
                <p className="text-[11px] text-white/45">{t('trialNote')}</p>
                <div className="flex gap-2 flex-wrap">
                  {lesson && mayShow(lesson.id, gate) && <Btn small onClick={() => onLesson(lesson.id)}>{lesson.emoji} {lesson.title}</Btn>}
                  <Btn small onClick={() => onClear(slot)}>{done ? t('trialClear') : t('trialStop')}</Btn>
                </div>
              </div>
            );
          })()}
        </div>
      ))}
    </div>
  );
}
