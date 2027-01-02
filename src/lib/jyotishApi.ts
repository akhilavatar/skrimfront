/**
 * Jyotish Mitra — REST client for the signaling server's /jyotish routes.
 * Same pattern as the other real clients (getSignalingHttpUrl + access token,
 * typed errors, no local fallback).
 *
 * Round 1: chart, places, reference names.
 * Round 2: explanation texts, languages, the astrologer's editor.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export class JyotishApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new JyotishApiError('Not connected to the server.', 0);
  const t = useAuthStore.getState().accessToken;
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new JyotishApiError("Couldn't reach the server. Check your internet and try again.", 0);
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new JyotishApiError(data?.error || `Something went wrong (HTTP ${res.status})`, res.status);
  return data as T;
}

// ---------------------------------------------------------------- round 1
export type GrahaId = 'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn' | 'rahu' | 'ketu';
export type TimeAccuracy = 'exact' | 'approximate' | 'unknown';
export type Tone = 'supportive' | 'mixed' | 'challenging';

export interface Placement {
  longitude: number;
  rashi: number;
  degreeInRashi: number;
  nakshatra: number;
  pada: number;
  nakshatraLord: GrahaId;
}
export interface GrahaInChart extends Placement {
  id: GrahaId;
  name: string;
  english: string;
  speed: number;
  retrograde: boolean;
  combust: boolean;
  house: number;
}
export interface BirthChart {
  engine: string;
  settings: { ayanamsha: 'lahiri'; ayanamshaDeg: number; nodeType: 'mean' | 'true'; houseSystem: 'whole_sign'; housesFrom: 'lagna' | 'moon' };
  birth: { utc: string; offsetSeconds: number; timeAccuracy: TimeAccuracy; notes: string[]; latitude: number; longitude: number };
  lagna: (Placement & { certain: boolean; rangeRashis: number[] }) | null;
  grahas: GrahaInChart[];
  houses: Array<{ house: number; rashi: number; lord: GrahaId; grahas: GrahaId[] }>;
  summary: { lagnaRashi: number | null; moonRashi: number; sunRashi: number; birthNakshatra: number; birthPada: number };
}
export interface BirthDetails {
  date: string;
  time?: string;
  timeAccuracy: TimeAccuracy;
  timeWindowMinutes?: number;
  latitude: number;
  longitude: number;
  timeZone?: string;
  utcOffsetMinutes?: number;
  nodeType?: 'mean' | 'true';
}
export interface Place {
  name: string;
  district: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  country: string;
  timeZone: string;
}
export interface Reference {
  rashis: Array<{ id: number; name: string; english: string; lord: GrahaId }>;
  nakshatras: Array<{ id: number; name: string; lord: GrahaId }>;
  grahas: Record<GrahaId, { name: string; english: string }>;
}

export async function getChart(details: BirthDetails): Promise<BirthChart> {
  return (await call<{ chart: BirthChart }>('POST', '/jyotish/chart', details)).chart;
}
export async function searchPlaces(q: string): Promise<Place[]> {
  return (await call<{ places: Place[] }>('GET', `/jyotish/places?q=${encodeURIComponent(q)}`)).places;
}
let referenceCache: Promise<Reference> | null = null;
export function getReference(): Promise<Reference> {
  if (!referenceCache) referenceCache = call<Reference>('GET', '/jyotish/reference').catch((e) => { referenceCache = null; throw e; });
  return referenceCache;
}

// ---------------------------------------------------------------- round 2
export interface ExplainText {
  key: string;
  lang: string;
  title: string;
  simple: string;
  detail: string | null;
  tone: Tone | null;
  /** Round 32: the app's built-in text (no editor has approved one for this key yet). */
  builtIn?: boolean;
}
export interface Language {
  code: string;
  name: string;
  rtl: boolean;
  /** Round 16: approved texts as a share of the catalog, 0–100. */
  coverage?: number;
  /** Round 16: offered to users. */
  live?: boolean;
}

const LANG_KEY = 'skrim_jyotish_lang';
export function getJyotishLang(): string {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved) return saved;
  } catch { /* storage blocked */ }
  return 'en';
}
export function setJyotishLang(code: string): void {
  try { localStorage.setItem(LANG_KEY, code); } catch { /* storage blocked */ }
  textCache.clear();
  // Round 16: titles, buttons and the page direction follow the new language at once.
  try { window.dispatchEvent(new CustomEvent(JYOTISH_LANG_EVENT, { detail: code })); } catch { /* no window (tests) */ }
}
export const JYOTISH_LANG_EVENT = 'skrim-jyotish-lang';
export const JYOTISH_RTL = new Set(['ur', 'ks', 'sd', 'ar', 'fa', 'he']);

const textCache = new Map<string, ExplainText | null>();
/** Approved explanations; a key that is missing has no approved text yet. */
export async function getTexts(keys: string[], lang = getJyotishLang()): Promise<Record<string, ExplainText>> {
  const out: Record<string, ExplainText> = {};
  const need = keys.filter((k) => !textCache.has(`${lang}|${k}`));
  for (let i = 0; i < need.length; i += 150) {
    const chunk = need.slice(i, i + 150);
    const r = await call<{ texts: Record<string, ExplainText> }>('GET', `/jyotish/texts?lang=${encodeURIComponent(lang)}&keys=${encodeURIComponent(chunk.join(','))}`);
    for (const k of chunk) textCache.set(`${lang}|${k}`, r.texts[k] ?? null);
  }
  for (const k of keys) {
    const t = textCache.get(`${lang}|${k}`);
    if (t) out[k] = t;
  }
  return out;
}
export async function getTextsByPrefix(prefix: string, lang = getJyotishLang()): Promise<Record<string, ExplainText>> {
  return (await call<{ texts: Record<string, ExplainText> }>('GET', `/jyotish/texts?lang=${encodeURIComponent(lang)}&prefix=${encodeURIComponent(prefix)}`)).texts;
}
let languagesCache: Promise<Language[]> | null = null;
/** Languages offered to users. Round 16: only ones with enough approved text (English always). */
export function getLanguages(): Promise<Language[]> {
  if (!languagesCache) languagesCache = call<{ languages: Language[] }>('GET', '/jyotish/languages').then((r) => r.languages).catch((e) => { languagesCache = null; throw e; });
  return languagesCache;
}
/** Round 16, editors: all 50 languages with how much of each is approved (not cached). */
export async function getAllLanguages(): Promise<Language[]> {
  return (await call<{ languages: Language[] }>('GET', '/jyotish/languages?all=1')).languages;
}

// editor
export interface EditorMe { canEdit: boolean; canApprove: boolean }
export type EntryStatus = 'missing' | 'draft' | 'approved' | 'approved_with_draft';
export interface EditorCatalog {
  lang: string;
  groups: Array<{ id: string; label: string; total: number; approved: number; draft: number; builtIn?: number }>;
  /** builtIn (round 32): users see the app's built-in text while nothing is approved. */
  entries: Array<{ key: string; group: string; label: string; hasTone: boolean; status: EntryStatus; builtIn?: boolean }>;
}
export interface EditorText {
  key: string;
  label: string;
  hasTone: boolean;
  lang: string;
  published: { title: string; simple: string; detail: string | null; tone: Tone | null; approvedBy: string | null; approvedAt: string | null; version: number } | null;
  draft: { title: string | null; simple: string | null; detail: string | null; tone: Tone | null; by: string | null; at: string | null } | null;
  english: { title: string; simple: string; detail: string | null } | null;
  /** Round 32: the built-in text users see while nothing is approved. */
  builtIn?: { title: string; simple: string; detail: string | null; tone: Tone | null } | null;
  history: Array<{ action: string; title: string | null; simple: string | null; by: string; at: string }>;
}
export async function getEditorMe(): Promise<EditorMe> {
  const r = await call<EditorMe>('GET', '/jyotish/editor/me');
  return { canEdit: r.canEdit, canApprove: r.canApprove };
}
export async function getEditorCatalog(lang: string): Promise<EditorCatalog> {
  return call<EditorCatalog>('GET', `/jyotish/editor/catalog?lang=${encodeURIComponent(lang)}`);
}
export async function getEditorText(key: string, lang: string): Promise<{ text: EditorText; canApprove: boolean }> {
  return call<{ text: EditorText; canApprove: boolean }>('GET', `/jyotish/editor/texts/${encodeURIComponent(key)}?lang=${encodeURIComponent(lang)}`);
}
export async function saveEditorDraft(key: string, body: { lang: string; title: string; simple: string; detail: string | null; tone: Tone | null }): Promise<void> {
  await call('PUT', `/jyotish/editor/texts/${encodeURIComponent(key)}`, body);
  textCache.clear();
}
export async function approveEditorDraft(key: string, lang: string): Promise<void> {
  await call('POST', `/jyotish/editor/texts/${encodeURIComponent(key)}/approve`, { lang });
  textCache.clear();
}
export async function discardEditorDraft(key: string, lang: string): Promise<void> {
  await call('POST', `/jyotish/editor/texts/${encodeURIComponent(key)}/discard`, { lang });
}

// round 16: spreadsheets for translators
/** The whole catalog for one language as CSV text (English beside each line). */
export async function exportEditorCsv(lang: string): Promise<string> {
  const base = getSignalingHttpUrl();
  if (!base) throw new JyotishApiError('Not connected to the server.', 0);
  const t = useAuthStore.getState().accessToken;
  let res: Response;
  try {
    res = await fetch(`${base}/jyotish/editor/export?lang=${encodeURIComponent(lang)}`, { headers: t ? { Authorization: `Bearer ${t}` } : {} });
  } catch {
    throw new JyotishApiError("Couldn't reach the server. Check your internet and try again.", 0);
  }
  if (!res.ok) {
    const data: any = await res.json().catch(() => ({}));
    throw new JyotishApiError(data?.error || `Something went wrong (HTTP ${res.status})`, res.status);
  }
  return res.text();
}
export interface ImportRow { key: string; title: string; simple: string; detail?: string | null; tone?: Tone | '' | null }
export interface ImportResult { saved: number; unchanged: number; skipped: Array<{ key: string; why: string }> }
/** Sends one batch (200 rows at most). Saves drafts only. */
export async function importEditorRows(lang: string, rows: ImportRow[]): Promise<ImportResult> {
  const r = await call<ImportResult>('POST', '/jyotish/editor/import', { lang, rows });
  return { saved: r.saved, unchanged: r.unchanged, skipped: r.skipped };
}
/** Approves every draft in a language; the server refuses if the number changed. */
export async function approveAllDrafts(lang: string, expectedCount: number): Promise<number> {
  const r = await call<{ approved: number }>('POST', '/jyotish/editor/approve-all', { lang, expectedCount });
  textCache.clear();
  return r.approved;
}

