import { saveVeilSettingsOnServer } from './veilAccountApi';

/**
 * Veil settings, saved on this device (localStorage "veil_settings").
 * One reader so the settings screen, the lock logic, the chat screen and
 * the signal banners all use the same values and defaults.
 */
export interface VeilSettingsValues {
  autoLock: { onBackground: boolean; onTabSwitch: boolean; inactivityMinutes: number | null };
  messages: { defaultDestructTimer: string | null; autoCloakOnEntry: boolean; cloakNewMessages: boolean; autoRecloakSeconds: number | null };
  signals: { bannersEnabled: boolean; silentMode: boolean; /** Round 3: a push saying only "Skrim" when the app is closed (server reads this). */ closedAppAlerts: boolean };
}

export const DEFAULT_VEIL_SETTINGS: VeilSettingsValues = {
  autoLock: { onBackground: true, onTabSwitch: true, inactivityMinutes: 5 },
  messages: { defaultDestructTimer: null, autoCloakOnEntry: false, cloakNewMessages: false, autoRecloakSeconds: 10 },
  signals: { bannersEnabled: true, silentMode: false, closedAppAlerts: false },
};

export function readVeilSettings(): VeilSettingsValues {
  let parsed: any = {};
  try { parsed = JSON.parse(localStorage.getItem('veil_settings') || '{}') || {}; } catch { parsed = {}; }
  return {
    autoLock: { ...DEFAULT_VEIL_SETTINGS.autoLock, ...(parsed.autoLock || {}) },
    messages: { ...DEFAULT_VEIL_SETTINGS.messages, ...(parsed.messages || {}) },
    signals: {
      ...DEFAULT_VEIL_SETTINGS.signals,
      ...(parsed.signals || {}),
      silentMode: parsed.silentMode ?? parsed.signals?.silentMode ?? DEFAULT_VEIL_SETTINGS.signals.silentMode,
    },
  };
}

/** Saves one setting group. Keeps the old top-level `silentMode` key in sync. */
export function saveVeilSettings(next: Partial<VeilSettingsValues> & Record<string, any>): void {
  try {
    const current = JSON.parse(localStorage.getItem('veil_settings') || '{}') || {};
    const merged: any = { ...current };
    for (const key of ['autoLock', 'messages', 'signals'] as const) {
      if (next[key]) merged[key] = { ...(current[key] || {}), ...next[key] };
    }
    if (merged.signals && typeof merged.signals.silentMode === 'boolean') merged.silentMode = merged.signals.silentMode;
    localStorage.setItem('veil_settings', JSON.stringify(merged));
    window.dispatchEvent(new Event('veil_settings_changed'));
    queueServerSave();
  } catch { /* storage unavailable */ }
}

// Settings also go to your account (debounced) so a new phone gets them.
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const STAMP_KEY = 'veil_settings_updated_at';
function queueServerSave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try {
      const s = readVeilSettings();
      const stamp = await saveVeilSettingsOnServer({ autoLock: s.autoLock, messages: s.messages, signals: s.signals });
      if (stamp) localStorage.setItem(STAMP_KEY, stamp);
    } catch { /* offline — the next change saves again */ }
  }, 800);
}

/** Uses the settings from your account when they're newer than this phone's (e.g. a new phone). */
export function applyServerVeilSettings(settings: Record<string, any> | null, updatedAt: string | null): void {
  if (!settings || !updatedAt) return;
  try {
    const local = localStorage.getItem(STAMP_KEY);
    if (local && local >= updatedAt) return;
    const current = JSON.parse(localStorage.getItem('veil_settings') || '{}') || {};
    const merged: any = { ...current };
    for (const key of ['autoLock', 'messages', 'signals'] as const) {
      if (settings[key] && typeof settings[key] === 'object') merged[key] = { ...(current[key] || {}), ...settings[key] };
    }
    if (merged.signals && typeof merged.signals.silentMode === 'boolean') merged.silentMode = merged.signals.silentMode;
    localStorage.setItem('veil_settings', JSON.stringify(merged));
    localStorage.setItem(STAMP_KEY, updatedAt);
    window.dispatchEvent(new Event('veil_settings_changed'));
  } catch { /* ignore */ }
}
