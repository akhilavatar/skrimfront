/**
 * Jyotish Mitra round 43 — "For me": one saved person's own horoscope for
 * today, this week, this month or this year.
 *
 * Read from their own Moon and rising sign (not only the Moon sign), with
 * their Ashtakavarga points, the planet period they are running, Sade Sati or
 * Dhaiya, the partner significator chosen by gender, today's timings at the
 * chosen place, and the best and gentlest days of the week or month.
 */
import React, { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { TONE_LABEL } from './ExplainSheet';
import { buildIcs, downloadIcs } from '../../lib/jyotishIcs';
import {
  formatDay, formatPanchangTime, getPersonalHoroscope, getTexts, RASHI_NAMES,
  type BirthProfile, type ExplainText, type HoroscopePeriod, type PanchangPlace, type PersonalHoroscope as PH, type TimeAccuracy,
} from '../../lib/jyotishApi';

const GRAHA_LABEL: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu',
};
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`;
const LEAN_CLASS: Record<PH['lean'], string> = { supportive: 'text-emerald-300', mixed: 'text-amber-200', challenging: 'text-rose-200' };
const LEAN_WORD: Record<PH['lean'], string> = { supportive: 'A supportive time', mixed: 'A mixed time', challenging: 'Go gently' };
const TIMING_LABEL: Record<string, string> = { abhijit: 'Abhijit (good for starting)', rahuKalam: 'Rahu Kalam (avoid starting)', yamaganda: 'Yamaganda', gulikaKalam: 'Gulika Kalam' };

export function PersonalHoroscope({
  profiles, period, today, place, say,
}: { profiles: BirthProfile[]; period: HoroscopePeriod; today: string; place: PanchangPlace; say: (k: string, l: string) => void }) {
  const [who, setWho] = useState(() => (profiles.find((p) => p.relation === 'self') ?? profiles[0]).id);
  const [h, setH] = useState<PH | null>(null);
  const [accuracy, setAccuracy] = useState<TimeAccuracy>('exact');
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let live = true;
    setState('loading');
    getPersonalHoroscope(who, period, today, place)
      .then(async (r) => {
        const t = await getTexts(r.horoscope.keys).catch(() => ({}));
        if (!live) return;
        setH(r.horoscope);
        setAccuracy(r.timeAccuracy);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setMsg(e.message); setState('error'); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, period, today, place.latitude, place.longitude, place.timeZone]);

  const person = profiles.find((p) => p.id === who);
  const tz = h?.timeZone ?? place.timeZone;
  const when = (a: string, b: string) => {
    const f = (iso: string) => (period === 'day' ? formatPanchangTime(iso, tz) : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: tz }).format(new Date(iso)));
    return `${f(a)} to ${f(b)}`;
  };
  const words = (k: string) => texts[k]?.simple;
  const saveBest = () => {
    if (!h || !person) return;
    downloadIcs(`good-days-${h.from}.ics`, buildIcs(`Good days for ${person.name}`, h.bestDays.map((d) => ({ uid: `best-${who}-${d}`, title: 'Good day (Jyotish Mitra)', date: d }))));
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Your own horoscope">
      {profiles.length > 1 && (
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Whose horoscope" className="min-h-11 rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white [color-scheme:dark]">
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      {state === 'loading' && <p className="text-sm text-white/50">Reading {person?.name ?? 'the'} chart…</p>}
      {state === 'error' && <p className="text-sm text-rose-200">{msg || "Couldn't make the horoscope. Try again."}</p>}

      {state === 'ready' && h && (
        <>
          <button type="button" onClick={() => say(`personal.overall.${h.lean}`, LEAN_WORD[h.lean])} className="text-left rounded-2xl glass-panel p-4 flex flex-col gap-1">
            <span className="text-[11px] text-white/55">{person?.name} · {h.from === h.to ? formatDay(`${h.from}T12:00:00Z`) : `${formatDay(`${h.from}T12:00:00Z`)} to ${formatDay(`${h.to}T12:00:00Z`)}`}</span>
            <span className="flex items-baseline gap-2">
              <span className={`text-4xl font-bold ${LEAN_CLASS[h.lean]}`}>{h.score}</span>
              <span className="text-sm text-white/65">/ 100 · {LEAN_WORD[h.lean]}</span>
            </span>
            {words(`personal.overall.${h.lean}`) && <span className="text-sm text-white/80">{words(`personal.overall.${h.lean}`)}</span>}
          </button>
          {accuracy === 'unknown' && <p className="text-xs text-amber-200/80">The birth time isn't known, so this is read from the Moon only.</p>}

          {h.day?.timings && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 grid grid-cols-2 gap-2">
              {(['abhijit', 'rahuKalam', 'yamaganda', 'gulikaKalam'] as const).map((k) => (
                <span key={k}><span className="block text-[11px] text-white/55">{TIMING_LABEL[k]}</span><span className="block text-sm font-bold">{when(h.day!.timings![k].start, h.day!.timings![k].end)}</span></span>
              ))}
              <span className="col-span-2 text-[11px] text-white/45">Times for {place.label}.</span>
            </div>
          )}

          {(h.bestDays.length > 0 || h.gentleDays.length > 0) && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1.5">
              {h.bestDays.length > 0 && <p className="text-sm"><b className="text-emerald-300">Best days:</b> {h.bestDays.map((d) => formatDay(`${d}T12:00:00Z`)).join(', ')}</p>}
              {h.gentleDays.length > 0 && <p className="text-sm"><b className="text-rose-200">Go gently on:</b> {h.gentleDays.map((d) => formatDay(`${d}T12:00:00Z`)).join(', ')}</p>}
              {h.bestDays.length > 0 && (
                <button type="button" onClick={saveBest} className="self-start min-h-10 px-3 rounded-xl bg-white/5 text-xs font-bold inline-flex items-center gap-1.5">
                  <CalendarPlus className="w-4 h-4" aria-hidden /> Save best days to calendar
                </button>
              )}
            </div>
          )}

          {h.dasha && (
            <button type="button" onClick={() => say('personal.dasha', 'Your running planet period')} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
              <span className="text-sm font-bold">{GRAHA_LABEL[h.dasha.mahadasha]} Mahadasha, {GRAHA_LABEL[h.dasha.antardasha]} Antardasha</span>
              <span className="text-[11px] text-white/55">Antardasha until {formatDay(h.dasha.antardashaEnd)} · Pratyantar {GRAHA_LABEL[h.dasha.pratyantar]}</span>
              {words(`antardasha.${h.dasha.mahadasha}.${h.dasha.antardasha}`) && <span className="text-sm text-white/80">{words(`antardasha.${h.dasha.mahadasha}.${h.dasha.antardasha}`)}</span>}
            </button>
          )}

          {h.saturn && (
            <button type="button" onClick={() => say(h.saturn!.key, h.saturn!.kind === 'sade_sati' ? 'Sade Sati' : 'Dhaiya')} className="text-left rounded-2xl bg-amber-500/10 border border-amber-300/20 p-3 flex flex-col gap-1">
              <span className="text-sm font-bold">{h.saturn.kind === 'sade_sati' ? 'Sade Sati' : 'Saturn Dhaiya'} until {formatDay(h.saturn.end)}</span>
              {words(h.saturn.key) && <span className="text-sm text-white/80">{words(h.saturn.key)}</span>}
            </button>
          )}

          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1.5">
            <button type="button" onClick={() => say(`personal.partner.${h.gender ?? 'other'}`, 'Love and partnership')} className="text-left text-sm font-bold">Love and partnership</button>
            {h.partner.map((p) => (
              <button key={p.planet} type="button" onClick={() => say(p.key, `${GRAHA_LABEL[p.planet]} in the ${ord(p.houseFromMoon)} from the Moon`)} className="text-left text-sm text-white/80">
                <b className={p.supportive ? 'text-emerald-300' : 'text-amber-200'}>{GRAHA_LABEL[p.planet]}</b> in the {ord(p.houseFromMoon)} from the Moon: {words(p.key) ?? (p.supportive ? 'supportive' : 'asks for patience')}
              </button>
            ))}
          </div>

          <section className="flex flex-col gap-2" aria-label="Planets this period">
            {h.items.map((it, i) => {
              const t = texts[it.key];
              return (
                <button key={`${it.key}-${i}`} type="button" onClick={() => say(it.key, `${GRAHA_LABEL[it.graha]} in your ${ord(it.houseFromMoon)} house from the Moon`)} className="text-left rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1">
                  <span className="flex items-center gap-2">
                    <span className="flex-1 text-sm font-bold">{GRAHA_LABEL[it.graha]} in {RASHI_NAMES[it.rashi - 1]}</span>
                    {t?.tone && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${TONE_LABEL[t.tone].className}`}>{TONE_LABEL[t.tone].label}</span>}
                  </span>
                  <span className="text-[11px] text-white/55">
                    {when(it.start, it.end)} · {ord(it.houseFromMoon)} from your Moon{it.houseFromLagna ? `, ${ord(it.houseFromLagna)} from your Lagna` : ''}
                    {' · '}{it.ownPoints !== null ? `${it.ownPoints}/8 own points` : `${it.totalPoints} total points`}
                  </span>
                  <span className="text-sm text-white/80">{t ? t.simple : "There's no explanation for this part yet."}</span>
                </button>
              );
            })}
          </section>

          <button type="button" onClick={() => say('lucky.intro', 'Lucky colour, number and direction')} className="rounded-2xl bg-gradient-to-r from-amber-500/15 to-neon-purple/15 border border-white/10 p-3 grid grid-cols-3 gap-2 text-center">
            <span><span className="block text-[11px] text-white/55">Colour</span><span className="block text-sm font-bold">{h.lucky.colour}</span></span>
            <span><span className="block text-[11px] text-white/55">Number</span><span className="block text-sm font-bold">{h.lucky.number}</span></span>
            <span><span className="block text-[11px] text-white/55">Direction</span><span className="block text-sm font-bold">{h.lucky.direction}</span></span>
          </button>
          <button type="button" onClick={() => say('personal.intro', 'Your own horoscope')} className="self-start text-xs font-bold text-neon-blue min-h-10">How is this made?</button>
        </>
      )}
    </section>
  );
}

export default PersonalHoroscope;
