/**
 * Jyotish Mitra round 24 — a Nadi-style reading.
 * Planets linked by sign (together, trine, opposite, in front, behind), what
 * each planet stands for, and this year's links from Jupiter, each with the
 * astrologer's text. Clearly labelled: this is not a palm-leaf reading.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Link2 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { getNadi, getTexts, RASHI_NAMES, type ExplainText, type NadiLink, type NadiReading, type TimeAccuracy } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const LINK: Record<NadiLink, string> = { together: 'together', trine: 'in trine', opposite: 'opposite', front: 'one sign ahead', behind: 'one sign behind' };

export default function JyotishNadiScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ timeAccuracy: TimeAccuracy; nadi: NadiReading } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    getNadi(id)
      .then(async (d) => {
        const t = await getTexts(d.nadi.keys).catch(() => ({}));
        if (!live) return;
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, reload]);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.nadi', 'Nadi-style reading')}</h1>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-4">
        <p className="text-xs text-amber-200/90 rounded-2xl bg-amber-500/10 border border-amber-400/20 p-3">
          {texts['nadi.intro']?.simple ?? 'A reading in the style of the Nadi texts, from how the planets sit together. It is not a palm-leaf (Nadi leaf) reading.'}
        </p>
        {state === 'loading' && <p className="text-sm text-white/50">Reading the chart…</p>}
        {state === 'error' && <EmptyState title="Couldn't read the chart" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && data && (
          <>
            <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="This year">
              <h2 className="text-sm font-bold">This year · Jupiter in {RASHI_NAMES[data.nadi.year.jupiterSign - 1]}</h2>
              {data.nadi.year.links.length === 0 && <p className="text-xs text-white/55">Jupiter isn't linked to any birth planet this year.</p>}
              {data.nadi.year.links.map((l) => (
                <div key={l.planet} className="rounded-xl bg-white/[0.04] p-2.5">
                  <p className="text-sm font-bold">Jupiter {LINK[l.link]} your {G[l.planet]}</p>
                  {texts[l.key] ? <p className="text-sm text-white/75">{texts[l.key].simple}</p> : <p className="text-xs text-white/45">There's no explanation for this yet.</p>}
                </div>
              ))}
            </section>

            <section className="flex flex-col gap-2" aria-label="Planet links">
              <h2 className="text-sm font-bold flex items-center gap-2"><Link2 className="w-4 h-4 text-neon-blue" aria-hidden /> Planet links</h2>
              {data.nadi.combinations.map((c) => (
                <div key={`${c.a}-${c.b}`} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                  <p className="text-sm font-bold">{G[c.a]} and {G[c.b]}: {LINK[c.link]}{c.viaRetrograde ? ' (by retrograde)' : ''}</p>
                  {texts[c.key] ? <p className="text-sm text-white/75 mt-1">{texts[c.key].simple}</p> : <p className="text-xs text-white/45 mt-1">There's no explanation for this yet.</p>}
                </div>
              ))}
            </section>

            <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex flex-col gap-1" aria-label="What each planet stands for">
              <h2 className="text-sm font-bold text-white/70">What each planet stands for</h2>
              {data.nadi.karakas.map((k) => <p key={k.planet} className="text-xs text-white/60"><b className="text-white/80">{G[k.planet]}:</b> {texts[k.key]?.simple ?? k.stands}</p>)}
            </section>
            {data.timeAccuracy === 'unknown' && <p className="text-[11px] text-white/45">These links come from the signs, so an unknown birth time changes little, except for a fast Moon near a sign's edge.</p>}
          </>
        )}
      </div>
    </div>
  );
}
