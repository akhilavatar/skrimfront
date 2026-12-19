/**
 * Jyotish Mitra round 16 — wraps the Jyotish screens so the reader's language
 * sets the text direction (Urdu, Kashmiri, Sindhi, Arabic, Persian and Hebrew
 * read right to left) and the lang attribute (for screen readers and fonts).
 * `display: contents` keeps the layout exactly as before.
 */
import React from 'react';
import { Outlet } from 'react-router-dom';
import { useJyotishLang } from '../../hooks/useJyotishUi';
import { JYOTISH_RTL } from '../../lib/jyotishApi';

export default function JyotishLang() {
  const lang = useJyotishLang();
  return (
    <div lang={lang} dir={JYOTISH_RTL.has(lang) ? 'rtl' : 'ltr'} style={{ display: 'contents' }}>
      <Outlet />
    </div>
  );
}
