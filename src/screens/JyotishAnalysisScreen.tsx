/**
 * Jyotish Mitra round 4 — the deeper look at one Kundli:
 * divisional charts (D1 to D60), houses (Bhava), planet strength (Shadbala)
 * and Ashtakavarga points. Every heading and item opens its explanation.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, HelpCircle } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { KundliChart } from '../components/jyotish/KundliChart';
import { ExplainSheet, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import {
  DIGNITY_LABEL, getProfileAnalysis, getProfileChart, GRAHA_SHORT, RASHI_NAMES, VARGA_LABEL, VARGA_LIST, vargaAsChart,
  type BirthChart, type ChartAnalysisR5, type GrahaId, type Planet7, type Varga, formatDegrees,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { Scene3D, can3D } from '../components/jyotish/Scene3D';
import type { VargaStackData } from '../lib/jyotish3d/vargaStack';

// 3D round J6: divisional charts as a 3D stack (3D-capable phones only).
const loadStack = () => import('../lib/jyotish3d/vargaStack');
const STACK: Varga[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D10'];

type Tab = 'vargas' | 'houses' | 'strength' | 'points' | 'yogas' | 'kp';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'vargas', label: 'Charts' },
  { id: 'houses', label: 'Houses' },
  { id: 'strength', label: 'Strength' },
  { id: 'points', label: 'Points' },
  { id: 'yogas', label: 'Yogas' },
  { id: 'kp', label: 'KP' },
];
const NAME: Record<GrahaId, string> = { sun: 'Surya', moon: 'Chandra', mars: 'Mangal', mercury: 'Budh', jupiter: 'Guru', venus: 'Shukra', saturn: 'Shani', rahu: 'Rahu', ketu: 'Ketu' };
function chartStyle(): 'north' | 'south' {
  try { return localStorage.getItem('skrim_jyotish_chart_style') === 'south' ? 'south' : 'north'; } catch { return 'north'; }
}
const P7: Planet7[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];

export default function JyotishAnalysisScreen() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [chart, setChart] = useState<BirthChart | null>(null);
  const [analysis, setAnalysis] = useState<ChartAnalysisR5 | null>(null);
  const [name, setName] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [tab, setTab] = useState<Tab>('vargas');
  const [varga, setVarga] = useState<Varga>('D9');
  const [able3d] = useState(can3D);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    Promise.all([getProfileChart(id), getProfileAnalysis(id) as Promise<ChartAnalysisR5>])
      .then(([c, a]) => { if (!live) return; setChart(c.chart); setName(c.profile.name); setAnalysis(a); setState('ready'); })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [id, retry]);

  const vChart = useMemo(() => {
    if (!chart || !analysis) return null;
    const v = analysis.vargas.find((x) => x.varga === varga);
    return v ? vargaAsChart(chart, v) : null;
  }, [chart, analysis, varga]);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}`)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold truncate">{name ? `${name} · ${ui('ui.screen.analysis', 'Charts and strength')}` : ui('ui.screen.analysis', 'Charts and strength')}</h1>
        </div>
        <div className="flex gap-1 mt-2 overflow-x-auto no-scrollbar" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`min-h-11 px-4 rounded-full text-xs font-bold whitespace-nowrap ${tab === t.id ? 'bg-white/15' : 'text-white/60'}`}>{t.label}</button>
          ))}
        </div>
      </header>

      <div className="p-4 flex flex-col gap-3">
        {state === 'loading' && <p className="text-sm text-white/50">Working it out…</p>}
        {state === 'error' && <EmptyState title="Couldn't load this" line="Check your internet and try again." actionLabel="Try again" onAction={() => setRetry((n) => n + 1)} />}

        {state === 'ready' && analysis && chart && tab === 'vargas' && vChart && (
          <>
            {able3d && (() => {
              const shown = STACK.includes(varga) ? STACK : [...STACK, varga];
              const d1Lagna = analysis.vargas.find((x) => x.varga === 'D1')?.lagnaSign ?? null;
              const stack: VargaStackData = {
                key: `${id}:${shown.join(',')}`,
                layers: shown.map((v) => {
                  const vc = analysis.vargas.find((x) => x.varga === v)!;
                  return { varga: v, label: v, lagnaSign: vc?.lagnaSign ?? null, signs: vc ? (vc.signs as Record<string, number>) : {} };
                }).filter((l) => Object.keys(l.signs).length > 0),
                selected: varga,
                refLon: d1Lagna ? (d1Lagna - 1) * 30 : 0,
                shorts: GRAHA_SHORT as Record<string, string>,
                rashiNames: RASHI_NAMES,
              };
              return (
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-bold">{ui('ui.3d.varga_title', 'Divisional charts in 3D')}</p>
                  <Scene3D
                    load={loadStack}
                    data={stack}
                    height={360}
                    t={ui}
                    onPick={(pid) => { const v = pid.split(':')[1] as Varga; if (v && VARGA_LIST.includes(v)) setVarga(v); }}
                    items={shown.map((v) => ({ id: `varga:${v}`, label: VARGA_LABEL[v], active: v === varga }))}
                    itemsLabel={ui('ui.3d.varga_title', 'Divisional charts in 3D')}
                    label={`${ui('ui.3d.varga_title', 'Divisional charts in 3D')}: ${shown.join(', ')}`}
                    fallback={null}
                  />
                  <p className="text-[11px] text-white/50">{ui('ui.3d.varga_hint', 'Tap a layer or a button to bring that chart to the front.')}</p>
                </div>
              );
            })()}
            <div className="flex items-center gap-2">
              <select value={varga} onChange={(e) => setVarga(e.target.value as Varga)} aria-label="Divisional chart" className="flex-1 min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white">
                {VARGA_LIST.map((v) => <option key={v} value={v} className="bg-[#12121c]">{VARGA_LABEL[v]}</option>)}
              </select>
              <button type="button" onClick={() => setExplain({ key: `chart.${varga}`, label: VARGA_LABEL[varga] })} className="min-h-11 px-3 text-xs font-bold text-neon-blue inline-flex items-center gap-1"><HelpCircle className="w-4 h-4" aria-hidden /> What is it?</button>
            </div>
            {analysis.basis === 'moon' && <p className="text-xs text-amber-200">Birth time unknown: these are counted from the Moon, and the finer charts (D9 and above) can't be trusted without the time.</p>}
            <KundliChart chart={vChart} style={chartStyle()} onHouse={(house) => setExplain({ key: `house.${house}`, label: `House ${house}` })} />
          </>
        )}

        {state === 'ready' && analysis && tab === 'houses' && (
          <div className="flex flex-col gap-2">
            {analysis.bhavas.map((b) => (
              <button key={b.house} type="button" onClick={() => setExplain({ key: `house.${b.house}`, label: `House ${b.house}` })} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5 min-h-11 hover:bg-white/[0.08]">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">House {b.house} · {RASHI_NAMES[b.sign - 1]}</span>
                  <span className="text-[11px] text-white/50">{b.sarvaPoints} points</span>
                </span>
                <span className="block text-xs text-white/60 mt-0.5">
                  Lord {NAME[b.lord]} sits in house {b.lordHouse} ({DIGNITY_LABEL[b.lordDignity].toLowerCase()})
                  {b.occupants.length > 0 && ` · in it: ${b.occupants.map((g) => NAME[g]).join(', ')}`}
                  {b.aspectedBy.length > 0 && ` · looked at by ${b.aspectedBy.map((g) => NAME[g]).join(', ')}`}
                </span>
              </button>
            ))}
          </div>
        )}

        {state === 'ready' && analysis && tab === 'strength' && (
          analysis.shadbala ? (
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => setExplain({ key: 'glossary.shadbala', label: 'Shadbala' })} className="self-start min-h-11 text-xs font-bold text-neon-blue inline-flex items-center gap-1"><HelpCircle className="w-4 h-4" aria-hidden /> What is planet strength?</button>
              {analysis.shadbala.rows.map((r) => {
                const strong = r.ratio >= 1;
                return (
                  <button key={r.planet} type="button" onClick={() => setExplain({ key: strong ? 'strength.strong' : 'strength.weak', label: `${NAME[r.planet]}: ${strong ? 'strong' : 'needs support'}` })} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5 min-h-11">
                    <span className="flex items-center justify-between text-sm"><span className="font-bold">{NAME[r.planet]}</span><span className={strong ? 'text-emerald-300' : 'text-amber-200'}>{r.rupas.toFixed(2)} of {r.requiredRupas} needed</span></span>
                    <span className="mt-2 block h-2 rounded-full bg-white/10 overflow-hidden" aria-hidden>
                      <span className={`block h-full ${strong ? 'bg-emerald-400/80' : 'bg-amber-400/80'}`} style={{ width: `${Math.min(100, (r.ratio / 1.6) * 100)}%` }} />
                    </span>
                    <span className="block text-[11px] text-white/45 mt-1">Place {r.sthana.total} · Direction {r.dig} · Time {r.kala.total} · Motion {r.cheshta} · Natural {r.naisargika} · Aspects {r.drik}</span>
                  </button>
                );
              })}
              <p className="text-[11px] text-white/40">First version: planetary war isn't counted yet. The astrologer is checking these numbers.</p>
            </div>
          ) : (
            <EmptyState title="Needs the birth time" line="Planet strength depends on the exact time of birth." />
          )
        )}

        {state === 'ready' && analysis && tab === 'points' && (
          <div className="flex flex-col gap-3">
            <button type="button" onClick={() => setExplain({ key: 'glossary.ashtakavarga', label: 'Ashtakavarga' })} className="self-start min-h-11 text-xs font-bold text-neon-blue inline-flex items-center gap-1"><HelpCircle className="w-4 h-4" aria-hidden /> What are these points?</button>
            <div className="overflow-x-auto">
              <table className="text-xs w-full border-collapse">
                <thead>
                  <tr className="text-white/50">
                    <th className="text-left font-bold py-1 pr-2">Sign</th>
                    {P7.map((p) => <th key={p} className="font-bold px-1">{NAME[p].slice(0, 3)}</th>)}
                    <th className="font-bold px-1 text-neon-blue">All</th>
                  </tr>
                </thead>
                <tbody>
                  {RASHI_NAMES.map((r, i) => (
                    <tr key={r} className="border-t border-white/5">
                      <td className="py-1.5 pr-2 font-bold">{r}</td>
                      {P7.map((p) => <td key={p} className="text-center px-1">{analysis.ashtakavarga.bhinna[p][i]}</td>)}
                      <td className={`text-center px-1 font-bold ${analysis.ashtakavarga.sarva[i] >= 28 ? 'text-emerald-300' : 'text-amber-200'}`}>{analysis.ashtakavarga.sarva[i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-white/40">Signs with 28 or more points in all are usually counted as helpful for that area of life.</p>
          </div>
        )}

        {state === 'ready' && analysis && tab === 'yogas' && (
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setExplain({ key: 'glossary.yoga', label: 'What is a Yoga?' })} className="self-start min-h-11 text-xs font-bold text-neon-blue inline-flex items-center gap-1"><HelpCircle className="w-4 h-4" aria-hidden /> What is a Yoga?</button>
            {analysis.yogas.length === 0 && <EmptyState title="No listed Yogas found" line="None of the Yogas Jyotish Mitra checks are in this chart. That's common and not a bad sign." />}
            {analysis.yogas.map((y, i) => (
              <button key={`${y.id}-${i}`} type="button" onClick={() => setExplain({ key: `yoga.${y.id}`, label: y.name })} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5 min-h-11 hover:bg-white/[0.08]">
                <span className="block text-sm font-bold">{y.name}</span>
                <span className="block text-xs text-white/60">{y.because}</span>
              </button>
            ))}
            {analysis.basis === 'moon' && <p className="text-[11px] text-amber-200">Birth time unknown: houses are counted from the Moon, so some Yogas may differ.</p>}
          </div>
        )}

        {state === 'ready' && analysis && tab === 'kp' && (
          analysis.kp ? (
            <div className="flex flex-col gap-3">
              <button type="button" onClick={() => setExplain({ key: 'glossary.kp', label: 'KP system' })} className="self-start min-h-11 text-xs font-bold text-neon-blue inline-flex items-center gap-1"><HelpCircle className="w-4 h-4" aria-hidden /> What is KP?</button>
              <div className="overflow-x-auto">
                <table className="text-xs w-full border-collapse">
                  <thead><tr className="text-white/50"><th className="text-left py-1">Cusp</th><th className="text-left">Degree</th><th>Sign</th><th>Star</th><th>Sub</th></tr></thead>
                  <tbody>
                    {analysis.kp.cusps.map((c) => (
                      <tr key={c.house} className="border-t border-white/5">
                        <td className="py-1.5 font-bold">{c.house}</td>
                        <td>{RASHI_NAMES[Math.floor(c.longitude / 30)]} {formatDegrees(c.longitude % 30)}</td>
                        <td className="text-center">{NAME[c.signLord]}</td><td className="text-center">{NAME[c.starLord]}</td><td className="text-center">{NAME[c.subLord]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="overflow-x-auto">
                <table className="text-xs w-full border-collapse">
                  <thead><tr className="text-white/50"><th className="text-left py-1">Planet</th><th>House</th><th>Sign</th><th>Star</th><th>Sub</th></tr></thead>
                  <tbody>
                    {analysis.kp.planets.map((p) => (
                      <tr key={p.id} className="border-t border-white/5">
                        <td className="py-1.5 font-bold">{NAME[p.id]}</td><td className="text-center">{p.house}</td>
                        <td className="text-center">{NAME[p.signLord]}</td><td className="text-center">{NAME[p.starLord]}</td><td className="text-center">{NAME[p.subLord]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" onClick={() => setExplain({ key: 'kp.significator', label: 'Significators' })} className="self-start min-h-11 text-xs font-bold text-neon-blue">House significators</button>
              {analysis.kp.significators.map((s) => (
                <p key={s.house} className="text-[11px] text-white/60"><span className="font-bold text-white/80">House {s.house}:</span> {s.levels.map((l) => (l.length ? l.map((g) => NAME[g]).join(', ') : '—')).join(' · ')}</p>
              ))}
              <p className="text-[11px] text-white/40">
                {analysis.kp.houseSystem === 'placidus' ? 'Placidus cusps' : 'Equal houses (too far north or south for Placidus)'} with the {analysis.kp.ayanamsha === 'krishnamurti' ? 'Krishnamurti (KP)' : 'Lahiri'} ayanamsha{analysis.kp.ayanamshaDeg ? ` ${analysis.kp.ayanamshaDeg.toFixed(4)}°` : ''}.
              </p>
            </div>
          ) : (
            <EmptyState title="Needs the birth time" line="KP cusps depend on the exact time of birth." />
          )
        )}
      </div>
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}
