/**
 * src/store/portfolioStore.ts
 *
 * Portfolio — project cards on your profile (title, description, cover,
 * optional link). Saved on the server (GET /users/:userId/portfolio,
 * POST/PATCH/DELETE /users/me/portfolio, PUT /users/me/portfolio/order), so
 * anyone who opens your profile sees them on any phone. Keyed by username
 * for the screens; the server is keyed by user id.
 */
import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { getProfileByUsername } from '../lib/userProfileApi';
import {
  listPortfolio, createPortfolioEntry, updatePortfolioEntry, deletePortfolioEntry, reorderPortfolio,
  type ServerPortfolioEntry,
} from '../lib/identityExtrasApi';

export interface PortfolioEntry {
  id: string;
  ownerUsername: string; // normalized, no leading '@'
  title: string;
  description: string;
  mediaUrl?: string;
  externalLink?: string;
  createdAt: number;
  order: number; // manual position, lower = earlier
}

export type PortfolioEntryInput = {
  title: string;
  description: string;
  mediaUrl?: string;
  externalLink?: string;
};

function normalizeUsername(u: string): string {
  return (u || '').replace(/^@/, '').toLowerCase();
}

function toEntry(e: ServerPortfolioEntry, username: string): PortfolioEntry {
  return {
    id: e.id,
    ownerUsername: username,
    title: e.title,
    description: e.description,
    mediaUrl: e.mediaUrl || undefined,
    externalLink: e.externalLink || undefined,
    createdAt: new Date(e.createdAt).getTime(),
    order: e.position,
  };
}

async function userIdFor(username: string): Promise<string | null> {
  const me = useAuthStore.getState().user as any;
  if (me?.id && normalizeUsername(me.username || '') === username) return me.id;
  try {
    return (await getProfileByUsername(username)).userId;
  } catch {
    return null;
  }
}

function announce(username: string) {
  window.dispatchEvent(new CustomEvent('skrimchat_portfolio_changed', { detail: { username } }));
}

interface PortfolioState {
  entriesByUser: Record<string, PortfolioEntry[]>;
  hydrate: (username: string) => Promise<void>;
  addEntry: (username: string, entry: PortfolioEntryInput) => Promise<PortfolioEntry>;
  updateEntry: (username: string, id: string, patch: Partial<PortfolioEntryInput>) => Promise<void>;
  removeEntry: (username: string, id: string) => Promise<void>;
  reorderEntries: (username: string, orderedIds: string[]) => Promise<void>;
}

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  entriesByUser: {},

  hydrate: async (username: string) => {
    const clean = normalizeUsername(username);
    if (!clean) return;
    const userId = await userIdFor(clean);
    if (!userId) return;
    try {
      const entries = (await listPortfolio(userId)).map(e => toEntry(e, clean));
      set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: entries } }));
    } catch (e) {
      console.warn("Couldn't load portfolio", e);
    }
  },

  // These throw on failure so the screen can tell you it didn't save.
  addEntry: async (username, entry) => {
    const clean = normalizeUsername(username);
    const created = toEntry(await createPortfolioEntry(entry), clean);
    set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: [...(state.entriesByUser[clean] || []), created] } }));
    announce(clean);
    return created;
  },

  updateEntry: async (username, id, patch) => {
    const clean = normalizeUsername(username);
    const updated = toEntry(await updatePortfolioEntry(id, {
      ...patch,
      ...(patch.mediaUrl !== undefined ? { mediaUrl: patch.mediaUrl || '' } : {}),
      ...(patch.externalLink !== undefined ? { externalLink: patch.externalLink || '' } : {}),
    }), clean);
    set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: (state.entriesByUser[clean] || []).map(e => (e.id === id ? updated : e)) } }));
    announce(clean);
  },

  removeEntry: async (username, id) => {
    const clean = normalizeUsername(username);
    await deletePortfolioEntry(id);
    set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: (state.entriesByUser[clean] || []).filter(e => e.id !== id) } }));
    announce(clean);
  },

  reorderEntries: async (username, orderedIds) => {
    const clean = normalizeUsername(username);
    const before = get().entriesByUser[clean] || [];
    const byId = new Map(before.map(e => [e.id, e]));
    // Show the new order right away; put it back if the server says no.
    set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: orderedIds.map((id, i) => byId.get(id) && { ...byId.get(id)!, order: i }).filter(Boolean) as PortfolioEntry[] } }));
    try {
      const entries = (await reorderPortfolio(orderedIds)).map(e => toEntry(e, clean));
      set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: entries } }));
      announce(clean);
    } catch (e) {
      set(state => ({ entriesByUser: { ...state.entriesByUser, [clean]: before } }));
      throw e;
    }
  },
}));
