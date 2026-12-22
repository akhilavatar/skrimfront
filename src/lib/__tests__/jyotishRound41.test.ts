/** Jyotish Mitra round 41 — the night-sky look covers every Jyotish screen and brightens faint text. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../components/jyotish/jyotishNight.css', import.meta.url), 'utf8');
const wrapper = readFileSync(new URL('../../components/jyotish/JyotishLang.tsx', import.meta.url), 'utf8');

describe('round 41 night sky', () => {
  it('the Jyotish wrapper turns the look on', () => {
    expect(wrapper).toContain("import './jyotishNight.css'");
    expect(wrapper).toContain('data-jyotish-night');
  });

  it('every faint text shade used on the Jyotish screens is brightened', () => {
    for (const shade of ['30', '35', '40', '45', '50', '55', '60', '65', '70', '75', '80', '85', '90']) {
      expect(css, shade).toContain(`.text-white\\/${shade}`);
    }
  });

  it('small print grows and cards get a clearer edge', () => {
    for (const cls of ['.text-\\[10px\\]', '.text-\\[11px\\]', '.text-xs', '.text-sm', '.glass-panel', '.border-white\\/10']) {
      expect(css, cls).toContain(cls);
    }
  });

  it('nothing is put in a cascade layer or forced with !important', () => {
    expect(css).not.toMatch(/@layer/);
    expect(css).not.toMatch(/!important/);
  });
});
