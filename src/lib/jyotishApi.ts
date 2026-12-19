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
}
export interface Language { code: string; name: string; rtl: boolean }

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
}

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
export function getLanguages(): Promise<Language[]> {
  if (!languagesCache) languagesCache = call<{ languages: Language[] }>('GET', '/jyotish/languages').then((r) => r.languages).catch((e) => { languagesCache = null; throw e; });
  return languagesCache;
}

// editor
export interface EditorMe { canEdit: boolean; canApprove: boolean }
export type EntryStatus = 'missing' | 'draft' | 'approved' | 'approved_with_draft';
export interface EditorCatalog {
  lang: string;
  groups: Array<{ id: string; label: string; total: number; approved: number; draft: number }>;
  entries: Array<{ key: string; group: string; label: string; hasTone: boolean; status: EntryStatus }>;
}
export interface EditorText {
  key: string;
  label: string;
  hasTone: boolean;
  lang: string;
  published: { title: string; simple: string; detail: string | null; tone: Tone | null; approvedBy: string | null; approvedAt: string | null; version: number } | null;
  draft: { title: string | null; simple: string | null; detail: string | null; tone: Tone | null; by: string | null; at: string | null } | null;
  english: { title: string; simple: string; detail: string | null } | null;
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

// ---------------------------------------------------------------- round 3
export type Relation = 'self' | 'family' | 'friend' | 'child' | 'other';
export interface BirthProfile {
  id: string;
  name: string;
  relation: Relation;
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
