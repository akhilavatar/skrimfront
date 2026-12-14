import { describe, it, expect } from 'vitest';
import { chatDayKey, chatDayLabel, chatDaySeparators } from '../chatDayLabel';

// Fixed "now": Sunday 6 Dec 2026, 00:30 local time (just after midnight).
const NOW = new Date(2026, 11, 6, 0, 30).getTime();
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).getTime();

describe('chatDayLabel', () => {
  it('labels today and yesterday by local calendar day, not 24h windows', () => {
    expect(chatDayLabel(at(2026, 11, 6, 0, 5), NOW, 'en-GB')).toBe('Today');
    // 23:55 the previous evening is only 35 minutes ago but is Yesterday.
    expect(chatDayLabel(at(2026, 11, 5, 23, 55), NOW, 'en-GB')).toBe('Yesterday');
    expect(chatDayLabel(at(2026, 11, 5, 0, 1), NOW, 'en-GB')).toBe('Yesterday');
  });

  it('uses the weekday name for 2–6 days ago', () => {
    expect(chatDayLabel(at(2026, 11, 4), NOW, 'en-GB')).toBe('Friday');
    expect(chatDayLabel(at(2026, 10, 30), NOW, 'en-GB')).toBe('Monday');
  });

  it('uses a short date for older messages, year only when not this year', () => {
    expect(chatDayLabel(at(2026, 10, 29), NOW, 'en-GB')).toBe('29 Nov');
    expect(chatDayLabel(at(2026, 0, 3), NOW, 'en-GB')).toBe('3 Jan');
    expect(chatDayLabel(at(2025, 11, 31), NOW, 'en-GB')).toBe('31 Dec 2025');
  });

  it('handles the new-year boundary', () => {
    const newYear = new Date(2027, 0, 1, 0, 10).getTime();
    expect(chatDayLabel(at(2026, 11, 31, 23, 50), newYear, 'en-GB')).toBe('Yesterday');
    expect(chatDayLabel(at(2026, 11, 27), newYear, 'en-GB')).toBe('Sunday');
    expect(chatDayLabel(at(2026, 11, 20), newYear, 'en-GB')).toBe('20 Dec 2026');
  });

  it('returns null for missing/invalid timestamps', () => {
    expect(chatDayLabel(undefined, NOW)).toBeNull();
    expect(chatDayLabel(NaN, NOW)).toBeNull();
    expect(chatDayLabel('123', NOW)).toBeNull();
    expect(chatDayKey(0)).toBeNull();
  });
});

describe('chatDaySeparators', () => {
  it('starts a group at each new local day; untimed messages stay in the previous day', () => {
    const seps = chatDaySeparators(
      [undefined, at(2026, 11, 4, 9), at(2026, 11, 4, 18), undefined, at(2026, 11, 5, 23, 55), at(2026, 11, 6, 0, 2)],
      NOW,
      'en-GB',
    );
    expect(seps).toEqual([null, 'Friday', null, null, 'Yesterday', 'Today']);
  });

  it('produces nothing for an empty chat', () => {
    expect(chatDaySeparators([], NOW)).toEqual([]);
  });
});
