import { describe, it, expect } from 'vitest';
import { calculateAge, validateDOB } from '../utils/age';
import { dropBrokenSavedMessages } from '../savedMessageGuard';
import { isValidAppPath } from '../appPath';
import { friendlyDeviceName } from '../deviceName';

describe('Low round 1 (sign-in and safety)', () => {
  it('TRM-B21: ages count from the local calendar date', () => {
    const now = new Date();
    const y = now.getFullYear() - 18;
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    expect(calculateAge(`${y}-${m}-${d}`)).toBe(18);
    expect(validateDOB('2999-01-01').valid).toBe(false);
    expect(validateDOB('2001-02-30').valid).toBe(false);
  });

  it('TRM-B24: broken saved messages are dropped, the rest kept', () => {
    const list = [
      { id: '1', sender: 'me', type: 'text', text: 'hi' },
      { id: '2', sender: 'them', type: 'poll' },
      { id: '3', sender: 'them', type: 'location', location: null },
      { id: '4', sender: 'me', type: 'contact_share', contact: { handle: 'asha' } },
      { id: '5', sender: 'me', type: 'poll', poll: { question: 'Q', options: [{ id: 'a', text: 'A' }] } },
      null,
    ];
    const out = dropBrokenSavedMessages(list as any[]);
    expect(out.map((m: any) => m.id)).toEqual(['1', '4', '5']);
    expect((out[2] as any).poll.options[0].votes).toEqual([]);
  });

  it('TRM-B28: malformed or oversized links are refused', () => {
    expect(isValidAppPath('/chat/abc-123')).toBe(true);
    expect(isValidAppPath('/profile/%E0%A4%A')).toBe(false);
    expect(isValidAppPath('/chat/' + 'x'.repeat(5000))).toBe(false);
    expect(isValidAppPath('/profile/%E0%A4%85')).toBe(true);
  });

  it('TRM-B25: browser strings become friendly names', () => {
    expect(friendlyDeviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36')).toBe('Chrome on Windows');
    expect(friendlyDeviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone');
    expect(friendlyDeviceName('Asha’s laptop')).toBe('Asha’s laptop');
    expect(friendlyDeviceName('')).toBe('Unknown device');
  });
});
