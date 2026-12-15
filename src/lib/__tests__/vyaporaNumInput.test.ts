import { describe, it, expect } from 'vitest';
import { numInput } from '../vyaporaApi';

// VYA-B02: number boxes never take a minus sign and keep one dot, two decimals.
describe('numInput', () => {
  it('refuses a minus sign and keeps the last value', () => {
    expect(numInput('-5', '12')).toBe('12');
    expect(numInput('1-2', '1')).toBe('1');
  });
  it('keeps digits, one dot and two decimals', () => {
    expect(numInput('12.345', '12.3')).toBe('12.34');
    expect(numInput('1.2.3', '1.2')).toBe('1.23');
    expect(numInput('₹1,500', '')).toBe('1500');
    expect(numInput('', '5')).toBe('');
  });
  it('can drop decimals for whole-number boxes', () => {
    expect(numInput('7.5', '7', 0)).toBe('7');
  });
});
