/**
 * Gyana Kosha: every entry page and the library home render without
 * throwing (server-side render, so no browser is needed).
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { EntryPage, GyanaKosha } from './GyanaKosha';
import { loadAll } from '../../../lib/dharma/kosha';

describe('Gyana Kosha pages', async () => {
  const all = await loadAll();
  it('renders the library home', () => {
    const html = renderToString(<GyanaKosha onClose={() => {}} links={{}} extras={false} />);
    expect(html).toContain('Gyana Kosha');
    expect(html).toContain('Vedas and Vedic knowledge');
  });
  it('renders every entry page', () => {
    for (const e of all) {
      const html = renderToString(<EntryPage e={e} onOpen={() => {}} links={{ onStory: () => {}, onGita: () => {}, onJyotish: () => {}, onYuga: () => {} }} />);
      expect(html, e.id).toContain(e.name.replace(/&/g, '&amp;').replace(/'/g, '&#x27;'));
    }
    expect(all.length).toBeGreaterThan(300);
  });
});
