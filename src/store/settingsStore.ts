import { create } from 'zustand';

export type ScreenTimerMode = 'off' | 'reminder' | 'soft_lock' | 'hard_logout';
export type ScreenTimerDuration = 30 | 60 | 90 | 120 | 180 | 240 | 360 | 480 | 600 | 720;
export type FontScale = 'small' | 'normal' | 'large' | 'xl';

const STORAGE_KEY = 'skrimchat_screen_timer';
const ACCESSIBILITY_KEY = 'skrimchat_accessibility';
const STATUS_KEY = 'skrimchat_status_message';
const READ_RECEIPTS_KEY = 'skrimchat_read_receipts_enabled';
const ONLINE_STATUS_VISIBLE_KEY = 'skrimchat_online_status_visible';
const TYPING_INDICATORS_KEY = 'skrimchat_typing_indicators_enabled';

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch { return {}; }
};

const loadAccessibility = () => {
  try {
    const raw = localStorage.getItem(ACCESSIBILITY_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch { return {}; }
};

const saveToStorage = (data: Partial<{ mode: ScreenTimerMode; duration: ScreenTimerDuration; startedAt: number | null }>) => {
  try {
    const existing = loadFromStorage();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...existing, ...data }));
  } catch {}
};

const saveAccessibility = (data: Partial<{ fontScale: FontScale; reduceMotion: boolean; highContrast: boolean } & ExtraA11y>) => {
  try {
    const existing = loadAccessibility();
    localStorage.setItem(ACCESSIBILITY_KEY, JSON.stringify({ ...existing, ...data }));
  } catch {}
};

/**
 * Improvements round 2 (SET-I21): more comfort settings.
 *  - liteMode: no blur or glow, fewer moving parts (kinder to older phones)
 *  - boldText: heavier body text
 *  - colorBlindAccents: good/bad colours become blue/orange instead of green/red
 *  - hapticsEnabled: buzz on taps and game moments (on by default)
 */
export interface ExtraA11y {
  liteMode: boolean;
  boldText: boolean;
  colorBlindAccents: boolean;
  hapticsEnabled: boolean;
}

export const DEFAULT_EXTRA_A11Y: ExtraA11y = { liteMode: false, boldText: false, colorBlindAccents: false, hapticsEnabled: true };

export function readExtraA11y(raw: Record<string, unknown>): ExtraA11y {
  return {
    liteMode: raw.liteMode === true,
    boldText: raw.boldText === true,
    colorBlindAccents: raw.colorBlindAccents === true,
    hapticsEnabled: raw.hapticsEnabled !== false,
  };
}

let originalVibrate: Navigator['vibrate'] | null = null;

/** Puts the extra comfort settings on the page (classes on <html>, buzz on or off). */
export function applyExtraA11y(extra: ExtraA11y) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('lite-mode', extra.liteMode);
  root.classList.toggle('bold-text', extra.boldText);
  root.classList.toggle('cb-accents', extra.colorBlindAccents);
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    // Every buzz in the app goes through navigator.vibrate, so one switch
    // here turns them all off without touching each screen.
    if (!originalVibrate) originalVibrate = navigator.vibrate.bind(navigator);
    try {
      (navigator as Navigator & { vibrate: Navigator['vibrate'] }).vibrate = extra.hapticsEnabled
        ? originalVibrate
        : (() => false) as Navigator['vibrate'];
    } catch { /* read-only on some browsers: nothing more we can do */ }
  }
}

const stored = loadFromStorage();
const storedA11y = loadAccessibility();

// Apply accessibility settings to document root
const applyA11y = (fontScale: FontScale, reduceMotion: boolean, highContrast: boolean) => {
  const root = document.documentElement;
  const scaleMap: Record<FontScale, string> = { small: '0.875', normal: '1', large: '1.125', xl: '1.25' };
  root.style.setProperty('--font-scale', scaleMap[fontScale]);
  if (reduceMotion) {
    root.style.setProperty('--motion-duration', '0ms');
    root.classList.add('reduce-motion');
  } else {
    root.style.removeProperty('--motion-duration');
    root.classList.remove('reduce-motion');
  }
  if (highContrast) {
    root.classList.add('high-contrast');
  } else {
    root.classList.remove('high-contrast');
  }
};

// Apply on load
if (typeof window !== 'undefined') {
  const fs = (storedA11y.fontScale as FontScale) || 'normal';
  const rm = storedA11y.reduceMotion || false;
  const hc = storedA11y.highContrast || false;
  applyA11y(fs, rm, hc);
  applyExtraA11y(readExtraA11y(storedA11y));
}

interface SettingsState {
  regionalBoostEnabled: boolean;
  setRegionalBoost: (val: boolean) => void;

  // Screen Time Timer
  screenTimerMode: ScreenTimerMode;
  screenTimerDuration: ScreenTimerDuration;
  screenTimerStartedAt: number | null;
  setScreenTimerMode: (mode: ScreenTimerMode) => void;
  setScreenTimerDuration: (duration: ScreenTimerDuration) => void;
  startScreenTimer: () => void;
  resetScreenTimer: () => void;

  // Accessibility
  fontScale: FontScale;
  reduceMotion: boolean;
  highContrast: boolean;
  setFontScale: (scale: FontScale) => void;
  setReduceMotion: (val: boolean) => void;
  setHighContrast: (val: boolean) => void;
  liteMode: boolean;
  boldText: boolean;
  colorBlindAccents: boolean;
  hapticsEnabled: boolean;
  setExtraA11y: (patch: Partial<ExtraA11y>) => void;