// ---------------------------------------------------------------- round 30
export interface StarterPack { lang: string; count: number }
/** Languages that have starter drafts written in our own words (editors only). */
export async function getStarterPacks(): Promise<StarterPack[]> {
  const r = await call<{ packs: StarterPack[] }>('GET', '/jyotish/editor/starter');
  return r.packs;
}
export interface StarterLoad { loaded: number; kept: number; skipped: number }
/** Fills only empty slots with starter drafts. Nothing is published until approved. */
export async function loadStarterDrafts(lang: string): Promise<StarterLoad> {
  const r = await call<StarterLoad>('POST', '/jyotish/editor/load-starter', { lang });
  return { loaded: r.loaded, kept: r.kept, skipped: r.skipped };
}

// ---------------------------------------------------------------- round 3
export type Relation = 'self' | 'family' | 'friend' | 'child' | 'other';
/** Round 40: optional gender on a birth profile. */
export type Gender = 'male' | 'female' | 'other';
export interface BirthProfile {
  id: string;
  name: string;
  relation: Relation;
  gender?: Gender | null;
  date: string;
  time: string | null;
  timeAccuracy: TimeAccuracy;
  timeWindowMinutes: number | null;
  latitude: number;
  longitude: number;
  placeLabel: string | null;
  timeZone: string | null;
  utcOffsetMinutes: number | null;
  createdAt: string;
  updatedAt: string;
}
export interface ProfileInput {
  name: string;
  relation: Relation;
  gender?: Gender | null;
  date: string;
  time: string | null;
  timeAccuracy: TimeAccuracy;
  timeWindowMinutes: number | null;
  latitude: number;
  longitude: number;
  placeLabel: string | null;
  timeZone: string | null;
  utcOffsetMinutes: number | null;
  consentConfirmed?: boolean;
}
export async function listProfiles(): Promise<{ profiles: BirthProfile[]; max: number }> {
  const r = await call<{ profiles: BirthProfile[]; max: number }>('GET', '/jyotish/profiles');
  return { profiles: r.profiles, max: r.max };
}
export async function createProfile(input: ProfileInput): Promise<BirthProfile> {
  return (await call<{ profile: BirthProfile }>('POST', '/jyotish/profiles', input)).profile;
}
export async function updateProfile(id: string, input: ProfileInput): Promise<BirthProfile> {
  return (await call<{ profile: BirthProfile }>('PATCH', `/jyotish/profiles/${encodeURIComponent(id)}`, input)).profile;
}
export async function deleteProfile(id: string): Promise<void> {
  await call('DELETE', `/jyotish/profiles/${encodeURIComponent(id)}`);
}
export async function getProfileChart(id: string, nodeType?: 'mean' | 'true'): Promise<{ profile: BirthProfile; chart: BirthChart }> {
  const q = nodeType ? `?nodeType=${nodeType}` : '';
  return call<{ profile: BirthProfile; chart: BirthChart }>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/chart${q}`);
}

/** Short planet labels used inside chart boxes. */
export const GRAHA_SHORT: Record<GrahaId, string> = { sun: 'Su', moon: 'Mo', mars: 'Ma', mercury: 'Me', jupiter: 'Ju', venus: 'Ve', saturn: 'Sa', rahu: 'Ra', ketu: 'Ke' };
export const RASHI_NAMES = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];
export const NAKSHATRA_NAMES = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];
/** 17.38° → "17°23′" */
export function formatDegrees(deg: number): string {
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′`;
}

// ---------------------------------------------------------------- round 4
export type Planet7 = 'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn';
export const VARGA_LIST = ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'] as const;
export type Varga = (typeof VARGA_LIST)[number];
export type Dignity = 'exalted' | 'moolatrikona' | 'own' | 'great_friend' | 'friend' | 'neutral' | 'enemy' | 'great_enemy' | 'debilitated';
export interface VargaChart { varga: Varga; lagnaSign: number | null; signs: Record<GrahaId, number> }
export interface BhavaRow { house: number; sign: number; lord: Planet7; lordHouse: number; lordDignity: Dignity; occupants: GrahaId[]; aspectedBy: GrahaId[]; sarvaPoints: number }
export interface ShadbalaRow {
  planet: Planet7;
  sthana: { uchcha: number; saptavargaja: number; ojayugma: number; kendradi: number; drekkana: number; total: number };
  dig: number;
  kala: { nathonnata: number; paksha: number; tribhaga: number; abda: number; masa: number; vara: number; hora: number; ayana: number; yuddha: number; total: number };
  cheshta: number;
  naisargika: number;
  drik: number;
  totalVirupas: number;
  rupas: number;
  requiredRupas: number;
  ratio: number;
}
export interface ChartAnalysis {
  vargas: VargaChart[];
  dignities: Record<Planet7, Dignity>;
  bhavas: BhavaRow[];
  ashtakavarga: { bhinna: Record<Planet7, number[]>; sarva: number[] };
  shadbala: { rows: ShadbalaRow[]; notes: string[] } | null;
  basis: 'lagna' | 'moon';
}
export async function getProfileAnalysis(id: string, nodeType?: 'mean' | 'true'): Promise<ChartAnalysis> {
  const q = nodeType ? `?nodeType=${nodeType}` : '';
  return (await call<{ analysis: ChartAnalysis }>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/analysis${q}`)).analysis;
}
export const DIGNITY_LABEL: Record<Dignity, string> = {
  exalted: 'Exalted', moolatrikona: 'Moolatrikona', own: 'Own sign', great_friend: "Great friend's sign", friend: "Friend's sign",
  neutral: 'Neutral sign', enemy: "Enemy's sign", great_enemy: "Great enemy's sign", debilitated: 'Debilitated',
};
export const VARGA_LABEL: Record<Varga, string> = {
  D1: 'Rashi (D1)', D2: 'Hora (D2)', D3: 'Drekkana (D3)', D4: 'Chaturthamsa (D4)', D7: 'Saptamsa (D7)', D9: 'Navamsa (D9)',
  D10: 'Dasamsa (D10)', D12: 'Dwadasamsa (D12)', D16: 'Shodasamsa (D16)', D20: 'Vimsamsa (D20)', D24: 'Chaturvimsamsa (D24)',
  D27: 'Bhamsa (D27)', D30: 'Trimsamsa (D30)', D40: 'Khavedamsa (D40)', D45: 'Akshavedamsa (D45)', D60: 'Shashtiamsa (D60)',
};

/** A divisional chart shaped like a birth chart, so KundliChart can draw it. */
export function vargaAsChart(chart: BirthChart, v: VargaChart): BirthChart {
  const first = v.lagnaSign ?? v.signs.moon;
  const houseOf = (sign: number) => ((sign - first + 12) % 12) + 1;
  const grahas = chart.grahas.map((g) => ({ ...g, rashi: v.signs[g.id], house: houseOf(v.signs[g.id]) }));
  const houses = Array.from({ length: 12 }, (_, i) => {
    const rashi = ((first - 1 + i) % 12) + 1;
    return { house: i + 1, rashi, lord: chart.houses[0].lord, grahas: grahas.filter((g) => g.rashi === rashi).map((g) => g.id) };
  });
  return { ...chart, grahas, houses, lagna: chart.lagna && v.lagnaSign ? { ...chart.lagna, rashi: v.lagnaSign } : null };
}

// ---------------------------------------------------------------- round 5
export interface YogaFound { id: string; name: string; planets: GrahaId[]; because: string }
export interface KpPoint { longitude: number; signLord: GrahaId; starLord: GrahaId; subLord: GrahaId }
export interface KpChart {
  cusps: Array<KpPoint & { house: number }>;
  planets: Array<KpPoint & { id: GrahaId; house: number }>;
  significators: Array<{ house: number; levels: [GrahaId[], GrahaId[], GrahaId[], GrahaId[]] }>;
  houseSystem: 'placidus' | 'equal';
  /** Round 26: Krishnamurti by default (a server setting), or Lahiri. */
  ayanamsha: 'lahiri' | 'krishnamurti';
  ayanamshaDeg?: number;
}
export interface ChartAnalysisR5 extends ChartAnalysis { yogas: YogaFound[]; kp: KpChart | null }
export interface NamingReport { nakshatra: number; pada: number; rashi: number; syllable: string; nakshatraSyllables: string[] }
export async function getNaming(id: string): Promise<{ naming: NamingReport; timeAccuracy: TimeAccuracy }> {
  return call<{ naming: NamingReport; timeAccuracy: TimeAccuracy }>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/naming`);
}

// ---------------------------------------------------------------- round 6: Panchang
export interface TimeWindow { start: string; end: string }
export interface PanchangLimb { number: number; name: string; end: string | null }
export interface PanchangPlace { label: string; latitude: number; longitude: number; timeZone: string }
export interface DailyPanchang {
  date: string;
  place: { latitude: number; longitude: number; timeZone: string };
  weekday: { index: number; name: string; english: string; lord: GrahaId };
  sunrise: string;
  sunset: string | null;
  nextSunrise: string | null;
  moonrise: string | null;
  moonset: string | null;
  tithi: Array<PanchangLimb & { paksha: 'shukla' | 'krishna' }>;
  nakshatra: Array<PanchangLimb & { lord: GrahaId }>;
  yoga: PanchangLimb[];
  karana: PanchangLimb[];
  moonRashi: Array<{ rashi: number; end: string | null }>;
  sunRashi: number;
  month: { amanta: string; purnimanta: string; adhika: boolean } | null;
  /** Round 28: vikramKartikadi is the Vikram year counted from the day after Diwali (Gujarat). */
  samvat: { shaka: number; vikram: number; vikramKartikadi?: number };
  ayana: 'uttarayana' | 'dakshinayana';
  timings?: {
    rahuKalam: TimeWindow;
    yamaganda: TimeWindow;
    gulikaKalam: TimeWindow;
    abhijit: TimeWindow;
    brahmaMuhurta: TimeWindow | null;
    durmuhurta: TimeWindow[];
  };
  hora?: Array<TimeWindow & { lord: GrahaId; isDay: boolean }>;
  choghadiya?: Array<TimeWindow & { name: string; quality: 'good' | 'neutral' | 'bad'; isDay: boolean }>;
  lagna?: Array<{ rashi: number; start: string; end: string }>;
  panchaka?: Array<{ start: string; end: string | null }>;
  /** Round 21. */
  extras?: PanchangExtras;
  /** Round 28: Tamil, Malayalam, Bengali and Odia solar dates (full Panchang only). */
  regional?: SolarDate[];
  notes: string[];
}
export interface PanchangExtras {
  varjyam: Array<TimeWindow & { nakshatra: number }>;
  amritKalam: Array<TimeWindow & { nakshatra: number }>;
  vijaya: TimeWindow | null;
  godhuli: TimeWindow | null;
  samvatsara: { south: string; north: string };
  ritu: string | null;
  dishaShool: VastuDirection;
  sankalpam: {
    samvatsara: string; ayana: 'uttarayana' | 'dakshinayana'; ritu: string | null; masa: string | null; paksha: 'shukla' | 'krishna';
    tithi: string; vara: string; nakshatra: string; yoga: string; karana: string | null;
  };
}
export interface PersonalDay {
  profileId: string;
  name: string;
  tarabala: Array<{ nakshatra: number; tara: number; name: string; quality: 'good' | 'bad' | 'mixed'; end: string | null }>;
  chandrabala: Array<{ rashi: number; houseFromMoon: number; quality: 'good' | 'bad'; end: string | null }>;
}
export interface MonthDay {
  date: string;
  sunrise: string;
  sunset: string | null;
  tithi: DailyPanchang['tithi'];
  nakshatra: DailyPanchang['nakshatra'];
  yoga: PanchangLimb[];
  month: DailyPanchang['month'];
}

