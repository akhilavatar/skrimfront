/**
 * Kheti Duniya — the crops (brought over from the Mitti game). Each crop grows
 * in some seasons of the Indian crop calendar (Kharif = monsoon, Rabi =
 * winter, Zaid = summer), drinks some soil water each world day, and takes a
 * number of world days to ripen (a world day is 4 real hours, so most crops
 * ripen in 3 to 5 real days). Numbers are world numbers that keep the real
 * order (millets need less water than paddy, pulses feed the soil); they are
 * not advice for a real farm.
 */
export type SeasonKind = 'kharif' | 'rabi' | 'zaid';

export interface CropDef {
  id: string;
  name: string;
  emoji: string;
  /** game days from sowing to ripe */
  days: number;
  /** soil water it uses each day (soil water runs 0 to 100) */
  water: number;
  /** soil food it uses each day (negative = it feeds the soil, like pulses do) */
  feed: number;
  /** the seasons it can be sown in */
  seasons: SeasonKind[];
  /** kg from one plot when perfectly healthy */
  yieldKg: number;
  /** mandi price, ₹ per kg (play money) */
  price: number;
  /** plant colour while growing, and when ripe */
  green: string; ripe: string;
  /** how tall the grown plant stands (tiles) */
  height: number;
  /** a pulse: fixes nitrogen from the air into the soil */
  pulse?: boolean;
  /** a trap crop: pests go to it first and friendly insects live in it */
  trap?: boolean;
  /** grows in standing water (paddy): waterlogged soil doesn't harm it */
  wet?: boolean;
}

