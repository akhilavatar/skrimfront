/** History sync between your own devices: what's sent, chunking, merging. */
import { describe, it, expect } from 'vitest';
import { prepareHistory, chunkHistory, mergeHistory } from '../historySync';

describe('historySync', () => {
  it('drops device-only bits but keeps what the other device needs to show and decrypt', () => {
    const [m] = prepareHistory([{ id: 'p1', type: 'photo', sender: 'me', uri: 'blob:x', status: 'read', seenBy: ['u'], cdnUrl: 'https://cdn/x', fileKey: 'k', createdAt: 1 } as any]);
    expect(m.uri).toBeUndefined();
    expect(m.status).toBeUndefined();
    expect(m.seenBy).toBeUndefined();
    expect(m).toMatchObject({ cdnUrl: 'https://cdn/x', fileKey: 'k', uploadProgress: 0 });
  });

  it('keeps only the last 100 and skips undecryptable placeholders', () => {
    const msgs = Array.from({ length: 120 }, (_, i) => ({ id: `m${i}`, type: 'text', text: 'x', sender: 'me', createdAt: i } as any));
    msgs.push({ id: 'undecryptable_1', type: 'text', sender: 'them' } as any);
    const out = prepareHistory(msgs);
    expect(out).toHaveLength(100);
    expect(out[0].id).toBe('m20');
  });

  it('splits into chunks that each fit one encrypted envelope', () => {
    const items = Array.from({ length: 50 }, (_, i) => ({ id: `m${i}`, type: 'text', sender: 'me', text: 'y'.repeat(500) }));
    const chunks = chunkHistory(items, 9000);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.flat()).toHaveLength(50);
    for (const c of chunks) expect(JSON.stringify(c).length).toBeLessThan(9000 + 600);
  });

  it('merges in time order without duplicates, ignoring junk', () => {
    const current = [{ id: 'b', type: 'text', sender: 'me', createdAt: 20 }, { id: 'd', type: 'text', sender: 'them', createdAt: 40 }] as any[];
    const merged = mergeHistory(current, [
      { id: 'a', type: 'text', sender: 'them', createdAt: 10 },
      { id: 'b', type: 'text', sender: 'me', createdAt: 20 },
      { id: 'c', type: 'text', sender: 'me', createdAt: 30 },
      { id: 'x', type: 'text', sender: 'hacker' },
      null,
    ]);
    expect(merged.map(m => m.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(mergeHistory(current, [])).toBe(current);
  });
});
