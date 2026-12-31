/**
 * Skrim Rail — REST client for the signaling server's /rail routes.
 * Same pattern as the other real clients (getSignalingHttpUrl + access token,
 * typed errors, no local fallback). A 404 from /rail/status means Skrim Rail
 * isn't switched on (RAIL_ENABLED on the server).
 *
 * Round 3: status, search, a train's timetable, a station.
 * Times are minutes after 00:00 India time on the train's run date
 * (see lib/rail/time.ts).
 */
import { publicWebOrigin } from './native';
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export class RailApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function railCall<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new RailApiError('Not connected to the server.', 0);
  const t = useAuthStore.getState().accessToken;
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new RailApiError("Couldn't reach the server. Check your internet and try again.", 0);
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new RailApiError(data?.error || `Something went wrong (HTTP ${res.status})`, res.status);
  return data as T;
}

// ---------------------------------------------------------------- round 3
export interface RailSource { id: string; name: string; licence: string; attribution: string; url: string | null; version: string; importedAt: string }
/** 3D round R5: the ground-height file for hills under the 3D map. */
export interface RailTerrain { url: string; encoding: 'mapbox' | 'terrarium'; exaggeration: number; attribution: string | null }
export interface RailMapSettings { pmtilesUrl: string | null; glyphsUrl: string | null; terrain?: RailTerrain | null }
export interface RailStatus { enabled: true; sources: RailSource[]; counts: { stations: number; trains: number; routes: number }; map: RailMapSettings; consentVersion: number; pointRetentionHours: number; isAdmin?: boolean; /** live-map round 1: the made-up demo train and station, when loaded (local testing) */ demo?: { train: string; station: string } | null }

export interface TrainSummary {
  number: string;
  name: string;
  type: string | null;
  runDays: number;
  runDaysChecked: boolean;
  fromCode: string;
  toCode: string;
  fromName: string | null;
  toName: string | null;
  /** live-map round 1: made up for testing; always shown with a "Demo" mark */
  demo?: boolean;
  /** "2017-11" when the timetable for this train is old; shown as "please check". */
  oldSince?: string | null;
}
export interface StationRow { code: string; name: string; state: string | null; zone: string | null; lat: number | null; lon: number | null; altNames?: string[]; demo?: boolean }
export interface StopRow { seq: number; code: string; name: string; arr: number | null; dep: number | null; km: number | null; lat: number | null; lon: number | null; altNames?: string[] }
export interface StationTrain { number: string; name: string; runDays: number; seq: number; arr: number | null; dep: number | null; fromCode: string; toCode: string }

/** null when Skrim Rail isn't switched on. */
export async function getRailStatus(): Promise<RailStatus | null> {
  try {
    const r = await railCall<{ success: true } & RailStatus>('GET', '/rail/status');
    return { enabled: true, sources: r.sources, counts: r.counts, map: r.map ?? { pmtilesUrl: null, glyphsUrl: null }, consentVersion: r.consentVersion ?? 1, pointRetentionHours: r.pointRetentionHours ?? 24, isAdmin: r.isAdmin, demo: r.demo ?? null };
  } catch (e) {
    if (e instanceof RailApiError && e.status === 404) return null;
    throw e;
  }
}

export async function searchRail(q: string): Promise<{ trains: TrainSummary[]; stations: StationRow[] }> {
  const r = await railCall<{ trains: TrainSummary[]; stations: StationRow[] }>('GET', `/rail/search?q=${encodeURIComponent(q)}`);
  return { trains: r.trains, stations: r.stations };
}

export async function getTrain(number: string): Promise<{ train: TrainSummary; stops: StopRow[] }> {
  const r = await railCall<{ train: TrainSummary; stops: StopRow[] }>('GET', `/rail/trains/${encodeURIComponent(number)}`);
  return { train: r.train, stops: r.stops };
}

export async function getStation(code: string): Promise<{ station: StationRow; trains: StationTrain[] }> {
  const r = await railCall<{ station: StationRow; trains: StationTrain[] }>('GET', `/rail/stations/${encodeURIComponent(code)}`);
  return { station: r.station, trains: r.trains };
}

export interface BetweenTrain extends TrainSummary { runDate: string; dep: number; arr: number; km: number | null }
export async function getBetween(from: string, to: string, date: string): Promise<{ date: string; from: StationRow; to: StationRow; trains: BetweenTrain[] }> {
  return railCall('GET', `/rail/between?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}`);
}

