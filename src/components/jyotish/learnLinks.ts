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
