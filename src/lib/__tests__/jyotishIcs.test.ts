/** Jyotish Mitra round 7 — .ics export. */
import { describe, it, expect } from 'vitest';
import { buildIcs } from '../jyotishIcs';

describe('buildIcs', () => {
  const ics = buildIcs('Jyotish Mitra 2025', [
    { uid: 'diwali-2025-10-20', title: 'Diwali (Lakshmi Puja)', date: '2025-10-20', description: 'Ashwin (Amanta)' },
    { uid: 'eclipse-x', title: 'Total lunar eclipse', start: '2025-09-07T16:28:00.000Z', end: '2025-09-07T19:55:00.000Z' },
    { uid: 'long', title: `A very long name, with commas; and semicolons ${'x'.repeat(80)}`, date: '2025-12-31' },
  ], new Date('2025-01-01T00:00:00.000Z'));
  const lines = ics.split('\r\n');

  it('has one event per item with all-day and timed forms', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain('DTSTART;VALUE=DATE:20251020');
    expect(ics).toContain('DTEND;VALUE=DATE:20251021');
    expect(ics).toContain('DTSTART:20250907T162800Z');
    expect(ics).toContain('DTEND;VALUE=DATE:20260101');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('escapes commas and semicolons and folds long lines', () => {
    expect(ics).toContain('A very long name\\, with commas\\; and semicolons');
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(75);
  });
});
