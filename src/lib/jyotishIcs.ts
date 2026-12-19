/**
 * Jyotish Mitra round 7 — turn calendar items into an .ics file that phone
 * and computer calendars can import. All-day items use the local date;
 * timed items (eclipses) use UTC.
 */
export interface IcsItem {
  uid: string;
  title: string;
  description?: string;
  /** YYYY-MM-DD for an all-day item. */
  date?: string;
  /** ISO times for a timed item. */
  start?: string;
  end?: string;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const utc = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Lines longer than 75 octets are folded, as RFC 5545 asks. */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join('\r\n');
}

function nextDay(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

export function buildIcs(calendarName: string, items: IcsItem[], now = new Date()): string {
  const stamp = utc(now.toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Skrim//Jyotish Mitra//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(calendarName)}`];
  for (const it of items) {
    lines.push('BEGIN:VEVENT', `UID:${it.uid}@jyotish.skrim`, `DTSTAMP:${stamp}`, `SUMMARY:${esc(it.title)}`);
    if (it.date) {
      lines.push(`DTSTART;VALUE=DATE:${it.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${nextDay(it.date)}`, 'TRANSP:TRANSPARENT');
    } else if (it.start) {
      lines.push(`DTSTART:${utc(it.start)}`, `DTEND:${utc(it.end ?? it.start)}`);
    }
    if (it.description) lines.push(`DESCRIPTION:${esc(it.description)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadIcs(fileName: string, ics: string): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
