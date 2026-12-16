/**
 * Festivals and national days shown in the Social Calendar.
 *
 * Real dates only. Festivals that follow the lunar calendar change every
 * year, so each has an exact date per year (India, as published for the
 * year — some states mark a few of them a day earlier/later). Fixed-date
 * days repeat every year. Add the next year's lunar dates here before it
 * starts; a festival with no date for a year simply isn't shown.
 */
export interface Festival { id: string; name: string; emoji: string }

/** Same date every year. */
const FIXED: (Festival & { month: number; day: number })[] = [
  { id: 'new_year', name: 'New Year', emoji: '🎆', month: 1, day: 1 },
  { id: 'republic_day', name: 'Republic Day', emoji: '🇮🇳', month: 1, day: 26 },
  { id: 'independence_day', name: 'Independence Day', emoji: '🇮🇳', month: 8, day: 15 },
  { id: 'gandhi_jayanti', name: 'Gandhi Jayanti', emoji: '🕊️', month: 10, day: 2 },
  { id: 'christmas', name: 'Christmas', emoji: '🎄', month: 12, day: 25 },
];

/** Changes every year: [YYYY-MM-DD, festival]. */
const DATED: [string, Festival][] = [
  // 2026 (rest of the year)
  ['2026-11-24', { id: 'guru_nanak_jayanti', name: 'Guru Nanak Jayanti', emoji: '🙏' }],
  // 2027
  ['2027-01-15', { id: 'makar_sankranti', name: 'Makar Sankranti / Pongal', emoji: '🪁' }],
  ['2027-03-06', { id: 'maha_shivaratri', name: 'Maha Shivaratri', emoji: '🔱' }],
  ['2027-03-09', { id: 'eid_al_fitr', name: 'Eid al-Fitr', emoji: '🌙' }],
  ['2027-03-22', { id: 'holi', name: 'Holi', emoji: '🎨' }],
  ['2027-05-17', { id: 'eid_al_adha', name: 'Eid al-Adha (Bakrid)', emoji: '🌙' }],
  ['2027-08-17', { id: 'raksha_bandhan', name: 'Raksha Bandhan', emoji: '🧵' }],
  ['2027-08-25', { id: 'janmashtami', name: 'Janmashtami', emoji: '🪈' }],
  ['2027-09-04', { id: 'ganesh_chaturthi', name: 'Ganesh Chaturthi', emoji: '🐘' }],
  ['2027-10-09', { id: 'dussehra', name: 'Dussehra', emoji: '🏹' }],
  ['2027-10-29', { id: 'diwali', name: 'Diwali', emoji: '🪔' }],
  ['2027-11-13', { id: 'guru_nanak_jayanti', name: 'Guru Nanak Jayanti', emoji: '🙏' }],
  // 2028 (Low round 8, CAL-B05). India dates from a published 2028 holiday
  // list; the two Eids are tentative there, as they always are this early.
  // Guru Nanak Jayanti 2028 wasn't listed, so it's left out for now.
  ['2028-01-15', { id: 'makar_sankranti', name: 'Makar Sankranti / Pongal', emoji: '🪁' }],
  ['2028-02-23', { id: 'maha_shivaratri', name: 'Maha Shivaratri', emoji: '🔱' }],
  ['2028-02-27', { id: 'eid_al_fitr', name: 'Eid al-Fitr', emoji: '🌙' }],
  ['2028-03-11', { id: 'holi', name: 'Holi', emoji: '🎨' }],
  ['2028-05-06', { id: 'eid_al_adha', name: 'Eid al-Adha (Bakrid)', emoji: '🌙' }],
  ['2028-08-05', { id: 'raksha_bandhan', name: 'Raksha Bandhan', emoji: '🧵' }],
  ['2028-08-13', { id: 'janmashtami', name: 'Janmashtami', emoji: '🪈' }],
  ['2028-08-23', { id: 'ganesh_chaturthi', name: 'Ganesh Chaturthi', emoji: '🐘' }],
  ['2028-09-27', { id: 'dussehra', name: 'Dussehra', emoji: '🏹' }],
  ['2028-10-17', { id: 'diwali', name: 'Diwali', emoji: '🪔' }],
];

/** The last day this file has festival dates for (a test warns a year ahead). */
export function lastDatedFestivalDay(): string {
  return DATED.map(([iso]) => iso).sort().slice(-1)[0];
}

export interface UpcomingFestival extends Festival { date: Date; month: number; day: number; daysUntil: number }

/** Today's date in India (the calendar's time zone), at local midnight. */
export function indiaToday(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value);
  return new Date(get('year'), get('month') - 1, get('day'));
}

/** Festivals from today up to `withinDays` days ahead, soonest first. */
export function getUpcomingFestivals(withinDays: number, now: Date = new Date()): UpcomingFestival[] {
  const today = indiaToday(now);
  const dayMs = 86_400_000;
  const out: UpcomingFestival[] = [];
  const push = (f: Festival, date: Date) => {
    const daysUntil = Math.round((date.getTime() - today.getTime()) / dayMs);
    if (daysUntil >= 0 && daysUntil <= withinDays) out.push({ ...f, date, month: date.getMonth() + 1, day: date.getDate(), daysUntil });
  };
  for (const f of FIXED) {
    for (const y of [today.getFullYear(), today.getFullYear() + 1]) push(f, new Date(y, f.month - 1, f.day));
  }
  for (const [iso, f] of DATED) {
    const [y, m, d] = iso.split('-').map(Number);
    push(f, new Date(y, m - 1, d));
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
}
