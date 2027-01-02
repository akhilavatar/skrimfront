/**
 * Jyotish Mitra round 6 (Jan 2027) — more reports and pair/name match.
 *
 * Reports tab: divisional charts one by one, a Saturn (Shani) report, family,
 * life purpose, the next five years, Jupiter and Saturn returns, and yantra,
 * pooja and temple for the planets that need support. Read from this
 * profile's chart; nothing is saved.
 *
 * Match tab: friendship, business or emotional match with another of your own
 * saved profiles, and a name match by numbers. A score never decides a
 * relationship, and every match says so.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Flame, Handshake, Hash, HeartHandshake, Orbit, Sparkles, Users } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { RuleCard } from './JyotishAskScreen';
import {
  formatMonthYear, getMoreReports, getTexts, listProfiles, nameMatch, pairMatch,
  type BirthProfile, type ExplainText, type MoreReports, type NameMatch, type PairKind, type PairMatch, type TimeAccuracy,
} from '../lib/jyotishApi';
import { useJyotishLang, useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const names = (ps: string[]) => ps.map((p) => G[p] ?? p).join(', ');
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const LEAN: Record<string, { label: string; cls: string }> = {
  supportive: { label: 'Supportive', cls: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30' },
  mixed: { label: 'Mixed', cls: 'bg-sky-500/15 text-sky-200 border-sky-400/30' },
  challenging: { label: 'Go gently', cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
};
const SPELL: Record<string, string> = { sade_sati: 'Sade Sati', dhaiya_4: 'Dhaiya (4th from Moon)', dhaiya_8: 'Dhaiya (8th from Moon)' };

type Say = (k: string) => ExplainText | undefined;

function Card({ icon, title, intro, children }: { icon: React.ReactNode; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
      <h2 className="text-base font-bold flex items-center gap-2">{icon}{title}</h2>
      {intro && <p className="text-xs text-white/55">{intro}</p>}
      {children}
    </section>
  );
}

export default function JyotishReportsPlusScreen() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const view = params.get('view') === 'match' ? 'match' : 'reports';
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const me = profiles.find((p) => p.id === id);

  useEffect(() => {
    listProfiles().then((r) => setProfiles(r.profiles)).catch(() => {});
  }, []);

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}`)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold truncate">{ui('ui.screen.reports_plus', 'More reports and matches')}</h1>
          </div>
          <ProfileSwitcher />
        </div>
        <div role="tablist" className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-white/[0.06] p-1">
          {(['reports', 'match'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} type="button" onClick={() => setParams(v === 'match' ? { view: 'match' } : {})}
              className={`min-h-10 rounded-full text-sm font-bold ${view === v ? 'bg-white/15' : 'text-white/60'}`}>
              {v === 'reports' ? ui('ui.plus.reports', 'Reports') : ui('ui.plus.match', 'Match')}
            </button>
          ))}
        </div>
      </header>
      <div className="p-4 flex flex-col gap-4">
        {view === 'reports' ? <ReportsView profileId={id} /> : <MatchView profileId={id} me={me} profiles={profiles} />}
      </div>
    </div>
  );
}

function ReportsView({ profileId }: { profileId: string }) {
  const lang = useJyotishLang();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ reports: MoreReports; timeAccuracy: TimeAccuracy } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    getMoreReports(profileId)
      .then(async (d) => {
        const r = d.reports;
        const extra = r.remedies.flatMap((x) => [`more.yantra.${x.planet}`, `more.pooja.${x.planet}`, `more.temple.${x.planet}`]);
        const t = await getTexts([...r.keys, ...extra, 'more.returns.jupiter', 'more.returns.saturn'], lang).catch(() => ({}));
        if (!live) return;
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [profileId, lang, reload]);

  const say: Say = (k) => texts[k];
  if (state === 'loading') return <p className="text-sm text-white/50">{ui('ui.ask.reading', 'Reading your chart…')}</p>;
  if (state === 'error' || !data) return <EmptyState title="Couldn't read the chart" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />;
  const r = data.reports;
  const sh = r.shani;
  return (
    <>
      {data.timeAccuracy !== 'exact' && (
        <p className="text-xs text-amber-100/85 rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3">
          {ui('ui.plus.time_note', 'The birth time is not exact, so the divisional charts may be off. The other reports hold better.')}
        </p>
      )}

      <Card icon={<Flame className="w-5 h-5 text-amber-300" aria-hidden />} title={say('more.shani')?.title ?? 'Saturn (Shani) report'} intro={say('more.shani')?.simple}>
        <p className="text-sm">
          {ui('ui.plus.saturn_in', 'Saturn in your')} {ord(sh.house)} {ui('ui.plus.house', 'house')}{sh.retrograde ? `, ${ui('ui.plus.retro', 'retrograde')}` : ''}
          {say(`dignity.${sh.dignity}`) ? ` · ${say(`dignity.${sh.dignity}`)!.title}` : ''}
        </p>
        {say(`graha_in_house.saturn.${sh.house}`) && <p className="text-xs text-white/70">{say(`graha_in_house.saturn.${sh.house}`)!.simple}</p>}
        {sh.shrapit && say('more.shani.shrapit') && <p className="text-xs text-white/70"><b>{say('more.shani.shrapit')!.title}.</b> {say('more.shani.shrapit')!.simple}</p>}
        <p className="text-xs text-white/65">
          {sh.now ? `${ui('ui.plus.now', 'Now')}: ${SPELL[sh.now.kind]} ${ui('ui.plus.until', 'until')} ${formatMonthYear(sh.now.end)}. ` : `${ui('ui.plus.no_spell', 'No Sade Sati or Dhaiya running now.')} `}
          {sh.next ? `${ui('ui.plus.next', 'Next')}: ${SPELL[sh.next.kind]}, ${formatMonthYear(sh.next.start)} – ${formatMonthYear(sh.next.end)}.` : ''}
        </p>
      </Card>

      <Card icon={<Users className="w-5 h-5 text-neon-blue" aria-hidden />} title={say('more.family')?.title ?? 'Family report'} intro={say('more.family')?.simple}>
        <span className={`self-start text-[11px] font-bold px-2 py-0.5 rounded-full border ${LEAN[r.family.tone].cls}`}>{say(`ask.tone.${r.family.tone}`)?.title ?? LEAN[r.family.tone].label}</span>
        {r.family.rules.map((rule) => <RuleCard key={rule.id} rule={rule} say={say} />)}
      </Card>

      <Card icon={<Sparkles className="w-5 h-5 text-neon-purple" aria-hidden />} title={say('more.purpose')?.title ?? 'Life purpose report'} intro={say('more.purpose')?.simple}>
        {r.purpose.rules.map((rule) => <RuleCard key={rule.id} rule={rule} say={say} />)}
      </Card>

      <Card icon={<Orbit className="w-5 h-5 text-sky-300" aria-hidden />} title={say('more.five_years')?.title ?? 'The next five years'} intro={say('more.five_years')?.simple}>
        {r.fiveYears.map((y) => (
          <div key={y.age} className="rounded-xl bg-white/[0.04] p-2.5 flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold">{formatMonthYear(y.from)} – {formatMonthYear(y.to)}</span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${LEAN[y.lean].cls}`}>{say(`ask.tone.${y.lean}`)?.title ?? LEAN[y.lean].label}</span>
            </div>
            <p className="text-[11px] text-white/55">
              {ui('ui.ask.age', 'Age')} {y.age} · {G[y.mahadasha]} {ui('ui.ask.dasha', 'dasha')} · {ui('ui.plus.jupiter_from_moon', 'Jupiter')} {ord(y.jupiterHouse)} · {ui('ui.plus.saturn_from_moon', 'Saturn')} {ord(y.saturnHouse)}
              {y.sadeSati ? ' · Sade Sati' : y.dhaiya ? ' · Dhaiya' : ''}
            </p>
          </div>
        ))}
      </Card>

      <Card icon={<Orbit className="w-5 h-5 text-emerald-300" aria-hidden />} title={say('more.returns')?.title ?? 'Planet returns'} intro={say('more.returns')?.simple}>
        {(['jupiter', 'saturn'] as const).map((p) => (
          <div key={p}>
            <p className="text-sm font-bold">{say(`more.returns.${p}`)?.title ?? G[p]}</p>
            <p className="text-xs text-white/60">{say(`more.returns.${p}`)?.simple}</p>
            <p className="text-[11px] text-white/70 mt-1">
              {r.returns.filter((x) => x.planet === p).map((x) => `${ui('ui.ask.age', 'Age')} ${x.ageFrom === x.ageTo ? x.ageFrom : `${x.ageFrom}–${x.ageTo}`} (${formatMonthYear(x.start)})`).join(' · ')}
            </p>
          </div>
        ))}
      </Card>

      <Card icon={<Orbit className="w-5 h-5 text-white/70" aria-hidden />} title={say('more.vargas')?.title ?? 'Divisional charts'} intro={say('more.vargas')?.simple}>
        {r.vargas.map((v) => (
          <div key={v.varga} className="rounded-xl bg-white/[0.04] p-2.5">
            <p className="text-sm font-bold">{v.varga} · {say(v.key)?.title ?? ''}</p>
            {say(v.key)?.simple && <p className="text-[11px] text-white/55">{say(v.key)!.simple}</p>}
            <p className="text-[11px] text-white/75 mt-1">
              {v.strong.length > 0 && <>{ui('ui.plus.strong', 'Strong')}: {names(v.strong)}. </>}
              {v.vargottama.length > 0 && <>{ui('ui.plus.vargottama', 'Vargottama')}: {names(v.vargottama)}. </>}
              {v.weak.length > 0 && <>{ui('ui.plus.weak', 'Needs support')}: {names(v.weak)}.</>}
              {v.strong.length + v.vargottama.length + v.weak.length === 0 && ui('ui.plus.plain', 'No planet stands out here.')}
            </p>
          </div>
        ))}
      </Card>

      <Card icon={<Sparkles className="w-5 h-5 text-amber-200" aria-hidden />} title={say('more.remedies')?.title ?? 'Yantra, pooja and temple'} intro={say('more.remedies')?.simple}>
        {r.remedies.map((x) => (
          <div key={x.planet} className="rounded-xl bg-white/[0.04] p-2.5 flex flex-col gap-1">
            <p className="text-sm font-bold">{G[x.planet]} <span className="text-[11px] font-normal text-white/50">· {x.why === 'dasha' ? ui('ui.plus.why_dasha', 'its dasha is running') : ui('ui.plus.why_weak', 'needs support in your chart')}</span></p>
            {(['yantra', 'pooja', 'temple'] as const).map((k) => say(`more.${k}.${x.planet}`) && (
              <p key={k} className="text-xs text-white/75"><b>{say(`more.${k}.${x.planet}`)!.title}:</b> {say(`more.${k}.${x.planet}`)!.simple}</p>
            ))}
          </div>
        ))}
      </Card>

      <p className="text-[11px] text-white/40">{say('disclaimer.general')?.simple ?? 'Astrology shows tendencies, not certainties. For health, money or legal matters, please see a qualified professional.'}</p>
    </>
  );
}

const KIND_ICON: Record<PairKind, React.ReactNode> = {
  friendship: <Users className="w-4 h-4" aria-hidden />,
  business: <Handshake className="w-4 h-4" aria-hidden />,
  emotional: <HeartHandshake className="w-4 h-4" aria-hidden />,
};
const KIND_LABEL: Record<PairKind, string> = { friendship: 'Friendship', business: 'Business', emotional: 'Emotional' };
const LEVEL_CLS: Record<PairMatch['level'], string> = { high: 'text-emerald-200', good: 'text-sky-200', low: 'text-amber-200' };

function MatchView({ profileId, me, profiles }: { profileId: string; me?: BirthProfile; profiles: BirthProfile[] }) {
  const lang = useJyotishLang();
  const { t: ui } = useJyotishUi();
  const others = profiles.filter((p) => p.id !== profileId);
  const [other, setOther] = useState('');
  const [kind, setKind] = useState<PairKind>('friendship');
  const [pair, setPair] = useState<{ name: string; match: PairMatch } | null>(null);
  const [nameA, setNameA] = useState('');
  const [nameB, setNameB] = useState('');
  const [nm, setNm] = useState<NameMatch | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [busy, setBusy] = useState<'pair' | 'name' | null>(null);
  const [error, setError] = useState('');
  const say: Say = (k) => texts[k];

  useEffect(() => { if (me && !nameA) setNameA(me.name); }, [me, nameA]);

  const loadTexts = async (keys: string[]) => {
    const t = await getTexts(keys, lang).catch(() => ({}));
    setTexts((prev) => ({ ...prev, ...t }));
  };

  const runPair = async () => {
    if (!other) return;
    setBusy('pair'); setError('');
    try {
      const r = await pairMatch(profileId, other, kind);
      await loadTexts(r.match.keys);
      setPair({ name: r.b.name, match: r.match });
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(null); }
  };

  const runName = async () => {
    if (!nameA.trim() || !nameB.trim()) return;
    setBusy('name'); setError('');
    try {
      const otherProfile = profiles.find((p) => p.name.trim().toLowerCase() === nameB.trim().toLowerCase());
      const m = await nameMatch({ nameA: nameA.trim(), nameB: nameB.trim(), dateA: me?.date, dateB: otherProfile?.date });
      await loadTexts(m.keys);
      setNm(m);
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(null); }
  };

  return (
    <>
      <Card icon={<HeartHandshake className="w-5 h-5 text-neon-blue" aria-hidden />} title={ui('ui.plus.pair_title', 'Friendship, business or emotional match')}>
        {others.length === 0 ? (
          <p className="text-sm text-white/65">{ui('ui.plus.pair_none', 'Add another person in your profiles to compare charts. For marriage, use Match.')}</p>
        ) : (
          <>
            <label className="text-xs text-white/60" htmlFor="pair-other">{ui('ui.plus.pair_with', 'Compare with')}</label>
            <select id="pair-other" value={other} onChange={(e) => { setOther(e.target.value); setPair(null); }} className="min-h-11 rounded-xl bg-white/[0.06] border border-white/10 px-3 text-sm">
              <option value="">{ui('ui.plus.pick', 'Pick a person')}</option>
              {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <div className="grid grid-cols-3 gap-1">
              {(['friendship', 'business', 'emotional'] as const).map((k) => (
                <button key={k} type="button" onClick={() => { setKind(k); setPair(null); }} aria-pressed={kind === k}
                  className={`min-h-11 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 ${kind === k ? 'bg-neon-blue/20 border-neon-blue/40' : 'bg-white/[0.04] border-white/10 text-white/70'}`}>
                  {KIND_ICON[k]}{say(`pair.kind.${k}`)?.title?.split(' ')[0] ?? KIND_LABEL[k]}
                </button>
              ))}
            </div>
            <button type="button" disabled={!other || busy !== null} onClick={runPair} className="min-h-11 rounded-xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold disabled:opacity-50">
              {busy === 'pair' ? ui('ui.ask.reading', 'Reading your chart…') : ui('ui.plus.compare', 'Compare charts')}
            </button>
          </>
        )}
        {pair && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold">{say(`pair.kind.${pair.match.kind}`)?.title ?? KIND_LABEL[pair.match.kind]} · {pair.name}</p>
            <p className={`text-2xl font-extrabold ${LEVEL_CLS[pair.match.level]}`}>{pair.match.score}<span className="text-sm text-white/50">/100</span> <span className="text-sm">{say(`pair.level.${pair.match.level}`)?.title}</span></p>
            {say(`pair.level.${pair.match.level}`) && <p className="text-xs text-white/70">{say(`pair.level.${pair.match.level}`)!.simple}</p>}
            {pair.match.factors.map((f) => (
              <div key={f.id}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{say(f.key)?.title ?? f.id}</span>
                  <span className="text-white/50">{Math.round(f.share * f.weight)}/{f.weight}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-neon-blue/70" style={{ width: `${Math.round(f.share * 100)}%` }} /></div>
                {say(f.key)?.simple && <p className="text-[11px] text-white/50 mt-0.5">{say(f.key)!.simple}</p>}
              </div>
            ))}
            {say('pair.note') && <p className="text-[11px] text-amber-100/80 rounded-xl bg-amber-500/10 border border-amber-400/20 p-2"><b>{say('pair.note')!.title}.</b> {say('pair.note')!.simple}</p>}
          </div>
        )}
      </Card>

      <Card icon={<Hash className="w-5 h-5 text-neon-purple" aria-hidden />} title={ui('ui.plus.name_title', 'Name match')} intro={say('numerology.pair.intro')?.simple ?? ui('ui.plus.name_hint', 'Names in English letters. Each name becomes a number with a ruling planet.')}>
        <input value={nameA} onChange={(e) => { setNameA(e.target.value); setNm(null); }} maxLength={80} placeholder={ui('ui.plus.name_a', 'First name')} aria-label="First name" className="min-h-11 rounded-xl bg-white/[0.06] border border-white/10 px-3 text-sm" />
        <input value={nameB} onChange={(e) => { setNameB(e.target.value); setNm(null); }} maxLength={80} placeholder={ui('ui.plus.name_b', 'Second name')} aria-label="Second name" className="min-h-11 rounded-xl bg-white/[0.06] border border-white/10 px-3 text-sm" />
        <button type="button" disabled={!nameA.trim() || !nameB.trim() || busy !== null} onClick={runName} className="min-h-11 rounded-xl bg-white/[0.08] border border-white/15 text-sm font-bold disabled:opacity-50">
          {ui('ui.plus.name_go', 'Match names')}
        </button>
        {nm && (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm"><b>{nameA}</b>: {nm.a.number} ({G[nm.a.planet]}) · <b>{nameB}</b>: {nm.b.number} ({G[nm.b.planet]})</p>
            {say(`numerology.pair.${nm.names}`) && <p className="text-sm font-bold">{say(`numerology.pair.${nm.names}`)!.title}</p>}
            {say(`numerology.pair.${nm.names}`) && <p className="text-xs text-white/70">{say(`numerology.pair.${nm.names}`)!.simple}</p>}
            {nm.destinies && <p className="text-[11px] text-white/55">{ui('ui.plus.destiny', 'Destiny numbers from birth dates')}: {nm.a.destiny} · {nm.b.destiny} ({say(`numerology.pair.${nm.destinies}`)?.title ?? nm.destinies})</p>}
            {say('pair.note') && <p className="text-[11px] text-white/45">{say('pair.note')!.simple}</p>}
          </div>
        )}
      </Card>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </>
  );
}
