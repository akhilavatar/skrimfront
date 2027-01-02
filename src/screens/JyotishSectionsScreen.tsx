/**
 * Jyotish Mitra round 25 — the report sections, one tap each:
 * Ghata Chakra, Avakahada, Jaimini Karakas, Arudhas (with their chart),
 * Upagrahas (with their chart), Avasthas, Bhava Spashta and Bhava Chalit,
 * Ishta and Kashta Phala, Bhava Bala, Dasha support indices, Sookshma and
 * Prana Dasha, friendship tables (natural, Tatkalika, five-fold), aspect
 * tables, and the Shodasha Varga table with Vimshopaka strength.
 * Round 26: a last section lists the rules used where the books differ.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatDegrees,
  formatDay,
  getReportSections,
  getRules,
  getTexts,
  GRAHA_SHORT,
  NAKSHATRA_NAMES,
  RASHI_NAMES,
  type ExplainText,
  type GrahaId,
  type ReportSections,
  type RuleInfo,
  type TimeAccuracy,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const REL: Record<string, string> = { great_friend: 'Great friend', friend: 'Friend', neutral: 'Neutral', enemy: 'Enemy', great_enemy: 'Great enemy' };
const REL_SHORT: Record<string, string> = { great_friend: 'GF', friend: 'F', neutral: 'N', enemy: 'E', great_enemy: 'GE' };
const signLon = (lon: number) => `${RASHI_NAMES[Math.floor(lon / 30)]} ${formatDegrees(lon % 30)}`;

/** South Indian grid: signs fixed, labels in each box. */
const SOUTH_LAYOUT: Array<number | null> = [12, 1, 2, 3, 11, null, null, 4, 10, null, null, 5, 9, 8, 7, 6];
function SignGrid({ labels, title }: { labels: Record<number, string[]>; title: string }) {
  return (
    <div className="grid grid-cols-4 gap-0.5 rounded-xl overflow-hidden border border-white/15 bg-white/10" role="table" aria-label={title}>
      {SOUTH_LAYOUT.map((s, i) => (
        s === null ? <div key={i} className="bg-skrim-bg aspect-square" aria-hidden /> : (
          <div key={i} className="bg-skrim-bg aspect-square p-1 flex flex-col" role="cell">
            <span className="text-[9px] text-white/40">{RASHI_NAMES[s - 1].slice(0, 3)}</span>
            <span className="text-[10px] leading-tight font-bold text-white/85 break-words">{(labels[s] ?? []).join(' ')}</span>
          </div>
        )
      ))}
    </div>
  );
}

function Section({ id, title, open, onToggle, children }: { id: string; title: string; open: boolean; onToggle: (id: string) => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10">
      <button type="button" aria-expanded={open} onClick={() => onToggle(id)} className="w-full min-h-11 px-3 py-2 text-left flex items-center gap-2">
        <span className="flex-1 text-sm font-bold">{title}</span>
        <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && <div className="px-3 pb-3 flex flex-col gap-2 overflow-x-auto">{children}</div>}
    </section>
  );
}

const th = 'text-left text-[10px] uppercase tracking-wider text-white/45 font-normal px-1.5 py-1';
const td = 'px-1.5 py-1 text-xs whitespace-nowrap';