const placeQuery = (p: PanchangPlace) => `lat=${p.latitude}&lon=${p.longitude}&tz=${encodeURIComponent(p.timeZone)}`;

export async function getPanchang(date: string, place: PanchangPlace, profileId?: string): Promise<{ panchang: DailyPanchang; personal: PersonalDay | null }> {
  const extra = profileId ? `&profileId=${encodeURIComponent(profileId)}` : '';
  return call('GET', `/jyotish/panchang?date=${date}&${placeQuery(place)}${extra}`);
}
export async function getPanchangMonth(year: number, month: number, place: PanchangPlace): Promise<MonthDay[]> {
  return (await call<{ days: MonthDay[] }>('GET', `/jyotish/panchang/month?year=${year}&month=${month}&${placeQuery(place)}`)).days;
}

/** The place Panchang is shown for, kept on this device. New Delhi until the user picks one. */
const PLACE_KEY = 'skrim_jyotish_place';
export const DEFAULT_PANCHANG_PLACE: PanchangPlace = { label: 'New Delhi', latitude: 28.61, longitude: 77.21, timeZone: 'Asia/Kolkata' };
export function getPanchangPlace(): PanchangPlace {
  try {
    const raw = localStorage.getItem(PLACE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p?.latitude === 'number' && typeof p?.longitude === 'number' && typeof p?.timeZone === 'string') {
        return { label: String(p.label || 'My place'), latitude: p.latitude, longitude: p.longitude, timeZone: p.timeZone };
      }
    }
  } catch { /* storage blocked */ }
  return DEFAULT_PANCHANG_PLACE;
}
/** True once the user (or their location) has chosen a Panchang place on this device. */
export function hasSavedPanchangPlace(): boolean {
  try { return !!localStorage.getItem(PLACE_KEY); } catch { return false; }
}
export function setPanchangPlace(p: PanchangPlace): void {
  try { localStorage.setItem(PLACE_KEY, JSON.stringify(p)); } catch { /* storage blocked */ }
}

/** Today's date (YYYY-MM-DD) in a time zone. */
export function todayIn(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** "6:42 AM", or "Thu 2:10 AM" when the time falls on another day than `date`. */
export function formatPanchangTime(iso: string | null, timeZone: string, date?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  try {
    const time = new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' }).format(d);
    if (date) {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
      if (day !== date) return `${new Intl.DateTimeFormat('en-IN', { timeZone, weekday: 'short' }).format(d)} ${time}`;
    }
    return time;
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

// ---------------------------------------------------------------- round 7: festival calendar
export interface CalendarEvent { id: string; kind: 'festival' | 'vrat' | 'sankranti'; name: string; date: string; month: string; key: string }
export interface YearCalendar {
  year: number;
  place: { latitude: number; longitude: number; timeZone: string };
  events: CalendarEvent[];
  pitruPaksha: Array<{ date: string; tithi: string }>;
  eclipses: Array<{ kind: 'lunar' | 'solar'; type: string; peak: string; start: string | null; end: string | null; visibleHere: boolean; obscuration: number | null }>;
  transits: Array<{ graha: GrahaId; date: string; at: string; from: number; to: number }>;
  stations: Array<{ graha: GrahaId; date: string; at: string; turns: 'retrograde' | 'direct' }>;
  asta: Array<{ graha: GrahaId; start: string; end: string | null }>;
  notes: string[];
}
export interface TithiBirthday { birthTithi: number; birthTithiName: string; paksha: 'shukla' | 'krishna'; month: string; dates: string[] }

export async function getYearCalendar(year: number, place: PanchangPlace): Promise<YearCalendar> {
  return (await call<{ calendar: YearCalendar }>('GET', `/jyotish/calendar?year=${year}&${placeQuery(place)}`)).calendar;
}
export async function getTithiBirthday(profileId: string, year: number, place: PanchangPlace): Promise<{ tithiBirthday: TithiBirthday; timeAccuracy: TimeAccuracy }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/tithi-birthday?year=${year}&${placeQuery(place)}`);
}

// ---------------------------------------------------------------- round 8: dashas and transits
export interface DashaPeriod<L extends string = GrahaId> { lord: L; start: string; end: string }
export interface VimMahadasha extends DashaPeriod { antardashas: DashaPeriod[] }
export interface CurrentDasha { at: string; mahadasha: DashaPeriod; antardasha: DashaPeriod; pratyantar: DashaPeriod; pratyantars: DashaPeriod[] }
export interface YoginiPeriod extends DashaPeriod<string> { planet: GrahaId; antardashas: Array<DashaPeriod<string> & { planet: GrahaId }> }
export interface CharPeriod extends DashaPeriod<string> { sign: number; years: number }
export interface DashaReport {
  timeAccuracy: TimeAccuracy;
  vimshottari: { balance: { lord: GrahaId; years: number }; mahadashas: VimMahadasha[] };
  current: CurrentDasha | null;
  yogini: YoginiPeriod[];
  char: CharPeriod[] | null;
}
export interface GocharRow { graha: GrahaId; rashi: number; houseFromMoon: number; houseFromLagna: number | null; supportive: boolean; retrograde: boolean }
export interface SaturnSpell { kind: 'sade_sati' | 'dhaiya_4' | 'dhaiya_8'; start: string; end: string; phases?: Array<{ phase: 'rising' | 'peak' | 'setting'; start: string; end: string }> }
export interface SlowTransit { graha: 'jupiter' | 'saturn' | 'rahu' | 'ketu'; rashi: number; start: string; end: string; houseFromMoon: number; houseFromLagna: number | null }
export interface TransitReport { at: string; moonRashi: number; lagnaRashi: number | null; gochar: GocharRow[]; saturn: SaturnSpell[]; slow: SlowTransit[] }
export interface Varshaphal { year: number; age: number; returnUtc: string; chart: BirthChart; muntha: { rashi: number; lord: string; houseFromVarshaLagna: number | null } }

export function getDashas(id: string, at?: string): Promise<DashaReport> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/dashas${at ? `?at=${at}` : ''}`);
}
/** 3D round J5: planet positions day by day (noon India time) for the moving transits view. */
export interface TransitPath { from: string; stepDays: number; count: number; grahas: Record<GrahaId, { lon: number[]; retro: number[] }> }
export interface TransitPathReport { path: TransitPath; natal: Record<GrahaId, number>; lagna: number | null; moonRashi: number }
export function getTransitPath(id: string, from: string, days = 365, step = 1): Promise<TransitPathReport> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/transits/path?from=${from}&days=${days}&step=${step}`);
}
/** 3D round J4: where each planet and the Lagna stood in the sky over the birth place at birth. */
export interface SkyPlace { altitude: number; azimuth: number }
export interface BirthSkyReport { timeAccuracy: TimeAccuracy; needsTime: boolean; sky: { grahas: Array<{ id: GrahaId } & SkyPlace>; lagna: SkyPlace | null } }
export function getBirthSky(id: string): Promise<BirthSkyReport> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/sky`);
}
export function getTransits(id: string, at?: string, years = 5): Promise<TransitReport> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/transits?years=${years}${at ? `&at=${at}` : ''}`);
}
export async function getVarshaphal(id: string, year: number): Promise<Varshaphal> {
  return (await call<{ varshaphal: Varshaphal }>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/varshaphal?year=${year}`)).varshaphal;
}

