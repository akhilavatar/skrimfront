/**
 * Jyotish Mitra round 27 — extras from the books, one tap each:
 * Ashtakavarga reductions and Shodhya Pinda, Argala, Nabhasa Yogas,
 * Bhava/Hora/Ghati Lagna, Ashtottari Dasha, and the KP extras (sub-sub
 * lords, retrograde star lords, Rahu and Ketu as agents, marriage promise,
 * ruling planets) with the KP birth-time check, which uses where the person
 * is now (only after they allow location).
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronLeft, MapPin } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import {
  devicePosition,
  formatDay,
  formatDegrees,
  getBookExtras,
  getTexts,
  kpTimeCheck,
  RASHI_NAMES,
  type BookExtras,
  type ExplainText,
  type KpTimeCheck,
  type TimeAccuracy,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const SHORT = RASHI_NAMES.map((n) => n.slice(0, 3));
const th = 'text-left text-[11px] font-bold text-white/55 px-1.5 py-1';
const td = 'text-[12px] text-white/85 px-1.5 py-1';
const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const names = (ids: string[]) => (ids.length ? ids.map((g) => G[g] ?? g).join(', ') : '—');

function Section({ id, title, open, onToggle, children }: { id: string; title: string; open: boolean; onToggle: (id: string) => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10">
      <button type="button" aria-expanded={open} onClick={() => onToggle(id)} className="w-full min-h-12 px-3 flex items-center justify-between text-left text-sm font-bold">
        {title}
        <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-3 pb-3 flex flex-col gap-2 overflow-x-auto">{children}</div>}
    </section>
  );
}

export default function JyotishBookScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ timeAccuracy: TimeAccuracy; extras: BookExtras } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState<string | null>('nabhasa');
  const [check, setCheck] = useState<KpTimeCheck | null>(null);
  const [checkState, setCheckState] = useState<'idle' | 'working' | 'error'>('idle');
  const [checkError, setCheckError] = useState('');

  useEffect(() => {
    let live = true;
    setState('loading');
    getBookExtras(id)
      .then(async (d) => {
        const keys = ['book.shodhana', 'book.argala', 'book.nabhasa', 'book.special_lagnas', 'dasha.ashtottari', 'kp.sub_sub', 'kp.retrograde', 'kp.node_agents', 'kp.marriage', 'kp.ruling_planets'];
        const t = await getTexts(keys).catch(() => ({}));
        if (!live) return;
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, reload]);

  const toggle = (s: string) => setOpen((o) => (o === s ? null : s));
  const about = (k: string) => (texts[k] ? <p className="text-xs text-white/60">{texts[k].simple}</p> : null);
  const runCheck = async () => {
    setCheckState('working');
    setCheckError('');
    try {
      const pos = await devicePosition();
      const r = await kpTimeCheck(id, pos.latitude, pos.longitude);
      setCheck(r.check);
      setCheckState('idle');
    } catch (e) {
      setCheckError(e instanceof Error ? e.message : 'Something went wrong.');
      setCheckState('error');
    }
  };
  const x = data?.extras;

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.book', 'From the books')}</h1>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-2">
        {state === 'loading' && <p className="text-sm text-white/50">Working it out…</p>}
        {state === 'error' && <EmptyState title="Couldn't work this out" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && x && data && (
          <>
            {data.timeAccuracy !== 'exact' && <p className="text-xs text-amber-200/80">The birth time isn't exact, so the Lagna-based parts may differ.</p>}

            <Section id="nabhasa" title="Nabhasa Yogas" open={open === 'nabhasa'} onToggle={toggle}>
              {about('book.nabhasa')}
              {x.nabhasa.map((y) => (
                <p key={`${y.id}-${y.because}`} className="text-sm"><b>{y.name}</b> <span className="text-white/60">— {y.because}</span></p>
              ))}
            </Section>

            <Section id="argala" title="Argala (support for each house)" open={open === 'argala'} onToggle={toggle}>
              {about('book.argala')}
              {x.argala.houses.map((h) => (
                <p key={h.house} className="text-xs text-white/80">
                  <b>House {h.house}:</b>{' '}
                  {h.argala.length === 0
                    ? 'no Argala'
                    : h.argala.map((a) => `${names(a.by)} from the ${ord(a.from)}${a.holds ? '' : ` (blocked by ${names(a.blockedBy)})`}`).join('; ')}
                </p>
              ))}
            </Section>

            {x.specialLagnas && (
              <Section id="lagnas" title="Bhava, Hora and Ghati Lagna" open={open === 'lagnas'} onToggle={toggle}>
                {about('book.special_lagnas')}
                <table><tbody>
                  {([['Bhava Lagna', x.specialLagnas.bhava], ['Hora Lagna', x.specialLagnas.hora], ['Ghati Lagna', x.specialLagnas.ghati]] as const).map(([k, v]) => (
                    <tr key={k}><td className={th}>{k}</td><td className={td}>{RASHI_NAMES[v.rashi - 1]} {formatDegrees(v.degreeInRashi)}</td></tr>
                  ))}
                </tbody></table>
                <p className="text-[11px] text-white/45">Born {Math.floor(x.specialLagnas.minutesFromSunrise / 60)} h {x.specialLagnas.minutesFromSunrise % 60} min after sunrise.</p>
              </Section>
            )}

            <Section id="ashtottari" title="Ashtottari Dasha" open={open === 'ashtottari'} onToggle={toggle}>
              {about('dasha.ashtottari')}
              <p className="text-xs text-white/70">At birth: {G[x.ashtottari.balance.lord]} with {x.ashtottari.balance.years} years left.</p>
              <table><thead><tr><th className={th}>Lord</th><th className={th}>Years</th><th className={th}>From</th><th className={th}>To</th></tr></thead><tbody>
                {x.ashtottari.mahadashas.map((m) => (
                  <tr key={m.lord}><td className={td}>{G[m.lord]}</td><td className={td}>{m.years}</td><td className={td}>{formatDay(m.start)}</td><td className={td}>{formatDay(m.end)}</td></tr>
                ))}
              </tbody></table>
            </Section>

            <Section id="shodhana" title="Ashtakavarga reductions and Shodhya Pinda" open={open === 'shodhana'} onToggle={toggle}>
              {about('book.shodhana')}
              <table><thead><tr><th className={th}>After both reductions</th>{SHORT.map((s) => <th key={s} className={th}>{s}</th>)}<th className={th}>Pinda</th></tr></thead><tbody>
                {x.shodhana.rows.map((r) => (
                  <tr key={r.planet}><td className={td}>{G[r.planet]}</td>{r.ekadhipatya.map((v, i) => <td key={i} className={td}>{v}</td>)}<td className={`${td} font-bold`}>{r.shodhyaPinda}</td></tr>
                ))}
              </tbody></table>
              <p className="text-[11px] text-white/45">Shodhya Pinda = Rasi Pinda + Graha Pinda.</p>
            </Section>

            {x.kp ? (
              <Section id="kp" title="KP extras" open={open === 'kp'} onToggle={toggle}>
                {about('kp.marriage')}
                <p className="text-sm">
                  <b>Marriage:</b> the 7th cusp's sub-lord is {G[x.kp.marriage.subLord]}, which signifies houses {x.kp.marriage.signifies.join(', ') || 'none'}.{' '}
                  {x.kp.marriage.promised ? 'By KP, marriage is promised' : 'By KP, marriage is not clearly promised'}
                  {x.kp.marriage.against.length ? ` (houses ${x.kp.marriage.against.join(', ')} work against it).` : '.'}
                </p>
                {about('kp.ruling_planets')}
                <p className="text-xs text-white/80"><b>Ruling planets at birth:</b> {x.kp.rulingAtBirth.list.map((r) => `${r.role}: ${G[r.planet]}`).join(' · ')}</p>
                {about('kp.retrograde')}
                <p className="text-xs text-white/80">
                  <b>Star or sub of a retrograde planet:</b>{' '}
                  {x.kp.retrograde.planets.length ? x.kp.retrograde.planets.map((p) => G[p.planet]).join(', ') : 'none'}
                  {x.kp.retrograde.cusps.length ? `; cusps ${x.kp.retrograde.cusps.map((c) => c.house).join(', ')}` : ''}
                </p>
                {about('kp.node_agents')}
                {x.kp.nodeAgents.map((n) => (
                  <p key={n.node} className="text-xs text-white/80"><b>{G[n.node]}</b> acts for: sign lord {G[n.signLord]}, star lord {G[n.starLord]}; with {names(n.with)}; aspected by {names(n.aspectedBy)}.</p>
                ))}
                {about('kp.sub_sub')}
                <p className="text-xs text-white/70"><b>Sub-sub lords:</b> {x.kp.subSub.map((s) => `${G[s.what] ?? s.what} ${G[s.lord]}`).join(' · ')}</p>

                <div className="rounded-xl bg-white/5 p-2 flex flex-col gap-1.5">
                  <p className="text-xs font-bold">Check the birth time (KP)</p>
                  <p className="text-[11px] text-white/55">KP astrologers check that the birth Lagna's star and sub lords appear among the ruling planets of the moment the question is asked. This uses where you are now.</p>
                  <button type="button" onClick={runCheck} disabled={checkState === 'working'} className="self-start min-h-11 px-3 rounded-xl bg-neon-purple/30 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
                    <MapPin className="w-4 h-4" /> {checkState === 'working' ? 'Checking…' : 'Check now'}
                  </button>
                  {checkState === 'error' && <p className="text-xs text-rose-300">{checkError}</p>}
                  {check && (
                    <p className="text-xs text-white/80">
                      Ruling planets now: {names(check.rulingPlanets.planets)}. Lagna star lord {G[check.lagnaStarLord]} {check.starLordFound ? 'is' : 'is not'} among them; sub-lord {G[check.lagnaSubLord]} {check.subLordFound ? 'is' : 'is not'}.
                      {check.starLordFound && check.subLordFound ? ' That supports the birth time.' : ' An astrologer may want to look at the birth time again.'}
                    </p>
                  )}
                </div>
              </Section>
            ) : (
              <p className="text-xs text-white/50">The KP extras need the birth time.</p>
            )}

            <ul className="text-[11px] text-white/40 leading-relaxed list-disc pl-4 mt-2">{x.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
