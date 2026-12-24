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

// ------------------------------------------------------------------ region 3: Gangetic plain
const GANGETIC: FarmDef[] = [
  { name: 'Wheat fields by the village pond', layout: ['T.H.W..T',  'GFFF.FFF',  'GFFF.FFF',  '........',  'PFFF.FFG',  'TGGG.GGT'], start: { water: 50, food: 55, life: 48 }, well: 80, wet: 1.0, crops: ['wheat',  'rice',  'masoor',  'moong',  'genda'] },
  { name: 'Yellow mustard farm', layout: ['TG.H..GT',  'GFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'TGGW.GGT'], start: { water: 48, food: 52, life: 46 }, well: 75, wet: 0.95, crops: ['mustard',  'wheat',  'maize',  'moong',  'genda'] },
  { name: 'On the banks of the Ganga', layout: ['TGG.H.GT',  'GFFF.FFG',  'PFFF.FFW',  '........',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 56, food: 60, life: 52 }, well: 90, wet: 1.15, crops: ['rice',  'wheat',  'masoor',  'moong',  'genda'] },
  { name: 'Floodplain (diara) farm', layout: ['T.H.W..T',  'GFFF.FFF',  'GFFF.FFF',  '........',  'PFFF.FFG',  'TGGG.GGT'], start: { water: 60, food: 62, life: 50 }, well: 95, wet: 1.35, crops: ['rice',  'maize',  'masoor',  'moong',  'genda'] },
  { name: 'Brick-kiln road farm', layout: ['TG.H..GT',  'GFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'TGGW.GGT'], start: { water: 42, food: 42, life: 40 }, well: 70, wet: 0.9, crops: ['wheat',  'maize',  'mustard',  'moong',  'genda'] },
  { name: 'Old mango orchard farm', layout: ['TGG.H.GT',  'GFFF.FFG',  'PFFF.FFW',  '........',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 50, food: 54, life: 58 }, well: 80, wet: 1.0, crops: ['wheat',  'rice',  'masoor',  'moong',  'genda'] },
  { name: 'Sugarcane-belt farm', layout: ['T..H.W.T',  'GFFF.FFG',  'GFFF.FFG',  '........',  'GFFF.FFG',  'GFFF.FFG',  'TTGG.GTT'], start: { water: 52, food: 48, life: 44 }, well: 85, wet: 1.05, crops: ['wheat',  'rice',  'maize',  'mustard',  'genda'] },
  { name: 'Grandmother\'s lentil field', layout: ['T.H.W..T',  'GFFF.FFF',  'GFFF.FFF',  '........',  'PFFF.FFG',  'TGGG.GGT'], start: { water: 46, food: 50, life: 50 }, well: 75, wet: 1.0, crops: ['masoor',  'wheat',  'rice',  'moong',  'genda'] },
  { name: 'Market town edge farm', layout: ['TG.H..GT',  'GFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'TGGW.GGT'], start: { water: 44, food: 46, life: 42 }, well: 75, wet: 0.95, crops: ['wheat',  'mustard',  'maize',  'moong',  'genda'] },
  { name: 'The joint family farm', layout: ['TG.H..W.T',  'GFFFF.FFF',  'GFFFF.FFF',  '.........',  'GFFFF.FFF',  'GFFFF.FFF',  'TGGGG.GGT'], start: { water: 50, food: 52, life: 50 }, well: 85, wet: 1.05, crops: ['wheat',  'rice',  'mustard',  'masoor',  'maize',  'moong',  'genda'] },
];
MORE_REGIONS[3] = { farms: GANGETIC, crops: ['wheat',  'rice',  'mustard',  'masoor',  'maize',  'moong',  'genda'], finale: 'Chhath', heat: 0.6, festivals: {
  kharif: [{ name: 'Diwali', crop: 'genda', boost: 1.7 }, { name: 'Chhath', crop: 'rice', boost: 1.3 }],
  rabi: [{ name: 'Holi', crop: 'wheat', boost: 1.3 }, { name: 'Holi', crop: 'mustard', boost: 1.3 }, { name: 'Khichdi', crop: 'masoor', boost: 1.3 }],
  zaid: [{ name: 'Satuani', crop: 'moong', boost: 1.3 }],
} };

// ------------------------------------------------------------------ region 4: Kerala coast
const KERALA: FarmDef[] = [
  { name: 'Homestead garden by the backwaters', layout: ['TTT.H.TT',  'TFFF.FFT',  'GFFF.FFG',  '...W....',  'PFFF.FFG',  'TTTG.GTT'], start: { water: 58, food: 56, life: 62 }, well: 85, wet: 1.45, crops: ['rice',  'banana',  'tapioca',  'cowpea',  'genda'] },
  { name: 'Kuttanad paddy below the sea', layout: ['TTG.H.GT',  'TFF.FFFG',  'PFF.FFFW',  '........',  'GFF.FFFG',  'TTTG.GTT'], start: { water: 64, food: 58, life: 54 }, well: 90, wet: 1.6, crops: ['rice',  'cowpea',  'genda'] },
  { name: 'Pepper vines on the hill', layout: ['TT.H..TT',  'TFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'TTGW.GTT'], start: { water: 52, food: 54, life: 64 }, well: 75, wet: 1.5, crops: ['pepper',  'tapioca',  'banana',  'cowpea',  'genda'] },
  { name: 'Banana and tapioca farm', layout: ['TTT.H.TT',  'TFFF.FFT',  'GFFF.FFG',  '...W....',  'PFFF.FFG',  'TTTG.GTT'], start: { water: 54, food: 56, life: 58 }, well: 80, wet: 1.4, crops: ['banana',  'tapioca',  'cowpea',  'rice',  'genda'] },
  { name: 'Coconut-lined plot by the canal', layout: ['TT.H.W.T',  'TFFF.FFT',  'TFFF.FFT',  '........',  'PFFF.FFG',  'PFFF.FFG',  'TTGG.GTT'], start: { water: 58, food: 54, life: 56 }, well: 85, wet: 1.45, crops: ['rice',  'tapioca',  'cowpea',  'genda'] },
  { name: 'Laterite slope farm', layout: ['TT.H..TT',  'TFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'TTGW.GTT'], start: { water: 46, food: 44, life: 50 }, well: 70, wet: 1.35, crops: ['tapioca',  'cowpea',  'pepper',  'genda'] },
  { name: 'Temple land paddy', layout: ['TTG.H.GT',  'TFF.FFFG',  'PFF.FFFW',  '........',  'GFF.FFFG',  'TTTG.GTT'], start: { water: 58, food: 58, life: 54 }, well: 85, wet: 1.5, crops: ['rice',  'banana',  'cowpea',  'genda'] },
  { name: 'Spice garden farm', layout: ['TTT.H.TT',  'TFFF.FFT',  'GFFF.FFG',  '...W....',  'PFFF.FFG',  'TTTG.GTT'], start: { water: 54, food: 56, life: 66 }, well: 80, wet: 1.5, crops: ['pepper',  'banana',  'tapioca',  'cowpea',  'genda'] },
  { name: 'Monsoon river bank', layout: ['TT.H.W.T',  'TFFF.FFT',  'TFFF.FFT',  '........',  'PFFF.FFG',  'PFFF.FFG',  'TTGG.GTT'], start: { water: 62, food: 60, life: 56 }, well: 95, wet: 1.6, crops: ['rice',  'banana',  'cowpea',  'genda'] },
  { name: 'The tharavad family farm', layout: ['TTG.H..WT',  'TFFFF.FFF',  'GFFFF.FFF',  '.........',  'PFFFF.FFF',  'GFFFF.FFF',  'TTGGG.GTT'], start: { water: 56, food: 56, life: 60 }, well: 90, wet: 1.45, crops: ['rice',  'banana',  'tapioca',  'pepper',  'cowpea',  'genda'] },
];
MORE_REGIONS[4] = { farms: KERALA, crops: ['rice',  'tapioca',  'banana',  'pepper',  'cowpea',  'genda'], finale: 'Onam', heat: 0.25, festivals: {
  kharif: [{ name: 'Onam', crop: 'banana', boost: 1.5 }, { name: 'Onam', crop: 'genda', boost: 1.8 }],
  rabi: [{ name: 'Makaravilakku', crop: 'banana', boost: 1.3 }],
  zaid: [{ name: 'Vishu', crop: 'cowpea', boost: 1.3 }, { name: 'Vishu', crop: 'banana', boost: 1.3 }],
} };

// ------------------------------------------------------------------ region 5: Thar desert
const THAR: FarmDef[] = [
  { name: 'Dhani by the johad', layout: ['TGG.H.GT',  'GFFF.FFG',  'PFFF.FFW',  '........',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 32, food: 40, life: 40 }, well: 55, wet: 0.5, crops: ['bajra',  'moth',  'guar',  'mustard',  'genda'] },
  { name: 'Khejri tree field', layout: ['GGT.H.GG',  'GFF.FFFG',  'GFF.FFFW',  '........',  'PFF.FFFG',  'GGTG.GTG'], start: { water: 30, food: 42, life: 46 }, well: 50, wet: 0.5, crops: ['bajra',  'guar',  'til',  'jeera',  'genda'] },
  { name: 'Sand dune edge farm', layout: ['T..H.W.T',  'GFFF.FFG',  'GFFF.FFG',  '........',  'PFFF.FFG',  'TGGG.GGT'], start: { water: 26, food: 34, life: 36 }, well: 45, wet: 0.4, crops: ['bajra',  'moth',  'til',  'genda'] },
  { name: 'Tanka water farm', layout: ['TG.H..GT',  'GFFFF.FF',  'PFFFF.FF',  '........',  'GFFFF.FW',  'TGGG.GGT'], start: { water: 30, food: 40, life: 40 }, well: 50, wet: 0.5, crops: ['bajra',  'guar',  'mustard',  'jeera',  'genda'] },
  { name: 'Camel herders\' farm', layout: ['TGG.H.GT',  'GFFF.FFG',  'PFFF.FFW',  '........',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 28, food: 38, life: 42 }, well: 50, wet: 0.45, crops: ['bajra',  'moth',  'guar',  'genda'] },
  { name: 'Cumin fields of the oasis', layout: ['TG.H..GT',  'GFFFF.FF',  'PFFFF.FF',  '........',  'GFFFF.FW',  'TGGG.GGT'], start: { water: 36, food: 46, life: 44 }, well: 65, wet: 0.55, crops: ['jeera',  'mustard',  'bajra',  'moth',  'genda'] },
  { name: 'Stone wall (bera) farm', layout: ['T..H.W.T',  'GFFF.FFG',  'GFFF.FFG',  '........',  'PFFF.FFG',  'TGGG.GGT'], start: { water: 30, food: 40, life: 38 }, well: 55, wet: 0.5, crops: ['bajra',  'til',  'moth',  'mustard',  'genda'] },
  { name: 'Village gauchar edge', layout: ['GGT.H.GG',  'GFF.FFFG',  'GFF.FFFW',  '........',  'PFF.FFFG',  'GGTG.GTG'], start: { water: 32, food: 40, life: 46 }, well: 55, wet: 0.5, crops: ['bajra',  'guar',  'moth',  'jeera',  'genda'] },
  { name: 'Stepwell farm', layout: ['TGG.H.GT',  'GFFF.FFG',  'PFFF.FFW',  '........',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 34, food: 44, life: 42 }, well: 70, wet: 0.5, crops: ['bajra',  'mustard',  'til',  'jeera',  'genda'] },
  { name: 'The desert family farm', layout: ['TG.H..W.T',  'GFFFF.FFF',  'PFFFF.FFF',  '.........',  'GFFFF.FFF',  'PFFFF.FFF',  'TGGGG.GGT'], start: { water: 32, food: 42, life: 42 }, well: 60, wet: 0.5, crops: ['bajra',  'moth',  'guar',  'til',  'mustard',  'jeera',  'genda'] },
];
MORE_REGIONS[5] = { farms: THAR, crops: ['bajra',  'moth',  'guar',  'til',  'mustard',  'jeera',  'genda'], finale: 'Pushkar', heat: 0.85, festivals: {
  kharif: [{ name: 'Teej', crop: 'genda', boost: 1.6 }, { name: 'Diwali', crop: 'genda', boost: 1.7 }],
  rabi: [{ name: 'Sankranti', crop: 'mustard', boost: 1.3 }],
  zaid: [{ name: 'Gangaur', crop: 'bajra', boost: 1.25 }, { name: 'Gangaur', crop: 'til', boost: 1.3 }],
} };

// ------------------------------------------------------------------ region 6: Himalayan hills
const HIMALAYA: FarmDef[] = [
  { name: 'Terraces above the village', layout: ['TTG.H.TT',  'GFFFFFFG',  '........',  'GFFFFFFW',  '........',  'TFFFFFFT'], start: { water: 48, food: 50, life: 56 }, well: 70, wet: 1.1, crops: ['rajma',  'ragi',  'potato',  'peas',  'genda'] },
  { name: 'Apple orchard edge', layout: ['TTT.H.TT',  'TFFF.FFT',  '........',  'PFFFFFFG',  '........',  'TFFF.FFT'], start: { water: 50, food: 54, life: 60 }, well: 70, wet: 1.05, crops: ['rajma',  'potato',  'barley',  'peas',  'genda'] },
  { name: 'Spring-fed (naula) farm', layout: ['TT.H..TT',  'FFFFFF.G',  '.......P',  'GFFFFFF.',  '........',  'TTFFFFFT'], start: { water: 52, food: 50, life: 54 }, well: 80, wet: 1.15, crops: ['ragi',  'jhangora',  'peas',  'potato',  'genda'] },
  { name: 'Deodar forest terraces', layout: ['TTG.H.TT',  'GFFFFFFG',  '........',  'GFFFFFFW',  '........',  'TFFFFFFT'], start: { water: 46, food: 48, life: 62 }, well: 65, wet: 1.15, crops: ['jhangora',  'rajma',  'barley',  'peas',  'genda'] },
  { name: 'Valley floor fields', layout: ['TG.H.W.T',  'GFFFFFFG',  '........',  'GFFFFFFG',  '........',  'GFFFFFFG',  'TTTG.GTT'], start: { water: 54, food: 56, life: 52 }, well: 85, wet: 1.1, crops: ['rajma',  'potato',  'barley',  'ragi',  'genda'] },
  { name: 'Windy ridge farm', layout: ['TT.H..TT',  'FFFFFF.G',  '.......P',  'GFFFFFF.',  '........',  'TTFFFFFT'], start: { water: 42, food: 42, life: 48 }, well: 55, wet: 1.0, crops: ['ragi',  'jhangora',  'barley',  'peas',  'genda'] },
  { name: 'Kuhl channel farm', layout: ['TTT.H.TT',  'TFFF.FFT',  '........',  'PFFFFFFG',  '........',  'TFFF.FFT'], start: { water: 52, food: 52, life: 54 }, well: 80, wet: 1.1, crops: ['rajma',  'potato',  'peas',  'barley',  'genda'] },
  { name: 'Abandoned terraces, brought back', layout: ['TTG.H.TT',  'GFFFFFFG',  '........',  'GFFFFFFW',  '........',  'TFFFFFFT'], start: { water: 40, food: 40, life: 40 }, well: 60, wet: 1.05, crops: ['ragi',  'jhangora',  'rajma',  'peas',  'genda'] },
  { name: 'Temple village farm', layout: ['TG.H.W.T',  'GFFFFFFG',  '........',  'GFFFFFFG',  '........',  'GFFFFFFG',  'TTTG.GTT'], start: { water: 50, food: 52, life: 56 }, well: 75, wet: 1.1, crops: ['rajma',  'barley',  'potato',  'ragi',  'genda'] },
  { name: 'The mountain family farm', layout: ['TG.H..W.T',  'GFFFFFFFG',  '.........',  'GFFFFFFFG',  '.........',  'PFFFFFFFG',  'TTGGG.GTT'], start: { water: 48, food: 50, life: 56 }, well: 75, wet: 1.1, crops: ['rajma',  'ragi',  'jhangora',  'potato',  'barley',  'peas',  'genda'] },
];
MORE_REGIONS[6] = { farms: HIMALAYA, crops: ['rajma',  'ragi',  'jhangora',  'potato',  'barley',  'peas',  'genda'], finale: 'Harela', heat: 0.15, festivals: {
  kharif: [{ name: 'Harela', crop: 'jhangora', boost: 1.3 }, { name: 'Dussehra', crop: 'genda', boost: 1.6 }],
  rabi: [{ name: 'Ghughutiya', crop: 'barley', boost: 1.3 }],
  zaid: [{ name: 'Phool Dei', crop: 'peas', boost: 1.3 }, { name: 'Phool Dei', crop: 'genda', boost: 1.6 }],
} };

// ------------------------------------------------------------------ region 7: Northeast hills
const NORTHEAST: FarmDef[] = [
  { name: 'Terrace paddy of the hill village', layout: ['TTT.H.TT',  'TFFFFFFT',  '........',  'TFFFFFFP',  '........',  'TFFFFFFT',  'TTTG.GTT'], start: { water: 58, food: 56, life: 60 }, well: 85, wet: 1.35, crops: ['rice',  'ginger',  'mustard',  'maize',  'genda'] },
  { name: 'Bamboo grove farm', layout: ['TT.H..TT',  'TFFF.FFT',  'GFFF.FFP',  '........',  'GFFF.FFW',  'TTTG.GTT'], start: { water: 54, food: 52, life: 64 }, well: 80, wet: 1.3, crops: ['ginger',  'turmeric',  'maize',  'peas',  'genda'] },
  { name: 'Brahmaputra riverside', layout: ['TG.H.W.T',  'PFFFF.FG',  'PFFFF.FG',  '........',  'GFFFF.FG',  'TTGG.GTT'], start: { water: 60, food: 60, life: 54 }, well: 95, wet: 1.45, crops: ['rice',  'mustard',  'maize',  'genda'] },
  { name: 'Tea garden edge farm', layout: ['TTG.H.TT',  'TFFFFFFT',  '........',  'PFFFFFFG',  '........',  'TTFFFFTT'], start: { water: 52, food: 50, life: 56 }, well: 75, wet: 1.3, crops: ['rice',  'ginger',  'turmeric',  'peas',  'genda'] },
  { name: 'Old jhum land, now terraced', layout: ['TTT.H.TT',  'TFFFFFFT',  '........',  'TFFFFFFP',  '........',  'TFFFFFFT',  'TTTG.GTT'], start: { water: 46, food: 44, life: 52 }, well: 70, wet: 1.3, crops: ['maize',  'ginger',  'rice',  'peas',  'genda'] },
  { name: 'Turmeric slope', layout: ['TTG.H.TT',  'TFFFFFFT',  '........',  'PFFFFFFG',  '........',  'TTFFFFTT'], start: { water: 52, food: 52, life: 58 }, well: 75, wet: 1.3, crops: ['turmeric',  'ginger',  'maize',  'mustard',  'genda'] },
  { name: 'Fish pond and paddy farm', layout: ['TG.H.W.T',  'PFFFF.FG',  'PFFFF.FG',  '........',  'GFFFF.FG',  'TTGG.GTT'], start: { water: 60, food: 58, life: 58 }, well: 90, wet: 1.4, crops: ['rice',  'mustard',  'peas',  'genda'] },
  { name: 'Cloud forest clearing', layout: ['TT.H..TT',  'TFFF.FFT',  'GFFF.FFP',  '........',  'GFFF.FFW',  'TTTG.GTT'], start: { water: 54, food: 50, life: 66 }, well: 80, wet: 1.45, crops: ['ginger',  'maize',  'rice',  'peas',  'genda'] },
  { name: 'Valley village farm', layout: ['TG.H.W.T',  'PFFFF.FG',  'PFFFF.FG',  '........',  'GFFFF.FG',  'TTGG.GTT'], start: { water: 56, food: 56, life: 56 }, well: 85, wet: 1.35, crops: ['rice',  'turmeric',  'mustard',  'maize',  'genda'] },
  { name: 'The clan family farm', layout: ['TTG.H..WT',  'TFFFFFFFG',  '.........',  'PFFFFFFFG',  '.........',  'GFFFFFFFG',  'TTTGG.GTT'], start: { water: 56, food: 54, life: 60 }, well: 85, wet: 1.35, crops: ['rice',  'ginger',  'turmeric',  'maize',  'mustard',  'peas',  'genda'] },
];
MORE_REGIONS[7] = { farms: NORTHEAST, crops: ['rice',  'ginger',  'turmeric',  'maize',  'mustard',  'peas',  'genda'], finale: 'Bihu', heat: 0.2, festivals: {
  kharif: [{ name: 'Wangala', crop: 'rice', boost: 1.3 }, { name: 'Wangala', crop: 'ginger', boost: 1.3 }],
  rabi: [{ name: 'Magh Bihu', crop: 'rice', boost: 1.35 }, { name: 'Magh Bihu', crop: 'mustard', boost: 1.3 }],
  zaid: [{ name: 'Bohag Bihu', crop: 'maize', boost: 1.25 }, { name: 'Bohag Bihu', crop: 'genda', boost: 1.6 }],
} };

// ------------------------------------------------------------------ region 8: Western Ghats and Konkan
const GHATS: FarmDef[] = [
  { name: 'Konkan paddy by the sea', layout: ['TG.H.W.T',  'TFFFF.FT',  'PFFFF.FG',  '........',  'TFFFF.FG',  'TTGG.GTT'], start: { water: 58, food: 52, life: 56 }, well: 85, wet: 1.6, crops: ['rice',  'vaal',  'cowpea',  'genda'] },
  { name: 'Cashew hill farm', layout: ['TT.H..TT',  'TFFF.FFT',  'GFFF.FFP',  '........',  'GFFF.FFW',  'TTTG.GTT'], start: { water: 46, food: 44, life: 54 }, well: 70, wet: 1.5, crops: ['ragi',  'groundnut',  'chana',  'cowpea',  'genda'] },
  { name: 'Mango and kokum orchard', layout: ['TTT.H.TT',  'TFFFFFFT',  '........',  'PFFFFFFG',  '........',  'TTFFFFTT'], start: { water: 52, food: 54, life: 60 }, well: 75, wet: 1.55, crops: ['rice',  'vaal',  'cowpea',  'genda'] },
  { name: 'Ghat slope terraces', layout: ['TTG.H.GT',  'TFF.FFFT',  'PFF.FFFW',  '........',  'GFF.FFFG',  'TTTG.GTT'], start: { water: 50, food: 48, life: 58 }, well: 75, wet: 1.7, crops: ['ragi',  'rice',  'chana',  'cowpea',  'genda'] },
  { name: 'Sacred grove (devrai) edge', layout: ['TTT.H.TT',  'TFFFFFFT',  '........',  'PFFFFFFG',  '........',  'TTFFFFTT'], start: { water: 54, food: 54, life: 66 }, well: 80, wet: 1.6, crops: ['rice',  'ragi',  'vaal',  'cowpea',  'genda'] },
  { name: 'Laterite plateau (sada) farm', layout: ['TT.H..TT',  'TFFF.FFT',  'GFFF.FFP',  '........',  'GFFF.FFW',  'TTTG.GTT'], start: { water: 40, food: 40, life: 44 }, well: 60, wet: 1.45, crops: ['ragi',  'groundnut',  'chana',  'genda'] },
  { name: 'River creek farm', layout: ['TG.H.W.T',  'TFFFF.FT',  'PFFFF.FG',  '........',  'TFFFF.FG',  'TTGG.GTT'], start: { water: 60, food: 56, life: 56 }, well: 90, wet: 1.7, crops: ['rice',  'vaal',  'groundnut',  'cowpea',  'genda'] },
  { name: 'Dam village farm', layout: ['TTG.H.GT',  'TFF.FFFT',  'PFF.FFFW',  '........',  'GFF.FFFG',  'TTTG.GTT'], start: { water: 54, food: 52, life: 52 }, well: 95, wet: 1.5, crops: ['rice',  'chana',  'groundnut',  'cowpea',  'genda'] },
  { name: 'Waterfall valley farm', layout: ['TTT.H.TT',  'TFFFFFFT',  '........',  'PFFFFFFG',  '........',  'TTFFFFTT'], start: { water: 58, food: 56, life: 62 }, well: 90, wet: 1.8, crops: ['rice',  'ragi',  'vaal',  'cowpea',  'genda'] },
  { name: 'The Konkan family farm', layout: ['TTG.H..WT',  'TFFFFFFFT',  '.........',  'PFFFFFFFG',  '.........',  'GFFFFFFFG',  'TTTGG.GTT'], start: { water: 56, food: 54, life: 58 }, well: 90, wet: 1.6, crops: ['rice',  'ragi',  'groundnut',  'vaal',  'chana',  'cowpea',  'genda'] },
];
MORE_REGIONS[8] = { farms: GHATS, crops: ['rice',  'ragi',  'groundnut',  'cowpea',  'vaal',  'chana',  'genda'], finale: 'Ganeshotsav', heat: 0.3, festivals: {
  kharif: [{ name: 'Ganeshotsav', crop: 'genda', boost: 1.8 }, { name: 'Navratri', crop: 'genda', boost: 1.6 }],
  rabi: [{ name: 'Sankranti', crop: 'rice', boost: 1.3 }, { name: 'Sankranti', crop: 'chana', boost: 1.3 }],
  zaid: [{ name: 'Gudi Padwa', crop: 'cowpea', boost: 1.3 }],
} };

// ------------------------------------------------------------------ region 9: Central India forest farms
const CENTRAL: FarmDef[] = [
  { name: 'Mahua trees at the forest edge', layout: ['TTG.H.TT',  'TFFF.FFT',  'GFFF.FFG',  '...W....',  'PFFF.FFG',  'TTTG.GTT'], start: { water: 46, food: 48, life: 60 }, well: 65, wet: 1.05, crops: ['kodo',  'kutki',  'tur',  'chana',  'genda'] },
  { name: 'Black cotton soil farm', layout: ['TT.H..TT',  'TFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FW',  'TTGG.GTT'], start: { water: 50, food: 56, life: 46 }, well: 70, wet: 1.0, crops: ['cotton',  'soybean',  'chana',  'tur',  'genda'] },
  { name: 'Tribal hamlet fields', layout: ['TTT.H.TT',  'TFF.FFFT',  'PFF.FFFG',  '........',  'GFF.FFFW',  'TTTG.GTT'], start: { water: 46, food: 46, life: 58 }, well: 60, wet: 1.05, crops: ['kodo',  'kutki',  'tur',  'genda'] },
  { name: 'Sal forest clearing', layout: ['TTG.H.TT',  'TFFF.FFT',  'GFFF.FFG',  '...W....',  'PFFF.FFG',  'TTTG.GTT'], start: { water: 48, food: 46, life: 62 }, well: 65, wet: 1.1, crops: ['kutki',  'kodo',  'soybean',  'chana',  'genda'] },
  { name: 'Soybean plateau farm', layout: ['TG.H.W.T',  'GFFFF.FG',  'GFFFF.FG',  '........',  'PFFFF.FG',  'GFFFF.FG',  'TTGG.GTT'], start: { water: 48, food: 50, life: 48 }, well: 70, wet: 1.0, crops: ['soybean',  'chana',  'kodo',  'cotton',  'genda'] },
  { name: 'Stony hill farm', layout: ['TT.H..TT',  'TFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FW',  'TTGG.GTT'], start: { water: 38, food: 40, life: 46 }, well: 55, wet: 0.95, crops: ['kutki',  'kodo',  'tur',  'genda'] },
  { name: 'Village tank (talab) farm', layout: ['TTT.H.TT',  'TFF.FFFT',  'PFF.FFFG',  '........',  'GFF.FFFW',  'TTTG.GTT'], start: { water: 52, food: 52, life: 52 }, well: 75, wet: 1.05, crops: ['kodo',  'soybean',  'chana',  'tur',  'genda'] },
  { name: 'Narmada bank farm', layout: ['TG.H.W.T',  'GFFFF.FG',  'GFFFF.FG',  '........',  'PFFFF.FG',  'GFFFF.FG',  'TTGG.GTT'], start: { water: 54, food: 54, life: 54 }, well: 90, wet: 1.15, crops: ['cotton',  'soybean',  'chana',  'kodo',  'genda'] },
  { name: 'Forest produce farm', layout: ['TTG.H.TT',  'TFFF.FFT',  'GFFF.FFG',  '...W....',  'PFFF.FFG',  'TTTG.GTT'], start: { water: 48, food: 48, life: 64 }, well: 65, wet: 1.1, crops: ['kutki',  'kodo',  'tur',  'chana',  'genda'] },
  { name: 'The gond family farm', layout: ['TTG.H..WT',  'TFFFF.FFF',  'GFFFF.FFF',  '.........',  'PFFFF.FFF',  'GFFFF.FFF',  'TTTGG.GTT'], start: { water: 48, food: 50, life: 58 }, well: 75, wet: 1.05, crops: ['kodo',  'kutki',  'cotton',  'soybean',  'tur',  'chana',  'genda'] },
];
MORE_REGIONS[9] = { farms: CENTRAL, crops: ['kodo',  'kutki',  'cotton',  'soybean',  'tur',  'chana',  'genda'], finale: 'Nuakhai', heat: 0.6, festivals: {
  kharif: [{ name: 'Nuakhai', crop: 'kodo', boost: 1.3 }, { name: 'Pola', crop: 'soybean', boost: 1.25 }, { name: 'Diwali', crop: 'genda', boost: 1.7 }],
  rabi: [{ name: 'Cherchera', crop: 'chana', boost: 1.3 }],
  zaid: [{ name: 'Akti', crop: 'kutki', boost: 1.3 }],
} };

// ------------------------------------------------------------------ region 10: Punjab plains
const PUNJAB: FarmDef[] = [
  { name: 'Tubewell wheat farm', layout: ['T..H.W.T',  'FFFF.FFF',  'FFFF.FFF',  '........',  'GFFF.FFF',  'TGGG.GGT'], start: { water: 42, food: 34, life: 30 }, well: 80, wet: 0.85, crops: ['wheat',  'rice',  'moong',  'mustard',  'genda'] },
  { name: 'Tired soil after years of paddy', layout: ['T.H.W..T',  'FFFFF.FF',  'FFFFF.FF',  '........',  'PFFFF.FF',  'TGGG.GGT'], start: { water: 44, food: 30, life: 26 }, well: 75, wet: 0.9, crops: ['rice',  'wheat',  'moong',  'chana',  'genda'] },
  { name: 'Mustard and sugarcane farm', layout: ['TG.H..WT',  'GFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'GFFFF.FF',  'TGGG.GGT'], start: { water: 44, food: 36, life: 32 }, well: 80, wet: 0.9, crops: ['sugarcane',  'mustard',  'maize',  'moong',  'genda'] },
  { name: 'Doaba canal farm', layout: ['T.H.W..T',  'FFFFF.FF',  'FFFFF.FF',  '........',  'PFFFF.FF',  'TGGG.GGT'], start: { water: 48, food: 36, life: 32 }, well: 85, wet: 0.95, crops: ['wheat',  'rice',  'maize',  'chana',  'genda'] },
  { name: 'Stubble no longer burnt', layout: ['T..H.W.T',  'FFFF.FFF',  'FFFF.FFF',  '........',  'GFFF.FFF',  'TGGG.GGT'], start: { water: 40, food: 32, life: 28 }, well: 75, wet: 0.85, crops: ['wheat',  'rice',  'moong',  'mustard',  'genda'] },
  { name: 'Kandi foothill farm', layout: ['TGG.H.GT',  'GFFF.FFG',  'GFFF.FFW',  '........',  'GFFF.FFG',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 38, food: 38, life: 36 }, well: 60, wet: 1.0, crops: ['maize',  'chana',  'wheat',  'moong',  'genda'] },
  { name: 'Saline patch, healed slowly', layout: ['TG.H..WT',  'GFFFF.FF',  'GFFFF.FF',  '........',  'GFFFF.FF',  'GFFFF.FF',  'TGGG.GGT'], start: { water: 40, food: 28, life: 24 }, well: 65, wet: 0.8, crops: ['wheat',  'mustard',  'moong',  'chana',  'genda'] },
  { name: 'Village gurdwara langar fields', layout: ['TGG.H.GT',  'GFFF.FFG',  'GFFF.FFW',  '........',  'GFFF.FFG',  'GFFF.FFG',  'TGGG.GGT'], start: { water: 44, food: 36, life: 34 }, well: 80, wet: 0.9, crops: ['wheat',  'rice',  'chana',  'moong',  'genda'] },
  { name: 'Organic pioneer farm', layout: ['T.H.W..T',  'FFFFF.FF',  'FFFFF.FF',  '........',  'PFFFF.FF',  'TGGG.GGT'], start: { water: 46, food: 44, life: 44 }, well: 80, wet: 0.9, crops: ['wheat',  'maize',  'moong',  'mustard',  'chana',  'genda'] },
  { name: 'The big Punjab family farm', layout: ['TG.H..W.T',  'GFFFF.FFF',  'GFFFF.FFF',  '.........',  'GFFFF.FFF',  'PFFFF.FFF',  'TGGGG.GGT'], start: { water: 44, food: 34, life: 30 }, well: 85, wet: 0.9, crops: ['wheat',  'rice',  'maize',  'mustard',  'moong',  'chana',  'sugarcane',  'genda'] },
];
MORE_REGIONS[10] = { farms: PUNJAB, crops: ['wheat',  'rice',  'maize',  'mustard',  'moong',  'chana',  'sugarcane',  'genda'], finale: 'Baisakhi', heat: 0.7, festivals: {
  kharif: [{ name: 'Teeyan', crop: 'genda', boost: 1.6 }, { name: 'Diwali', crop: 'genda', boost: 1.7 }],
  rabi: [{ name: 'Lohri', crop: 'mustard', boost: 1.3 }, { name: 'Maghi', crop: 'chana', boost: 1.25 }],
  zaid: [{ name: 'Baisakhi', crop: 'moong', boost: 1.25 }, { name: 'Baisakhi', crop: 'maize', boost: 1.2 }],
} };
