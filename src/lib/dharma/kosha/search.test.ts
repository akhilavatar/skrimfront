import { describe, it, expect } from 'vitest';
import { fold, searchEntries } from './search';
import type { KoshaEntry } from './types';

const e = (id: string, name: string, extra: Partial<KoshaEntry> = {}): KoshaEntry => ({ id, vol: 4, type: 'deity', name, short: '', ...extra });

describe('Gyana Kosha search', () => {
  it('folds spellings together', () => {
    expect(fold('Śiva')).toBe(fold('Shiva'));
    expect(fold('Shiva')).toBe('siva');
    expect(fold('Ṛgveda')).toBe('rgveda');
  });
  it('finds by name, other names and Devanagari', () => {
    const all = [e('deity.shiva', 'Shiva', { sa: 'शिव', alt: ['Mahadeva'] }), e('deity.vishnu', 'Vishnu', { short: 'The preserver' })];
    expect(searchEntries(all, 'shiva')[0].id).toBe('deity.shiva');
    expect(searchEntries(all, 'mahadev')[0].id).toBe('deity.shiva');
    expect(searchEntries(all, 'शिव')[0].id).toBe('deity.shiva');
    expect(searchEntries(all, 'preserver')[0].id).toBe('deity.vishnu');
    expect(searchEntries(all, 'zzz')).toEqual([]);
  });
  it('puts name matches before description matches', () => {
    const all = [e('a', 'Lakshmi', { short: 'Consort of Vishnu' }), e('b', 'Vishnu')];
    expect(searchEntries(all, 'vishnu').map((x) => x.id)).toEqual(['b', 'a']);
  });
});
