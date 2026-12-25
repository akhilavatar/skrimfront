/**
 * Jyotish Mitra round 49 — one full Learn page: the short line as a summary,
 * an "at a glance" table built from the classical tables (each linked page
 * opens with a tap), two paragraphs in plain words, and a button to see it in
 * the reader's own chart or in today's Panchang.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { NakshatraStars } from '../components/jyotish/NakshatraStars';
import { ChevronLeft, BookOpen, Sparkles } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { chartPath, GROUP_TITLE, learnKeyParts, pickProfile } from '../components/jyotish/learnLinks';
import { getJyotishLang, getLearnGroups, getTexts, getTextsByPrefix, listProfiles, type ExplainText, type LearnGroup, type LearnTopic } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

/** English fact labels and words until the app words come in the reader's language. */
const EN: Record<string, string> = {
  'ui.learn.fact.sign': 'Sign', 'ui.learn.fact.lord': 'Lord', 'ui.learn.fact.years': 'Dasha years', 'ui.learn.fact.padas': 'Padas (Navamsa signs)',
  'ui.learn.fact.gana': 'Gana', 'ui.learn.fact.nature': 'Nature', 'ui.learn.fact.element': 'Element', 'ui.learn.fact.quality': 'Quality',
  'ui.learn.fact.exalted_here': 'Exalted here', 'ui.learn.fact.debilitated_here': 'Debilitated here', 'ui.learn.fact.nakshatras': 'Nakshatras',
  'ui.learn.fact.own': 'Own signs', 'ui.learn.fact.exalted': 'Exalted in', 'ui.learn.fact.debilitated': 'Debilitated in', 'ui.learn.fact.friends': 'Friends',
  'ui.learn.fact.neutral': 'Neutral', 'ui.learn.fact.enemies': 'Enemies', 'ui.learn.fact.day': 'Day', 'ui.learn.fact.aspects': 'Aspects (houses from it)',
  'ui.learn.fact.category': 'Kind of house', 'ui.learn.fact.natural_sign': 'Natural sign', 'ui.learn.fact.karaka': 'Significator', 'ui.learn.fact.group': 'Group',
  'ui.learn.fact.kind': 'Kind', 'ui.learn.fact.division': 'Size of each part',
  'ui.learn.gana.deva': 'Deva (divine)', 'ui.learn.gana.manushya': 'Manushya (human)', 'ui.learn.gana.rakshasa': 'Rakshasa (fierce)',
  'ui.learn.nature.dhruva': 'Fixed (Dhruva)', 'ui.learn.nature.chara': 'Movable (Chara)', 'ui.learn.nature.ugra': 'Fierce (Ugra)', 'ui.learn.nature.mishra': 'Mixed (Mishra)',
  'ui.learn.nature.kshipra': 'Swift (Kshipra)', 'ui.learn.nature.mridu': 'Soft (Mridu)', 'ui.learn.nature.tikshna': 'Sharp (Tikshna)',
  'ui.learn.element.fire': 'Fire', 'ui.learn.element.earth': 'Earth', 'ui.learn.element.air': 'Air', 'ui.learn.element.water': 'Water',
  'ui.learn.quality.movable': 'Movable', 'ui.learn.quality.fixed': 'Fixed', 'ui.learn.quality.dual': 'Dual',
  'ui.learn.house.kendra': 'Quadrant (Kendra)', 'ui.learn.house.trikona': 'Trine (Trikona)', 'ui.learn.house.dusthana': 'Hard house (Dusthana)', 'ui.learn.house.upachaya': 'Growth house (Upachaya)',
  'ui.learn.tithi.nanda': 'Nanda (joy)', 'ui.learn.tithi.bhadra': 'Bhadra (steady)', 'ui.learn.tithi.jaya': 'Jaya (victory)', 'ui.learn.tithi.rikta': 'Rikta (empty)', 'ui.learn.tithi.purna': 'Purna (full)',
  'ui.learn.tone.good': 'Favourable', 'ui.learn.tone.hard': 'Unfavourable', 'ui.learn.division.unequal': 'Five unequal parts',
};
export const learnWord = (ui: (k: string, en: string) => string, key: string) => ui(key, EN[key] ?? key);

