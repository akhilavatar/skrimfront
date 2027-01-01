import { describe, it, expect } from 'vitest';
import { watermarkLabel, watermarkTileUrl } from '../veil/watermark';

describe('Veil photo watermark (Connect & Veil round 6)', () => {
  it('shows the viewer @username and the date', () => {
    expect(watermarkLabel('ravi_k', new Date(2027, 0, 1))).toBe('@ravi_k · 1 Jan 2027');
  });
  it('drops odd characters and falls back to Skrim', () => {
    expect(watermarkLabel('<b>x</b>', new Date(2027, 11, 31))).toBe('@bxb · 31 Dec 2027');
    expect(watermarkLabel(null, new Date(2027, 5, 9))).toBe('Skrim · 9 Jun 2027');
  });
  it('makes a safe inline SVG tile', () => {
    const url = watermarkTileUrl('@a&b · 1 Jan 2027');
    expect(url.startsWith('url("data:image/svg+xml')).toBe(true);
    expect(decodeURIComponent(url)).toContain('@a&amp;b');
  });
});