export default function JyotishSectionsScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ timeAccuracy: TimeAccuracy; sections: ReportSections } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [rules, setRules] = useState<RuleInfo[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState<string | null>('ghata');

  useEffect(() => {
    let live = true;
    setState('loading');
    getReportSections(id)
      .then(async (d) => {
        const keys = ['section.ghata', 'section.avakahada', 'section.karakas', 'section.arudhas', 'section.upagrahas', 'section.avasthas', 'section.bhava_spashta', 'section.ishta_kashta', 'section.bhava_bala', 'section.dasha_support', 'section.sookshma_prana', 'section.friendships', 'section.aspects', 'section.shodasha'];
        const t = await getTexts(keys).catch(() => ({}));
        const r = await getRules().then((x) => x.rules).catch(() => [] as RuleInfo[]);
        if (!live) return;
        setData(d);
        setTexts(t);
        setRules(r);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, reload]);

  const toggle = (s: string) => setOpen((o) => (o === s ? null : s));
  const about = (k: string) => (texts[k] ? <p className="text-xs text-white/60">{texts[k].simple}</p> : null);
  const s = data?.sections;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.sections', 'More tables')}</h1>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-2">
        {state === 'loading' && <p className="text-sm text-white/50">Working it out…</p>}
        {state === 'error' && <EmptyState title="Couldn't work this out" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && s && data && (
          <>
            {data.timeAccuracy !== 'exact' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so tables that use the Lagna or the time of day may differ.</p>}

            <Section id="ghata" title="Ghata Chakra" open={open === 'ghata'} onToggle={toggle}>
              {about('section.ghata')}
              <table><tbody>
                <tr><td className={th}>Month</td><td className={td}>{s.ghata.month}</td></tr>
                <tr><td className={th}>Tithi</td><td className={td}>{s.ghata.tithis.join(', ')}</td></tr>
                <tr><td className={th}>Weekday</td><td className={td}>{s.ghata.weekday}</td></tr>
                <tr><td className={th}>Nakshatra</td><td className={td}>{NAKSHATRA_NAMES[s.ghata.nakshatra - 1]}</td></tr>
                <tr><td className={th}>Sign</td><td className={td}>{RASHI_NAMES[s.ghata.sign - 1]}</td></tr>
              </tbody></table>
              <p className="text-[11px] text-white/45">Usually avoided for new beginnings, important work and long journeys.</p>
            </Section>

            <Section id="avakahada" title="Avakahada Chakra" open={open === 'avakahada'} onToggle={toggle}>
              {about('section.avakahada')}
              <table><tbody>
                {[
                  ['Nakshatra', `${NAKSHATRA_NAMES[s.avakahada.nakshatra - 1]}, pada ${s.avakahada.pada}`],
                  ['Sign', `${RASHI_NAMES[s.avakahada.rashi - 1]} (lord ${G[s.avakahada.rashiLord]})`],
                  ['Nakshatra lord', G[s.avakahada.nakshatraLord]],
                  ['Varna', s.avakahada.varna], ['Vashya', s.avakahada.vashya], ['Yoni', s.avakahada.yoni],
                  ['Gana', s.avakahada.gana], ['Nadi', s.avakahada.nadi], ['Element', s.avakahada.element], ['Paya', s.avakahada.paya ?? '—'],
                ].map(([k, v]) => <tr key={k}><td className={th}>{k}</td><td className={`${td} capitalize`}>{v}</td></tr>)}
              </tbody></table>
            </Section>

            <Section id="karakas" title="Jaimini Karakas" open={open === 'karakas'} onToggle={toggle}>
              {about('section.karakas')}
              <table><thead><tr><th className={th}>Planet</th><th className={th}>Chara Karaka</th><th className={th}>Sthira Karaka</th></tr></thead><tbody>
                {s.karakas.chara.map((k) => (
                  <tr key={k.planet}><td className={td}>{G[k.planet]}</td><td className={td}>{k.karaka}</td><td className={td}>{s.karakas.sthira.find((x) => x.planet === k.planet)?.karaka ?? '—'}</td></tr>
                ))}
              </tbody></table>
            </Section>

            <Section id="arudhas" title="Arudhas and Upapada" open={open === 'arudhas'} onToggle={toggle}>
              {about('section.arudhas')}
              {!s.arudhas ? <p className="text-xs text-white/50">Needs a known birth time.</p> : (
                <>
                  <SignGrid title="Arudha chart" labels={s.arudhas.reduce<Record<number, string[]>>((m, a) => { (m[a.sign] ||= []).push(a.house === 1 ? 'AL' : a.house === 12 ? 'UL' : `A${a.house}`); return m; }, {})} />
                  <table><tbody>
                    {s.arudhas.map((a) => <tr key={a.house}><td className={th}>{a.name}</td><td className={td}>{RASHI_NAMES[a.sign - 1]} · house {a.houseFromLagna}</td></tr>)}
                  </tbody></table>
                </>
              )}
            </Section>

            <Section id="upagrahas" title="Upagrahas" open={open === 'upagrahas'} onToggle={toggle}>
              {about('section.upagrahas')}
              <SignGrid title="Upagraha chart" labels={s.upagrahas.reduce<Record<number, string[]>>((m, u) => { (m[u.rashi] ||= []).push(u.name.slice(0, 3)); return m; }, {})} />
              <table><tbody>
                {s.upagrahas.map((u) => <tr key={u.id}><td className={th}>{u.name}</td><td className={td}>{signLon(u.longitude)}</td></tr>)}
              </tbody></table>
            </Section>

            <Section id="avasthas" title="Avasthas" open={open === 'avasthas'} onToggle={toggle}>
              {about('section.avasthas')}
              <table><thead><tr><th className={th}>Planet</th><th className={th}>Age</th><th className={th}>Awake</th><th className={th}>Mood</th><th className={th}>Sign</th></tr></thead><tbody>
                {s.avasthas.map((a) => (
                  <tr key={a.planet}><td className={td}>{G[a.planet]}</td><td className={td}>{a.baladi}</td><td className={td}>{a.jagradadi ?? '—'}</td><td className={td}>{a.deeptadi ?? '—'}</td><td className={td}>{a.signNature}, {a.signGender}, {a.element}</td></tr>
                ))}
              </tbody></table>
            </Section>

            <Section id="bhava" title="Bhava Spashta and Bhava Chalit" open={open === 'bhava'} onToggle={toggle}>
              {about('section.bhava_spashta')}
              {!s.bhavaSpashta ? <p className="text-xs text-white/50">Needs a known birth time.</p> : (
                <>
                  <table><thead><tr><th className={th}>House</th><th className={th}>Cusp (madhya)</th><th className={th}>Starts (sandhi)</th></tr></thead><tbody>
                    {s.bhavaSpashta.houses.map((h) => <tr key={h.house}><td className={td}>{h.house}</td><td className={td}>{signLon(h.madhya)}</td><td className={td}>{signLon(h.sandhiStart)}</td></tr>)}
                  </tbody></table>
                  <p className="text-[11px] uppercase tracking-wider text-white/45 mt-1">Bhava Chalit: planets by house</p>
                  <div className="grid grid-cols-4 gap-1">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                      <div key={h} className="rounded-lg bg-white/[0.04] p-1.5 text-[11px]"><b>{h}</b> {s.bhavaSpashta!.chalit.filter((c) => c.house === h).map((c) => GRAHA_SHORT[c.planet]).join(' ')}</div>
                    ))}
                  </div>
                  <p className="text-xs text-white/70">
                    {s.bhavaSpashta.chalit.filter((c) => c.house !== c.signHouse).map((c) => `${G[c.planet]} moves from house ${c.signHouse} to ${c.house}`).join('; ') || 'Every planet stays in the same house in the Bhava Chalit.'}
                  </p>
                </>
              )}
            </Section>

            <Section id="ishta" title="Ishta and Kashta Phala" open={open === 'ishta'} onToggle={toggle}>
              {about('section.ishta_kashta')}
              {!s.ishtaKashta ? <p className="text-xs text-white/50">Needs a known birth time.</p> : (
                <table><thead><tr><th className={th}>Planet</th><th className={th}>Ishta</th><th className={th}>Kashta</th></tr></thead><tbody>
                  {s.ishtaKashta.map((r) => <tr key={r.planet}><td className={td}>{G[r.planet]}</td><td className={`${td} ${r.ishta >= r.kashta ? 'text-emerald-300' : ''}`}>{r.ishta}</td><td className={`${td} ${r.kashta > r.ishta ? 'text-rose-300' : ''}`}>{r.kashta}</td></tr>)}
                </tbody></table>
              )}
            </Section>

            <Section id="bhavabala" title="Bhava Bala (house strength)" open={open === 'bhavabala'} onToggle={toggle}>
              {about('section.bhava_bala')}
              {!s.bhavaBala ? <p className="text-xs text-white/50">Needs a known birth time.</p> : (
                <table><thead><tr><th className={th}>House</th><th className={th}>Lord</th><th className={th}>Rupas</th></tr></thead><tbody>
                  {s.bhavaBala.map((b) => <tr key={b.house}><td className={td}>{b.house} · {RASHI_NAMES[b.sign - 1]}</td><td className={td}>{G[b.lord]}</td><td className={td}>{b.rupas}</td></tr>)}
                </tbody></table>
              )}
            </Section>

            <Section id="support" title="Dasha support indices" open={open === 'support'} onToggle={toggle}>
              {about('section.dasha_support')}
              <table><thead><tr><th className={th}>Planet</th>{s.dashaSupport.areas.map((a) => <th key={a.id} className={th}>{a.label}</th>)}</tr></thead><tbody>
                {s.dashaSupport.rows.map((r) => (
                  <tr key={r.planet}><td className={td}>{G[r.planet]}</td>{s.dashaSupport.areas.map((a) => <td key={a.id} className={`${td} ${r.scores[a.id] >= 30 ? 'text-emerald-300' : r.scores[a.id] < 0 ? 'text-rose-300' : ''}`}>{r.scores[a.id]}</td>)}</tr>
                ))}
                <tr><td className={`${td} text-white/50`}>Average</td>{s.dashaSupport.areas.map((a) => <td key={a.id} className={`${td} text-white/50`}>{s.dashaSupport.average[a.id]}</td>)}</tr>
              </tbody></table>
              <p className="text-[11px] text-white/45">From -100 to +100, from where each planet sits and what it means. Not percentages, and not Shadbala.</p>
            </Section>

            <Section id="sookshma" title="Sookshma and Prana Dasha" open={open === 'sookshma'} onToggle={toggle}>
              {about('section.sookshma_prana')}
              {!s.sookshmaPrana ? <p className="text-xs text-white/50">Not available.</p> : (
                <>
                  <p className="text-xs text-white/70">Now: {G[s.sookshmaPrana.mahadasha]} / {G[s.sookshmaPrana.antardasha]} / {G[s.sookshmaPrana.pratyantar.lord]} / {G[s.sookshmaPrana.currentSookshma.lord]}</p>
                  <p className="text-[11px] uppercase tracking-wider text-white/45 mt-1">Sookshma in this Pratyantar</p>
                  {s.sookshmaPrana.sookshmas.map((p) => <p key={p.start} className="text-xs">{G[p.lord]}: {formatDay(p.start)} to {formatDay(p.end)}</p>)}
                  <p className="text-[11px] uppercase tracking-wider text-white/45 mt-1">Prana in this Sookshma</p>
                  {s.sookshmaPrana.pranas.map((p) => <p key={p.start} className="text-xs">{G[p.lord]}: {new Date(p.start).toLocaleString()} to {new Date(p.end).toLocaleString()}</p>)}
                </>
              )}
            </Section>

            <Section id="friends" title="Planetary friendships" open={open === 'friends'} onToggle={toggle}>
              {about('section.friendships')}
              {(['natural', 'temporal', 'compound'] as const).map((kind) => (
                <div key={kind}>
                  <p className="text-[11px] uppercase tracking-wider text-white/45 mt-1">{kind === 'natural' ? 'Natural' : kind === 'temporal' ? 'Tatkalika (temporal)' : 'Five-fold (Panchadha)'}</p>
                  <table><thead><tr><th className={th} />{s.friendships[kind].map((r) => <th key={r.planet} className={th}>{GRAHA_SHORT[r.planet]}</th>)}</tr></thead><tbody>
                    {s.friendships[kind].map((r) => (
                      <tr key={r.planet}><td className={td}>{GRAHA_SHORT[r.planet]}</td>
                        {s.friendships[kind].map((c) => {
                          const rel = r.with.find((w) => w.planet === c.planet)?.rel;
                          return <td key={c.planet} className={td} title={rel ? REL[rel] : ''}>{rel ? REL_SHORT[rel] : '—'}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody></table>
                </div>
              ))}
              <p className="text-[11px] text-white/45">GF great friend · F friend · N neutral · E enemy · GE great enemy. Read across: how the row planet sees the column planet.</p>
            </Section>

            <Section id="aspects" title="Aspect tables" open={open === 'aspects'} onToggle={toggle}>
              {about('section.aspects')}
              <table><thead><tr><th className={th}>Planet</th><th className={th}>Houses</th><th className={th}>Planets</th></tr></thead><tbody>
                {s.aspects.map((a) => <tr key={a.planet}><td className={td}>{G[a.planet]}</td><td className={td}>{a.houses.join(', ') || '—'}</td><td className={td}>{a.planets.map((p: GrahaId) => G[p]).join(', ') || '—'}</td></tr>)}
              </tbody></table>
            </Section>

            <Section id="shodasha" title="Shodasha Varga and Vimshopaka" open={open === 'shodasha'} onToggle={toggle}>
              {about('section.shodasha')}
              <table><thead><tr><th className={th}>Varga</th><th className={th}>Lg</th>{(['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as GrahaId[]).map((g) => <th key={g} className={th}>{GRAHA_SHORT[g]}</th>)}</tr></thead><tbody>
                {s.shodasha.table.map((r) => (
                  <tr key={r.varga}><td className={td}>{r.varga}</td><td className={td}>{r.lagna ? RASHI_NAMES[r.lagna - 1].slice(0, 3) : '—'}</td>
                    {(['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as GrahaId[]).map((g) => <td key={g} className={td}>{RASHI_NAMES[r.signs[g] - 1].slice(0, 3)}</td>)}
                  </tr>
                ))}
              </tbody></table>
              <p className="text-[11px] uppercase tracking-wider text-white/45 mt-1">Vimshopaka strength (out of 20)</p>
              <p className="text-xs">{s.shodasha.vimshopaka.map((v) => `${G[v.planet]} ${v.points}`).join(' · ')}</p>
            </Section>

            {rules.length > 0 && (
              <Section id="rules" title="Rules we follow" open={open === 'rules'} onToggle={toggle}>
                <p className="text-xs text-white/60">Where the classical books disagree, these are the rules used in your report.</p>
                {rules.map((r) => (
                  <div key={r.id} className="flex flex-col gap-0.5 border-t border-white/5 pt-2">
                    <p className="text-xs font-bold text-white/85">{r.label}</p>
                    <p className="text-xs text-white/70">{r.choices.find((c) => c.value === r.inUse)?.label ?? r.inUse}</p>
                  </div>
                ))}
              </Section>
            )}

            <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4 mt-2">{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
