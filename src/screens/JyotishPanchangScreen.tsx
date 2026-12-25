/**
 * Jyotish Mitra round 6 — Panchang.
 *
 * Day view: the five limbs with the time each ends, sun and moon times,
 * month and year, good and bad times (Abhijit, Rahu Kalam and the rest),
 * Choghadiya, Hora, Lagna timings and Panchaka. Pick one of your profiles
 * to see your own Tarabala and Chandrabala for the day.
 * Month view: Tithi and Nakshatra at sunrise for every day.
 * Every name can be tapped for the astrologer's plain explanation.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Info, MapPin } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ExplainSheet, type ExplainTarget } from '../components/jyotish/ExplainSheet';
import { PanchangPlacePicker } from '../components/jyotish/PanchangPlacePicker';
import {
  formatPanchangTime, formatSolarDate, getPanchang, getPanchangMonth, getPanchangPlace, listProfiles, setPanchangPlace, todayIn,
  GRAHA_SHORT, RASHI_NAMES, SOLAR_REGION_LABEL,
  type BirthProfile, type DailyPanchang, type GrahaId, type MonthDay, type PanchangPlace, type PersonalDay, type TimeWindow,
} from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';
import { TithiMoon } from '../components/jyotish/TithiMoon';

const GRAHA_LABEL: Record<GrahaId, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const QUALITY_CLASS: Record<string, string> = {
  good: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/20',
  neutral: 'text-sky-200 bg-sky-500/10 border-sky-400/20',
  mixed: 'text-amber-200 bg-amber-500/10 border-amber-400/20',
  bad: 'text-rose-300 bg-rose-500/10 border-rose-400/20',
};
const QUALITY_WORD: Record<string, string> = { good: 'Good', neutral: 'Neutral', mixed: 'Mixed', bad: 'Avoid' };

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function longDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}

export default function JyotishPanchangScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [place, setPlace] = useState<PanchangPlace>(() => getPanchangPlace());
  const [date, setDate] = useState(() => todayIn(getPanchangPlace().timeZone));
  const [view, setView] = useState<'day' | 'month'>('day');
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [profileId, setProfileId] = useState<string>('');
  const [day, setDay] = useState<{ panchang: DailyPanchang; personal: PersonalDay | null } | null>(null);
  const [month, setMonth] = useState<MonthDay[] | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    listProfiles()
      .then((r) => {
        setProfiles(r.profiles);
        const self = r.profiles.find((p) => p.relation === 'self');
        if (self) setProfileId(self.id);
      })
      .catch(() => { /* personal part just stays off */ });
  }, []);

  useEffect(() => {
    let live = true;
    setState('loading');
    const job =
      view === 'day'
        ? getPanchang(date, place, profileId || undefined).then((r) => live && setDay(r))
        : getPanchangMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)), place).then((r) => live && setMonth(r));
    job.then(() => live && setState('ready')).catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [date, place, profileId, view, reload]);

  const pickPlace = (p: PanchangPlace) => {
    setPanchangPlace(p);
    setPlace(p);
    setPicking(false);
  };

  const say = (key: string, label: string) => setExplain({ key, label });
  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.slice(0, 7)}-15T12:00:00Z`)),
    [date],
  );

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold">{ui('ui.screen.panchang', 'Panchang')}</h1>
            <button type="button" onClick={() => setPicking(true)} className="text-xs text-white/60 inline-flex items-center gap-1 min-h-8">
              <MapPin className="w-3.5 h-3.5" aria-hidden /> {place.label} · change
            </button>
          </div>
          <button type="button" onClick={() => navigate('/jyotish/calendar')} aria-label="Festivals and vrats" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <CalendarDays className="w-5 h-5 text-white/60" />
          </button>
          <button type="button" onClick={() => say('panchang.intro', 'What a Panchang is')} aria-label="What is a Panchang?" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
            <Info className="w-5 h-5 text-white/60" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setDate(shiftDate(date, view === 'day' ? -1 : -30))} aria-label={view === 'day' ? 'Previous day' : 'Previous month'} className="min-h-11 min-w-11 rounded-full glass-panel flex items-center justify-center">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={date}
            min="1900-01-01"
            max="2100-12-31"
            onChange={(e) => e.target.value && setDate(e.target.value)}
            aria-label="Date"
            className="flex-1 min-h-11 rounded-full bg-white/5 border border-white/10 px-3 text-sm text-center [color-scheme:dark]"
          />
          <button type="button" onClick={() => setDate(shiftDate(date, view === 'day' ? 1 : 30))} aria-label={view === 'day' ? 'Next day' : 'Next month'} className="min-h-11 min-w-11 rounded-full glass-panel flex items-center justify-center">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-2" role="tablist">
          {(['day', 'month'] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`flex-1 min-h-10 rounded-full text-xs font-bold ${view === v ? 'bg-neon-purple/30 text-white' : 'bg-white/5 text-white/60'}`}>
              {v === 'day' ? 'Day' : 'Month'}
            </button>
          ))}
          <button type="button" onClick={() => setDate(todayIn(place.timeZone))} className="min-h-10 px-3 rounded-full bg-white/5 text-xs font-bold text-white/70">Today</button>
        </div>
      </header>

      <div className="p-4 flex flex-col gap-4">
        {state === 'loading' && <p className="text-sm text-white/50">Working out the Panchang…</p>}
        {state === 'error' && <EmptyState title="Couldn't load the Panchang" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}

        {state === 'ready' && view === 'day' && day && (
          <DayView
            data={day}
            profiles={profiles}
            profileId={profileId}
            onProfile={setProfileId}
            say={say}
          />
        )}

        {state === 'ready' && view === 'month' && month && (
          <section aria-label={`Panchang for ${monthLabel}`} className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-white/80">{monthLabel}</h2>
            {month.map((d) => {
              const t = d.tithi[0];
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => { setDate(d.date); setView('day'); }}
                  className={`min-h-11 rounded-2xl border p-3 text-left flex items-center gap-3 ${d.date === todayIn(place.timeZone) ? 'border-neon-blue/50 bg-neon-blue/10' : 'border-white/10 bg-white/[0.03]'}`}
                >
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-lg font-bold leading-none">{Number(d.date.slice(8))}</span>
                    <span className="block text-[10px] text-white/50">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`))}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={`block text-sm font-bold truncate ${t.number === 15 || t.number === 30 || t.number === 11 || t.number === 26 ? 'text-premium-gold' : ''}`}>
                      {t.paksha === 'shukla' ? 'Shukla' : 'Krishna'} {t.name}
                    </span>
                    <span className="block text-[11px] text-white/55 truncate">{d.nakshatra[0].name} · {d.yoga[0].name}{d.month ? ` · ${d.month.amanta}` : ''}</span>
                  </span>
                  <span className="text-[11px] text-white/45 shrink-0">{formatPanchangTime(d.sunrise, place.timeZone)}</span>
                </button>
              );
            })}
          </section>
        )}

        <p className="text-[11px] text-white/40 leading-relaxed">
          Times are for {place.label} ({place.timeZone}). Panchang follows traditional rules; use it as guidance.
        </p>
      </div>

      {picking && <PanchangPlacePicker onPick={pickPlace} onClose={() => setPicking(false)} />}
      <ExplainSheet target={explain} onClose={() => setExplain(null)} />
    </div>
  );
}

