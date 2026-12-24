import { describe, expect, it } from 'vitest';
import { GITA_LINES, SCENES, sceneAt, visible } from './story';
import { FAMILY, KAURAVAS } from './roster';

describe('Dharmakshetra story', () => {
  it('story text stays hidden on the live site until a scholar checks it', () => {
    const live = { checked: new Set<string>(), showDrafts: false, all: false };
    expect(visible('p1_return', live)).toEqual({ show: false, draft: true });
    expect(visible('p1_return', { ...live, checked: new Set(['p1_return']) })).toEqual({ show: true, draft: false });
    expect(visible('roster', { ...live, showDrafts: true })).toEqual({ show: true, draft: true });
    expect(visible('gita', { ...live, all: true }).show).toBe(true);
  });
  it('scenes have unique ids, Krishna never appears as a warrior, and the Gita shows the original with its meaning', () => {
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    for (const s of SCENES) for (const p of s.panels) for (const f of p.figures) if (f.label === 'Krishna') expect(f.kind).toBe('krishna');
    expect(GITA_LINES.length).toBeGreaterThan(0);
    for (const g of GITA_LINES) { expect(g.sa).toMatch(/[\u0900-\u097F]/); expect(g.meaning.length).toBeGreaterThan(20); }
    expect(sceneAt(1000, true)?.id).toBe('p1_after');
  });
  it('the roster has a card for each of the hundred sons, plus their sister and half-brother', () => {
    expect(KAURAVAS.length).toBe(100);
    expect(new Set(KAURAVAS.map((k) => k.name)).size).toBe(100);
    expect(FAMILY.map((f) => f.name)).toEqual(['Duhshala', 'Yuyutsu']);
  });
});
