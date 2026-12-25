/**
 * Bharat 2047 City Builder — building looks from every part of India: how
 * homes look (Kerala tile roofs, Rajasthani sandstone with flat roofs,
 * Himalayan slate, Bengal's curved roofs, Goa's bright walls, bamboo homes
 * on stilts from the north-east) and how a place of worship looks (a
 * temple, a mosque, a church, a gurdwara, a stupa, a Jain temple, a fire
 * temple, or a mix where each one is different). Looks only: every place of
 * worship is the same block with the same score, and every faith's building
 * is open from the start, so none is ever a reward over another. Daily,
 * weekly and group cities are the same for everyone whatever they pick.
 */
import type { PickGroup } from '../arcade/settings';

export const HOME_STYLES: Record<string, { wall: string; roof: string; shape: 'tile' | 'flat' | 'slate' | 'curve' | 'bright' | 'stilt' }> = {
  kerala: { wall: '#fef3c7', roof: '#b91c1c', shape: 'tile' },
  rajasthan: { wall: '#e9b872', roof: '#d6a35c', shape: 'flat' },
  himalaya: { wall: '#e7e5e4', roof: '#475569', shape: 'slate' },
  bengal: { wall: '#fde68a', roof: '#a16207', shape: 'curve' },
  goa: { wall: '#38bdf8', roof: '#dc2626', shape: 'bright' },
  northeast: { wall: '#d9b382', roof: '#713f12', shape: 'stilt' },
};
export const FAITHS = ['mix', 'temple', 'mosque', 'church', 'gurdwara', 'stupa', 'jain', 'agiary'] as const;
export type Faith = (typeof FAITHS)[number];
const FAITH_COLOR: Record<string, string> = { mix: '#a3a3a3', temple: '#f97316', mosque: '#16a34a', church: '#e5e7eb', gurdwara: '#facc15', stupa: '#f8fafc', jain: '#fde68a', agiary: '#d6d3d1' };

const opens = (ids: string[], at: number[]) => ids.map((id, i) => ({ id, opensAt: at[i] }));
export const HOME_GROUP: PickGroup = { key: 'home', options: opens(Object.keys(HOME_STYLES), [0, 20, 60, 150, 350, 800]).map((o) => ({ ...o, swatch: [HOME_STYLES[o.id].wall, HOME_STYLES[o.id].roof] })) };
/** every faith's building is open from the start */
export const FAITH_GROUP: PickGroup = { key: 'faith', options: FAITHS.map((id) => ({ id, opensAt: 0, swatch: [FAITH_COLOR[id]] })) };
export const LOOK_GROUPS = [HOME_GROUP, FAITH_GROUP];

export function looksOf(picks: Record<string, string>) {
  const h = HOME_STYLES[picks.home] ?? HOME_STYLES.kerala;
  const f = (FAITHS as readonly string[]).includes(picks.faith) ? (picks.faith as Faith) : 'mix';
  return { home: h, faith: f };
}
/** in a mix, each place of worship takes a look from its tile, so a city shows many faiths side by side */
export const faithAt = (f: Faith, cell: number): Exclude<Faith, 'mix'> => (f === 'mix' ? (FAITHS[1 + (cell % (FAITHS.length - 1))] as Exclude<Faith, 'mix'>) : f);