export default function JyotishLearnPageScreen() {
  const navigate = useNavigate();
  const { group = '', id = '' } = useParams();
  const { t: ui, lang } = useJyotishUi();
  const [groups, setGroups] = useState<LearnGroup[]>([]);
  const [pages, setPages] = useState<Record<string, ExplainText>>({});
  const [summary, setSummary] = useState<ExplainText | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [going, setGoing] = useState(false);

  const topic: LearnTopic | null = useMemo(
    () => groups.find((g) => g.id === group)?.topics.find((t) => t.id === id) ?? null,
    [groups, group, id],
  );

  useEffect(() => {
    let live = true;
    setState('loading');
    const reading = lang || getJyotishLang();
    Promise.all([getLearnGroups(), getTextsByPrefix('learn.', reading)])
      .then(async ([g, p]) => {
        if (!live) return;
        setGroups(g);
        setPages(p);
        const t = g.find((x) => x.id === group)?.topics.find((x) => x.id === id);
        if (t?.summaryKey) {
          const s = await getTexts([t.summaryKey], reading).catch(() => ({} as Record<string, ExplainText>));
          if (live) setSummary(s[t.summaryKey] ?? null);
        } else setSummary(null);
        if (live) setState('ready');
      })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [group, id, lang, retry]);

  useEffect(() => { window.scrollTo?.(0, 0); }, [group, id]);

  const page = topic ? pages[topic.key] : undefined;

  async function seeInChart() {
    if (!topic?.chart || going) return;
    if (topic.chart === 'panchang') return navigate(chartPath('panchang', null));
    setGoing(true);
    try {
      const { profiles } = await listProfiles();
      navigate(chartPath(topic.chart, pickProfile(profiles)));
    } catch {
      navigate(chartPath(topic.chart, null));
    } finally {
      setGoing(false);
    }
  }

  const refTitle = (key: string) => pages[key]?.title || key.split('.').pop() || key;
  const openRef = (key: string) => {
    const parts = learnKeyParts(key);
    if (parts) navigate(`/jyotish/learn/${parts[0]}/${encodeURIComponent(parts[1])}`);
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(`/jyotish/learn?group=${encodeURIComponent(group)}`)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-white/50 flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-neon-blue" aria-hidden /> {ui(`ui.learn.group.${group}`, GROUP_TITLE[group] ?? group)}</p>
          <h1 className="text-lg font-bold truncate">{page?.title || id}</h1>
        </div>
      </header>

      <div className="p-4 flex flex-col gap-4 max-w-2xl w-full mx-auto">
        {state === 'loading' && <p className="text-sm text-white/50">Loading…</p>}
        {state === 'error' && <EmptyState title="Couldn't load this page" line="Check your internet and try again." actionLabel="Try again" onAction={() => setRetry((n) => n + 1)} />}
        {state === 'ready' && !topic && <EmptyState icon={BookOpen} title="Page not found" line="This Learn page doesn't exist." actionLabel="Back to Learn" onAction={() => navigate('/jyotish/learn')} />}
        {state === 'ready' && topic && (
          <>
            {summary?.simple && <p className="text-sm text-white/80 rounded-2xl bg-neon-blue/10 border border-neon-blue/20 px-4 py-3">{summary.simple}</p>}

            {topic.facts.length > 0 && (
              <section aria-label={ui('ui.learn.facts', 'At a glance')} className="rounded-2xl bg-white/[0.04] border border-white/10 overflow-hidden">
                <h2 className="px-4 pt-3 pb-1 text-xs font-bold tracking-wide uppercase text-white/50">{ui('ui.learn.facts', 'At a glance')}</h2>
                <dl className="divide-y divide-white/5">
                  {topic.facts.map((f) => (
                    <div key={f.label} className="px-4 py-2.5 flex gap-3 text-sm">
                      <dt className="w-36 shrink-0 text-white/55">{learnWord(ui, f.label)}</dt>
                      <dd className="flex-1 flex flex-wrap items-center gap-1.5">
                        {f.refs?.map((r) => (
                          <button key={r} type="button" onClick={() => openRef(r)} className="min-h-8 px-2.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold hover:bg-white/10">
                            {refTitle(r)}
                          </button>
                        ))}
                        {f.words?.map((w) => <span key={w} className="text-sm">{learnWord(ui, w)}</span>)}
                        {f.value && <span className="text-sm tabular-nums">{f.value}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* 3D round J8: the Nakshatra's main star in the sky (3D-capable phones only) */}
            {group === 'nakshatra' && Number(id) >= 1 && Number(id) <= 27 && (
              <NakshatraStars nakshatra={Number(id)} ui={ui} onOpen={(n) => navigate(`/jyotish/learn/nakshatra/${n}`)} />
            )}
            {page ? (
              <article className="flex flex-col gap-3 text-[15px] leading-relaxed">
                <p>{page.simple}</p>
                {page.detail && <p className="text-white/75">{page.detail}</p>}
              </article>
            ) : (
              <p className="text-sm text-white/50">This page isn't ready in your language yet.</p>
            )}

            {topic.chart && (
              <button type="button" onClick={seeInChart} disabled={going} className="self-start min-h-11 px-5 rounded-full bg-neon-blue/20 border border-neon-blue/50 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60">
                <Sparkles className="w-4 h-4" aria-hidden />
                {topic.chart === 'panchang' ? ui('ui.learn.see_panchang', "See today's Panchang") : ui('ui.learn.see_chart', 'See it in your chart')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
