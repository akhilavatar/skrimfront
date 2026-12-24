/**
 * Mitti — regions 2 to 10: their farms, crops, festivals and finale. Each
 * region has 10 farms of 100 seasons; the season maker makes all 1,000 of a
 * region from these, and the checker proves every one can be won.
 */
import type { SeasonKind } from './crops';
import type { FarmDef, RegionDef } from './maker';

type Fest = { name: string; crop: string; boost: number };
/** Regions 2 to 10 (the maker reads this; region 1 is in maker.ts). */
export const MORE_REGIONS: Record<number, RegionDef & { festivals: Record<SeasonKind, Fest[]> }> = {};

// ------------------------------------------------------------------ region 2: Godavari delta (Andhra Pradesh)
const GODAVARI: FarmDef[] = [
  { name: 'Paddy by the canal', layout: ['T.H.W..T', 'GFFF.FFF', 'GFFF.FFF', '........', 'PFFF.FFG', 'TGGG.GGT'], start: { water: 55, food: 56, life: 52 }, well: 80, wet: 1.2, crops: ['rice', 'urad', 'genda'] },
  { name: 'Coconut grove farm', layout: ['TTT.H.TT', 'TFFF.FFT', 'GFFF.FFG', '...W....', 'GFFF.FFG', 'TTTG.GTT'], start: { water: 50, food: 54, life: 58 }, well: 80, wet: 1.15, crops: ['rice', 'groundnut', 'urad', 'genda'] },
  { name: 'Village tank farm', layout: ['TG.H..GT', 'GFFFF.FF', 'PFFFF.FF', '........', 'PFFFF.FF', 'TGGG.GGT'], start: { water: 56, food: 52, life: 50 }, well: 70, wet: 1.2, crops: ['rice', 'urad', 'genda'] },
  { name: 'River island (lanka) plot', layout: ['GG.H.WGG', 'GFFF.FFG', 'GFFF.FFG', 'G.......', 'GFFF.FFG', 'TGGG.GGT'], start: { water: 60, food: 62, life: 54 }, well: 95, wet: 1.4, crops: ['rice', 'urad', 'groundnut', 'genda'] },
  { name: 'Salt-wind farm by the coast', layout: ['T..H.W.T', 'GFF.FFFG', 'GFF.FFFG', '........', 'GFF.FFFG', 'TTGG.GTT'], start: { water: 48, food: 46, life: 44 }, well: 65, wet: 1.1, crops: ['rice', 'groundnut', 'urad', 'genda'] },
  { name: 'Red sand uplands', layout: ['TGG.H.GT', 'GFFF.FFG', 'GFFF.FFW', '........', 'GFFF.FFG', 'TGGG.GGT'], start: { water: 40, food: 46, life: 46 }, well: 60, wet: 0.95, crops: ['groundnut', 'urad', 'rice', 'genda'] },
  { name: 'Banana and paddy farm', layout: ['TT.H.W.T', 'TFFFF.FF', 'GFFFF.FF', '........', 'PFFFF.FF', 'TTGG.GGT'], start: { water: 54, food: 56, life: 56 }, well: 85, wet: 1.2, crops: ['rice', 'urad', 'genda'] },
  { name: 'Old zamindar fields', layout: ['T.H..W.T', 'GFFF.FFF', 'GFFF.FFF', '........', 'GFFF.FFF', 'GFFF.FFF', 'TGGG.GGT'], start: { water: 50, food: 44, life: 42 }, well: 80, wet: 1.15, crops: ['rice', 'urad', 'groundnut', 'genda'] },
  { name: 'Mangrove edge farm', layout: ['TTG.H.GT', 'TFFF.FFG', 'PFFF.FFG', '....W...', 'PFFF.FFG', 'TTTG.GTT'], start: { water: 58, food: 50, life: 60 }, well: 70, wet: 1.3, crops: ['rice', 'urad', 'genda'] },
  { name: 'The delta family farm', layout: ['TG.H..W.T', 'GFFFF.FFF', 'GFFFF.FFF', '.........', 'PFFFF.FFF', 'GFFFF.FFF', 'TGGGG.GGT'], start: { water: 54, food: 52, life: 52 }, well: 85, wet: 1.2, crops: ['rice', 'urad', 'groundnut', 'genda'] },
];
MORE_REGIONS[2] = { farms: GODAVARI, crops: ['rice', 'urad', 'groundnut', 'genda'], finale: 'Pushkaralu', heat: 0.35, festivals: {
  kharif: [{ name: 'Vinayaka Chavithi', crop: 'genda', boost: 1.7 }, { name: 'Dasara', crop: 'genda', boost: 1.6 }],
  rabi: [{ name: 'Sankranti', crop: 'rice', boost: 1.35 }, { name: 'Sankranti', crop: 'urad', boost: 1.3 }],
  zaid: [{ name: 'Ugadi', crop: 'urad', boost: 1.3 }],
} };