// ---------------------------------------------------------------- round 37: Tajaka yearly reading
export type TajakaAspect = 'conjunction' | 'semi_sextile' | 'sextile' | 'square' | 'trine' | 'opposition';
export interface TajakaPeriod { planet: string; start: string; end: string; days: number; sub: Array<{ planet: string; start: string; end: string }> }
export interface TajakaYear {
  day: boolean;
  muntha: { rashi: number; house: number; key: string };
  yearLord: {
    lord: GrahaId; key: string; reason: 'benefic_aspect' | 'other_aspect' | 'very_strong' | 'first_candidate';
    candidates: Array<{ planet: GrahaId; roles: string[]; aspectOnLagna: TajakaAspect | null; strength: number }>;
  };
  strength: Array<{
    planet: GrahaId; sign: number; house: number;
    harsha: { place: number; dignity: number; gender: number; time: number; total: number };
    panchaVargeeya: { kshetra: number; uchcha: number; hadda: number; drekkana: number; navamsa: number; total: number; level: string };
  }>;
  pairs: Array<{ a: GrahaId; b: GrahaId; aspect: TajakaAspect; gap: number; inOrb: boolean; kind: 'ithasala' | 'eesarpha' | null; ithasala?: string }>;
  yogas: Array<{ yoga: string; planets: GrahaId[]; note?: string; key: string }>;
  sahams: Array<{ key: string; longitude: number; rashi: number; degree: number; lord: GrahaId; textKey: string }>;
  mudda: TajakaPeriod[];
  patyayini: TajakaPeriod[];
  months: Array<{ month: number; start: string; lagnaRashi: number; lord: GrahaId; day: boolean }>;
  keys: Record<'intro' | 'dayNight' | 'yearLord' | 'aspects' | 'harsha' | 'panchaVargeeya' | 'sahams' | 'mudda' | 'patyayini' | 'months', string>;
}
/** The yearly chart with its Tajaka reading (null when the year's chart has no Lagna). */
export async function getVarshaphalFull(id: string, year: number): Promise<{ varshaphal: Varshaphal; tajaka: TajakaYear | null }> {
  const r = await call<{ varshaphal: Varshaphal; tajaka?: TajakaYear | null }>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/varshaphal?year=${year}`);
  return { varshaphal: r.varshaphal, tajaka: r.tajaka ?? null };
}

/** "Mar 2031" style date for long periods. */
export function formatMonthYear(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(new Date(iso));
}
export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

// ---------------------------------------------------------------- round 9: horoscopes and day score
export type HoroscopePeriod = 'day' | 'week' | 'month' | 'year';
export interface Lucky { planet: GrahaId; colour: string; number: number; direction: string }
export interface RashifalItem { graha: GrahaId; house: number; start: string; end: string; key: string; supportive: boolean }
export interface Rashifal {
  period: HoroscopePeriod;
  from: string;
  to: string;
  timeZone: string;
  signs: Array<{ sign: number; items: RashifalItem[]; lucky: Lucky }>;
}
export interface DayScore {
  date: string;
  score: number;
  label: 'good' | 'mixed' | 'gentle';
  parts: Array<{ part: string; points: number; max: number; detail: string; key: string }>;
  lucky: Lucky;
}
export interface JyotishSettings { dailyPush: boolean; profileId: string | null; pushHour: number; timeZone: string }

export async function getRashifal(period: HoroscopePeriod, date: string, tz: string): Promise<Rashifal> {
  return (await call<{ rashifal: Rashifal }>('GET', `/jyotish/horoscope?period=${period}&date=${date}&tz=${encodeURIComponent(tz)}`)).rashifal;
}
export async function getDayScore(profileId: string, date: string, place: PanchangPlace): Promise<DayScore> {
  return (await call<{ dayScore: DayScore }>('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/day-score?date=${date}&${placeQuery(place)}`)).dayScore;
}
/** Round 43: one person's own horoscope for a day, week, month or year. */
export interface PersonalItem {
  graha: GrahaId; rashi: number; start: string; end: string;
  houseFromMoon: number; houseFromLagna: number | null; supportive: boolean;
  ownPoints: number | null; totalPoints: number; key: string; lagnaKey: string | null;
}
export interface PersonalHoroscope {
  period: HoroscopePeriod; from: string; to: string; timeZone: string; gender: Gender | null;
  score: number; lean: Tone; items: PersonalItem[];
  dasha: { mahadasha: GrahaId; antardasha: GrahaId; pratyantar: GrahaId; antardashaEnd: string; keys: string[] } | null;
  saturn: { kind: 'sade_sati' | 'dhaiya_4' | 'dhaiya_8'; start: string; end: string; key: string } | null;
  partner: Array<{ planet: GrahaId; houseFromMoon: number; supportive: boolean; key: string }>;
  day: { score: number; label: string; timings: Record<'rahuKalam' | 'yamaganda' | 'gulikaKalam' | 'abhijit', { start: string; end: string }> | null } | null;
  bestDays: string[]; gentleDays: string[]; lucky: Lucky; keys: string[];
}
export async function getPersonalHoroscope(profileId: string, period: HoroscopePeriod, date: string, place: PanchangPlace): Promise<{ horoscope: PersonalHoroscope; timeAccuracy: TimeAccuracy }> {
  const r = await call<{ horoscope: PersonalHoroscope; timeAccuracy: TimeAccuracy }>('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/personal-horoscope?period=${period}&date=${date}&${placeQuery(place)}`);
  return { horoscope: r.horoscope, timeAccuracy: r.timeAccuracy };
}
export async function getMonthScores(profileId: string, year: number, month: number, place: PanchangPlace): Promise<Array<Pick<DayScore, 'date' | 'score' | 'label'>>> {
  return (await call<{ days: Array<Pick<DayScore, 'date' | 'score' | 'label'>> }>('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/month-scores?year=${year}&month=${month}&${placeQuery(place)}`)).days;
}
export async function getJyotishSettings(): Promise<JyotishSettings> {
  return (await call<{ settings: JyotishSettings }>('GET', '/jyotish/settings')).settings;
}
export async function saveJyotishSettings(s: JyotishSettings): Promise<JyotishSettings> {
  return (await call<{ settings: JyotishSettings }>('PUT', '/jyotish/settings', s)).settings;
}

/** The Moon sign whose horoscope is shown, kept on this device. */
const SIGN_KEY = 'skrim_jyotish_sign';
export function getHoroscopeSign(): number | null {
  try {
    const n = Number(localStorage.getItem(SIGN_KEY));
    return n >= 1 && n <= 12 ? n : null;
  } catch {
    return null;
  }
}
export function setHoroscopeSign(sign: number): void {
  try { localStorage.setItem(SIGN_KEY, String(sign)); } catch { /* storage blocked */ }
}

// ---------------------------------------------------------------- round 10: life areas and the full report
export interface AreaReport {
  id: string;
  label: string;
  tone: Tone;
  points: number;
  reasons: Array<{ text: string; good: boolean; key: string }>;
  houses: BhavaRow[];
  karakas: Array<{ graha: GrahaId; house: number; dignity: Dignity | null }>;
  yogas: string[];
  activeNow: boolean;
  keys: string[];
}
export interface FullReport {
  generatedAt: string;
  chart: BirthChart;
  birthPanchang: {
    tithi: { number: number; name: string; paksha: 'shukla' | 'krishna' };
    yoga: { number: number; name: string };
    karana: { name: string };
    vara: { index: number; name: string; english: string; lord: GrahaId };
  };
  analysis: ChartAnalysisR5;
  vimshottari: DashaReport['vimshottari'];
  current: CurrentDasha | null;
  saturn: SaturnSpell[];
  areas: AreaReport[];
  keys: string[];
}
export interface ReportProfile { id: string; name: string; relation: Relation; date: string; time: string | null; timeAccuracy: TimeAccuracy; placeLabel: string | null; gender?: Gender | null }

export function getFullReport(id: string): Promise<{ profile: ReportProfile; report: FullReport }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/report`);
}

// ---------------------------------------------------------------- round 11: matching
export interface KootaResult { id: string; label: string; points: number; max: number; groom: string; bride: string; note?: string }
export interface Manglik { style?: 'popular' | 'bphs' | 'weighted'; fromLagna: boolean | null; fromMoon: boolean; fromVenus: boolean; level: 'none' | 'mild' | 'strong'; percent?: number | null; cancelledBy: string[] }
export interface MatchResult {
  guna: { kootas: KootaResult[]; total: number; nadiDosha: boolean; bhakootDosha: boolean; cancellations: string[] };
  scoreKey: string;
  manglik: { groom: Manglik; bride: Manglik; bothManglik: boolean };
  poruthams: Array<{ id: string; ok: boolean; detail: string }>;
  synastry: Array<{ owner: 'groom' | 'bride'; graha: GrahaId; house: number }>;
  /** Round 29: the two Dasha timelines side by side. */
  dasaPorutham?: DasaPorutham;
  notes: string[];
}
export interface DasaPorutham {
  birthLords: { groom: GrahaId; bride: GrahaId; relation: 'friends' | 'neutral' | 'enemies' };
  sandhi: Array<{ groomChange: string; brideChange: string; groomNext: GrahaId; brideNext: GrahaId }>;
  sameLord: Array<{ lord: GrahaId; from: string; to: string }>;
  ok: boolean;
  key: string;
}
export interface MatchPerson { id: string; name: string; timeAccuracy: TimeAccuracy }

export function matchProfiles(groomProfileId: string, brideProfileId: string): Promise<{ groom: MatchPerson; bride: MatchPerson; match: MatchResult }> {
  return call('POST', '/jyotish/match', { groomProfileId, brideProfileId });
}

// ---------------------------------------------------------------- round 12: doshas and remedies
export interface DoshaFound { id: string; label: string; present: boolean; detail: string; softenedBy: string[]; keys: string[] }
export interface DoshaReport { doshas: DoshaFound[]; weakPlanets: Array<{ planet: Planet7; why: string; keys: string[] }>; notes: string[] }
export function getDoshas(id: string): Promise<{ timeAccuracy: TimeAccuracy; report: DoshaReport }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/doshas`);
}

// ---------------------------------------------------------------- round 13: Muhurat and Prashna
export type MuhuratEvent = 'marriage' | 'griha_pravesh' | 'vehicle' | 'business' | 'namkaran' | 'travel' | 'property' | 'general';
export interface MuhuratWindow { start: string; end: string; lagna: number | null; fixedLagna: boolean; choghadiya: string }
export interface MuhuratDay { date: string; weekday: string; tithi: string; nakshatra: string; windows: MuhuratWindow[] }
export interface MuhuratResult { event: MuhuratEvent; days: MuhuratDay[]; skipped: Array<{ date: string; why: string }>; notes: string[] }
export interface PrashnaResult { topic: string; askedAt: string; chart: BirthChart; lean: 'yes' | 'mixed' | 'no'; points: number; reasons: Array<{ text: string; good: boolean }> }

export async function findMuhurat(event: MuhuratEvent, from: string, days: number, place: PanchangPlace, profileIds: string[]): Promise<MuhuratResult> {
  return (await call<{ muhurat: MuhuratResult }>('POST', '/jyotish/muhurat', { event, from, days, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone, profileIds })).muhurat;
}
export async function askPrashna(topic: string, place: PanchangPlace): Promise<PrashnaResult> {
  return (await call<{ prashna: PrashnaResult }>('POST', '/jyotish/prashna', { topic, latitude: place.latitude, longitude: place.longitude })).prashna;
}

// ---------------------------------------------------------------- round 14: other systems
export interface NumerologyReport {
  system: 'chaldean' | 'pythagorean';
  birth: number;
  destiny: number;
  name: { compound: number; number: number } | null;
  planets: { birth: GrahaId; destiny: GrahaId; name: GrahaId | null };
  nameHarmony: { withBirth: string; withDestiny: string } | null;
  lucky: { numbers: number[]; colour: string; direction: string };
  suggestions: Array<{ spelling: string; number: number; compound: number }>;
  keys: string[];
}
export interface TarotDraw { spread: string; cards: Array<{ position: string; id: string; name: string; reversed: boolean; key: string }> }
export type VastuDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export interface VastuGuide { directions: VastuDirection[]; rooms: Record<string, { label: string; best: VastuDirection[]; fine: VastuDirection[]; avoid: VastuDirection[] }> }

export async function getNumerology(name: string, date: string, system: 'chaldean' | 'pythagorean'): Promise<NumerologyReport> {
  return (await call<{ numerology: NumerologyReport }>('POST', '/jyotish/numerology', { name, date, system })).numerology;
}
export async function drawTarot(spread: string): Promise<TarotDraw> {
  return (await call<{ draw: TarotDraw }>('POST', '/jyotish/tarot', { spread })).draw;
}
export function getVastu(): Promise<VastuGuide> {
  return call('GET', '/jyotish/vastu');
}

// ---------------------------------------------------------------- home Vastu check (Jan 2027)
export type VastuZone = VastuDirection | 'C';
export type HomeKind = 'flat' | 'house' | 'plot';
export interface HomeLayout {
  kind: HomeKind;
  cells: Partial<Record<VastuZone, string[]>>;
  missing?: VastuDirection[];
  doorFacing?: VastuDirection;
  habits?: { sleepHead?: VastuDirection; cookFacing?: VastuDirection; workFacing?: VastuDirection };
  plot?: { higherSide?: VastuDirection | 'flat'; roads?: VastuDirection[] };
  lengthFt?: number;
  widthFt?: number;
}
export type HomeFindingRating = 'good' | 'fine' | 'avoid' | 'note';
export interface HomeFinding {
  id: string;
  area: 'room' | 'centre' | 'shape' | 'door' | 'habit' | 'plot';
  zone: VastuZone | null;
  room: string | null;
  rating: HomeFindingRating;
  weight: number;
  key: string;
  remedyKey: string | null;
}
export interface HomeReading {
  score: number;
  band: 'good' | 'fairly_good' | 'mixed' | 'needs_care';
  zones: Array<{ zone: VastuZone; missing: boolean; rooms: Array<{ room: string; rating: HomeFindingRating }> }>;
  findings: HomeFinding[];
  keys: string[];
  /** Round 4: only for a home drawn to scale. */
  detail?: {
    rooms: Array<{ index: number; room: string; zone16: VastuZone16 | null; zone9: VastuZone }>;
    cuts: VastuDirection[];
    pada: { side: 'N' | 'E' | 'S' | 'W'; pada: number; name: string; rating: 'good' | 'fine' | 'avoid' } | null;
    tilted: boolean;
  };
}
/** Round 4: detailed mode, the home drawn to scale in the plan's own coordinates (feet, y down). */
export type VastuZone16 = 'N' | 'NNE' | 'NE' | 'ENE' | 'E' | 'ESE' | 'SE' | 'SSE' | 'S' | 'SSW' | 'SW' | 'WSW' | 'W' | 'WNW' | 'NW' | 'NNW';
export interface HomeDrawing {
  width: number;
  height: number;
  /** The compass bearing the top of the plan points to (0 north, 90 east). */
  topBearing: number;
  boxes: Array<{ room: string; x: number; y: number; w: number; h: number }>;
  door?: { x: number; y: number };
  roadHits?: VastuZone16;
}
/** Round 3: does this home suit this person (traditional links, never a verdict)? */
export interface HomeFit {
  band: 'good' | 'mixed' | 'less';
  supportive: Array<{ direction: VastuDirection; from: Array<'moon' | 'lagna' | 'name' | 'mahadasha' | 'antardasha'> }>;
  moon: { rashi: number; element: string; direction: VastuDirection };
  lagna: { rashi: number; element: string; direction: VastuDirection } | null;
  name: { nakshatra: number; lord: GrahaId; direction: VastuDirection | null; approximate: boolean } | null;
  dasha: { mahadasha: GrahaId; antardasha: GrahaId; direction: VastuDirection | null; antarDirection: VastuDirection | null } | null;
  door: { facing: VastuDirection; match: 'strong' | 'partial' | 'none' } | null;
  dashaZone: { zone: VastuDirection; state: 'light' | 'busy' | 'empty' | 'missing' } | null;
  tips: { deskFacing: VastuDirection; sleepHead: VastuDirection };
  aayadi: {
    areaSqFt: number; aaya: number; vyaya: number; yoni: number; houseNakshatra: number; ownerNakshatra: number;
    ownerFrom: 'name' | 'birth'; tara: number; aayaOk: boolean; yoniOk: boolean; taraOk: boolean;
  } | null;
  keys: string[];
}
/** The layout is read and forgotten by the server; nothing is stored there. With a profile, the fit comes too. */
export async function checkHome(home: HomeLayout, profileId?: string, detail?: HomeDrawing): Promise<{ home: HomeReading; fit: HomeFit | null }> {
  const body: Record<string, unknown> = { ...home };
  if (profileId) body.profileId = profileId;
  // A drawing replaces the grid's boxes on the server.
  if (detail) { body.detail = detail; body.cells = {}; delete body.missing; }
  const r = await call<{ home: HomeReading; fit: HomeFit | null }>('POST', '/jyotish/vastu/home', body);
  return { home: r.home, fit: r.fit ?? null };
}
export async function getPanchaPakshi(id: string): Promise<{ pakshi: { bird: string; paksha: 'shukla' | 'krishna'; key: string }; timeAccuracy: TimeAccuracy }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/pancha-pakshi`);
}

// ---------------------------------------------------------------- round 15: 100 years and Lal Kitab
export interface ForecastYear {
  age: number;
  from: string;
  to: string;
  mahadasha: GrahaId;
  antardashas: GrahaId[];
  jupiterHouse: number;
  saturnHouse: number;
  sadeSati: boolean;
  dhaiya: boolean;
  lean: Tone;
  keys: string[];
}
export interface LalKitabReport { planets: Array<{ graha: GrahaId; house: number; pakkaGhar: boolean; sleeping: boolean; keys: string[] }>; sleepingHouses: number[]; notes: string[] }

export function getForecast100(id: string): Promise<{ timeAccuracy: TimeAccuracy; years: ForecastYear[] }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/forecast100`);
}
export function getLalKitab(id: string): Promise<{ timeAccuracy: TimeAccuracy; lalKitab: LalKitabReport }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/lal-kitab`);
}

// ---------------------------------------------------------------- round 21
export interface LuckyPlanet { planet: GrahaId; why: 'lagna_lord' | 'fifth_lord' | 'ninth_lord'; day: string | null; colour: string; number: number; direction: string; gemstone: string }
export interface LuckyTime { start: string; end: string; lord: GrahaId; isDay: boolean; clashes: boolean }
export interface CareerKind { lean: 'job' | 'business' | 'both'; job: number; business: number; reasons: Array<{ text: string; side: 'job' | 'business' }>; key: string }
export interface NakshatraMatch { nakshatra: number; name: string; rashi: number; total: number; nadiDosha: boolean; bhakootDosha: boolean; suitable: boolean }
export interface IshtaDevata { atmakaraka: Planet7; karakamsa: number; sign: number; planets: GrahaId[]; usedLord: boolean; deities: Array<{ planet: GrahaId; deity: string; key: string }> }
/** Round 33: favourable and unfavourable things. */
export interface FavourPlanet { planet: GrahaId; houses: number[]; day: string | null; colour: string; number: number; direction: string; metal: string; gemstone: string; god: string }
export interface Favourables {
  fromMoon: boolean;
  favourable: { planets: FavourPlanet[]; days: string[]; colours: string[]; numbers: number[]; directions: string[]; metals: string[]; gods: string[]; gemstones: string[] };
  unfavourable: { planets: FavourPlanet[]; days: string[]; colours: string[]; numbers: number[]; directions: string[]; metals: string[] };
  keys: string[];
}
export interface ExtrasReport {
  timeAccuracy: TimeAccuracy;
  favourables?: Favourables;
  lucky: { planets: LuckyPlanet[]; days: string[]; numbers: number[]; colours: string[]; keys: string[] };
  luckyTimes: LuckyTime[] | null;
  career: CareerKind;
  rudraksha: Array<{ planet: GrahaId; mukhi: number; why: 'lagna_lord' | 'moon_sign_lord' | 'mahadasha_lord'; key: string }>;
  ishtaDevata: IshtaDevata | null;
  marriageNakshatras: { asGroom: NakshatraMatch[]; asBride: NakshatraMatch[] };
}
export interface HouseFacing { direction: VastuDirection; rating: 'best' | 'fine' | 'avoid'; suitsYou: boolean | null; yourDirection: VastuDirection | null; keys: string[] }

export function getExtras(id: string, day?: { date: string; place: PanchangPlace }): Promise<ExtrasReport> {
  const qs = day ? `?date=${day.date}&lat=${day.place.latitude}&lon=${day.place.longitude}&tz=${encodeURIComponent(day.place.timeZone)}` : '';
  return call<ExtrasReport & { success: true }>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/extras${qs}`);
}
export async function getNakshatraTable(nakshatra: number, rashi: number, side: 'groom' | 'bride'): Promise<NakshatraMatch[]> {
  return (await call<{ rows: NakshatraMatch[] }>('GET', `/jyotish/match/nakshatra-table?nakshatra=${nakshatra}&rashi=${rashi}&side=${side}`)).rows;
}
export async function checkHouseFacing(dir: VastuDirection, profileId?: string): Promise<HouseFacing> {
  return (await call<{ facing: HouseFacing }>('GET', `/jyotish/vastu/facing?dir=${dir}${profileId ? `&profileId=${encodeURIComponent(profileId)}` : ''}`)).facing;
}
/** The Indian place nearest to a position (null outside India). */
export async function placeNear(latitude: number, longitude: number): Promise<{ inIndia: boolean; place: Place | null }> {
  return call<{ inIndia: boolean; place: Place | null }>('GET', `/jyotish/places/near?lat=${latitude}&lon=${longitude}`);
}
/** Signs a Nakshatra touches (9 of the 27 cross into a second sign). */
export function signsOfNakshatra(n: number): number[] {
  const start = (n - 1) * (360 / 27);
  const end = n * (360 / 27);
  const a = Math.floor(start / 30) + 1;
  const b = Math.floor((end - 1e-9) / 30) + 1;
  return a === b ? [a] : [a, b];
}