// ---------------------------------------------------------------- round 4
export interface RailRoute {
  points: Array<[number, number]>;
  /** Km along the line for each stop, in stop order; null where a stop has no map place. */
  stopKm: Array<number | null>;
  lengthKm: number;
  kind: 'tracks' | 'mixed' | 'straight';
  builtAt: string;
}

/** null when no route line has been built for this train yet. */
export async function getRoute(number: string): Promise<RailRoute | null> {
  const r = await railCall<{ route: RailRoute | null }>('GET', `/rail/trains/${encodeURIComponent(number)}/route`);
  return r.route;
}

// ---------------------------------------------------------------- round 5
export type LiveLabel = 'timetable_estimate' | 'live_riders' | 'last_known' | 'cell_based';
export interface LiveView {
  trainNumber: string;
  runDate: string;
  state: 'not_started' | 'running' | 'arrived';
  label: LiveLabel;
  km: number | null;
  lat: number | null;
  lon: number | null;
  lastCode: string | null;
  nextCode: string | null;
  atStation: boolean;
  delayMin: number;
  riders: number;
  ageSec: number | null;
  progress: number;
  etas: Array<{ code: string; arrMs: number | null; depMs: number | null }>;
  computedAt: string;
  /** round 15: worked out on this phone from the saved timetable (no signal); never from the server */
  offline?: boolean;
}

/** null when the train runs on none of the days around now. */
export async function getLive(number: string, runDate?: string): Promise<LiveView | null> {
  const r = await railCall<{ live: LiveView | null }>('GET', `/rail/trains/${encodeURIComponent(number)}/live${runDate ? `?date=${runDate}` : ''}`);
  return r.live;
}

// ---------------------------------------------------------------- round 6
export interface Journey {
  id: string;
  trainNumber: string;
  runDate: string;
  fromCode: string | null;
  toCode: string | null;
  source: 'web' | 'android' | 'ios';
  startedAt: string;
  lastPointAt: string | null;
  endedAt: string | null;
  endReason: string | null;
}
/** A place from the phone. Round 14: a 'cell' place may carry the tower's ids instead of lat/lon. */
export interface PointOut {
  lat?: number;
  lon?: number;
  accuracy?: number | null;
  speed?: number | null;
  heading?: number | null;
  at: number;
  kind?: 'gps' | 'cell';
  cell?: { radio: string; mcc: number; mnc: number; lac: number; cid: number } | null;
}

export async function startJourney(input: { trainNumber: string; runDate?: string; fromCode?: string; toCode?: string; source?: 'web' | 'android' | 'ios'; consentVersion: number }): Promise<Journey> {
  const r = await railCall<{ journey: Journey }>('POST', '/rail/journeys', input);
  return r.journey;
}
export async function getActiveJourney(): Promise<Journey | null> {
  const r = await railCall<{ journey: Journey | null }>('GET', '/rail/journeys/active');
  return r.journey;
}
export async function sendPoints(journeyId: string, points: PointOut[]): Promise<{ stored: number; dropped: number }> {
  return railCall<{ stored: number; dropped: number }>('POST', `/rail/journeys/${encodeURIComponent(journeyId)}/points`, { points });
}
export async function endJourney(journeyId: string, reason: 'user' | 'arrived' = 'user'): Promise<Journey | null> {
  try {
    const r = await railCall<{ journey: Journey }>('POST', `/rail/journeys/${encodeURIComponent(journeyId)}/end`, { reason });
    return r.journey;
  } catch (e) {
    if (e instanceof RailApiError && e.status === 404) return null; // already ended
    throw e;
  }
}

// ---------------------------------------------------------------- round 8
export interface BoardRow {
  number: string;
  name: string;
  fromCode: string;
  toCode: string;
  runDate: string;
  seq: number;
  schedArrMs: number | null;
  schedDepMs: number | null;
  delayMin: number | null;
  source: 'live_riders' | 'last_known' | 'timetable';
  expArrMs: number | null;
  expDepMs: number | null;
  starts: boolean;
  ends: boolean;
  /** round 11: the platform riders reported, with how many agreed */
  platform?: { value: string; agree: number; total: number } | null;
}
export async function getBoard(code: string, hours = 2): Promise<BoardRow[]> {
  const r = await railCall<{ rows: BoardRow[] }>('GET', `/rail/stations/${encodeURIComponent(code)}/board?hours=${hours}`);
  return r.rows;
}

