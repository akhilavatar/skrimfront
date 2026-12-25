/**
 * Skrim Rail round 6 — "I'm on this train": sharing this phone's place.
 *
 * One manager for the whole app, so sharing carries on while the rider moves
 * between screens. It keeps one place every 15 seconds from the browser's
 * location (high accuracy), uploads them in small batches, keeps the screen
 * awake (a web page stops getting places when the phone sleeps), and stops by
 * itself when the server says the journey has ended, or near the destination
 * once the train has stood still there for two minutes.
 *
 * On the web this only works while the page is open. Round 13: inside the
 * phone apps it uses the native background location plugin instead, so it
 * carries on with the screen off (Android shows a notification while it
 * runs). Places are only ever sent to SkrimChat's own server for this journey.
 * Round 14: on Android, when no GPS place has come for 90 seconds (a tunnel,
 * a closed coach), the phone tower it's on is sent once a minute instead; the
 * server turns it into a rough place.
 * Round 15: places that can't be sent (no signal) are kept on the phone, also
 * across an app restart, and sent as soon as the phone is back online (the
 * server takes places up to 6 hours old).
 */
import { endJourney, RailApiError, sendPoints, type Journey, type PointOut } from '../railApi';
import type { LonLat } from './geo';
import { appPlatform, isNativeApp, servingCell, watchBackgroundPlace } from '../native';
import { loadQueue, saveQueue } from './offlineStore';
import { FLUSH_EVERY_MS, arrivedCheck, keepFix } from './shareRules';

export { KEEP_EVERY_MS, FLUSH_EVERY_MS, arrivedCheck, keepFix } from './shareRules';

export type SharingStatus = 'idle' | 'waiting_fix' | 'sharing' | 'no_permission' | 'unsupported' | 'error';

export interface SharingState {
  journey: Journey | null;
  status: SharingStatus;
  lastFixAt: number | null;
  accuracyM: number | null;
  sent: number;
  queued: number;
  endedReason: 'user' | 'arrived' | 'server' | null;
}

const MAX_QUEUE = 400;
const BATCH = 20;

type Listener = (s: SharingState) => void;

class RailSharing {
  private state: SharingState = { journey: null, status: 'idle', lastFixAt: null, accuracyM: null, sent: 0, queued: 0, endedReason: null };
  private listeners = new Set<Listener>();
  private watchId: number | null = null;
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private queue: PointOut[] = [];
  private lastKeptAt: number | null = null;
  private dest: LonLat | null = null;
  private stillSince: number | null = null;
  private wake: any = null;
  private flushing = false;
  private stopNative: (() => void) | null = null;
  private cellTimer: ReturnType<typeof setInterval> | null = null;
  private lastCellKey: string | null = null;
  /** bumped on every start/stop so a late native watcher from an old start is stopped at once */
  private run = 0;

