/**
 * Kheti Duniya — the Kheti Diary: your learning streak, the 10 learning paths
 * (how far you have come in each, and who teaches the rest), the diary of
 * what you learned, tried and harvested, and your own notes.
 */
import { useState } from 'react';
import { CROPS } from '../../lib/kheti/crops';
import { NOTE_MAX, PATHS, pathProgress, streakNow, type Entry, type PathId } from '../../lib/kheti/diary';
import { lessonOf, mayShow, type LessonGate } from '../../lib/kheti/lessons';
import { teacherOfLesson } from '../../lib/kheti/teachers';
import type { Tf } from '../../lib/kheti/i18n';
import type { WorldState } from '../../lib/kheti/state';
import { Btn } from './Sheet';

const fmtDay = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export function entryText(t: Tf, e: Entry): string {
  switch (e.kind) {
    case 'met': return t('d_met', { title: lessonOf(e.ref)?.title ?? e.ref });
    case 'passed': return t('d_passed', { title: lessonOf(e.ref)?.title ?? e.ref });
    case 'tried': return t('d_tried', { job: t(`job_${e.ref}`) });
    case 'harvest': return t('d_harvest', { crop: CROPS[e.ref]?.name ?? e.ref, kg: e.n ?? 0 });
    case 'note': return e.ref;
    case 'trial': return t('d_trial', { ref: t(`trial_${e.ref}`) });
    case 'visit': return t('d_visit', { ref: t(`region_${e.ref}`) });
    case 'festival': return t('d_festival', { ref: t(`fest_${e.ref}`) });
    case 'gift': return e.ref;
    default: return t(`d_${e.kind}`, { ref: e.ref, n: e.n ?? 0 });
  }
}
const ENTRY_EMOJI: Record<string, string> = { met: '📖', passed: '✅', tried: '🙌', harvest: '🧺', note: '✏️', visit: '🚌', trial: '🧪', festival: '🎉', gift: '🎁' };

export function DiarySheet({ t, world, gate, onOpenLesson, onNote }: {
  t: Tf; world: WorldState; gate: LessonGate; onOpenLesson: (id: string) => void; onNote: (text: string) => void;
}) {
  const [tab, setTab] = useState<'paths' | 'diary' | 'notes'>('paths');
  const [path, setPath] = useState<PathId | null>(null);
  const [note, setNote] = useState('');
  const may = (id: string) => mayShow(id, gate);
  const streak = streakNow(world.streak);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3 rounded-2xl bg-amber-500/10 border border-amber-400/20 p-3">
        <span className="text-3xl" aria-hidden>🔥</span>
        <div className="flex-1">
          <p className="font-semibold">{t('streak', { n: streak })}</p>
          <p className="text-xs text-white/60">{t('streakBest', { n: world.streak.best })} · {t('streakHow')}</p>
        </div>
      </div>
      <div className="flex gap-1.5" role="tablist">
        {(['paths', 'diary', 'notes'] as const).map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => { setTab(x); setPath(null); }}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold ${tab === x ? 'bg-lime-500 text-black' : 'bg-white/10'}`}>{t(`tab_${x}`)}</button>
        ))}
      </div>

      {tab === 'paths' && !path && (
        <div className="grid grid-cols-2 gap-2">
          {PATHS.map((p) => {
            const pr = pathProgress(p.id, world.learn.met, world.learn.passed, may);
            return (
              <button key={p.id} onClick={() => setPath(p.id)} className="text-left p-3 rounded-2xl bg-white/5 border border-white/10">
                <p className="font-semibold"><span aria-hidden>{p.emoji}</span> {t(`path_${p.id}`)}</p>
                <p className="text-[11px] text-white/60 mt-0.5">{t('pathCount', { passed: pr.passed, total: pr.total })}</p>
                <div className="h-1.5 mt-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-lime-400" style={{ width: `${pr.total ? (pr.passed / pr.total) * 100 : 0}%` }} /></div>
              </button>
            );
          })}
        </div>
      )}
      {tab === 'paths' && path && (() => {
        const p = PATHS.find((x) => x.id === path)!;
        const hidden = p.lessons.filter((id) => !may(id)).length;
        return (
          <div className="space-y-2">
            <button onClick={() => setPath(null)} className="text-xs text-white/60 underline">← {t('allPaths')}</button>
            <h3 className="font-semibold">{p.emoji} {t(`path_${p.id}`)}</h3>
            <ul className="space-y-1.5">
              {p.lessons.filter(may).map((id) => {
                const l = lessonOf(id)!, met = world.learn.met.includes(id), passed = world.learn.passed.includes(id);
                const tc = teacherOfLesson(id);
                return (
                  <li key={id}>
                    {met ? (
                      <button onClick={() => onOpenLesson(id)} className="w-full text-left px-3 py-2 rounded-xl bg-white/5 flex items-center gap-2">
                        <span aria-hidden>{l.emoji}</span><span className="flex-1">{l.title}</span>{passed ? <span className="text-lime-300 text-xs">✓</span> : <span className="text-xs text-white/50">{t('notChecked')}</span>}
                      </button>
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-white/[0.03] text-white/50 flex items-center gap-2">
                        <span aria-hidden>🔒</span><span className="flex-1">{l.title}</span><span className="text-[11px]">{tc ? t('learnFrom', { name: t(`t_${tc.id}`) }) : t('learnTravel')}</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {hidden > 0 && <p className="text-xs text-white/50">{t('pathHidden', { n: hidden })}</p>}
          </div>
        );
      })()}

      {tab === 'diary' && (
        world.diary.length ? (
          <ul className="space-y-1.5">
            {[...world.diary].reverse().map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex gap-2 px-3 py-2 rounded-xl bg-white/5">
                <span aria-hidden>{ENTRY_EMOJI[e.kind]}</span>
                <span className="flex-1">{entryText(t, e)}</span>
                <span className="text-[11px] text-white/50 whitespace-nowrap">{fmtDay(e.at)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-white/60">{t('diaryEmpty')}</p>
      )}

      {tab === 'notes' && (
        <div className="space-y-2">
          <label className="block text-xs text-white/60" htmlFor="kheti-note">{t('noteHint')}</label>
          <textarea id="kheti-note" value={note} maxLength={NOTE_MAX} onChange={(e: any) => setNote(e.target.value)} rows={3}
            className="w-full rounded-xl bg-white/5 border border-white/10 p-2 text-sm text-white" />
          <div className="flex justify-between items-center">
            <span className="text-[11px] text-white/40">{note.length}/{NOTE_MAX}</span>
            <Btn kind="main" disabled={!note.trim()} onClick={() => { onNote(note); setNote(''); }}>{t('noteSave')}</Btn>
          </div>
          <ul className="space-y-1.5">
            {world.diary.filter((e) => e.kind === 'note').reverse().map((e, i) => (
              <li key={`${e.at}-${i}`} className="px-3 py-2 rounded-xl bg-white/5"><p className="text-[11px] text-white/50">{fmtDay(e.at)}</p><p className="whitespace-pre-wrap break-words">{e.ref}</p></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