// ---------------------------------------------------------------- round 9
export interface Watch {
  id: string;
  trainNumber: string;
  runDate: string;
  boardCode: string | null;
  destCode: string | null;
  lateAlertMin: number;
  nearStops: number;
  createdAt: string;
  expiresAt: string;
}
export async function listWatches(): Promise<Watch[]> {
  return (await railCall<{ watches: Watch[] }>('GET', '/rail/watches')).watches;
}
export async function addWatch(input: { trainNumber: string; runDate?: string; boardCode?: string; destCode?: string; lateAlertMin?: number; nearStops?: number }): Promise<Watch> {
  return (await railCall<{ watch: Watch }>('POST', '/rail/watches', input)).watch;
}
export async function updateWatch(id: string, patch: { lateAlertMin?: number; nearStops?: number }): Promise<Watch> {
  return (await railCall<{ watch: Watch }>('PATCH', `/rail/watches/${encodeURIComponent(id)}`, patch)).watch;
}
export async function deleteWatch(id: string): Promise<void> {
  await railCall<unknown>('DELETE', `/rail/watches/${encodeURIComponent(id)}`);
}

// ---------------------------------------------------------------- live-map round 2
/** A train on the move, and where it will be `moveSec` later. */
export interface MapTrain {
  number: string;
  name: string;
  type: string | null;
  demo: boolean;
  runDate: string;
  fromName: string;
  toName: string;
  label: LiveLabel;
  lat: number;
  lon: number;
  lat2: number;
  lon2: number;
  bearing: number;
  kmph: number;
  delayMin: number;
  atStation: boolean;
  nextName: string | null;
  nextAtMs: number | null;
}
export interface LiveMap { at: string; moveSec: number; total: number; trains: MapTrain[] }
export async function getLiveMap(): Promise<LiveMap> {
  const r = await railCall<LiveMap>('GET', '/rail/live-map');
  return { at: r.at, moveSec: r.moveSec, total: r.total, trains: r.trains };
}
export interface NetworkLines { lines: Array<Array<[number, number]>>; hubs: Array<{ code: string; name: string; lat: number; lon: number; trains: number }> }
export async function getNetwork(): Promise<NetworkLines> {
  const r = await railCall<NetworkLines>('GET', '/rail/network');
  return { lines: r.lines, hubs: r.hubs };
}

// ---------------------------------------------------------------- live-map round 5
export interface PassingTrain {
  number: string; name: string; type: string | null; demo: boolean; runDate: string; fromName: string; toName: string;
  passMs: number; inMin: number; delayMin: number | null; source: 'live_riders' | 'last_known' | 'timetable';
  offKm: number; heading: string; stopsHere: string | null;
}
export interface Passing { passed: PassingTrain[]; coming: PassingTrain[]; nearest: { code: string; name: string; km: number } | null }
/** The place goes in the body (never the address), and the server doesn't keep it. */
export async function getPassing(lat: number, lon: number, radiusKm = 5): Promise<Passing> {
  const r = await railCall<Passing>('POST', '/rail/passing', { lat, lon, radiusKm });
  return { passed: r.passed, coming: r.coming, nearest: r.nearest };
}

// ---------------------------------------------------------------- live-map round 6
/** One trip in the caller's own travel log. `from` and `to` are [lon, lat]. */
export interface Trip {
  id: string; trainNumber: string; trainName: string; fromCode: string; toCode: string; fromName: string; toName: string;
  boardedOn: string; km: number | null; minutes: number | null; demo: boolean; from: [number, number] | null; to: [number, number] | null;
}
export async function listTrips(): Promise<Trip[]> {
  return (await railCall<{ trips: Trip[] }>('GET', '/rail/trips')).trips;
}
export async function addTrip(input: { trainNumber: string; fromCode: string; toCode: string; boardedOn: string }): Promise<{ trip: Trip; already: boolean }> {
  const r = await railCall<{ trip: Trip; already: boolean }>('POST', '/rail/trips', input);
  return { trip: r.trip, already: r.already };
}
export async function deleteTrip(id: string): Promise<void> {
  await railCall<unknown>('DELETE', `/rail/trips/${encodeURIComponent(id)}`);
}