/**
 * Ask the device for its position (the browser shows its own permission
 * prompt). Rounded to about a kilometre before it leaves this function.
 */
export function devicePosition(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new JyotishApiError("This device can't share its location.", 0));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: Math.round(pos.coords.latitude * 100) / 100, longitude: Math.round(pos.coords.longitude * 100) / 100 }),
      (err) => reject(new JyotishApiError(err.code === 1 ? 'Location permission is off. You can allow it in your browser or phone settings, or search instead.' : "We couldn't find your location. Search instead.", 0)),
      { maximumAge: 3_600_000, timeout: 12_000, enableHighAccuracy: false },
    );
  });
}

// ---------------------------------------------------------------- round 22
export type NameGender = 'boy' | 'girl' | 'any';
export interface NameNakshatra { approximate: boolean; sound: string; nakshatra: number; nakshatraName: string; pada: number; rashi: number }
export interface BabyName { id: string; name: string; syllable: string; gender: NameGender; meaning: string; origin: string; approved: boolean }

export async function getNameNakshatra(name: string): Promise<NameNakshatra[]> {
  return (await call<{ matches: NameNakshatra[] }>('GET', `/jyotish/names/nakshatra?name=${encodeURIComponent(name)}`)).matches;
}
export async function getBabyNames(sounds: string[], gender: NameGender): Promise<BabyName[]> {
  return (await call<{ names: BabyName[] }>('GET', `/jyotish/baby-names?sounds=${encodeURIComponent(sounds.join(','))}&gender=${gender}`)).names;
}
/** Round 44: the style of names to suggest. */
export type NameStyle = 'sanskrit' | 'hindi' | 'telugu' | 'tamil' | 'kannada' | 'modern' | 'any';
/** Round 44: an editor's name or a built-in one (builtIn), with the styles it is used in. */
export type ShownName = BabyName & { builtIn?: boolean; styles?: string[] };
export interface BabyNamesResult { naming: NamingReport; padaNames: ShownName[]; nakshatraNames: ShownName[]; timeAccuracy: TimeAccuracy }
export function getProfileBabyNames(id: string, gender: NameGender, style: NameStyle = 'any'): Promise<BabyNamesResult> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/baby-names?gender=${gender}&style=${style}`);
}
/** Round 44: names straight from the baby's birth details (sent in the body, never in the address; nothing is saved). */
export function getBabyNamesFromBirth(b: { date: string; time: string; latitude: number; longitude: number; timeZone: string; gender: Gender | null; style: NameStyle }): Promise<BabyNamesResult> {
  return call('POST', '/jyotish/baby-names/from-birth', b);
}
const NAME_STYLE_KEY = 'skrim_jyotish_name_style';
export function getNameStyle(): NameStyle {
  try { return (localStorage.getItem(NAME_STYLE_KEY) as NameStyle) || 'any'; } catch { return 'any'; }
}
export function setNameStyle(s: NameStyle): void {
  try { localStorage.setItem(NAME_STYLE_KEY, s); } catch { /* storage blocked */ }
}
const FAV_NAMES_KEY = 'skrim_jyotish_fav_names';
/** Favourite names are kept on this device only. */
export function getFavouriteNames(): string[] {
  try { const v = JSON.parse(localStorage.getItem(FAV_NAMES_KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 500) : []; } catch { return []; }
}
export function toggleFavouriteName(name: string): string[] {
  const now = getFavouriteNames();
  const next = now.includes(name) ? now.filter((n) => n !== name) : [...now, name];
  try { localStorage.setItem(FAV_NAMES_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
  return next;
}
export function getEditorBabyNames(): Promise<{ names: BabyName[]; canApprove: boolean }> {
  return call('GET', '/jyotish/editor/baby-names');
}
export async function addEditorBabyName(n: { name: string; syllable: string; gender: NameGender; meaning: string; origin: string; approved: boolean }): Promise<BabyName> {
  return (await call<{ name: BabyName }>('POST', '/jyotish/editor/baby-names', n)).name;
}
export async function approveEditorBabyName(id: string, approved: boolean): Promise<BabyName> {
  return (await call<{ name: BabyName }>('POST', `/jyotish/editor/baby-names/${encodeURIComponent(id)}/approve`, { approved })).name;
}
export async function removeEditorBabyName(id: string): Promise<void> {
  await call('DELETE', `/jyotish/editor/baby-names/${encodeURIComponent(id)}`);
}
/** Every first sound in the Nakshatra pada table, for the editor's picker. */
export const PADA_SOUNDS: string[] = [
  'Chu', 'Che', 'Cho', 'La', 'Li', 'Lu', 'Le', 'Lo', 'A', 'I', 'U', 'E', 'O', 'Va', 'Vi', 'Vu', 'Ve', 'Vo', 'Ka', 'Ki', 'Ku', 'Gha', 'Ng', 'Chha',
  'Ke', 'Ko', 'Ha', 'Hi', 'Hu', 'He', 'Ho', 'Da', 'Di', 'Du', 'De', 'Do', 'Ma', 'Mi', 'Mu', 'Me', 'Mo', 'Ta', 'Ti', 'Tu', 'Te', 'To', 'Pa', 'Pi',
  'Pu', 'Sha', 'Na', 'Tha', 'Pe', 'Po', 'Ra', 'Ri', 'Ru', 'Re', 'Ro', 'Ni', 'Nu', 'Ne', 'No', 'Ya', 'Yi', 'Yu', 'Ye', 'Yo', 'Bha', 'Bhi', 'Bhu',
  'Dha', 'Pha', 'Bhe', 'Bho', 'Ja', 'Ji', 'Ju', 'Khi', 'Je', 'Khu', 'Jo', 'Khe', 'Kho', 'Ga', 'Gi', 'Gu', 'Ge', 'Go', 'Sa', 'Si', 'Su', 'Se', 'So',
  'Jha', 'Cha', 'Chi',
];

// ---------------------------------------------------------------- round 24
export type NadiLink = 'together' | 'trine' | 'opposite' | 'front' | 'behind';
export interface NadiReading {
  combinations: Array<{ a: GrahaId; b: GrahaId; link: NadiLink; viaRetrograde: boolean; key: string }>;
  year: { jupiterSign: number; links: Array<{ planet: GrahaId; link: NadiLink; key: string }> };
  karakas: Array<{ planet: GrahaId; stands: string; key: string }>;
  keys: string[];
}
export function getNadi(id: string): Promise<{ timeAccuracy: TimeAccuracy; nadi: NadiReading }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/nadi`);
}