  // Status / Away message
  statusMessage: string;
  setStatusMessage: (msg: string) => void;

  // Phase 4e: read receipts — global default. Per-chat overrides live
  // separately in src/lib/readReceiptSettings.ts.
  readReceiptsEnabled: boolean;
  setReadReceiptsEnabled: (val: boolean) => void;

  // Phase 9: presence privacy. onlineStatusVisible gates the outbound
  // presence-active heartbeat in useOnlineStatus.ts's initOnlineTracking —
  // when off, this device stops SENDING "I'm active" pings, not just
  // hiding a UI element. typingIndicatorsEnabled gates ChatThreadScreen.tsx's
  // local composing-indicator state — see that file's handleUserTyping for
  // why this is currently the only real thing there is to gate.
  onlineStatusVisible: boolean;
  setOnlineStatusVisible: (val: boolean) => void;
  typingIndicatorsEnabled: boolean;
  setTypingIndicatorsEnabled: (val: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  regionalBoostEnabled: (() => { try { return localStorage.getItem('skrimchat_regional_boost') !== '0'; } catch { return true; } })(),
  setRegionalBoost: (val) => { try { localStorage.setItem('skrimchat_regional_boost', val ? '1' : '0'); } catch {} set({ regionalBoostEnabled: val }); },

  screenTimerMode: (stored.mode as ScreenTimerMode) || 'off',
  screenTimerDuration: (stored.duration as ScreenTimerDuration) || 60,
  screenTimerStartedAt: stored.startedAt || null,

  setScreenTimerMode: (mode) => {
    saveToStorage({ mode });
    set({ screenTimerMode: mode });
  },
  setScreenTimerDuration: (duration) => {
    saveToStorage({ duration });
    set({ screenTimerDuration: duration });
  },
  startScreenTimer: () => {
    const startedAt = Date.now();
    saveToStorage({ startedAt });
    set({ screenTimerStartedAt: startedAt });
  },
  resetScreenTimer: () => {
    const startedAt = Date.now();
    saveToStorage({ startedAt });
    set({ screenTimerStartedAt: startedAt });
  },

  // Accessibility
  fontScale: (storedA11y.fontScale as FontScale) || 'normal',
  reduceMotion: storedA11y.reduceMotion || false,
  highContrast: storedA11y.highContrast || false,
  setFontScale: (scale) => {
    saveAccessibility({ fontScale: scale });
    applyA11y(scale, get().reduceMotion, get().highContrast);
    set({ fontScale: scale });
  },
  setReduceMotion: (val) => {
    saveAccessibility({ reduceMotion: val });
    applyA11y(get().fontScale, val, get().highContrast);
    set({ reduceMotion: val });
  },
  setHighContrast: (val) => {
    saveAccessibility({ highContrast: val });
    applyA11y(get().fontScale, get().reduceMotion, val);
    set({ highContrast: val });
  },
  ...readExtraA11y(storedA11y),
  setExtraA11y: (patch) => {
    const s = get();
    const next: ExtraA11y = {
      liteMode: patch.liteMode ?? s.liteMode,
      boldText: patch.boldText ?? s.boldText,
      colorBlindAccents: patch.colorBlindAccents ?? s.colorBlindAccents,
      hapticsEnabled: patch.hapticsEnabled ?? s.hapticsEnabled,
    };
    saveAccessibility(next);
    applyExtraA11y(next);
    set(next);
  },

  // Status message
  statusMessage: (() => { try { return localStorage.getItem(STATUS_KEY) || ''; } catch { return ''; } })(),
  setStatusMessage: (msg) => {
    try { localStorage.setItem(STATUS_KEY, msg); } catch {}
    set({ statusMessage: msg });
  },

  // Read receipts — defaults to on (matches the pre-existing simulated
  // "seen" behavior this replaces with a real signal).
  readReceiptsEnabled: (() => {
    try {
      const v = localStorage.getItem(READ_RECEIPTS_KEY);
      return v === null ? true : v === 'true';
    } catch { return true; }
  })(),
  setReadReceiptsEnabled: (val) => {
    try { localStorage.setItem(READ_RECEIPTS_KEY, String(val)); } catch {}
    set({ readReceiptsEnabled: val });
  },

  // Presence privacy — both default to on (matches pre-existing behavior).
  onlineStatusVisible: (() => {
    try {
      const v = localStorage.getItem(ONLINE_STATUS_VISIBLE_KEY);
      return v === null ? true : v === 'true';
    } catch { return true; }
  })(),
  setOnlineStatusVisible: (val) => {
    try { localStorage.setItem(ONLINE_STATUS_VISIBLE_KEY, String(val)); } catch {}
    set({ onlineStatusVisible: val });
  },
  typingIndicatorsEnabled: (() => {
    try {
      const v = localStorage.getItem(TYPING_INDICATORS_KEY);
      return v === null ? true : v === 'true';
    } catch { return true; }
  })(),
  setTypingIndicatorsEnabled: (val) => {
    try { localStorage.setItem(TYPING_INDICATORS_KEY, String(val)); } catch {}
    set({ typingIndicatorsEnabled: val });
  },
}));
