/**
 * Mitti — names in the player's language: seasons, farms, crops, challenges,
 * what opened, festivals. The season maker writes English; the screen shows
 * these instead (falling back to English where a text is missing).
 */
import { cropOf } from './crops';
import { FAMILY, farmsOf } from './maker';
import { T } from './i18n';
import type { SeasonDef } from './sim';

type Tf = (k: string, v?: Record<string, string | number>) => string;
const has = (k: string) => !!T[k];

export const cropName = (t: Tf, id: string) => (has(`crop_${id}`) ? t(`crop_${id}`) : cropOf(id).name);
export const farmName = (t: Tf, region: number, farm: number) => (has(`farm_${region}_${farm}`) ? t(`farm_${region}_${farm}`) : farmsOf(region)[farm - 1]?.name ?? '');
export const festivalName = (t: Tf, name: string) => { const k = `fest_${name.replace(/\s+/g, '')}`; return has(k) ? t(k) : name; };

export function seasonName(t: Tf, s: SeasonDef, special?: 'daily' | 'weekly' | 'free'): string {
  if (special === 'free') return t('name_free');
  const m = s.meta;
  let n = s.name;
  if (!m && has(`hm_${s.id}`)) n = t(`hm_${s.id}`);
  else if (m?.finale === 'region') n = s.region === 1 ? t('name_regionFinale') : t('name_regionFinaleAny', { fest: festivalName(t, m.finaleFest ?? '') });
  else if (m?.goalId && has(`gk_${m.goalId}`)) n = m.finale === 'farm' ? t('name_farmFinale', { g: t(`gk_${m.goalId}`) }) : t(`gk_${m.goalId}`);
  if (special === 'daily') return t('name_daily', { g: n });
  if (special === 'weekly') return t('name_weekly', { g: m?.challengeKind ? t(`ch_${m.challengeKind}`) : n });
  return n;
}

export function challengeName(t: Tf, s: SeasonDef): string | undefined {
  const k = s.meta?.challengeKind;
  return k ? t('challengeLine', { c: t(`ch_${k}`) }) : s.meta?.challenge;
}

export function unlockText(t: Tf, s: SeasonDef): string | undefined {
  const u = s.meta?.unlock;
  if (!u) return s.meta?.newThing;
  switch (u.kind) {
    case 'helper': return t('un_helper', { who: t(`fam_${Math.max(0, FAMILY.indexOf(u.who ?? ''))}`) });
    case 'variety': return t('un_variety', { crop: cropName(t, u.crop ?? 'jowar') });
    case 'well': return t('un_well');
    case 'stock': return t(`un_stock_${u.item}`);
    case 'seeds': return t('un_seeds');
    case 'animal': return t(`un_animal_${u.animal}`);
    default: return s.meta?.newThing;
  }
}
