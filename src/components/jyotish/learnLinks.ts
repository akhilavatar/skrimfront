/**
 * Jyotish Mitra round 49 — where a Learn page's "See it in your chart" goes.
 * The reader's own Kundli (the profile marked as them, else the first one),
 * or today's Panchang for the Panchang topics.
 */
import type { BirthProfile, LearnChartLink } from '../../lib/jyotishApi';

/** The profile to show: the reader's own, else the first saved one. */
export function pickProfile(profiles: Pick<BirthProfile, 'id' | 'relation'>[]): string | null {
  return (profiles.find((p) => p.relation === 'self') ?? profiles[0])?.id ?? null;
}

/** The app path for a chart link. With no saved profile, Jyotish Mitra's home, where one is added. */
export function chartPath(link: LearnChartLink, profileId: string | null): string {
  if (link === 'panchang') return '/jyotish/panchang';
  if (!profileId) return '/jyotish';
  const base = `/jyotish/kundli/${encodeURIComponent(profileId)}`;
  return link === 'kundli' ? base : `${base}/${link}`;
}

/** "learn.nakshatra.4" → ["nakshatra", "4"]. */
export function learnKeyParts(key: string): [string, string] | null {
  const m = /^learn\.([a-z]+)\.([A-Za-z0-9_]+)$/.exec(key);
  return m ? [m[1], m[2]] : null;
}

/** English group names until the app words come in the reader's language. */
export const GROUP_TITLE: Record<string, string> = {
  nakshatra: '27 Nakshatras', rashi: '12 Rashis', graha: '9 Planets', house: '12 Houses', tithi: 'Tithis', vara: 'Weekdays',
  pyoga: 'Daily yogas', karana: 'Karanas', yoga: 'Yogas in the chart', dosha: 'Doshas', dasha: 'Dashas', varga: 'Divisional charts',
};

/**
 * Round 50: Learn's word list links each word that has a full page (or a group
 * of pages) to it. Keys are the glossary ids; values are "group" or "group/id".
 */
export const GLOSSARY_PAGES: Record<string, string> = {
  nakshatra: 'nakshatra', pada: 'nakshatra', rashi: 'rashi', graha: 'graha', bhava: 'house', kundli: 'house', lagna: 'house/1',
  rahu_ketu: 'graha/rahu', tithi: 'tithi', karana: 'karana', nitya_yoga: 'pyoga', panchang: 'tithi', yoga: 'yoga',
  dosha: 'dosha', manglik: 'dosha/manglik', sade_sati: 'dosha/sade_sati', dhaiya: 'dosha/sade_sati',
  dasha: 'dasha/vimshottari', antardasha: 'dasha/antardasha', pratyantar: 'dasha/pratyantar',
  varga: 'varga', navamsa: 'varga/D9', dasamsa: 'varga/D10',
};

/** The address of a word's full page, or null when it has none (or that page isn't in the list). */
export function glossaryPage(glossaryKey: string, groups: { id: string; topics: { id: string }[] }[]): string | null {
  const target = GLOSSARY_PAGES[glossaryKey.replace(/^glossary\./, '')];
  if (!target) return null;
  const [g, id] = target.split('/');
  const group = groups.find((x) => x.id === g);
  if (!group) return null;
  if (!id) return `/jyotish/learn?group=${encodeURIComponent(g)}`;
  return group.topics.some((t) => t.id === id) ? `/jyotish/learn/${g}/${encodeURIComponent(id)}` : null;
}