const DIR_LABEL: Record<string, string> = { N: 'North', NE: 'North-east', E: 'East', SE: 'South-east', S: 'South', SW: 'South-west', W: 'West', NW: 'North-west' };

function Card({ title, onInfo, children }: { title: string; onInfo?: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label={title}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-sm font-bold">{title}</h2>
        {onInfo && (
          <button type="button" onClick={onInfo} aria-label={`About ${title}`} className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10">
            <Info className="w-4 h-4 text-white/50" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value, sub, onTap }: { label: string; value: string; sub?: string; onTap?: () => void }) {
  const inner = (
    <>
      <span className="w-24 shrink-0 text-xs text-white/50">{label}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold">{value}</span>
        {sub && <span className="block text-[11px] text-white/50">{sub}</span>}
      </span>
    </>
  );
  return onTap ? (
    <button type="button" onClick={onTap} className="min-h-11 text-left flex items-start gap-2 rounded-xl hover:bg-white/5 px-1 py-1">{inner}</button>
  ) : (
    <div className="min-h-11 flex items-start gap-2 px-1 py-1">{inner}</div>
  );
}

function DayView({
  data, profiles, profileId, onProfile, say,
}: {
  data: { panchang: DailyPanchang; personal: PersonalDay | null };
  profiles: BirthProfile[];
  profileId: string;
  onProfile: (id: string) => void;
  say: (key: string, label: string) => void;
}) {
  const p = data.panchang;
  const tz = p.place.timeZone;
  const t = (iso: string | null) => formatPanchangTime(iso, tz, p.date);
  const until = (end: string | null) => (end ? `until ${t(end)}` : 'all day');
  const win = (w: TimeWindow) => `${t(w.start)} to ${t(w.end)}`;
  const now = Date.now();
  const isNow = (w: TimeWindow) => now >= new Date(w.start).getTime() && now < new Date(w.end).getTime();

  return (
    <>
      <p className="text-sm text-white/70">{longDate(p.date)} · {p.weekday.name}</p>
      {/* 3D round J7: the day's Moon phase (3D-capable phones only) */}
      {p.tithi[0] && <TithiMoon tithi={p.tithi[0].number} name={p.tithi[0].name} paksha={p.tithi[0].paksha} />}

      <Card title="Five limbs" onInfo={() => say('panchang.intro', 'What a Panchang is')}>
        {p.tithi.map((x, i) => (
          <Row key={`t${i}`} label={i === 0 ? 'Tithi' : 'then'} value={`${x.paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${x.name}`} sub={until(x.end)} onTap={() => say(`tithi.${x.number}`, `Tithi: ${x.name}`)} />
        ))}
        {p.nakshatra.map((x, i) => (
          <Row key={`n${i}`} label={i === 0 ? 'Nakshatra' : 'then'} value={x.name} sub={`${until(x.end)} · lord ${GRAHA_LABEL[x.lord]}`} onTap={() => say(`nakshatra.${x.number}`, `Nakshatra: ${x.name}`)} />
        ))}
        {p.yoga.map((x, i) => (
          <Row key={`y${i}`} label={i === 0 ? 'Yoga' : 'then'} value={x.name} sub={until(x.end)} onTap={() => say(`pyoga.${x.number}`, `Panchang Yoga: ${x.name}`)} />
        ))}
        {p.karana.map((x, i) => (
          <Row key={`k${i}`} label={i === 0 ? 'Karana' : 'then'} value={x.name} sub={until(x.end)} onTap={() => say(`karana.${x.name.toLowerCase()}`, `Karana: ${x.name}`)} />
        ))}
        <Row label="Vara" value={`${p.weekday.name} (${p.weekday.english})`} sub={`lord ${GRAHA_LABEL[p.weekday.lord]}`} onTap={() => say('panchang.vara', 'Vara (weekday)')} />
      </Card>

      <Card title="Sun, Moon, month and year">
        <Row label="Sunrise" value={t(p.sunrise)} sub={`Sunset ${t(p.sunset)}`} />
        <Row label="Moonrise" value={p.moonrise ? t(p.moonrise) : 'No moonrise today'} sub={p.moonset ? `Moonset ${t(p.moonset)}` : 'No moonset today'} />
        <Row label="Moon in" value={p.moonRashi.map((m) => RASHI_NAMES[m.rashi - 1]).join(', then ')} sub={p.moonRashi.length > 1 ? `changes ${t(p.moonRashi[0].end)}` : undefined} />
        <Row label="Sun in" value={RASHI_NAMES[p.sunRashi - 1]} sub={p.ayana === 'uttarayana' ? 'Uttarayana' : 'Dakshinayana'} />
        {p.month && (
          <Row
            label="Month"
            value={`${p.month.adhika ? 'Adhika ' : ''}${p.month.amanta} (Amanta)`}
            sub={`${p.month.purnimanta} (Purnimanta)`}
            onTap={() => say('panchang.month', 'Amanta and Purnimanta months')}
          />
        )}
        <Row
          label="Year"
          value={`Shaka ${p.samvat.shaka}`}
          sub={`Vikram Samvat ${p.samvat.vikram}${p.samvat.vikramKartikadi !== undefined && p.samvat.vikramKartikadi !== p.samvat.vikram ? ` (Gujarati ${p.samvat.vikramKartikadi})` : ''}`}
        />
        {p.regional && p.regional.length > 0 && (
          <Row label="Solar dates" value={p.regional.map((r) => `${SOLAR_REGION_LABEL[r.region]}: ${formatSolarDate(r)}`).join(' · ')} />
        )}
        {p.extras && (
          <>
            <Row label="Samvatsara" value={p.extras.samvatsara.south} sub={`North Indian name: ${p.extras.samvatsara.north}`} onTap={() => say('panchang.samvatsara', 'Samvatsara (year name)')} />
            {p.extras.ritu && <Row label="Ritu" value={p.extras.ritu} onTap={() => say('panchang.ritu', 'Ritu (season)')} />}
            <Row label="Disha Shool" value={DIR_LABEL[p.extras.dishaShool]} sub="Direction usually avoided for starting a journey today" onTap={() => say('panchang.disha_shool', 'Disha Shool')} />
          </>
        )}
      </Card>

      {p.timings && (
        <Card title="Good and bad times">
          <Row label="Abhijit" value={win(p.timings.abhijit)} sub="Good for starting work" onTap={() => say('panchang.abhijit', 'Abhijit Muhurta')} />
          {p.timings.brahmaMuhurta && <Row label="Brahma" value={win(p.timings.brahmaMuhurta)} sub="Before sunrise, for prayer and study" onTap={() => say('panchang.brahma', 'Brahma Muhurta')} />}
          <Row label="Rahu Kalam" value={win(p.timings.rahuKalam)} sub="Usually avoided for new starts" onTap={() => say('panchang.rahu_kalam', 'Rahu Kalam')} />
          <Row label="Yamaganda" value={win(p.timings.yamaganda)} onTap={() => say('panchang.yamaganda', 'Yamaganda')} />
          <Row label="Gulika" value={win(p.timings.gulikaKalam)} onTap={() => say('panchang.gulika', 'Gulika Kalam')} />
          <Row label="Durmuhurta" value={p.timings.durmuhurta.map(win).join(', ')} onTap={() => say('panchang.durmuhurta', 'Durmuhurta')} />
          {p.extras?.vijaya && <Row label="Vijaya" value={win(p.extras.vijaya)} sub="Good for success in a task" onTap={() => say('panchang.vijaya', 'Vijaya Muhurta')} />}
          {p.extras?.godhuli && <Row label="Godhuli" value={win(p.extras.godhuli)} sub="Dusk, traditionally good for weddings" onTap={() => say('panchang.godhuli', 'Godhuli Muhurta')} />}
          {p.extras && p.extras.amritKalam.length > 0 && <Row label="Amrit Kalam" value={p.extras.amritKalam.map(win).join(', ')} sub="Good times" onTap={() => say('panchang.amrit_kalam', 'Amrit Kalam')} />}
          {p.extras && p.extras.varjyam.length > 0 && <Row label="Varjyam" value={p.extras.varjyam.map(win).join(', ')} sub="Usually avoided" onTap={() => say('panchang.varjyam', 'Varjyam (Tyajyam)')} />}
          {p.panchaka && p.panchaka.length > 0 && (
            <Row label="Panchaka" value={p.panchaka.map((w) => `${t(w.start)} to ${w.end ? t(w.end) : 'after tomorrow'}`).join(', ')} sub="Moon in Kumbha or Meena" onTap={() => say('panchang.panchaka', 'Panchaka')} />
          )}
        </Card>
      )}

      {p.extras && (
        <Card title="Sankalpam" onInfo={() => say('panchang.sankalpam', 'Sankalpam details')}>
          <p className="text-sm text-white/80 leading-relaxed">
            {[
              `${p.extras.sankalpam.samvatsara} nama samvatsare`,
              `${p.extras.sankalpam.ayana === 'uttarayana' ? 'Uttarayane' : 'Dakshinayane'}`,
              p.extras.sankalpam.ritu ? `${p.extras.sankalpam.ritu} ritau` : null,
              p.extras.sankalpam.masa ? `${p.extras.sankalpam.masa} mase` : null,
              `${p.extras.sankalpam.paksha === 'shukla' ? 'Shukla' : 'Krishna'} pakshe`,
              `${p.extras.sankalpam.tithi} tithau`,
              `${p.extras.sankalpam.vara} vasare`,
              `${p.extras.sankalpam.nakshatra} nakshatre`,
            ].filter(Boolean).join(', ')}
          </p>
          <p className="text-[11px] text-white/45">At sunrise. Your priest may add the place and family details.</p>
        </Card>
      )}

      {profiles.length > 0 && (
        <Card title="Your day">
          <label className="flex items-center gap-2 text-xs text-white/60">
            For
            <select value={profileId} onChange={(e) => onProfile(e.target.value)} className="flex-1 min-h-10 rounded-xl bg-white/5 border border-white/10 px-2 text-sm text-white [color-scheme:dark]">
              <option value="">Nobody (general Panchang)</option>
              {profiles.map((pr) => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
            </select>
          </label>
          {data.personal && (
            <>
              {data.personal.tarabala.map((x, i) => (
                <Row key={`tb${i}`} label={i === 0 ? 'Tarabala' : 'then'} value={`${x.name} (${QUALITY_WORD[x.quality]})`} sub={until(x.end)} onTap={() => say('panchang.tarabala', 'Tarabala')} />
              ))}
              {data.personal.chandrabala.map((x, i) => (
                <Row key={`cb${i}`} label={i === 0 ? 'Chandrabala' : 'then'} value={`Moon ${x.houseFromMoon}th from your Moon (${QUALITY_WORD[x.quality]})`} sub={until(x.end)} onTap={() => say('panchang.chandrabala', 'Chandrabala')} />
              ))}
            </>
          )}
        </Card>
      )}

      {p.choghadiya && (
        <Card title="Choghadiya" onInfo={() => say('panchang.choghadiya', 'Choghadiya')}>
          <div className="grid grid-cols-2 gap-2">
            {p.choghadiya.map((c, i) => (
              <button
                key={i}
                type="button"
                onClick={() => say(`chog.${c.name.toLowerCase()}`, `Choghadiya: ${c.name}`)}
                className={`min-h-11 rounded-xl border px-2 py-1.5 text-left ${QUALITY_CLASS[c.quality]} ${isNow(c) ? 'ring-2 ring-neon-blue' : ''}`}
              >
                <span className="block text-xs font-bold">{c.name} · {c.isDay ? 'day' : 'night'}</span>
                <span className="block text-[11px] opacity-80">{win(c)}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {p.hora && (
        <Card title="Hora" onInfo={() => say('panchang.hora', 'Hora')}>
          <div className="grid grid-cols-3 gap-1.5">
            {p.hora.map((h, i) => (
              <div key={i} className={`rounded-lg px-2 py-1.5 bg-white/[0.04] ${isNow(h) ? 'ring-2 ring-neon-blue' : ''}`}>
                <span className="block text-xs font-bold">{GRAHA_SHORT[h.lord]} {GRAHA_LABEL[h.lord]}</span>
                <span className="block text-[10px] text-white/55">{t(h.start)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {p.lagna && (
        <Card title="Lagna timings" onInfo={() => say('panchang.lagna_timings', 'Lagna timings')}>
          {p.lagna.map((l, i) => (
            <Row key={i} label={RASHI_NAMES[l.rashi - 1]} value={win(l)} onTap={() => say(`lagna.${l.rashi}`, `Lagna: ${RASHI_NAMES[l.rashi - 1]}`)} />
          ))}
        </Card>
      )}
    </>
  );
}
