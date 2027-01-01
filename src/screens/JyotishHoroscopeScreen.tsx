/**
 * Jyotish Mitra round 9 — horoscopes and your day.
 *
 * Rashifal for a Moon sign (day, week, month, year), put together from the
 * astrologer's approved texts for each planet's house from that sign; no AI
 * writes them. Lucky colour, number and direction. Your day score with what
 * it is made of, a month of good and bad days that can be saved to the phone
 * calendar, and the daily notification setting.
 *
 * Round 43: "For me" shows a saved person's own horoscope (their Moon and
 * Lagna, Ashtakavarga, Dasha, Sade Sati, gender and place); "By Moon sign"
 * keeps the general Rashifal.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, CalendarPlus, ChevronLeft, Info } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ExplainSheet, TONE_LABEL, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { buildIcs, downloadIcs } from '../lib/jyotishIcs';
import { PersonalHoroscope } from '../components/jyotish/PersonalHoroscope';
import {
  formatPanchangTime, getDayScore, getHoroscopeSign, getJyotishSettings, getMonthScores, getPanchangPlace, getProfileChart, getRashifal,
  getTexts, listProfiles, saveJyotishSettings, setHoroscopeSign, todayIn, RASHI_NAMES,
  type BirthProfile, type DayScore, type ExplainText, type HoroscopePeriod, type JyotishSettings, type Rashifal,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

const GRAHA_LABEL: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const LABEL_WORD: Record<DayScore['label'], string> = { good: 'A good day', mixed: 'A mixed day', gentle: 'Go gently today' };
const LABEL_CLASS: Record<DayScore['label'], string> = { good: 'text-emerald-300', mixed: 'text-amber-200', gentle: 'text-rose-200' };

export default function JyotishHoroscopeScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const place = getPanchangPlace();
  const today = todayIn(place.timeZone);
  // Ask Jyotish Mitra (Jan 2027) opens this screen on a period with ?period=week.
  const [search] = useSearchParams();
  const asked = search.get('period');
  const [period, setPeriod] = useState<HoroscopePeriod>(asked === 'week' || asked === 'month' || asked === 'year' ? asked : 'day');
  const [sign, setSign] = useState<number>(() => getHoroscopeSign() ?? 1);
  const [data, setData] = useState<Rashifal | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  // Round 43: "For me" reads one saved person's own chart; "By Moon sign" is the general Rashifal.
  const [mode, setMode] = useState<'me' | 'sign'>('me');
  const forMe = mode === 'me' && profiles.length > 0;
  const say = (key: string, label: string) => setExplain({ key, label });

  // First visit: use my own Moon sign if I have a profile.
  useEffect(() => {
    listProfiles()
      .then(async (r) => {
        setProfiles(r.profiles);
        const self = r.profiles.find((p) => p.relation === 'self');
        if (self && getHoroscopeSign() === null) {
          const c = await getProfileChart(self.id);
          setSign(c.chart.summary.moonRashi);
          setHoroscopeSign(c.chart.summary.moonRashi);
        }
      })
      .catch(() => { /* sign picker still works */ });
  }, []);

  useEffect(() => {
    let live = true;
    setState('loading');
    getRashifal(period, today, place.timeZone)
      .then((r) => { if (live) { setData(r); setState('ready'); } })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, reload]);

  const mine = data?.signs.find((s) => s.sign === sign) ?? null;
  const items = useMemo(() => (mine ? [...mine.items].sort((a, b) => (a.graha === b.graha ? a.start.localeCompare(b.start) : 0)) : []), [mine]);

  useEffect(() => {
    if (!items.length) return;
    getTexts([...new Set(items.map((i) => i.key)), 'horoscope.intro']).then(setTexts).catch(() => { /* show without texts */ });
  }, [items]);

  const pickSign = (s: number) => { setSign(s); setHoroscopeSign(s); };
  const when = (it: { start: string; end: string }) => {
    if (!data) return '';
    const tz = data.timeZone;
    const fmt = (iso: string) => (period === 'day' ? formatPanchangTime(iso, tz) : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: tz }).format(new Date(iso)));
    return `${fmt(it.start)} to ${fmt(it.end)}`;
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold">{ui('ui.screen.horoscope', 'Horoscope')}</h1>
          <button type="button" onClick={() => say('horoscope.intro', 'How these horoscopes are made')} aria-label="How these horoscopes are made" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <Info className="w-5 h-5 text-white/60" />
          </button>
        </div>
        <div className="flex gap-2" role="tablist">
          {(['day', 'week', 'month', 'year'] as HoroscopePeriod[]).map((p) => (
            <button key={p} type="button" role="tab" aria-selected={period === p} onClick={() => setPeriod(p)} className={`flex-1 min-h-10 rounded-full text-xs font-bold capitalize ${period === p ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/60'}`}>
              {p === 'day' ? 'Today' : `This ${p}`}
            </button>
          ))}
        </div>
        {profiles.length > 0 && (
          <div className="flex gap-2" role="radiogroup" aria-label="Whose horoscope">
            <button type="button" role="radio" aria-checked={forMe} onClick={() => setMode('me')} className={`flex-1 min-h-10 rounded-full text-xs font-bold ${forMe ? 'bg-premium-gold/25 text-white' : 'bg-white/5 text-white/60'}`}>For me (my chart)</button>
            <button type="button" role="radio" aria-checked={!forMe} onClick={() => setMode('sign')} className={`flex-1 min-h-10 rounded-full text-xs font-bold ${!forMe ? 'bg-premium-gold/25 text-white' : 'bg-white/5 text-white/60'}`}>By Moon sign</button>
          </div>
        )}
        {!forMe && <div className="flex gap-1.5 overflow-x-auto no-scrollbar" aria-label="Moon sign">
          {RASHI_NAMES.map((n, i) => (
            <button key={n} type="button" aria-pressed={sign === i + 1} onClick={() => pickSign(i + 1)} className={`shrink-0 min-h-9 px-3 rounded-full text-xs font-bold ${sign === i + 1 ? 'bg-premium-gold/25 text-white' : 'bg-white/5 text-white/55'}`}>
              {n}
            </button>
          ))}
        </div>}
      </header>

      <div className="p-4 flex flex-col gap-4">
        {forMe && <PersonalHoroscope profiles={profiles} period={period} today={today} place={place} say={say} />}
        {!forMe && state === 'loading' && <p className="text-sm text-white/50">Working it out…</p>}
        {!forMe && state === 'error' && <EmptyState title="Couldn't load the horoscope" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}

        {!forMe && state === 'ready' && mine && (
          <>
            <p className="text-xs text-white/55">For Moon sign {RASHI_NAMES[sign - 1]} · {data!.from === data!.to ? data!.from : `${data!.from} to ${data!.to}`}</p>
            <section className="flex flex-col gap-2" aria-label="Rashifal">
              {items.map((it, i) => {
                const t = texts[it.key];
                return (
                  <button key={`${it.key}-${i}`} type="button" onClick={() => say(it.key, `${GRAHA_LABEL[it.graha]} in your ${ord(it.house)} house`)} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
                    <span className="flex items-center gap-2">
                      <span className="flex-1 text-sm font-bold">{GRAHA_LABEL[it.graha]} in your {ord(it.house)} house</span>
                      {t?.tone && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TONE_LABEL[t.tone].className}`}>{TONE_LABEL[t.tone].label}</span>}
                    </span>
                    <span className="text-[11px] text-white/45">{when(it)}</span>
                    <span className="text-sm text-white/75">{t ? t.simple : 'There\'s no explanation for this part yet.'}</span>
                  </button>
                );
              })}
            </section>
            <button type="button" onClick={() => say('lucky.intro', 'Lucky colour, number and direction')} className="rounded-2xl bg-gradient-to-r from-amber-500/15 to-neon-purple/15 border border-white/10 p-3 grid grid-cols-3 gap-2 text-center">
              <span><span className="block text-[11px] text-white/55">Colour</span><span className="block text-sm font-bold">{mine.lucky.colour}</span></span>
              <span><span className="block text-[11px] text-white/55">Number</span><span className="block text-sm font-bold">{mine.lucky.number}</span></span>
              <span><span className="block text-[11px] text-white/55">Direction</span><span className="block text-sm font-bold">{mine.lucky.direction}</span></span>
            </button>
          </>
        )}

        {profiles.length > 0 && !forMe && <YourDay profiles={profiles} today={today} say={say} />}
        {profiles.length > 0 && <DailyPushSetting profiles={profiles} />}

        <p className="text-[11px] text-white/40 leading-relaxed">Horoscopes are general guidance from planetary positions. They don't replace medical, legal or financial advice.</p>
      </div>
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}

function YourDay({ profiles, today, say }: { profiles: BirthProfile[]; today: string; say: (k: string, l: string) => void }) {
  const place = getPanchangPlace();
  const [who, setWho] = useState(() => (profiles.find((p) => p.relation === 'self') ?? profiles[0]).id);
  const [score, setScore] = useState<DayScore | null>(null);
  const [month, setMonth] = useState<Array<Pick<DayScore, 'date' | 'score' | 'label'>> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setScore(null);
    setMonth(null);
    getDayScore(who, today, place).then((s) => live && setScore(s)).catch((e) => live && setMsg(e.message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, today]);

  const loadMonth = () => {
    setMsg(null);
    getMonthScores(who, Number(today.slice(0, 4)), Number(today.slice(5, 7)), place).then(setMonth).catch((e) => setMsg(e.message));
  };
  const name = profiles.find((p) => p.id === who)?.name ?? '';
  const saveGoodDays = () => {
    if (!month) return;
    const good = month.filter((d) => d.label === 'good');
    downloadIcs(`good-days-${today.slice(0, 7)}.ics`, buildIcs(`Good days for ${name}`, good.map((d) => ({ uid: `good-${who}-${d.date}`, title: `Good day (${d.score}/100)`, date: d.date }))));
  };

  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Your day">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-sm font-bold">Your day score</h2>
        <button type="button" onClick={() => say('score.intro', 'Your day score: what it counts')} aria-label="What the day score counts" className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10"><Info className="w-4 h-4 text-white/50" /></button>
      </div>
      {profiles.length > 1 && (
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose day" className="min-h-10 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      {score && (
        <>
          <button type="button" onClick={() => say(`score.${score.label}`, LABEL_WORD[score.label])} className="text-left flex items-baseline gap-2">
            <span className={`text-3xl font-bold ${LABEL_CLASS[score.label]}`}>{score.score}</span>
            <span className="text-sm text-white/60">/ 100 · {LABEL_WORD[score.label]}</span>
          </button>
          <div className="flex flex-col gap-0.5">
            {score.parts.map((p) => (
              <button key={p.part} type="button" onClick={() => say(p.key, `${GRAHA_LABEL[p.part] ?? p.part}: ${p.detail}`)} className="min-h-9 text-left flex items-center gap-2 rounded-lg px-1 hover:bg-white/5">
                <span className="w-24 text-xs">{GRAHA_LABEL[p.part] ?? p.part}</span>
                <span className="flex-1 text-[11px] text-white/55">{p.detail}</span>
                <span className={`text-xs font-bold ${p.points > 0 ? 'text-emerald-300' : 'text-white/40'}`}>{p.points}/{p.max}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {!month ? (
        <button type="button" onClick={loadMonth} className="min-h-10 rounded-xl bg-white/5 text-xs font-bold">Show this month's good and bad days</button>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1" aria-label="Day scores this month">
            {month.map((d) => (
              <span key={d.date} title={`${d.date}: ${d.score}`} className={`rounded-md py-1 text-center text-[11px] font-bold ${d.label === 'good' ? 'bg-emerald-500/20 text-emerald-200' : d.label === 'mixed' ? 'bg-amber-500/10 text-amber-100' : 'bg-rose-500/10 text-rose-200'} ${d.date === today ? 'ring-2 ring-neon-blue' : ''}`}>
                {Number(d.date.slice(8))}
              </span>
            ))}
          </div>
          <button type="button" onClick={saveGoodDays} className="min-h-10 rounded-xl bg-white/5 text-xs font-bold inline-flex items-center justify-center gap-1.5">
            <CalendarPlus className="w-4 h-4" aria-hidden /> Save good days to calendar
          </button>
        </>
      )}
      {msg && <p className="text-xs text-rose-200">{msg}</p>}
    </section>
  );
}

function DailyPushSetting({ profiles }: { profiles: BirthProfile[] }) {
  const [s, setS] = useState<JyotishSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { getJyotishSettings().then(setS).catch(() => { /* hide */ }); }, []);
  if (!s) return null;
  const save = async (next: JyotishSettings) => {
    setBusy(true);
    setMsg(null);
    try {
      const withProfile = next.dailyPush && !next.profileId ? { ...next, profileId: (profiles.find((p) => p.relation === 'self') ?? profiles[0]).id } : next;
      let tz = withProfile.timeZone;
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch { /* keep */ }
      setS(await saveJyotishSettings({ ...withProfile, timeZone: tz }));
      setMsg('Saved');
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Daily horoscope notification">
      <label className="flex items-center gap-2 min-h-11">
        <Bell className="w-4 h-4 text-white/60" aria-hidden />
        <span className="flex-1 text-sm font-bold">Daily notification with my day score</span>
        <input type="checkbox" checked={s.dailyPush} disabled={busy} onChange={(e) => save({ ...s, dailyPush: e.target.checked })} className="w-5 h-5 accent-violet-500" />
      </label>
      {s.dailyPush && (
        <div className="flex gap-2">
          <select value={s.profileId ?? ''} disabled={busy} onChange={(e) => save({ ...s, profileId: e.target.value || null })} aria-label="Whose day" className="flex-1 min-h-10 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={s.pushHour} disabled={busy} onChange={(e) => save({ ...s, pushHour: Number(e.target.value) })} aria-label="Time" className="w-28 min-h-10 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`}</option>)}
          </select>
        </div>
      )}
      {msg && <p className="text-xs text-white/55">{msg}</p>}
      <p className="text-[11px] text-white/40">The notification shows only the score and a word for the day, never birth details.</p>
    </section>
  );
}