// ---------------------------------------------------------------- live-map round 7
export interface TrainSection { fromCode: string; toCode: string; fromName: string; toName: string; km: number | null; minutes: number | null; kmph: number | null }
export interface TrainStats {
  sections: TrainSection[];
  totalKm: number | null;
  totalMin: number | null;
  haltMin: number;
  movingKmph: number | null;
  overallKmph: number | null;
  delays: { runs: number; days: number; onTimePct: number | null; demo: boolean; stations: Array<{ code: string; name: string; runs: number; avgMin: number; worstMin: number }> };
}
export async function getTrainStats(number: string): Promise<TrainStats> {
  return (await railCall<{ stats: TrainStats }>('GET', `/rail/trains/${encodeURIComponent(number)}/stats`)).stats;
}

// ---------------------------------------------------------------- live-map round 8
export type StationClue =
  | { kind: 'trains'; n: number; side: 'north' | 'south' | 'east' | 'west' | 'middle' }
  | { kind: 'nearest'; km: number; heading: string }
  | { kind: 'state'; state: string | null }
  | { kind: 'letters'; first: string; length: number }
  | { kind: 'neighbours'; names: string[] };
export interface StationGame {
  day: string;
  nextAtMs: number;
  maxGuesses: number;
  guesses: Array<{ code: string; name: string; right: boolean; km: number; heading: string | null }>;
  clues: StationClue[];
  over: boolean;
  solved: boolean;
  answer: { code: string; name: string; state: string | null; lat: number; lon: number; trains: number } | null;
  stats: { played: number; solved: number; streak: number; best: number };
}
/** null when there are no stations to pick from yet. */
export async function getStationGame(): Promise<StationGame | null> {
  return (await railCall<{ game: StationGame | null }>('GET', '/rail/station-game')).game;
}
export async function guessStation(day: string, code: string): Promise<StationGame> {
  return (await railCall<{ game: StationGame }>('POST', '/rail/station-game/guess', { day, code })).game;
}

/** The status (with map settings) is asked once per app session. */
let statusOnce: Promise<RailStatus | null> | null = null;
export function getRailStatusCached(): Promise<RailStatus | null> {
  if (!statusOnce) statusOnce = getRailStatus().catch((e) => { statusOnce = null; throw e; });
  return statusOnce;
}

// ---------------------------------------------------------------- recent searches (this phone only)
const RECENT_KEY = 'skrim_rail_recent_v1';
export type RecentItem = { kind: 'train'; number: string; name: string } | { kind: 'station'; code: string; name: string };
export function getRecent(): RecentItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.slice(0, 8) : [];
  } catch {
    return [];
  }
}
export function addRecent(item: RecentItem): void {
  const id = (x: RecentItem) => (x.kind === 'train' ? `t:${x.number}` : `s:${x.code}`);
  const next = [item, ...getRecent().filter((x) => id(x) !== id(item))].slice(0, 8);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
}

// ---------------------------------------------------------------- round 10
/** A "share my journey" link: a train run and the sharer's two stations, never their own location. */
export interface RailShare {
  token: string;
  trainNumber: string;
  runDate: string;
  fromCode: string | null;
  toCode: string | null;
  views?: number;
  createdAt?: string;
  expiresAt: string;
}
export async function createShare(input: { trainNumber: string; runDate?: string; fromCode?: string; toCode?: string }): Promise<RailShare> {
  return (await railCall<{ share: RailShare }>('POST', '/rail/shares', input)).share;
}
export async function listShares(): Promise<RailShare[]> {
  return (await railCall<{ shares: RailShare[] }>('GET', '/rail/shares')).shares;
}
export async function revokeShare(token: string): Promise<void> {
  await railCall<unknown>('DELETE', `/rail/shares/${encodeURIComponent(token)}`);
}
export async function openShare(token: string): Promise<{ share: RailShare; live: LiveView | null }> {
  return railCall<{ share: RailShare; live: LiveView | null }>('GET', `/rail/share/${encodeURIComponent(token)}`);
}
/** The link people open in SkrimChat (the public web address, also from inside the phone apps; round 13). */
export const shareUrl = (token: string): string => `${publicWebOrigin()}/rail/share/${encodeURIComponent(token)}`;

