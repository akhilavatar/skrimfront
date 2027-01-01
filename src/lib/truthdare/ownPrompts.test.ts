import { describe, it, expect } from 'vitest';
import { checkOwnPrompt, addOwnPrompt, parseOwnPrompts, OWN_MAX_EACH } from './ownPrompts';

describe('Truth or Dare: your own questions', () => {
  it('cleans and checks what you write', () => {
    expect(checkOwnPrompt('  What is   your dream trip? ')).toEqual({ ok: true, text: 'What is your dream trip?' });
    expect(checkOwnPrompt('hi').ok).toBe(false);
    expect(checkOwnPrompt('x'.repeat(200)).ok).toBe(false);
    expect(checkOwnPrompt('Visit www.example.com now please').ok).toBe(false);
    expect(checkOwnPrompt('Send a nude photo to someone').ok).toBe(false);
    expect(checkOwnPrompt('Kiss the frog on the strip of land').ok).toBe(true);
  });
  it('adds without repeats and up to the limit', () => {
    let list = { truths: [] as string[], dares: [] as string[] };
    const a = addOwnPrompt(list, 'dare', 'Sing your favourite song loudly');
    expect(a.ok).toBe(true);
    if (a.ok) list = a.list;
    expect(addOwnPrompt(list, 'dare', 'sing your favourite song LOUDLY').ok).toBe(false);
    const full = { truths: Array.from({ length: OWN_MAX_EACH }, (_, i) => `Question number ${i}`), dares: [] };
    expect(addOwnPrompt(full, 'truth', 'One more question here').ok).toBe(false);
  });
  it('reads a saved list safely', () => {
    expect(parseOwnPrompts(null)).toEqual({ truths: [], dares: [] });
    expect(parseOwnPrompts('not json')).toEqual({ truths: [], dares: [] });
    expect(parseOwnPrompts(JSON.stringify({ truths: ['What makes you laugh?', 5, 'nude pics please now'], dares: 'x' }))).toEqual({ truths: ['What makes you laugh?'], dares: [] });
  });
});