// ---------------------------------------------------------------- round 25
export type FiveFold = 'great_friend' | 'friend' | 'neutral' | 'enemy' | 'great_enemy';
export interface ReportSections {
  ghata: { month: string; tithis: number[]; weekday: string; nakshatra: number; sign: number; key: string };
  avakahada: { nakshatra: number; pada: number; rashi: number; rashiLord: Planet7; nakshatraLord: GrahaId; varna: string; vashya: string; yoni: string; gana: string; nadi: string; element: string; paya: string | null; key: string };
  karakas: { scheme?: 7 | 8; chara: Array<{ planet: GrahaId; karaka: string; degreeInRashi: number; countedDegree?: number }>; sthira: Array<{ planet: Planet7; karaka: string }>; key: string };
  arudhas: Array<{ house: number; name: string; sign: number; houseFromLagna: number }> | null;
  upagrahas: Array<{ id: string; name: string; longitude: number; rashi: number }>;
  avasthas: Array<{ planet: GrahaId; baladi: string; jagradadi: string | null; deeptadi: string | null; signNature: string; signGender: string; element: string; dignity: Dignity | null }>;
  bhavaSpashta: { houses: Array<{ house: number; madhya: number; sandhiStart: number }>; chalit: Array<{ planet: GrahaId; house: number; signHouse: number }> } | null;
  ishtaKashta: Array<{ planet: Planet7; ishta: number; kashta: number }> | null;
  bhavaBala: Array<{ house: number; sign: number; lord: Planet7; lordVirupas: number; dig: number; drishti: number; total: number; rupas: number }> | null;
  dashaSupport: { areas: Array<{ id: string; label: string }>; rows: Array<{ planet: GrahaId; scores: Record<string, number> }>; average: Record<string, number>; key: string };
  sookshmaPrana: { mahadasha: GrahaId; antardasha: GrahaId; pratyantar: DashaPeriod; sookshmas: DashaPeriod[]; currentSookshma: DashaPeriod; pranas: DashaPeriod[] } | null;
  friendships: {
    natural: Array<{ planet: Planet7; with: Array<{ planet: Planet7; rel: 'friend' | 'neutral' | 'enemy' }> }>;
    temporal: Array<{ planet: Planet7; with: Array<{ planet: Planet7; rel: 'friend' | 'enemy' }> }>;
    compound: Array<{ planet: Planet7; with: Array<{ planet: Planet7; rel: FiveFold }> }>;
  };
  aspects: Array<{ planet: GrahaId; houses: number[]; planets: GrahaId[] }>;
  shodasha: { table: Array<{ varga: Varga; lagna: number | null; signs: Record<GrahaId, number> }>; vimshopaka: Array<{ planet: Planet7; points: number }> };
  notes: string[];
}
export function getReportSections(id: string): Promise<{ timeAccuracy: TimeAccuracy; sections: ReportSections }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/sections`);
}

// ---- Round 26: rule settings where the books differ ----

export interface RuleInfo {
  id: string;
  label: string;
  env: string;
  default: string;
  inUse: string;
  choices: Array<{ value: string; label: string }>;
}
export function getRules(): Promise<{ rules: RuleInfo[] }> {
  return call('GET', '/jyotish/rules');
}

// ---- Round 27: extras from the books ----

export interface RulingPlanets { at: string; list: Array<{ role: string; planet: GrahaId }>; planets: GrahaId[]; key: string }
export interface BookExtras {
  shodhana: { rows: Array<{ planet: Planet7; trikona: number[]; ekadhipatya: number[]; rasiPinda: number; grahaPinda: number; shodhyaPinda: number }>; key: string };
  argala: { houses: Array<{ house: number; sign: number; argala: Array<{ from: number; kind: 'primary' | 'secondary'; by: GrahaId[]; blockedBy: GrahaId[]; holds: boolean }> }>; key: string };
  nabhasa: Array<{ id: string; name: string; group: 'sankhya' | 'ashraya' | 'akriti'; because: string }>;
  specialLagnas: { minutesFromSunrise: number; bhava: SpecialLagna; hora: SpecialLagna; ghati: SpecialLagna; key: string } | null;
  ashtottari: { balance: { lord: GrahaId; years: number }; mahadashas: Array<{ lord: GrahaId; years: number; start: string; end: string; antardashas: Array<{ lord: GrahaId; start: string; end: string }> }>; key: string };
  kp: {
    subSub: Array<{ what: string; lord: GrahaId }>;
    retrograde: { planets: Array<{ planet: GrahaId; starLordRetrograde: boolean; subLordRetrograde: boolean }>; cusps: Array<{ house: number; subLord: GrahaId; subLordRetrograde: boolean }>; key: string };
    nodeAgents: Array<{ node: GrahaId; signLord: Planet7; starLord: GrahaId; with: GrahaId[]; aspectedBy: Planet7[] }>;
    marriage: { subLord: GrahaId; signifies: number[]; forIt: number[]; against: number[]; promised: boolean; key: string };
    rulingAtBirth: RulingPlanets;
  } | null;
  benefics: GrahaId[];
  notes: string[];
}
export interface SpecialLagna { longitude: number; rashi: number; degreeInRashi: number }
export function getBookExtras(id: string): Promise<{ timeAccuracy: TimeAccuracy; extras: BookExtras }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/book-extras`);
}
export interface KpTimeCheck { rulingPlanets: RulingPlanets; lagnaStarLord: GrahaId; lagnaSubLord: GrahaId; starLordFound: boolean; subLordFound: boolean }
export function kpTimeCheck(id: string, latitude: number, longitude: number): Promise<{ check: KpTimeCheck }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(id)}/kp-time-check?lat=${latitude}&lon=${longitude}`);
}
export interface KpHorary {
  number: number;
  at: string;
  houseSystem: 'placidus' | 'equal';
  cusps: Array<KpPoint & { house: number }>;
  planets: Array<KpPoint & { id: GrahaId; house: number; retrograde: boolean }>;
  significators: Array<{ house: number; levels: [GrahaId[], GrahaId[], GrahaId[], GrahaId[]] }>;
  rulingPlanets: RulingPlanets;
}
export function getKpHorary(number: number, latitude: number, longitude: number): Promise<{ horary: KpHorary }> {
  return call('GET', `/jyotish/kp/horary?number=${number}&lat=${latitude}&lon=${longitude}`);
}

// ---- Round 28: regional solar calendars ----

export type SolarRegion = 'tamil' | 'malayalam' | 'bengali' | 'odia';
export interface SolarDate {
  region: SolarRegion;
  monthIndex: number;
  month: string;
  day: number;
  monthStart: string;
  year: { era: string; number: number | null; name: string | null } | null;
}
export const SOLAR_REGION_LABEL: Record<SolarRegion, string> = { tamil: 'Tamil', malayalam: 'Malayalam', bengali: 'Bengali', odia: 'Odia' };
/** "Chithirai 1, Krodhi" / "Chingam 1, Kollam 1200" */
export function formatSolarDate(d: SolarDate): string {
  const y = d.year ? (d.year.name ?? (d.year.number !== null ? `${d.year.era} ${d.year.number}` : '')) : '';
  return `${d.month} ${d.day}${y ? `, ${y}` : ''}`;
}

// ---- Round 29: KP transits ----

export interface KpTransitChange extends KpPoint { at: string; changed: Array<'sign' | 'star' | 'sub'> }
export function getKpTransits(planet: GrahaId, days: number, star?: GrahaId, sub?: GrahaId): Promise<{ planet: GrahaId; days: number; changes?: KpTransitChange[]; already?: boolean; entries?: KpTransitChange[] }> {
  const q = new URLSearchParams({ planet, days: String(days) });
  if (star) q.set('star', star);
  if (sub) q.set('sub', sub);
  return call('GET', `/jyotish/kp/transits?${q.toString()}`);
}

// ---------------------------------------------------------------- round 34
export type SbcCell =
  | { kind: 'nakshatra'; index: number; name: string }
  | { kind: 'rashi'; rashi: number }
  | { kind: 'tithi'; group: string; weekdays: number[] }
  | { kind: 'letter' };
export type Lean = 'supportive' | 'mixed' | 'challenging';
export interface SbcPoint { what: 'birth_nakshatra' | 'lagna_sign' | 'birth_tithi' | 'birth_weekday'; label: string; benefics: GrahaId[]; malefics: GrahaId[] }
export interface SudarshanaRef { sign: number; planets: GrahaId[] }
export interface SudarshanaJudge { sign: number; tone: Lean; good: number; bad: number; notes: string[] }
export interface ChakrasReport {
  timeAccuracy: TimeAccuracy;
  sarvatobhadra: { at: string; grid: SbcCell[][]; transits: Array<{ planet: GrahaId; nakshatra: number }>; points: SbcPoint[]; lean: Lean; key: string };
  sudarshana: {
    rings: Array<{ house: number; lagna: SudarshanaRef | null; moon: SudarshanaRef; sun: SudarshanaRef }>;
    year: { number: number; house: number; start: string; fromLagna: SudarshanaJudge | null; fromMoon: SudarshanaJudge; fromSun: SudarshanaJudge };
    month: { house: number; start: string; months: Array<{ house: number; start: string }> };
    keys: string[];
  };
  kota: {
    birthNakshatra: string;
    layout: Array<{ index: number; name: string; direction: 'east' | 'south' | 'west' | 'north'; ring: 'outer' | 'boundary' | 'middle' | 'inner'; position?: number; ringName?: string }>;
    now: KotaPlanet[];
    kotaSwami: KotaPlanet;
    /** Round 39: lord of the birth Nakshatra, and who is coming into the fort. */
    kotaPala?: KotaPlanet;
    caution: GrahaId[];
    protection: GrahaId[];
    attacking?: GrahaId[];
    supporting?: GrahaId[];
    key: string;
    keys?: string[];
  };
}
export interface KotaPlanet { planet: GrahaId; nakshatra: number; direction: string; ring: string; benefic: boolean; position?: number; ringName?: string; retrograde?: boolean; path?: 'entering' | 'inside' | 'leaving' }
export function getChakras(id: string, date?: string): Promise<ChakrasReport> {
  return call<ChakrasReport>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/chakras${date ? `?date=${encodeURIComponent(date)}` : ''}`);
}