export const CROPS: Record<string, CropDef> = {
  // Deccan dryland (region 1)
  jowar: { id: 'jowar', name: 'Jowar', emoji: '🌾', days: 24, water: 2.0, feed: 0.55, seasons: ['kharif', 'rabi'], yieldKg: 40, price: 32, green: '#4d7c0f', ripe: '#d6a35c', height: 1.1 },
  bajra: { id: 'bajra', name: 'Bajra', emoji: '🌾', days: 20, water: 1.4, feed: 0.45, seasons: ['kharif', 'zaid'], yieldKg: 32, price: 28, green: '#65a30d', ripe: '#a8a29e', height: 1.0 },
  ragi: { id: 'ragi', name: 'Ragi', emoji: '🌾', days: 22, water: 1.7, feed: 0.4, seasons: ['kharif', 'rabi'], yieldKg: 30, price: 38, green: '#3f6212', ripe: '#9a3412', height: 0.7 },
  // a trap crop for every region: marigold draws pests away and feeds friendly insects
  genda: { id: 'genda', name: 'Genda (marigold)', emoji: '🌼', days: 20, water: 1.2, feed: 0.2, seasons: ['kharif', 'rabi', 'zaid'], yieldKg: 12, price: 60, green: '#4d7c0f', ripe: '#f97316', height: 0.6, trap: true },
  tur: { id: 'tur', name: 'Tur (red gram)', emoji: '🫘', days: 30, water: 1.3, feed: -0.5, seasons: ['kharif'], yieldKg: 18, price: 95, green: '#15803d', ripe: '#b45309', height: 1.2, pulse: true },
  // Godavari delta (region 2)
  rice: { id: 'rice', name: 'Rice (paddy)', emoji: '🌾', days: 26, water: 3.0, feed: 0.6, seasons: ['kharif', 'rabi'], yieldKg: 46, price: 30, green: '#16a34a', ripe: '#eab308', height: 0.9, wet: true },
  urad: { id: 'urad', name: 'Urad (black gram)', emoji: '🫘', days: 20, water: 1.2, feed: -0.45, seasons: ['rabi', 'zaid', 'kharif'], yieldKg: 14, price: 90, green: '#166534', ripe: '#1c1917', height: 0.5, pulse: true },
  groundnut: { id: 'groundnut', name: 'Groundnut', emoji: '🥜', days: 24, water: 1.6, feed: -0.2, seasons: ['kharif', 'rabi'], yieldKg: 20, price: 60, green: '#15803d', ripe: '#a16207', height: 0.4, pulse: true },
  // Gangetic plain (region 3)
  wheat: { id: 'wheat', name: 'Wheat', emoji: '🌾', days: 26, water: 2.2, feed: 0.6, seasons: ['rabi'], yieldKg: 42, price: 26, green: '#65a30d', ripe: '#eab308', height: 0.9 },
  mustard: { id: 'mustard', name: 'Mustard', emoji: '🌼', days: 22, water: 1.4, feed: 0.4, seasons: ['rabi'], yieldKg: 16, price: 60, green: '#4d7c0f', ripe: '#facc15', height: 0.8 },
  masoor: { id: 'masoor', name: 'Masoor (lentil)', emoji: '🫘', days: 22, water: 1.1, feed: -0.4, seasons: ['rabi'], yieldKg: 13, price: 85, green: '#15803d', ripe: '#b45309', height: 0.4, pulse: true },
  maize: { id: 'maize', name: 'Maize', emoji: '🌽', days: 24, water: 2.2, feed: 0.65, seasons: ['kharif',  'zaid'], yieldKg: 40, price: 22, green: '#16a34a', ripe: '#fbbf24', height: 1.4 },
  moong: { id: 'moong', name: 'Moong (green gram)', emoji: '🫛', days: 18, water: 1.1, feed: -0.4, seasons: ['zaid',  'kharif'], yieldKg: 12, price: 95, green: '#22c55e', ripe: '#3f6212', height: 0.4, pulse: true },
  // Kerala coast (region 4)
  tapioca: { id: 'tapioca', name: 'Tapioca (kappa)', emoji: '🥔', days: 28, water: 1.4, feed: 0.5, seasons: ['kharif',  'rabi',  'zaid'], yieldKg: 60, price: 18, green: '#15803d', ripe: '#a16207', height: 1.0 },
  banana: { id: 'banana', name: 'Banana', emoji: '🍌', days: 32, water: 2.6, feed: 0.7, seasons: ['kharif',  'rabi',  'zaid'], yieldKg: 70, price: 25, green: '#16a34a', ripe: '#facc15', height: 1.6 },
  pepper: { id: 'pepper', name: 'Black pepper', emoji: '🌿', days: 30, water: 2.0, feed: 0.3, seasons: ['kharif',  'rabi'], yieldKg: 6, price: 400, green: '#166534', ripe: '#7f1d1d', height: 1.5 },
  cowpea: { id: 'cowpea', name: 'Cowpea (payar)', emoji: '🫛', days: 18, water: 1.2, feed: -0.4, seasons: ['zaid',  'rabi',  'kharif'], yieldKg: 12, price: 80, green: '#22c55e', ripe: '#a16207', height: 0.5, pulse: true },
  // Thar desert (region 5)
  moth: { id: 'moth', name: 'Moth bean', emoji: '🫘', days: 20, water: 0.9, feed: -0.4, seasons: ['kharif',  'zaid'], yieldKg: 10, price: 85, green: '#4d7c0f', ripe: '#a16207', height: 0.3, pulse: true },
  guar: { id: 'guar', name: 'Guar (cluster bean)', emoji: '🫛', days: 22, water: 1.0, feed: -0.3, seasons: ['kharif'], yieldKg: 14, price: 55, green: '#15803d', ripe: '#a3a33a', height: 0.9, pulse: true },
  til: { id: 'til', name: 'Til (sesame)', emoji: '🌱', days: 22, water: 1.0, feed: 0.35, seasons: ['kharif',  'zaid'], yieldKg: 8, price: 140, green: '#4d7c0f', ripe: '#d6d3d1', height: 0.9 },
  jeera: { id: 'jeera', name: 'Jeera (cumin)', emoji: '🌿', days: 26, water: 1.1, feed: 0.3, seasons: ['rabi'], yieldKg: 6, price: 250, green: '#65a30d', ripe: '#a8a29e', height: 0.4 },
  // Himalayan hills (region 6)
  rajma: { id: 'rajma', name: 'Rajma (kidney bean)', emoji: '🫘', days: 24, water: 1.5, feed: -0.4, seasons: ['kharif'], yieldKg: 14, price: 110, green: '#15803d', ripe: '#991b1b', height: 0.8, pulse: true },
  jhangora: { id: 'jhangora', name: 'Jhangora (barnyard millet)', emoji: '🌾', days: 20, water: 1.2, feed: 0.35, seasons: ['kharif',  'zaid'], yieldKg: 26, price: 45, green: '#4d7c0f', ripe: '#a8a29e', height: 0.8 },
  potato: { id: 'potato', name: 'Potato', emoji: '🥔', days: 24, water: 1.8, feed: 0.6, seasons: ['rabi',  'zaid'], yieldKg: 60, price: 18, green: '#16a34a', ripe: '#a16207', height: 0.5 },
  barley: { id: 'barley', name: 'Barley', emoji: '🌾', days: 24, water: 1.4, feed: 0.45, seasons: ['rabi'], yieldKg: 34, price: 24, green: '#65a30d', ripe: '#d6b98c', height: 0.8 },
  peas: { id: 'peas', name: 'Peas', emoji: '🫛', days: 20, water: 1.2, feed: -0.4, seasons: ['rabi',  'zaid'], yieldKg: 16, price: 60, green: '#22c55e', ripe: '#4d7c0f', height: 0.6, pulse: true },
  // Northeast hills (region 7)
  ginger: { id: 'ginger', name: 'Ginger', emoji: '🫚', days: 30, water: 2.0, feed: 0.5, seasons: ['kharif'], yieldKg: 30, price: 70, green: '#16a34a', ripe: '#ca8a04', height: 0.8 },
  turmeric: { id: 'turmeric', name: 'Turmeric', emoji: '🟡', days: 32, water: 2.0, feed: 0.5, seasons: ['kharif'], yieldKg: 32, price: 65, green: '#15803d', ripe: '#eab308', height: 0.9 },
  // Western Ghats and Konkan (region 8)
  vaal: { id: 'vaal', name: 'Vaal (field bean)', emoji: '🫘', days: 22, water: 1.0, feed: -0.4, seasons: ['rabi'], yieldKg: 12, price: 90, green: '#15803d', ripe: '#a8a29e', height: 0.6, pulse: true },
  chana: { id: 'chana', name: 'Chana (chickpea)', emoji: '🫘', days: 24, water: 1.0, feed: -0.4, seasons: ['rabi'], yieldKg: 15, price: 70, green: '#4d7c0f', ripe: '#d6b98c', height: 0.5, pulse: true },
  // Central India forest farms (region 9)
  kodo: { id: 'kodo', name: 'Kodo millet', emoji: '🌾', days: 22, water: 1.0, feed: 0.35, seasons: ['kharif',  'zaid'], yieldKg: 24, price: 50, green: '#4d7c0f', ripe: '#a16207', height: 0.7 },
  kutki: { id: 'kutki', name: 'Kutki (little millet)', emoji: '🌾', days: 18, water: 0.9, feed: 0.3, seasons: ['kharif',  'zaid'], yieldKg: 18, price: 60, green: '#65a30d', ripe: '#d6b98c', height: 0.6 },
  cotton: { id: 'cotton', name: 'Cotton', emoji: '☁️', days: 32, water: 1.8, feed: 0.6, seasons: ['kharif'], yieldKg: 16, price: 70, green: '#15803d', ripe: '#f5f5f4', height: 1.2 },
  soybean: { id: 'soybean', name: 'Soybean', emoji: '🫘', days: 24, water: 1.6, feed: -0.3, seasons: ['kharif'], yieldKg: 20, price: 45, green: '#16a34a', ripe: '#ca8a04', height: 0.7, pulse: true },
  // Punjab plains (region 10)
  sugarcane: { id: 'sugarcane', name: 'Sugarcane (for gur)', emoji: '🎋', days: 32, water: 3.0, feed: 0.8, seasons: ['kharif'], yieldKg: 90, price: 12, green: '#22c55e', ripe: '#a3e635', height: 1.8 },
};

export const cropOf = (id: string): CropDef => CROPS[id] ?? CROPS.jowar;
export const canSow = (crop: CropDef, season: SeasonKind) => crop.seasons.includes(season);