  get(): SharingState {
    return this.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private set(patch: Partial<SharingState>) {
    const before = this.state.queued;
    this.state = { ...this.state, ...patch, queued: this.queue.length };
    for (const fn of this.listeners) fn(this.state);
    if (this.state.journey && (before !== this.queue.length || this.queue.length > 0)) this.persistSoon();
  }

  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  /** Keep the unsent places on the phone (at most every 5 seconds). */
  private persistSoon() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      const j = this.state.journey;
      if (j) void saveQueue(j.id, this.queue.slice()).catch(() => undefined);
    }, 5_000);
  }

  private onOnline = () => { void this.flush(); };

  /** Begin sharing for a journey the server has already started. */
  start(journey: Journey, opts: { dest?: LonLat | null; notice?: { title: string; message: string } } = {}): void {
    this.stopWatching();
    this.queue = [];
    this.lastKeptAt = null;
    this.stillSince = null;
    this.dest = opts.dest ?? null;
    this.set({ journey, status: 'waiting_fix', lastFixAt: null, accuracyM: null, sent: 0, endedReason: null });
    const run = ++this.run;
    // round 15: places left from before (no signal, or the app was closed) go first
    void loadQueue(journey.id).then((old) => {
      if (run !== this.run || !old.length) return;
      this.queue = [...old, ...this.queue].slice(-MAX_QUEUE);
      this.set({});
      void this.flush();
    }).catch(() => undefined);
    window.addEventListener('online', this.onOnline);
    if (isNativeApp()) {
      // phone app: background location; no wake lock needed
      watchBackgroundPlace(
        opts.notice ?? { title: 'Skrim Rail', message: 'Sharing your train\'s place' },
        (f) => this.onFix({ lat: f.latitude, lon: f.longitude, accuracy: Number.isFinite(f.accuracy) ? f.accuracy : null, speed: f.speed !== null && Number.isFinite(f.speed) ? f.speed : null, heading: f.bearing !== null && Number.isFinite(f.bearing) ? f.bearing : null, at: f.time ?? Date.now() }),
        (kind) => this.set({ status: kind }),
      )
        .then((stop) => { if (run === this.run) this.stopNative = stop; else stop(); })
        .catch(() => this.set({ status: 'unsupported' }));
      this.flushTimer = setInterval(() => void this.flush(), FLUSH_EVERY_MS);
      if (appPlatform() === 'android') this.cellTimer = setInterval(() => void this.cellFallback(run), 60_000);
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      this.set({ status: 'unsupported' });
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.onBrowserFix(pos),
      (err) => this.set({ status: err.code === err.PERMISSION_DENIED ? 'no_permission' : 'error' }),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 },
    );
    this.flushTimer = setInterval(() => void this.flush(), FLUSH_EVERY_MS);
    void this.takeWakeLock();
    document.addEventListener('visibilitychange', this.onVisible);
  }

  /** Stop sharing. `tellServer` ends the journey there too (false when the server already ended it). */
  async stop(reason: 'user' | 'arrived' | 'server' = 'user', tellServer = true): Promise<void> {
    const j = this.state.journey;
    await this.flush().catch(() => undefined);
    this.stopWatching();
    // the journey ends here, so places that still couldn't be sent can't go any more: forget them
    if (j) void saveQueue(j.id, []).catch(() => undefined);
    this.queue = [];
    this.set({ journey: null, status: 'idle', endedReason: reason });
    if (j && tellServer && reason !== 'server') await endJourney(j.id, reason === 'arrived' ? 'arrived' : 'user').catch(() => undefined);
  }

  private onVisible = () => {
    if (document.visibilityState === 'visible' && this.state.journey) void this.takeWakeLock();
  };

  private async takeWakeLock() {
    try {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      this.wake = await (navigator as any).wakeLock.request('screen');
    } catch {
      // not allowed (battery saver); sharing goes on while the screen is on
    }
  }

  private stopWatching() {
    this.run++;
    if (this.stopNative) this.stopNative();
    this.stopNative = null;
    if (this.cellTimer) clearInterval(this.cellTimer);
    this.cellTimer = null;
    this.lastCellKey = null;
    window.removeEventListener('online', this.onOnline);
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    if (this.flushTimer) clearInterval(this.flushTimer);
    this.flushTimer = null;
    if (this.wake) void this.wake.release().catch(() => undefined);
    this.wake = null;
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  private onBrowserFix(pos: GeolocationPosition) {
    const c = pos.coords;
    this.onFix({
      lat: c.latitude,
      lon: c.longitude,
      accuracy: Number.isFinite(c.accuracy) ? c.accuracy : null,
      speed: c.speed !== null && Number.isFinite(c.speed) ? c.speed : null,
      heading: c.heading !== null && Number.isFinite(c.heading) ? c.heading : null,
      at: pos.timestamp || Date.now(),
    });
  }

  private onFix(f: { lat: number; lon: number; accuracy: number | null; speed: number | null; heading: number | null; at: number }) {
    const { at, accuracy, speed } = f;
    this.set({ status: 'sharing', lastFixAt: at, accuracyM: accuracy });
    const here: LonLat = [f.lon, f.lat];
    const a = arrivedCheck(this.dest, here, speed, this.stillSince, at);
    this.stillSince = a.stillSince;
    if (a.arrived) {
      void this.stop('arrived');
      return;
    }
    if (!keepFix(this.lastKeptAt, at, accuracy)) return;
    this.lastKeptAt = at;
    this.queue.push({ lat: f.lat, lon: f.lon, accuracy, speed, heading: f.heading, at, kind: 'gps' });
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    this.set({});
  }

  /** Android: no GPS for 90 s → send the tower (only when it changed, or every 5 minutes). */
  private async cellFallback(run: number): Promise<void> {
    const now = Date.now();
    if (!this.state.journey || run !== this.run) return;
    if (this.state.lastFixAt !== null && now - this.state.lastFixAt < 90_000) return;
    const cell = await servingCell();
    if (!cell || run !== this.run) return;
    const key = `${cell.radio}|${cell.mcc}|${cell.mnc}|${cell.lac}|${cell.cid}|${Math.floor(now / 300_000)}`;
    if (key === this.lastCellKey) return;
    this.lastCellKey = key;
    this.queue.push({ kind: 'cell', cell, at: now });
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    this.set({});
  }

  private async flush(): Promise<void> {
    const j = this.state.journey;
    if (!j || this.flushing || this.queue.length === 0) return;
    this.flushing = true;
    try {
      while (this.queue.length) {
        const batch = this.queue.slice(0, BATCH);
        await sendPoints(j.id, batch);
        this.queue.splice(0, batch.length);
        this.set({ sent: this.state.sent + batch.length });
      }
    } catch (e) {
      if (e instanceof RailApiError && e.status === 404) {
        // ended on the server (the rider stopped on another phone, or it went quiet)
        this.queue = [];
        this.flushing = false;
        await this.stop('server', false);
        return;
      }
      // offline or busy: keep the places and try again at the next flush
    } finally {
      this.flushing = false;
    }
  }
}

export const railSharing = new RailSharing();
