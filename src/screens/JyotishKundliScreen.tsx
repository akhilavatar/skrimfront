/**
 * Jyotish Mitra round 3 — one person's Kundli.
 * Lagna, Moon sign, Nakshatra, the chart (North or South Indian), and a
 * table of the nine planets. Everything is tappable: each tap opens the
 * astrologer's plain explanation (ExplainSheet).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, HelpCircle, Info } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { KundliChart, type ChartStyle } from '../components/jyotish/KundliChart';
import { NamingCard } from '../components/jyotish/NamingCard';
import { ExplainSheet, isExpertMode, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { formatDegrees, getProfileChart, GRAHA_SHORT, NAKSHATRA_NAMES, RASHI_NAMES, type BirthChart, type BirthProfile } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { Scene3D, can3D } from '../components/jyotish/Scene3D';
import type { WheelData } from '../lib/jyotish3d/wheel';
import type { BoardData } from '../lib/jyotish3d/board';
import { BirthSky } from '../components/jyotish/BirthSky';

// 3D round J2: the 3D zodiac wheel, downloaded only when it is opened.
const loadWheel = () => import('../lib/jyotish3d/wheel');
// 3D round J3: the Kundli as a raised board (the 2D chart stays the fallback).
const loadBoard = () => import('../lib/jyotish3d/board');
const VIEW_KEY = 'skrim_jyotish_kundli_view';
type KundliView = 'chart' | 'wheel';
function savedView(): KundliView {
  try { return localStorage.getItem(VIEW_KEY) === 'wheel' ? 'wheel' : 'chart'; } catch { return 'chart'; }
}

const STYLE_KEY = 'skrim_jyotish_chart_style';

function savedStyle(): ChartStyle {
  try { return localStorage.getItem(STYLE_KEY) === 'south' ? 'south' : 'north'; } catch { return 'north'; }
}

export default function JyotishKundliScreen() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ profile: BirthProfile; chart: BirthChart } | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'missing'>('loading');
  const [style, setStyle] = useState<ChartStyle>(savedStyle());
  const [node, setNode] = useState<'mean' | 'true'>('mean');
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState<KundliView>(savedView);
  const [threeD] = useState(can3D);
  const expert = isExpertMode();
  const chooseView = (v: KundliView) => {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage blocked */ }
  };

  const wheelData = useMemo<WheelData | null>(() => {
    if (!data) return null;
    const c = data.chart;
    const moon = c.grahas.find((g) => g.id === 'moon')!;
    const lagnaLon = c.lagna ? c.lagna.longitude : null;
    return {
      key: `${data.profile.id}:${node}:${c.birth.utc}`,
      refLon: lagnaLon ?? (moon.rashi - 1) * 30,
      lagnaLon,
      firstHouseRashi: c.houses[0].rashi,
      rashiNames: RASHI_NAMES,
      nakshatraNames: NAKSHATRA_NAMES,
      grahas: c.grahas.map((g) => ({ id: g.id, short: GRAHA_SHORT[g.id], lon: g.longitude, retro: g.retrograde && g.id !== 'rahu' && g.id !== 'ketu', combust: g.combust })),
      lagnaWord: ui('ui.3d.lagna', 'Lagna'),
      houseWord: ui('ui.3d.house_short', 'H'),
    };
  }, [data, node, ui]);

  const boardData = useMemo<BoardData | null>(() => {
    if (!data) return null;
    const c = data.chart;
    return {
      key: `${data.profile.id}:${node}:${c.birth.utc}:${style}`,
      style,
      houses: c.houses.map((h) => ({
        house: h.house,
        rashi: h.rashi,
        grahas: h.grahas.map((id) => {
          const g = c.grahas.find((x) => x.id === id);
          return { id, short: GRAHA_SHORT[id], retro: !!g && g.retrograde && id !== 'rahu' && id !== 'ketu' };
        }),
      })),
      rashiNames: RASHI_NAMES,
      lagnaWord: c.lagna ? ui('ui.3d.lagna', 'Lagna') : ui('ui.3d.moon', 'Moon'),
    };
  }, [data, node, style, ui]);

  const onWheelPick = (id: string) => {
    if (!data) return;
    const [kind, v] = id.split(':');
    if (kind === 'graha') {
      const g = data.chart.grahas.find((x) => x.id === v);
      if (g) setExplain({ key: `graha_in_house.${g.id}.${g.house}`, label: `${g.name} in house ${g.house}` });
    } else if (kind === 'house') {
      const h = Number(v);
      if (h >= 1 && h <= 12) setExplain({ key: `house.${h}`, label: `House ${h}` });
    } else if (kind === 'rashi') {
      const h = data.chart.houses.find((x) => x.rashi === Number(v));
      if (h) setExplain({ key: `house.${h.house}`, label: `House ${h.house}` });
    }
  };

  useEffect(() => {
    let live = true;
    setState('loading');
    getProfileChart(id, node)
      .then((d) => { if (!live) return; setData(d); setState('ready'); })
      .catch((e) => live && setState(e?.status === 404 ? 'missing' : 'error'));
    return () => { live = false; };
  }, [id, node, retry]);

  const chooseStyle = (s: ChartStyle) => {
    setStyle(s);
    try { localStorage.setItem(STYLE_KEY, s); } catch { /* storage blocked */ }
  };

  const header = (
    <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
      <button type="button" onClick={() => navigate('/jyotish')} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
        <ChevronLeft className="w-5 h-5" />
      </button>
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-bold truncate">{data ? `${data.profile.name} · ${ui('ui.kundli.title', 'Kundli')}` : ui('ui.kundli.title', 'Kundli')}</h1>
        {data && <p className="text-xs text-white/50 truncate">{data.profile.date}{data.profile.time ? ` · ${data.profile.time}` : ''}{data.profile.placeLabel ? ` · ${data.profile.placeLabel}` : ''}</p>}
      </div>
    </header>
  );

  if (state !== 'ready' || !data) {
    return (
      <div className="w-full h-full flex flex-col bg-skrim-bg text-white">
        {header}
        <div className="p-4">
          {state === 'loading' && <p className="text-sm text-white/50">Working out the chart…</p>}
          {state === 'error' && <EmptyState title="Couldn't load the chart" line="Check your internet and try again." actionLabel="Try again" onAction={() => setRetry((n) => n + 1)} />}
          {state === 'missing' && <EmptyState title="Profile not found" line="It may have been deleted." actionLabel="Back to Jyotish Mitra" onAction={() => navigate('/jyotish')} />}
        </div>
      </div>
    );
  }

  const { chart } = data;
  const moon = chart.grahas.find((g) => g.id === 'moon')!;
  const notes = chart.birth.notes;
  const card = 'text-left rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5 min-h-11 hover:bg-white/[0.08]';

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      {header}
      <div className="p-4 flex flex-col gap-4">
        {(notes.includes('check_old_clock') || chart.birth.timeAccuracy === 'unknown' || (chart.lagna && !chart.lagna.certain)) && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3 flex flex-col gap-1">
            {chart.birth.timeAccuracy === 'unknown' && (
              <button type="button" onClick={() => setExplain({ key: 'note.unknown_time', label: 'Birth time unknown' })} className="text-left text-sm text-amber-100 min-h-11 inline-flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" aria-hidden /> Birth time unknown: houses are counted from the Moon, and there's no Lagna.
              </button>
            )}
            {chart.lagna && !chart.lagna.certain && (
              <p className="text-sm text-amber-100">The Lagna could be {chart.lagna.rangeRashis.map((r) => RASHI_NAMES[r - 1]).join(' or ')} because the birth time is approximate.</p>
            )}
            {notes.includes('check_old_clock') && (
              <button type="button" onClick={() => setExplain({ key: 'note.old_clock', label: 'Births in India before 1956' })} className="text-left text-sm text-amber-100 min-h-11 inline-flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" aria-hidden />
                {notes.includes('bombay_time') ? 'Bombay Time was used for this birth.' : notes.includes('calcutta_time') ? 'Calcutta Time was used for this birth.' : notes.includes('war_time') ? 'India\'s wartime clock was used for this birth.' : 'Born before 1956: please check which clock was used.'}
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {chart.lagna ? (
            <button type="button" className={card} onClick={() => setExplain({ key: `lagna.${chart.lagna!.rashi}`, label: `${RASHI_NAMES[chart.lagna!.rashi - 1]} Lagna` })}>
              <span className="block text-[11px] text-white/50">Lagna (rising sign)</span>
              <span className="block text-sm font-bold">{RASHI_NAMES[chart.lagna.rashi - 1]}</span>
            </button>
          ) : (
            <div className={card}><span className="block text-[11px] text-white/50">Lagna</span><span className="block text-sm text-white/60">Needs birth time</span></div>
          )}
          <button type="button" className={card} onClick={() => setExplain({ key: `rashi.${moon.rashi}`, label: `Moon in ${RASHI_NAMES[moon.rashi - 1]}` })}>
            <span className="block text-[11px] text-white/50">Rashi (Moon sign)</span>
            <span className="block text-sm font-bold">{RASHI_NAMES[moon.rashi - 1]}</span>
          </button>
          <button type="button" className={`${card} col-span-2`} onClick={() => setExplain({ key: `nakshatra.${moon.nakshatra}`, label: NAKSHATRA_NAMES[moon.nakshatra - 1] })}>
            <span className="block text-[11px] text-white/50">Birth Nakshatra</span>
            <span className="block text-sm font-bold">{NAKSHATRA_NAMES[moon.nakshatra - 1]}, pada {moon.pada}</span>
          </button>
        </div>

        {threeD && (
          <div className="flex gap-1 rounded-full bg-white/5 p-1 self-start" role="group" aria-label={ui('ui.3d.view_choice', 'Chart view')}>
            {(['chart', 'wheel'] as const).map((v) => (
              <button key={v} type="button" onClick={() => chooseView(v)} aria-pressed={view === v} className={`min-h-9 px-3 rounded-full text-xs font-bold ${view === v ? 'bg-white/15' : 'text-white/60'}`}>
                {v === 'chart' ? ui('ui.3d.view_chart', 'Chart') : ui('ui.3d.view_wheel', '3D wheel')}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-full bg-white/5 p-1" role="group" aria-label="Chart style">
            {(['north', 'south'] as const).map((s) => (
              <button key={s} type="button" onClick={() => chooseStyle(s)} aria-pressed={style === s} className={`min-h-9 px-3 rounded-full text-xs font-bold ${style === s ? 'bg-white/15' : 'text-white/60'}`}>
                {s === 'north' ? 'North Indian' : 'South Indian'}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setExplain({ key: 'chart.D1', label: 'What is this chart?' })} className="ml-auto min-h-11 text-xs font-bold text-neon-blue inline-flex items-center gap-1">
            <HelpCircle className="w-4 h-4" aria-hidden /> What is this chart?
          </button>
        </div>

        {threeD && view === 'wheel' && wheelData ? (
          <Scene3D
            load={loadWheel}
            data={wheelData}
            height={380}
            t={ui}
            onPick={onWheelPick}
            label={`${ui('ui.3d.wheel_label', 'Zodiac wheel')}: ${chart.grahas.map((g) => `${g.name} ${RASHI_NAMES[g.rashi - 1]} ${formatDegrees(g.degreeInRashi)}`).join(', ')}`}
            fallback={<KundliChart chart={chart} style={style} onHouse={(house) => setExplain({ key: `house.${house}`, label: `House ${house}` })} />}
          />
        ) : threeD && boardData ? (
          <Scene3D
            load={loadBoard}
            data={boardData}
            height={360}
            t={ui}
            onPick={onWheelPick}
            label={`${ui('ui.3d.board_label', 'Birth chart board')}: ${chart.houses.map((h) => `house ${h.house} ${RASHI_NAMES[h.rashi - 1]}${h.grahas.length ? ` ${h.grahas.join(' ')}` : ''}`).join('; ')}`}
            fallback={<KundliChart chart={chart} style={style} onHouse={(house) => setExplain({ key: `house.${house}`, label: `House ${house}` })} />}
          />
        ) : (
          <KundliChart chart={chart} style={style} onHouse={(house) => setExplain({ key: `house.${house}`, label: `House ${house}` })} />
        )}
        <p className="text-[11px] text-white/40 text-center -mt-2">
          {threeD && view === 'wheel' ? ui('ui.3d.wheel_hint', 'Drag to turn and tilt. Tap a planet or a sign to learn more. ℞ = retrograde') : threeD ? ui('ui.3d.board_hint', 'Drag to tilt the board. Tap a house to learn more. ℞ = retrograde') : 'ʀ = retrograde · ᶜ = combust (too close to the Sun)'}
        </p>

        {/* 3D round J4: the sky at birth (3D-capable phones only) */}
        <BirthSky
          profileId={id}
          ui={ui}
          names={Object.fromEntries(chart.grahas.map((g) => [g.id, g.name]))}
          onPlanet={(gid) => { const g = chart.grahas.find((x) => x.id === gid); if (g) setExplain({ key: `graha_in_house.${g.id}.${g.house}`, label: `${g.name} in house ${g.house}` }); }}
        />

        {data.profile.relation === 'child' && <NamingCard profileId={id} onExplain={(key, label) => setExplain({ key, label })} />}

        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/more`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-neon-purple/20 to-neon-blue/20 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.more', 'Divisional charts, houses, strength, Yogas and KP')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/dashas`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-amber-500/15 to-neon-purple/20 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.dashas', 'Dashas, transits, Sade Sati and Varshaphal')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/doshas`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-rose-500/15 to-amber-500/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.doshas', 'Doshas and remedies')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/forecast`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-sky-500/15 to-neon-purple/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.forecast', '100-year forecast and Lal Kitab')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/extras`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-amber-400/15 to-neon-pink/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.extras', 'Lucky things, Rudraksha and marriage Nakshatras')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/nadi`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-teal-500/15 to-neon-blue/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.nadi', 'Nadi-style reading')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/sections`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-indigo-500/15 to-neon-purple/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.sections', 'Karakas, Arudhas, Upagrahas and more tables')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/book`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-rose-500/15 to-amber-400/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.book', 'Argala, Nabhasa Yogas, Ashtottari and KP extras')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/tools`)} className="min-h-11 rounded-2xl bg-gradient-to-r from-sky-500/15 to-emerald-400/15 border border-white/10 text-sm font-bold">
          {ui('ui.kundli.tools', 'Chakras, sign Dashas, Tajaka year and chart basics')}
        </button>
        <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/report`)} className="min-h-11 rounded-2xl bg-white text-neutral-900 text-sm font-bold">
          {ui('ui.kundli.report', 'Full report and life areas (save as PDF)')}
        </button>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-sm font-bold">{ui('ui.kundli.planets', 'The nine planets')}</h2>
          {chart.grahas.map((g) => (
            <div key={g.id} className="rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center gap-2">
              <button type="button" onClick={() => setExplain({ key: `graha_in_house.${g.id}.${g.house}`, label: `${g.name} in house ${g.house}` })} className="flex-1 min-w-0 text-left min-h-11">
                <span className="block text-sm font-bold">{g.name} <span className="text-[11px] font-normal text-white/50">({g.english})</span>
                  {g.retrograde && g.id !== 'rahu' && g.id !== 'ketu' && <span className="ml-1 text-[10px] font-bold text-amber-200">Retrograde</span>}
                  {g.combust && <span className="ml-1 text-[10px] font-bold text-rose-200">Combust</span>}
                </span>
                <span className="block text-xs text-white/60">House {g.house} · {RASHI_NAMES[g.rashi - 1]} {formatDegrees(g.degreeInRashi)} · {NAKSHATRA_NAMES[g.nakshatra - 1]} {g.pada}</span>
              </button>
              <button type="button" onClick={() => setExplain({ key: `graha_in_rashi.${g.id}.${g.rashi}`, label: `${g.name} in ${RASHI_NAMES[g.rashi - 1]}` })} className="min-h-11 px-3 rounded-full bg-white/5 text-[11px] font-bold">In sign</button>
            </div>
          ))}
        </div>

        {expert && (
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 text-xs text-white/60 flex flex-col gap-2">
            <p>Lahiri ayanamsha {chart.settings.ayanamshaDeg.toFixed(4)}° · whole-sign houses · {chart.lagna ? `Lagna ${formatDegrees(chart.lagna.degreeInRashi)} ${RASHI_NAMES[chart.lagna.rashi - 1]}` : 'no Lagna'}</p>
            <div className="flex items-center gap-2">
              <span>Rahu/Ketu:</span>
              {(['mean', 'true'] as const).map((n) => (
                <button key={n} type="button" onClick={() => setNode(n)} aria-pressed={node === n} className={`min-h-9 px-3 rounded-full font-bold ${node === n ? 'bg-white/15 text-white' : 'bg-white/5'}`}>{n === 'mean' ? 'Mean' : 'True'}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}
