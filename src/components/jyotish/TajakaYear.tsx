/**
 * Jyotish Mitra round 37 — the Tajaka yearly reading under the Varshaphal
 * chart: lord of the year, Muntha house, Tajaka yogas, planet strength,
 * Sahams, Mudda and Patyayini Dashas and the twelve month lords.
 * Every heading and row opens its explanation (built-in text, or the
 * astrologer's approved one).
 */
import React, { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { formatDay, RASHI_NAMES, type TajakaPeriod, type TajakaYear } from '../../lib/jyotishApi';

type Say = (key: string, label: string) => void;

const P: Record<string, string> = {
  sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu', lagna: 'Lagna',
};
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');
const ROLE: Record<string, string> = {
  sun_moon_sign: "Sun's or Moon's sign lord", natal_lagna: 'Birth Lagna lord', muntha: 'Muntha lord', year_lagna: "Year's Lagna lord", triraasi: 'Triraasi lord', year_lord: 'Year lord',
};
const ASPECT: Record<string, string> = {
  conjunction: 'same sign', semi_sextile: 'semi-sextile', sextile: 'sextile', square: 'square', trine: 'trine', opposition: 'opposition',
};
const LEVEL: Record<string, string> = { weak: 'weak', ordinary: 'ordinary', strong: 'strong', very_strong: 'very strong', exceptional: 'exceptional' };
const SAHAM: Record<string, string> = {
  punya: 'Punya (fortune)', vidya: 'Vidya (education)', yasas: 'Yasas (fame)', mitra: 'Mitra (friends)', mahatmya: 'Mahatmya (greatness)', asha: 'Asha (desires)',
  samartha: 'Samartha (ability)', bhratri: 'Bhratri (siblings)', gaurava: 'Gaurava (respect)', pitri: 'Pitri (father)', rajya: 'Rajya (position)', matri: 'Matri (mother)',
  putra: 'Putra (children)', jeeva: 'Jeeva (vitality)', karma: 'Karma (work)', roga: 'Roga (health care)', kali: 'Kali (hard times)', sastra: 'Sastra (learning)',
  bandhu: 'Bandhu (relatives)', paradesa: 'Paradesa (abroad)', artha: 'Artha (money)', vanik: 'Vanik (trade)', karyasiddhi: 'Karyasiddhi (success)', vivaha: 'Vivaha (marriage)',
  santapa: 'Santapa (sadness)', sraddha: 'Sraddha (devotion)', preeti: 'Preeti (love)', vyapara: 'Vyapara (business)', satru: 'Satru (rivals)', jalapatana: 'Jalapatana (sea travel)', labha: 'Labha (gains)',
};
const GOOD_YOGAS = new Set(['ishkavala', 'ithasala', 'nakta', 'yamaya', 'kamboola', 'gairi_kamboola', 'duhphali_kutta', 'duttota', 'thambira', 'kutta']);

function Card({ title, info, children }: { title: string; info?: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label={title}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-sm font-bold">{title}</h2>
        {info && (
          <button type="button" onClick={info} aria-label={`About ${title}`} className="min-h-9 min-w-9 rounded-full flex items-center justify-center hover:bg-white/10">
            <Info className="w-4 h-4 text-white/50" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({ title, line, onClick, tone }: { title: string; line?: string; onClick?: () => void; tone?: 'good' | 'hard' }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 text-left rounded-xl px-2 py-1 hover:bg-white/5">
      <span className={`block text-sm font-bold ${tone === 'good' ? 'text-emerald-300' : tone === 'hard' ? 'text-amber-300' : ''}`}>{title}</span>
      {line && <span className="block text-[11px] text-white/55">{line}</span>}
    </button>
  );
}

function Periods({ list }: { list: TajakaPeriod[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const now = Date.now();
  return (
    <ul className="flex flex-col gap-1">
      {list.map((p, i) => {
        const running = now >= Date.parse(p.start) && now < Date.parse(p.end);
        return (
          <li key={`${p.planet}-${i}`} className={`rounded-xl ${running ? 'bg-neon-purple/15' : ''}`}>
            <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="w-full min-h-11 flex items-center gap-2 px-2 text-left">
              <span className="flex-1 text-sm font-bold">{P[p.planet] ?? p.planet}{running ? ' · now' : ''}</span>
              <span className="text-[11px] text-white/55">{formatDay(p.start)} to {formatDay(p.end)}</span>
              <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && (
              <ul className="px-3 pb-2 flex flex-col gap-0.5">
                {p.sub.map((s, j) => (
                  <li key={j} className="text-[11px] text-white/60 flex justify-between gap-2">
                    <span>{P[s.planet] ?? s.planet}</span>
                    <span>{formatDay(s.start)} to {formatDay(s.end)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function TajakaYearView({ data, say }: { data: TajakaYear; say: Say }) {
  const [allSahams, setAllSahams] = useState(false);
  const yl = data.yearLord;
  const ylRow = yl.candidates.find((c) => c.planet === yl.lord);
  const sahams = allSahams ? data.sahams : data.sahams.slice(0, 8);
  return (
    <>
      <Card title="Tajaka yearly reading" info={() => say(data.keys.intro, 'Tajaka yearly reading')}>
        <Row title={data.day ? 'A day year' : 'A night year'} line={data.day ? 'The year began between sunrise and sunset' : 'The year began between sunset and sunrise'} onClick={() => say(data.keys.dayNight, 'Day year and night year')} />
        <Row
          title={`Lord of the year: ${P[yl.lord]}`}
          line={ylRow ? `${ylRow.roles.map((r) => ROLE[r] ?? r).join(', ')} · strength ${ylRow.strength}` : undefined}
          onClick={() => say(yl.key, `Lord of the year: ${P[yl.lord]}`)}
        />
        <Row
          title={`Muntha in the ${ord(data.muntha.house)} house`}
          line={`In ${RASHI_NAMES[data.muntha.rashi - 1]}`}
          tone={[9, 10, 11, 1, 2, 3, 5].includes(data.muntha.house) ? 'good' : [6, 8, 12].includes(data.muntha.house) ? 'hard' : undefined}
          onClick={() => say(data.muntha.key, `Muntha in the ${ord(data.muntha.house)} house`)}
        />
        <button type="button" onClick={() => say(data.keys.yearLord, 'Lord of the year')} className="text-[11px] text-white/50 text-left px-2 underline-offset-2 hover:underline">
          How the lord was chosen: {yl.candidates.map((c) => `${P[c.planet]} (${c.aspectOnLagna ? ASPECT[c.aspectOnLagna] : 'no aspect'}, ${c.strength})`).join(' · ')}
        </button>
      </Card>

      <Card title="Tajaka yogas this year" info={() => say(data.keys.aspects, 'Tajaka aspects and orbs')}>
        {data.yogas.length === 0 && <p className="text-xs text-white/55">No Tajaka yogas form in this year's chart.</p>}
        {data.yogas.map((y, i) => (
          <Row
            key={`${y.yoga}-${i}`}
            title={`${cap(y.yoga)}${y.yoga === 'ithasala' && y.note ? ` (${y.note})` : ''}`}
            line={y.planets.map((p) => P[p] ?? p).join(', ') || undefined}
            tone={GOOD_YOGAS.has(y.yoga) ? 'good' : 'hard'}
            onClick={() => say(y.key, `Tajaka yoga: ${cap(y.yoga)}`)}
          />
        ))}
      </Card>

      <Card title="Planet strength this year" info={() => say(data.keys.panchaVargeeya, 'Pancha vargeeya bala')}>
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-xs px-2">
          <span className="text-white/50">Planet</span>
          <button type="button" onClick={() => say(data.keys.panchaVargeeya, 'Pancha vargeeya bala')} className="text-white/50 text-right">Pancha vargeeya</button>
          <button type="button" onClick={() => say(data.keys.harsha, 'Harsha bala')} className="text-white/50 text-right">Harsha</button>
          {data.strength.map((s) => (
            <React.Fragment key={s.planet}>
              <span className="font-bold">{P[s.planet]} <span className="text-white/45 font-normal">· {ord(s.house)}</span></span>
              <span className="text-right">{s.panchaVargeeya.total} <span className="text-white/45">{LEVEL[s.panchaVargeeya.level] ?? s.panchaVargeeya.level}</span></span>
              <span className="text-right">{s.harsha.total}/20</span>
            </React.Fragment>
          ))}
        </div>
      </Card>

      <Card title="Sahams" info={() => say(data.keys.sahams, 'Sahams')}>
        {sahams.map((s) => (
          <Row key={s.key} title={SAHAM[s.key] ?? cap(s.key)} line={`${RASHI_NAMES[s.rashi - 1]} ${Math.floor(s.degree)}° · lord ${P[s.lord]}`} onClick={() => say(s.textKey, SAHAM[s.key] ?? cap(s.key))} />
        ))}
        {data.sahams.length > 8 && (
          <button type="button" onClick={() => setAllSahams((v) => !v)} className="min-h-10 rounded-full bg-white/5 text-xs font-bold">
            {allSahams ? 'Show fewer' : `Show all ${data.sahams.length}`}
          </button>
        )}
      </Card>

      <Card title="Mudda Dasha" info={() => say(data.keys.mudda, 'Mudda Dasha')}>
        <Periods list={data.mudda} />
      </Card>
      <Card title="Patyayini Dasha" info={() => say(data.keys.patyayini, 'Patyayini Dasha')}>
        <Periods list={data.patyayini} />
      </Card>

      <Card title="Month by month" info={() => say(data.keys.months, 'Monthly charts and month lords')}>
        <ul className="flex flex-col gap-1">
          {data.months.map((m) => (
            <li key={m.month} className="text-xs flex justify-between gap-2 px-2 min-h-8 items-center">
              <span className="font-bold">Month {m.month} · {formatDay(m.start)}</span>
              <span className="text-white/60">Lagna {RASHI_NAMES[m.lagnaRashi - 1]} · lord {P[m.lord]}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
