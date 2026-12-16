import { create } from 'zustand';
import {
  AUTOPLAY_KEY, PHOTO_QUALITY_KEY, PRELOAD_NEXT_KEY, LEGACY_DATA_MODE_KEY,
  readAutoPlay, readPhotoQuality, readPreloadNext, connectionKind, dataSaverActive,
  type AutoPlayChoice, type PhotoQuality, type ConnectionKind,
} from '../lib/settings/dataStorage';

/**
 * Data & Storage. Data Saver is real: videos in Vibes and Discover don't
 * start by themselves (tap to play) and aren't pre-loaded, so nothing
 * downloads until you choose to watch. Remembered on this phone.
 *
 * Improvements round 2 (SET-I17): the one switch became three choices
 * (auto-play always / only on Wi-Fi / never), plus photo quality and
 * pre-loading the next Vibe. `dataMode` still reads 'high' or
 * 'data_saver' for older screens.
 */
export const DATA_MODES = {
  HIGH: 'high',
  DATA_SAVER: 'data_saver'
};

export const AUTOPLAY_OPTIONS: { id: AutoPlayChoice; icon: string; label: string; description: string }[] = [
  { id: 'always', icon: '⚡', label: 'Always', description: 'Videos start by themselves. Uses more mobile data.' },
  { id: 'wifi', icon: '📶', label: 'Only on Wi-Fi', description: 'Auto-play on Wi-Fi; on mobile data, tap to play.' },
  { id: 'never', icon: '🌱', label: 'Never (Data Saver)', description: "Videos don't play or pre-load until you tap. Saves the most data." },
];

/** Kept for older screens that list the two old modes. */
export const DATA_MODE_OPTIONS = [
  { id: DATA_MODES.HIGH, icon: '⚡', label: 'Auto-play', description: 'Videos start playing by themselves. Uses more mobile data.' },
  { id: DATA_MODES.DATA_SAVER, icon: '🌱', label: 'Data Saver', description: "Videos don't auto-play or pre-load — tap to play. Saves mobile data." },
];

const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* blocked */ } };

function currentConnection(): ConnectionKind {
  if (typeof navigator === 'undefined') return 'unknown';
  return connectionKind((navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection);
}

interface DataModeState {
  autoPlay: AutoPlayChoice;
  photoQuality: PhotoQuality;
  preloadNextVibe: boolean;
  connection: ConnectionKind;
  /** 'data_saver' when videos should wait for a tap right now. */
  dataMode: string;
  setAutoPlay: (c: AutoPlayChoice) => void;
  setPhotoQuality: (q: PhotoQuality) => void;
  setPreloadNextVibe: (v: boolean) => void;
  /** Older two-way switch, still used by a few places. */
  setDataMode: (mode: string) => void;
  refreshConnection: () => void;
}

const modeFor = (c: AutoPlayChoice, k: ConnectionKind) => (dataSaverActive(c, k) ? DATA_MODES.DATA_SAVER : DATA_MODES.HIGH);

export const useDataModeStore = create<DataModeState>((set, get) => {
  const autoPlay = readAutoPlay(lsGet);
  const connection = currentConnection();
  return {
    autoPlay,
    photoQuality: readPhotoQuality(lsGet),
    preloadNextVibe: readPreloadNext(lsGet),
    connection,
    dataMode: modeFor(autoPlay, connection),
    setAutoPlay: (c) => {
      lsSet(AUTOPLAY_KEY, c);
      lsSet(LEGACY_DATA_MODE_KEY, c === 'never' ? DATA_MODES.DATA_SAVER : DATA_MODES.HIGH);
      set({ autoPlay: c, dataMode: modeFor(c, get().connection) });
    },
    setPhotoQuality: (q) => { lsSet(PHOTO_QUALITY_KEY, q); set({ photoQuality: q }); },
    setPreloadNextVibe: (v) => { lsSet(PRELOAD_NEXT_KEY, v ? '1' : '0'); set({ preloadNextVibe: v }); },
    setDataMode: (mode) => get().setAutoPlay(mode === DATA_MODES.DATA_SAVER ? 'never' : 'always'),
    refreshConnection: () => {
      const k = currentConnection();
      set({ connection: k, dataMode: modeFor(get().autoPlay, k) });
    },
  };
});

// Follow the phone switching between Wi-Fi and mobile data.
if (typeof navigator !== 'undefined') {
  const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
  try { conn?.addEventListener?.('change', () => useDataModeStore.getState().refreshConnection()); } catch { /* not supported */ }
}

/** True when Data Saver is on right now (no auto-play, no pre-loading). */
export const useDataSaver = () => useDataModeStore((s) => s.dataMode === DATA_MODES.DATA_SAVER);
