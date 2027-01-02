/**
 * Gyana Kosha: checks every record in every data file, so a typo in an id or
 * a link is caught here and not by someone tapping a dead button.
 */
import { describe, it, expect } from 'vitest';
import { DATA_FILES, VOLUME_FILES, loadAll, loadVolume, entryById } from './index';
import { STORIES } from '../stories';
import { GITA_CHAPTER_VERSES } from './testData';

describe('Gyana Kosha data', async () => {
  const all = await loadAll();
  const ids = new Set(all.map((e) => e.id));

  it('has entries', () => { expect(all.length).toBeGreaterThan(20); });

  it('has unique ids of the form kind.slug', () => {
    expect(ids.size).toBe(all.length);
    for (const e of all) expect(e.id).toMatch(/^[a-z]+\.[a-z0-9-]+$/);
  });

  it('puts every entry in a volume whose files load it', () => {
    for (const e of all) {
      expect(e.vol).toBeGreaterThanOrEqual(1);
      expect(e.vol).toBeLessThanOrEqual(17);
      expect(VOLUME_FILES[e.vol], `${e.id} is in volume ${e.vol}, which has no files`).toBeTruthy();
    }
  });

  it('only links to entries that exist', () => {
    for (const e of all) {
      for (const r of e.rel ?? []) expect(ids.has(r.id), `${e.id} → ${r.id}`).toBe(true);
      for (const l of e.list ?? []) if (l.id) expect(ids.has(l.id), `${e.id} list → ${l.id}`).toBe(true);
    }
  });

  it('only links to stories and Gita verses that exist', () => {
    for (const e of all) {
      const story = e.links?.story;
      if (story) {
        const [yuga, id] = story.split('.');
        const list = (STORIES as Record<string, { id: string }[]>)[yuga];
        expect(list?.some((c) => c.id === id), `${e.id} story ${story}`).toBe(true);
      }
      const gita = e.links?.gita;
      if (gita) {
        const [c, v] = gita.split('.').map(Number);
        expect(c >= 1 && c <= 18 && v >= 1 && v <= GITA_CHAPTER_VERSES[c - 1], `${e.id} gita ${gita}`).toBe(true);
      }
    }
  });

  it('gives every entry a name and a one-line summary', () => {
    for (const e of all) {
      expect(e.name.length, e.id).toBeGreaterThan(1);
      expect(e.short.length, e.id).toBeGreaterThan(8);
      expect(e.short.length, `${e.id} short is too long`).toBeLessThan(140);
    }
  });

  it('keeps map points inside South and South-East Asia, and never claims more than town level', () => {
    for (const e of all) {
      const p = e.place;
      if (p?.lat == null) continue;
      expect(p.lat, e.id).toBeGreaterThan(-11);
      expect(p.lat, e.id).toBeLessThan(38);
      expect(p.lng!, e.id).toBeGreaterThan(60);
      expect(p.lng!, e.id).toBeLessThan(125);
      expect(String(p.lat).split('.')[1]?.length ?? 0, `${e.id} is more precise than town level`).toBeLessThanOrEqual(2);
    }
  });

  it('loads a volume and finds entries by id', async () => {
    const v1 = await loadVolume(1);
    expect(v1.every((e) => e.vol === 1)).toBe(true);
    expect((await entryById('scripture.rigveda'))?.name).toBe('Rigveda');
    expect(await entryById('nope.nothing')).toBeNull();
    expect(Object.keys(DATA_FILES).length).toBeGreaterThan(0);
  });
});
