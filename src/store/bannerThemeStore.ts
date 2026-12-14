/**
 * src/store/bannerThemeStore.ts
 *
 * Profile banner theme (one of the CHAT_THEMES presets drawn behind the
 * profile header). Saved on the server (users.banner_theme via PATCH
 * /users/me), so everyone who opens your profile sees it — it used to live
 * only on the phone that picked it.
 */
import { create } from 'zustand';
import { getMyProfile, getProfileByUsername, updateMyProfile } from '../lib/userProfileApi';
import { useAuthStore } from './authStore';

function normalizeUsername(u: string): string {
  return (u || '').replace(/^@/, '').toLowerCase();
}

function isMe(username: string): boolean {
  const me = (useAuthStore.getState().user as any)?.username || '';
  return normalizeUsername(me) === normalizeUsername(username);
}

interface BannerThemeState {
  themeByUser: Record<string, string>; // '' = no theme (cover photo / gradient)
  hydrate: (username: string) => Promise<void>;
  /** Fill in from a profile you already fetched (no extra request). */
  setFromProfile: (username: string, themeId: string | null | undefined) => void;
  setBannerTheme: (username: string, themeId: string | null) => Promise<void>;
}

export const useBannerThemeStore = create<BannerThemeState>((set) => ({
  themeByUser: {},

  setFromProfile: (username, themeId) => {
    const clean = normalizeUsername(username);
    if (!clean) return;
    set(state => ({ themeByUser: { ...state.themeByUser, [clean]: themeId || '' } }));
  },

  hydrate: async (username: string) => {
    const clean = normalizeUsername(username);
    if (!clean) return;
    try {
      const profile = isMe(clean) ? await getMyProfile() : await getProfileByUsername(clean);
      set(state => ({ themeByUser: { ...state.themeByUser, [clean]: profile.bannerTheme || '' } }));
    } catch (e) {
      console.warn("Couldn't load banner theme", e);
    }
  },

  // Throws if the save fails, so the picker can say so.
  setBannerTheme: async (username, themeId) => {
    const clean = normalizeUsername(username);
    if (!clean) return;
    const value = themeId || '';
    const profile = await updateMyProfile({ bannerTheme: value });
    set(state => ({ themeByUser: { ...state.themeByUser, [clean]: profile.bannerTheme || '' } }));
    window.dispatchEvent(new CustomEvent('skrimchat_banner_theme_changed', { detail: { username: clean } }));
  },
}));
