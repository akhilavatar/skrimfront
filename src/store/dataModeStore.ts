import { create } from 'zustand';

/**
 * Data & Storage → Video Quality. Data Saver is real: videos in Vibes and
 * Discover don't start by themselves (tap to play) and aren't pre-loaded,
 * so nothing downloads until you choose to watch. Remembered on this phone.
 */
export const DATA_MODES = {
  HIGH: 'high',
  DATA_SAVER: 'data_saver'
};

export const DATA_MODE_OPTIONS = [
  {
    id: DATA_MODES.HIGH,
    icon: '⚡',
    label: 'Auto-play',
    description: 'Videos start playing by themselves. Uses more mobile data.',
  },
  {
    id: DATA_MODES.DATA_SAVER,
    icon: '🌱',
    label: 'Data Saver',
    description: "Videos don't auto-play or pre-load — tap to play. Saves mobile data.",
  },
];

const KEY = 'skrimchat_data_mode';

function initialMode(): string {
  try {
    const v = localStorage.getItem(KEY);
    return v === DATA_MODES.DATA_SAVER ? v : DATA_MODES.HIGH;
  } catch {
    return DATA_MODES.HIGH;
  }
}

interface DataModeState {
  dataMode: string;
  setDataMode: (mode: string) => void;
}

export const useDataModeStore = create<DataModeState>((set) => ({
  dataMode: initialMode(),
  setDataMode: (mode) => {
    try { localStorage.setItem(KEY, mode); } catch {}
    set({ dataMode: mode });
  },
}));

/** True when Data Saver is on (no auto-play, no pre-loading). */
export const useDataSaver = () => useDataModeStore((s) => s.dataMode === DATA_MODES.DATA_SAVER);
