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
  runRetentionSweep,
} from '../lib/dataRetention';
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

async function persistAllCategories(settings: RetentionSettings): Promise<void> {
  await Promise.all(
    (Object.keys(settings) as RetentionCategory[]).map((category) =>
      updateDataRetentionSetting(CATEGORY_TO_CONTENT_TYPE[category], settings[category]).catch((err) =>
        console.warn(`Failed to save data retention setting for "${category}" to the real backend`, err),
      ),
    ),
  );
}

interface RetentionState {
  settings: RetentionSettings;
  onboarded: boolean;
  isSweeping: boolean;
  isHydrating: boolean;
  lastSweptAt: number | null;
  /** Fetches the caller's real, server-persisted settings and merges them in — call when the settings screen opens so it never shows a stale local default. */
  hydrate: () => Promise<void>;
  setCategoryDuration: (category: RetentionCategory, duration: RetentionDurationDays) => Promise<void>;
  setAllDurations: (settings: RetentionSettings) => Promise<void>;
  completeOnboarding: (settings: RetentionSettings) => Promise<void>;
  sweep: () => Promise<void>;
}

export const useRetentionStore = create<RetentionState>((set, get) => ({
  settings: loadRetentionSettings(),
  onboarded: isRetentionOnboarded(),
  isSweeping: false,
  isHydrating: false,
  lastSweptAt: null,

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
    const next = { ...get().settings, [category]: duration };
    saveRetentionSettings(next);
    set({ settings: next });
    // Changing a value only affects *future* expiry checks — no retroactive
    // restore/delete happens here, just persist the new configuration.
    try {
      await updateDataRetentionSetting(CATEGORY_TO_CONTENT_TYPE[category], duration);
    } catch (err) {
      console.warn(`Failed to save data retention setting for "${category}" to the real backend`, err);
    }
  },

  setAllDurations: async (settings) => {
    saveRetentionSettings(settings);
    set({ settings });
    await persistAllCategories(settings);
  },

  completeOnboarding: async (settings) => {
    saveRetentionSettings(settings);
    markRetentionOnboarded();
    set({ settings, onboarded: true });
    await persistAllCategories(settings);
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