// ---------------------------------------------------------------- round 35
export interface ChartBasics {
  timeAccuracy: TimeAccuracy;
  functional: { fromLagna: boolean; lagna: number; yogakaraka: Planet7[]; benefic: Planet7[]; neutral: Planet7[]; malefic: Planet7[]; moonNote: string | null; keys: string[] };
  badhaka: { sign: number; lords: GrahaId[]; house: number; planetsInIt: GrahaId[]; key: string };
  rasiDrishti: { planets: Array<{ planet: GrahaId; sign: number; aspects: number[]; houses: number[] | null; planetsAspected: GrahaId[] }>; key: string };
  grahaArudhas: { items: Array<{ planet: GrahaId; sign: number; houseFromLagna: number | null; ownSignUsed: number }>; key: string };
  sreeLagna: { longitude: number; rashi: number; house: number; key: string } | null;
}
export function getChartBasics(id: string): Promise<ChartBasics> {
  return call<ChartBasics>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/basics`);
}

// ---------------------------------------------------------------- round 36
export interface SignPeriod { sign: number; years: number; start: string; end: string; cycle: 1 | 2; sub: Array<{ sign: number; start: string; end: string }> }
export interface SignDasha { id: 'narayana' | 'kendradi' | 'sudasa' | 'drig'; key: string; seed: number; periods: SignPeriod[]; running: { sign: number; end: string; sub: { sign: number; end: string } | null } | null }
export type KcGati = 'mandooka' | 'markati' | 'simhavalokana' | null;
export interface Kalachakra {
  group: 'savya' | 'apasavya';
  nakshatra: number;
  pada: number;
  deha: number;
  jeeva: number;
  periods: Array<{ sign: number; lord: GrahaId; years: number; start: string; end: string; gati: KcGati; deha?: true; jeeva?: true; sub: Array<{ sign: number; start: string; end: string }> }>;
  keys: string[];
}
export interface SignDashasReport {
  timeAccuracy: TimeAccuracy;
  dashas: { narayana: SignDasha; kendradi: SignDasha; sudasa: SignDasha; drig: SignDasha } | null;
  /** Round 39: from the Moon's Nakshatra pada, so it needs no birth time. */
  kalachakra?: Kalachakra;
}
export function getSignDashas(id: string): Promise<SignDashasReport> {
  return call<SignDashasReport>('GET', `/jyotish/profiles/${encodeURIComponent(id)}/sign-dashas`);
}

// ---------------------------------------------------------------- round 47: this year, month by month
export type YearAheadAreaId = 'career' | 'money' | 'marriage' | 'health' | 'education' | 'property';
export type AreaTone = 'good' | 'steady' | 'careful';
export interface YearAheadEvent {
  kind: 'ingress' | 'retrograde' | 'direct' | 'eclipse';
  date: string;
  graha: GrahaId | null;
  toSign: number | null;
  houseFromMoon: number | null;
  eclipse: 'solar' | 'lunar' | null;
  visibleHere: boolean | null;
  key: string;
  gocharKey: string | null;
}
export interface YearAheadMonth {
  month: string; from: string; to: string; score: number; lean: Tone;
  dasha: { mahadasha: GrahaId; antardasha: GrahaId; pratyantar: GrahaId } | null;
  dashaChanges: Array<{ level: 'mahadasha' | 'antardasha' | 'pratyantar'; lord: GrahaId; start: string }>;
  mudda: { planet: string; start: string; end: string } | null;
  events: YearAheadEvent[];
  saturn: 'sade_sati' | 'dhaiya_4' | 'dhaiya_8' | null;
  areas: Array<{ id: YearAheadAreaId; tone: AreaTone; points: number; key: string }>;
  bestDays: string[]; gentleDays: string[];
  tip: { planet: GrahaId; key: string };
  keys: string[];
}
export interface YearAhead {
  from: string; to: string; timeZone: string;
  months: YearAheadMonth[];
  summary: { areas: Array<{ id: YearAheadAreaId; label: string; good: string[]; careful: string[] }>; bestMonths: string[]; gentleMonths: string[] };
  keys: string[];
}
/** Twelve months from the month of `date`, read for one saved person at a place. */
export async function getYearAhead(profileId: string, date: string, place: PanchangPlace): Promise<YearAhead> {
  return (await call<{ yearAhead: YearAhead }>('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/year-ahead?date=${date}&${placeQuery(place)}`)).yearAhead;
}

