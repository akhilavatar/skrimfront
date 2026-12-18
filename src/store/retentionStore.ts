import { create } from 'zustand';
import {
  RetentionSettings,
  RetentionCategory,
  RetentionDurationDays,
  DEFAULT_RETENTION_SETTINGS,
  loadRetentionSettings,
  saveRetentionSettings,
  isRetentionOnboarded,
  markRetentionOnboarded,
  isRetentionSetupSkipped,
  markRetentionSetupSkipped,
  runRetentionSweep,
} from '../lib/dataRetention';
import { fetchAccountSettings, patchAccountSettings } from '../lib/accountSettingsApi';
import { useAuthStore } from './authStore';
import {
  getDataRetentionSettings,
  updateDataRetentionSetting,
  type DataRetentionContentType,
} from '../lib/dataRetentionApi';

// Client-side category id <-> real backend content_type string. The
// duration VALUES themselves ([1,7,14,28,56,84,182,365]) are already
// identical between dataRetention.ts and dataRetentionSettingsService.ts
// (confirmed by reading the migration directly) — only the category name
// needs translating.
const CATEGORY_TO_CONTENT_TYPE: Record<RetentionCategory, DataRetentionContentType> = {
  pulse: 'pulse_posts',
  vibe: 'vibe_posts',
  saved: 'saved_items',
  reshare: 'reshares',
  tags: 'tags_mentions',
  connectMessages: 'connect_messages',
  gameCoins: 'game_coins',
};
const CONTENT_TYPE_TO_CATEGORY: Record<DataRetentionContentType, RetentionCategory> = Object.fromEntries(
  Object.entries(CATEGORY_TO_CONTENT_TYPE).map(([category, contentType]) => [contentType, category]),
) as Record<DataRetentionContentType, RetentionCategory>;

/** Saves every category at once (in parallel). Throws if any save failed. */
async function persistAllCategories(settings: RetentionSettings): Promise<void> {
  const results = await Promise.allSettled(
    (Object.keys(settings) as RetentionCategory[]).map((category) =>
      updateDataRetentionSetting(CATEGORY_TO_CONTENT_TYPE[category], settings[category]),
    ),
  );
  if (results.some((r) => r.status === 'rejected')) {
    throw new Error("Some of your choices couldn't be saved. Check your connection and try again.");
  }
}

interface RetentionState {
  settings: RetentionSettings;
  onboarded: boolean;
  isSweeping: boolean;
  isHydrating: boolean;
  lastSweptAt: number | null;
  /**
   * Medium round 11 (TRM-B09): whether this ACCOUNT has finished the
   * first-time setup is known only after asking the server. Until then the
   * app shows a short loading screen instead of the setup or the app.
   */
  onboardingKnown: boolean;
  /** Round 9 (ORB-I12): the setup sheet was skipped on this phone for this account. */
  setupSkipped: boolean;
  skipOnboarding: () => void;
  /** Asks the server whether this account did the setup, and loads its saved values. */
  resolveOnboarding: (userId: string) => Promise<void>;
  /** Fetches the caller's real, server-persisted settings and merges them in — call when the settings screen opens so it never shows a stale local default. */
  hydrate: () => Promise<void>;
  setCategoryDuration: (category: RetentionCategory, duration: RetentionDurationDays) => Promise<void>;
  setAllDurations: (settings: RetentionSettings) => Promise<void>;
  completeOnboarding: (settings: RetentionSettings) => Promise<void>;
  sweep: () => Promise<void>;
}

export const useRetentionStore = create<RetentionState>((set, get) => ({
  settings: loadRetentionSettings(),
  onboarded: false,
  onboardingKnown: false,
  setupSkipped: false,
  isSweeping: false,
  isHydrating: false,
  lastSweptAt: null,

  resolveOnboarding: async (userId) => {
    try {
      const [account, rows] = await Promise.all([fetchAccountSettings(), getDataRetentionSettings()]);
      const next = { ...DEFAULT_RETENTION_SETTINGS };
      for (const row of rows) {
        const category = CONTENT_TYPE_TO_CATEGORY[row.contentType];
        if (category) next[category] = row.retentionDays as RetentionDurationDays;
      }
      // Done if the account says so, or if it already saved a choice
      // before this was tracked on the server.
      const done = account.prefs.retentionSetupDone === true || rows.some((row) => !row.isDefault);
      saveRetentionSettings(next);
      if (done) markRetentionOnboarded(userId);
      set({ settings: next, onboarded: done, onboardingKnown: true, setupSkipped: isRetentionSetupSkipped(userId) });
    } catch (err) {
      // Offline: fall back to what this phone remembers for this account.
      console.warn('Could not check data retention setup with the server', err);
      set({ onboarded: isRetentionOnboarded(userId), onboardingKnown: true, setupSkipped: isRetentionSetupSkipped(userId) });
    }
  },

  hydrate: async () => {
    set({ isHydrating: true });
    try {
      const rows = await getDataRetentionSettings();
      const next = { ...get().settings };
      for (const row of rows) {
        const category = CONTENT_TYPE_TO_CATEGORY[row.contentType];
        if (category) next[category] = row.retentionDays as RetentionDurationDays;
      }
      saveRetentionSettings(next);
      set({ settings: next });
    } catch (err) {
      console.warn("Failed to hydrate data retention settings from the real backend", err);
    } finally {
      set({ isHydrating: false });
    }
  },

  setCategoryDuration: async (category, duration) => {
    const previous = get().settings;
    const next = { ...previous, [category]: duration };
    saveRetentionSettings(next);
    set({ settings: next });
    // Changing a value only affects *future* expiry checks — no retroactive
    // restore/delete happens here, just persist the new configuration.
    try {
      await updateDataRetentionSetting(CATEGORY_TO_CONTENT_TYPE[category], duration);
    } catch (err) {
      // Medium round 11 (SET-B11): no pretend success. Put the old value
      // back and let the screen say it wasn't saved.
      saveRetentionSettings(previous);
      set({ settings: previous });
      throw new Error("That change wasn't saved. Check your connection and try again.");
    }
  },

  setAllDurations: async (settings) => {
    saveRetentionSettings(settings);
    set({ settings });
    await persistAllCategories(settings);
  },

  skipOnboarding: () => {
    const userId = useAuthStore.getState().user?.id;
    if (userId) markRetentionSetupSkipped(userId);
    set({ setupSkipped: true });
  },

  completeOnboarding: async (settings) => {
    // Saved first; the app moves on only once the server has the choices
    // (TRM-B09), so a failed save can be tried again.
    await persistAllCategories(settings);
    await patchAccountSettings({ prefs: { retentionSetupDone: true } });
    saveRetentionSettings(settings);
    const userId = useAuthStore.getState().user?.id;
    if (userId) markRetentionOnboarded(userId);
    set({ settings, onboarded: true });
  },

  sweep: async () => {
    if (get().isSweeping) return;
    set({ isSweeping: true });
    try {
      const result = await runRetentionSweep(get().settings);
      set({ lastSweptAt: result.ranAt });
    } finally {
      set({ isSweeping: false });
    }
  },
}));

export type { RetentionSettings, RetentionCategory, RetentionDurationDays };
export { DEFAULT_RETENTION_SETTINGS };