// ---------------------------------------------------------------- round 11
export type ReportKind = 'platform' | 'arrived' | 'departed' | 'crowd';
export type CrowdLevel = 'low' | 'medium' | 'high' | 'full';
export interface StationReports {
  code: string;
  platform: { value: string; agree: number; total: number } | null;
  arrivedMs: number | null;
  arrivedCount: number;
  departedMs: number | null;
  departedCount: number;
  crowd: { value: CrowdLevel; count: number } | null;
}
export interface MyReport { stationCode: string; kind: ReportKind; value: string | null }
export async function getReports(number: string, runDate?: string): Promise<{ runDate: string | null; reports: StationReports[]; mine: MyReport[] }> {
  const q = runDate ? `?date=${encodeURIComponent(runDate)}` : '';
  return railCall<{ runDate: string | null; reports: StationReports[]; mine: MyReport[] }>('GET', `/rail/trains/${encodeURIComponent(number)}/reports${q}`);
}
export async function addReport(input: { trainNumber: string; runDate?: string; stationCode: string; kind: ReportKind; value?: string | null }): Promise<StationReports[]> {
  return (await railCall<{ reports: StationReports[] }>('POST', '/rail/reports', input)).reports;
}

// ---------------------------------------------------------------- round 12
export interface RailDataSummary {
  journeys: number;
  openJourney: { trainNumber: string; runDate: string } | null;
  places: number;
  oldestPlaceAt: string | null;
  reports: number;
  shares: number;
  follows: number;
  trips?: number;
  games?: number;
  timeIssues?: number;
  consentVersion: number | null;
  consentAt: string | null;
  pointRetentionHours: number;
  reportRetentionDays: number;
}
export async function getMyRailData(): Promise<RailDataSummary> {
  return (await railCall<{ data: RailDataSummary }>('GET', '/rail/me')).data;
}
export async function deleteMyRailData(): Promise<{ journeys: number; places: number; reports: number; shares: number; follows: number }> {
  return (await railCall<{ deleted: { journeys: number; places: number; reports: number; shares: number; follows: number } }>('DELETE', '/rail/me', { confirm: 'DELETE' })).deleted;
}
export interface RailQuality {
  sources: Array<{ id: string; version: string; importedAt: string }>;
  stations: number;
  stationsNoPlace: number;
  trains: number;
  trainsRunDaysUnchecked: number;
  trainsNoRoute: number;
  routes: { tracks: number; mixed: number; straight: number };
  corrections: number;
  last24h: { journeys: number; places: number; accepted: number; rejected: number; rejectReasons: Array<{ reason: string; n: number }>; reports: number; shares: number };
  busiestTrains: Array<{ number: string; journeys: number }>;
}
export interface StopCorrection { seq: number; stationCode: string; arr: number | null; dep: number | null; note: string | null; updatedAt: string; importedArr: number | null; importedDep: number | null }
export async function getRailQuality(): Promise<RailQuality> {
  return (await railCall<{ quality: RailQuality }>('GET', '/rail/admin/quality')).quality;
}
export async function getCorrections(number: string): Promise<StopCorrection[]> {
  return (await railCall<{ corrections: StopCorrection[] }>('GET', `/rail/admin/trains/${encodeURIComponent(number)}/corrections`)).corrections;
}
export async function setCorrection(number: string, seq: number, body: { arr: number | null; dep: number | null; note?: string | null }): Promise<StopCorrection[]> {
  return (await railCall<{ corrections: StopCorrection[] }>('PUT', `/rail/admin/trains/${encodeURIComponent(number)}/stops/${seq}`, body)).corrections;
}
export async function removeCorrection(number: string, seq: number): Promise<StopCorrection[]> {
  return (await railCall<{ corrections: StopCorrection[] }>('DELETE', `/rail/admin/trains/${encodeURIComponent(number)}/stops/${seq}`)).corrections;
}

// ---------------------------------------------------------------- "This time is wrong"
export async function sendTimeIssue(input: { trainNumber: string; stationCode: string; note?: string }): Promise<void> {
  await railCall('POST', '/rail/time-issues', input);
}
export interface TimeIssue { id: string; trainNumber: string; stationCode: string; note: string | null; at: string }
export async function getTimeIssues(): Promise<TimeIssue[]> {
  return (await railCall<{ issues: TimeIssue[] }>('GET', '/rail/admin/time-issues')).issues;
}
export async function clearTimeIssue(id: string): Promise<TimeIssue[]> {
  return (await railCall<{ issues: TimeIssue[] }>('DELETE', `/rail/admin/time-issues/${encodeURIComponent(id)}`)).issues;
}
