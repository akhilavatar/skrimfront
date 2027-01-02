/**
 * Jyotish Mitra round 12 — doshas and remedies for one profile.
 *
 * Doshas found in the chart come first, each with why, what softens it and
 * the astrologer's remedies (mantra, charity, fasting, worship, daily
 * habits). Weak planets follow, with their remedies; a gemstone always comes
 * with the caution to ask a qualified astrologer first. Remedies are
 * traditional practices, not cures, and nothing here is sold.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ShieldCheck } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { getDoshas, getTexts, type DoshaReport, type ExplainText, type TimeAccuracy } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const GRAHA_LABEL: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn' };
const KIND_LABEL: Record<string, string> = { mantra: 'Mantra', charity: 'Charity (Daan)', fasting: 'Fasting', worship: 'Worship', habits: 'Daily habits', gemstone: 'Gemstone' };

export default function JyotishDoshaScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ timeAccuracy: TimeAccuracy; report: DoshaReport } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [openSet, setOpenSet] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setOpenSet((prev) => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    return next;
  });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    getDoshas(id)
      .then(async (d) => {
        const keys = ['remedy.intro', 'remedy.gemstone_caution', ...d.report.doshas.flatMap((x) => x.keys), ...d.report.weakPlanets.flatMap((w) => w.keys)];
        const t = await getTexts(keys).catch(() => ({}));
        if (!live) return;
        setData(d);
        setTexts(t);
        setState('ready');
        // Round 32: every dosha that is present opens with its remedies showing.
        setOpenSet(new Set(d.report.doshas.filter((x) => x.present).map((x) => x.id)));
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, reload]);

  const present = useMemo(() => data?.report.doshas.filter((d) => d.present) ?? [], [data]);
  const absent = useMemo(() => data?.report.doshas.filter((d) => !d.present) ?? [], [data]);

  const Remedies = ({ keys }: { keys: string[] }) => {
    const shown = keys.filter((k) => k.startsWith('remedy.') && texts[k]);
    if (!shown.length) return <p className="text-xs text-white/45">Remedies for this haven't been written yet.</p>;
    return (
      <div className="flex flex-col gap-2">
        {shown.map((k) => {
          const kind = k.split('.').pop()!;
          return (
            <div key={k} className="rounded-xl bg-white/[0.04] p-2.5">
              <p className="text-xs font-bold text-premium-gold">{KIND_LABEL[kind] ?? kind}</p>
              <p className="text-sm text-white/80">{texts[k].simple}</p>
              {texts[k].detail && <p className="text-xs text-white/55 mt-1">{texts[k].detail}</p>}
              {kind === 'gemstone' && (
                <p className="text-[11px] text-amber-200/90 mt-1">{texts['remedy.gemstone_caution']?.simple ?? 'Please talk to a qualified astrologer before wearing any gemstone.'}</p>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.doshas', 'Doshas and remedies')}</h1>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-4">
        {state === 'loading' && <p className="text-sm text-white/50">Checking the chart…</p>}
        {state === 'error' && <EmptyState title="Couldn't check the chart" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && data && (
          <>
            <p className="text-sm text-white/75 rounded-2xl bg-white/[0.04] border border-white/10 p-3">
              {texts['remedy.intro']?.simple ?? 'Remedies are traditional practices for peace of mind. They are not cures.'}
            </p>
            {data.timeAccuracy !== 'exact' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so doshas that depend on houses may differ.</p>}

            {present.length === 0 && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/20 p-3 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-300" aria-hidden />
                <p className="text-sm">None of the doshas we check is in this chart.</p>
              </div>
            )}

            {/* Round 32: a plain summary first, so it is clear what is and isn't in the chart. */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Summary">
              <p className="text-sm font-bold">
                {present.length === 0 ? 'No doshas found' : `${present.length} of ${data.report.doshas.length} doshas found in this chart`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.report.doshas.map((d) => (
                  <span key={d.id} className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${d.present ? 'text-rose-200 border-rose-400/40 bg-rose-500/10' : 'text-emerald-200/80 border-emerald-400/25'}`}>
                    {d.present ? 'Present' : 'Not present'}: {d.label}
                  </span>
                ))}
              </div>
            </div>

            {present.map((d) => (
              <section key={d.id} className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.06]">
                <button type="button" aria-expanded={openSet.has(d.id)} onClick={() => toggle(d.id)} className="w-full min-h-11 p-3 text-left flex items-center gap-2">
                  <span className="flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-bold">{d.label}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200">Present</span>
                    </span>
                    <span className="block text-xs text-white/65">{d.detail}</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${openSet.has(d.id) ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {openSet.has(d.id) && (
                  <div className="px-3 pb-3 flex flex-col gap-2">
                    {d.keys.filter((k) => k.startsWith('dosha.') && texts[k]).map((k) => (
                      <div key={k}>
                        <p className="text-sm text-white/80">{texts[k].simple}</p>
                        {texts[k].detail && <p className="text-xs text-white/55 mt-1">{texts[k].detail}</p>}
                      </div>
                    ))}
                    {d.softenedBy.map((s) => <p key={s} className="text-xs text-emerald-200/85">Softened: {s}</p>)}
                    <p className="text-xs font-bold text-white/70 mt-1">Remedies</p>
                    <Remedies keys={d.keys} />
                  </div>
                )}
              </section>
            ))}

            {data.report.weakPlanets.length > 0 && (
              <section className="flex flex-col gap-2" aria-label="Weak planets">
                <h2 className="text-sm font-bold">Planets that need support</h2>
                {data.report.weakPlanets.map((w) => (
                  <div key={w.planet} className="rounded-2xl bg-white/[0.04] border border-white/10">
                    <button type="button" aria-expanded={openSet.has(w.planet)} onClick={() => toggle(w.planet)} className="w-full min-h-11 p-3 text-left flex items-center gap-2">
                      <span className="flex-1">
                        <span className="block text-sm font-bold">{GRAHA_LABEL[w.planet]}</span>
                        <span className="block text-xs text-white/60">{w.why}</span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${openSet.has(w.planet) ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {openSet.has(w.planet) && <div className="px-3 pb-3"><Remedies keys={w.keys} /></div>}
                  </div>
                ))}
              </section>
            )}

            {absent.length > 0 && (
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex flex-col gap-1" aria-label="Not in this chart">
                <h2 className="text-sm font-bold text-white/70">Not in this chart</h2>
                {absent.map((d) => <p key={d.id} className="text-xs text-white/55"><b className="text-emerald-200/80">Not present · {d.label}:</b> {d.detail}</p>)}
              </section>
            )}

            <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4">{data.report.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