// ---------------------------------------------------------------- round 49: full Learn pages
export type LearnGroupId = 'nakshatra' | 'rashi' | 'graha' | 'house' | 'tithi' | 'vara' | 'pyoga' | 'karana' | 'yoga' | 'dosha' | 'dasha' | 'varga';
/** Where "see it in your chart" goes: a part of the reader's Kundli, or today's Panchang. */
export type LearnChartLink = 'kundli' | 'more' | 'doshas' | 'dashas' | 'panchang';
export interface LearnFact {
  /** An app word key (ui.learn.fact.*). */
  label: string;
  /** Other Learn pages, shown by their title. */
  refs?: string[];
  /** App word keys (ui.learn.*). */
  words?: string[];
  /** Plain numbers and degrees. */
  value?: string;
}
export interface LearnTopic {
  id: string;
  /** learn.<group>.<id>: title, main paragraph (simple) and second paragraph (detail). */
  key: string;
  /** The short line shown in the list, or null to use the page's own. */
  summaryKey: string | null;
  facts: LearnFact[];
  chart: LearnChartLink | null;
}
export interface LearnGroup { id: LearnGroupId; titleKey: string; topics: LearnTopic[] }

let learnCache: Promise<LearnGroup[]> | null = null;
/** Every Learn page with its facts table (the same for everyone, so kept for the session). */
export function getLearnGroups(): Promise<LearnGroup[]> {
  if (!learnCache) {
    learnCache = call<{ groups: LearnGroup[] }>('GET', '/jyotish/learn').then((r) => r.groups);
    learnCache.catch(() => { learnCache = null; });
  }
  return learnCache;
}

// ------------------------------------------------ Ask Jyotish Mitra (Jan 2027)
export type AskAreaId = 'love' | 'marriage' | 'career' | 'money' | 'education' | 'health' | 'family' | 'travel' | 'business' | 'personal' | 'periods' | 'home';
export type AskKind = 'reading' | 'when' | 'screen';
export type AskCare = 'normal' | 'careful' | 'reframe';
export type AskScreen =
  | 'horoscope_day' | 'horoscope_week' | 'horoscope_month' | 'year_ahead' | 'month_scores' | 'calendar' | 'dashas'
  | 'match' | 'doshas' | 'muhurat' | 'prashna' | 'extras' | 'report'
  /** Home Vastu check (Jan 2027, round 5). */
  | 'vastu_home';
export interface AskQuestionInfo {
  id: string;
  area: AskAreaId;
  /** English; the reader's language is the text ask.q.<id>. */
  label: string;
  kind: AskKind;
  care: AskCare;
  screen: AskScreen | null;
  partner: boolean;
}
export interface AskWindow {
  start: string;
  end: string;
  strength: 'strong' | 'good' | 'care';
  mahadasha: GrahaId;
  antardasha: GrahaId;
  jupiter: boolean;
  saturn: boolean;
  ageFrom: number;
  ageTo: number;
  points: number;
}
export interface AskRule {
  id: string;
  outcome: string;
  facts: Array<{ text: string; toward: boolean | null }>;
  planets: GrahaId[];
  keys: string[];
}
export interface AskAnswer {
  question: { id: string; area: AskAreaId; kind: AskKind; care: AskCare; screen: AskScreen | null; partner: boolean; sections: string[]; rule: string | null };
  reading: {
    tone: Tone;
    points: number;
    reasons: Array<{ text: string; good: boolean; key: string }>;
    karakas: Array<{ graha: GrahaId; house: number; dignity: string | null }>;
    yogas: string[];
    activeNow: boolean;
    houses: number[];
  } | null;
  windows: AskWindow[];
  windowYears: number | null;
  rule: AskRule | null;
  careNote: string | null;
  keys: string[];
}
let askCache: Promise<{ areas: Array<{ id: AskAreaId; label: string }>; questions: AskQuestionInfo[] }> | null = null;
/** The 11 areas and 98 catalogue questions (cached for the session). */
export function getAskQuestions(): Promise<{ areas: Array<{ id: AskAreaId; label: string }>; questions: AskQuestionInfo[] }> {
  if (!askCache) askCache = call<{ areas: Array<{ id: AskAreaId; label: string }>; questions: AskQuestionInfo[] }>('GET', '/jyotish/ask/questions').catch((e) => { askCache = null; throw e; });
  return askCache;
}
export async function askQuestion(profileId: string, qid: string): Promise<{ answer: AskAnswer; timeAccuracy: TimeAccuracy }> {
  return call<{ answer: AskAnswer; timeAccuracy: TimeAccuracy }>('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/ask/${encodeURIComponent(qid)}`);
}
export type AskBlock = 'lifespan' | 'crisis' | 'medical' | 'child_sex' | 'gambling';
export interface AskMatchResult {
  blocked: AskBlock | null;
  matches: Array<{ id: string; area: AskAreaId; score: number }>;
  areas: AskAreaId[];
  keys: string[];
}
/** Round 5: the closest catalogue questions to a typed one (the text is never stored). */
export async function matchAskQuestion(text: string, lang = getJyotishLang()): Promise<AskMatchResult> {
  return (await call<{ match: AskMatchResult }>('POST', '/jyotish/ask/match', { text, lang })).match;
}

// ---- Jyotish Mitra round 6 (Jan 2027): more reports, pair and name match ----

export interface MoreReports {
  vargas: Array<{ varga: string; strong: GrahaId[]; weak: GrahaId[]; vargottama: GrahaId[]; key: string }>;
  shani: {
    house: number;
    dignity: string;
    retrograde: boolean;
    shrapit: boolean;
    now: { kind: 'sade_sati' | 'dhaiya_4' | 'dhaiya_8'; start: string; end: string } | null;
    next: { kind: 'sade_sati' | 'dhaiya_4' | 'dhaiya_8'; start: string; end: string } | null;
  };
  family: { tone: Tone; rules: AskRule[] };
  purpose: { rules: AskRule[] };
  fiveYears: Array<{ age: number; from: string; to: string; mahadasha: GrahaId; antardashas: GrahaId[]; jupiterHouse: number; saturnHouse: number; sadeSati: boolean; dhaiya: boolean; lean: Tone; keys: string[] }>;
  returns: Array<{ planet: 'jupiter' | 'saturn'; start: string; end: string; ageFrom: number; ageTo: number }>;
  remedies: Array<{ planet: GrahaId; why: 'weak' | 'dasha' }>;
  keys: string[];
}
/** Round 6: divisional charts, Saturn, family, purpose, next five years, returns and remedies. */
export async function getMoreReports(profileId: string): Promise<{ reports: MoreReports; timeAccuracy: TimeAccuracy }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/more-reports`);
}

export type PairKind = 'friendship' | 'business' | 'emotional';
export interface PairMatch {
  kind: PairKind;
  score: number;
  level: 'high' | 'good' | 'low';
  factors: Array<{ id: string; share: number; weight: number; key: string }>;
  overlays: Array<{ owner: 'a' | 'b'; graha: GrahaId; house: number; counts: boolean }>;
  keys: string[];
}
/** Round 6b: friendship, business or emotional match of two of your own profiles. */
export async function pairMatch(aProfileId: string, bProfileId: string, kind: PairKind): Promise<{ a: { id: string; name: string }; b: { id: string; name: string }; match: PairMatch }> {
  return call('POST', '/jyotish/match/pair', { aProfileId, bProfileId, kind });
}
export interface NameMatch {
  system: 'chaldean' | 'pythagorean';
  a: { number: number; planet: GrahaId; destiny: number | null };
  b: { number: number; planet: GrahaId; destiny: number | null };
  names: 'friend' | 'neutral' | 'enemy';
  destinies: 'friend' | 'neutral' | 'enemy' | null;
  keys: string[];
}
/** Round 6b: name match by numbers (names in English letters; dates optional). */
export async function nameMatch(body: { nameA: string; nameB: string; dateA?: string; dateB?: string }): Promise<NameMatch> {
  return (await call<{ match: NameMatch }>('POST', '/jyotish/numerology/match', body)).match;
}

// ---- Palmistry (Jan 2027): own hand only; numbers and choices, never a photo ----

export const PALM_OPTIONS = {
  shape: ['earth', 'air', 'fire', 'water'],
  life: ['long_deep', 'short', 'faint', 'broken', 'chained', 'double'],
  head: ['straight', 'curved', 'sloping', 'short', 'forked'],
  heart: ['curved_up', 'straight', 'short', 'long_to_index', 'broken'],
  fate: ['none', 'strong', 'from_life', 'from_moon', 'broken'],
  sun: ['none', 'present', 'strong'],
  marriage: ['none', 'clear', 'several'],
  fingers: ['index_long', 'equal', 'ring_long'],
  thumb: ['long', 'medium', 'short'],
  mounts: ['jupiter', 'saturn', 'apollo', 'mercury', 'venus', 'moon', 'mars'],
} as const;
type PalmOpt = typeof PALM_OPTIONS;
export type PalmField = Exclude<keyof PalmOpt, 'mounts'>;
export interface PalmAnswers {
  hand: 'left' | 'right';
  source: 'photo' | 'quiz';
  measures: { palmRatio: number; fingerRatio: number; indexRing: number } | null;
  shape: PalmOpt['shape'][number] | null;
  life: PalmOpt['life'][number] | null;
  head: PalmOpt['head'][number] | null;
  heart: PalmOpt['heart'][number] | null;
  fate: PalmOpt['fate'][number] | null;
  sun: PalmOpt['sun'][number] | null;
  marriage: PalmOpt['marriage'][number] | null;
  fingers: PalmOpt['fingers'][number] | null;
  thumb: PalmOpt['thumb'][number] | null;
  mounts: Array<PalmOpt['mounts'][number]>;
  /** Lines the phone found on the photo by itself (round P4): names only. */
  auto?: Array<'heart' | 'head' | 'life' | 'fate'>;
}
export interface PalmReading {
  shape: PalmAnswers['shape'];
  fingers: PalmAnswers['fingers'];
  sections: Array<{ id: 'nature' | 'mind' | 'love' | 'work' | 'energy'; keys: string[] }>;
  keys: string[];
  missing: string[];
  /** Lines not picked, shown with their general meaning (round P4). */
  general?: string[];
}
export const EMPTY_PALM: PalmAnswers = { hand: 'right', source: 'quiz', measures: null, shape: null, life: null, head: null, heart: null, fate: null, sun: null, marriage: null, fingers: null, thumb: null, mounts: [] };
export async function getPalm(profileId: string): Promise<{ answers: PalmAnswers | null; reading: PalmReading | null }> {
  return call('GET', `/jyotish/profiles/${encodeURIComponent(profileId)}/palm`);
}
export async function savePalm(profileId: string, answers: PalmAnswers): Promise<{ answers: PalmAnswers; reading: PalmReading }> {
  return call('PUT', `/jyotish/profiles/${encodeURIComponent(profileId)}/palm`, answers);
}
export async function deletePalm(profileId: string): Promise<void> {
  await call('DELETE', `/jyotish/profiles/${encodeURIComponent(profileId)}/palm`);
}
