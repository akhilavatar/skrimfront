import { describe, it, expect } from 'vitest';
import { MAHAYUGA, MANVANTARA, KALPA, BRAHMA_LIFE, kaliYear, kaliLeft, inWords, inIndian } from './time';

describe('Puranic time', () => {
  it('matches the texts\' numbers', () => {
    expect(MAHAYUGA).toBe(4_320_000);
    expect(MANVANTARA).toBe(306_720_000);
    expect(KALPA).toBe(4_320_000_000);
    expect(BRAHMA_LIFE).toBe(311_040_000_000_000);
    // 14 Manus with 15 dawns of a Satya Yuga's length make one kalpa.
    expect(14 * MANVANTARA + 15 * 1_728_000).toBe(KALPA);
  });
  it('counts the Kali Yuga from 3102 BCE', () => {
    expect(kaliYear(2027)).toBe(5128);
    expect(kaliLeft(2027)).toBe(432_000 - 5128);
  });
  it('writes big numbers in words and Indian grouping', () => {
    expect(inWords(KALPA)).toBe('4.32 billion');
    expect(inWords(BRAHMA_LIFE)).toBe('311.04 trillion');
    expect(inIndian(MAHAYUGA)).toBe('43,20,000');
  });
});
