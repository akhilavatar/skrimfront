/**
 * Real creator numbers from the SkrimChat server (the creator screens used
 * to show sample data). Calls the signaling server directly — NOT
 * apiClient, whose base address is a different, unconfigured backend.
 */
import { useEffect, useState } from 'react';
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { listPosts, pulsePostViewToLegacyShape } from './pulseContentApi';

async function call<T>(path: string): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new Error('Not connected to the server.');
  const t = useAuthStore.getState().accessToken;
  const res = await fetch(`${base}${path}`, { headers: t ? { Authorization: `Bearer ${t}` } : {} });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new Error(data?.error || `Request failed (HTTP ${res.status})`);
  return data as T;
}

export interface CreatorStats {
  /** True when these are your own numbers. The server never sends the account id. */
  isMe: boolean; pulseScore: number; blazeRun: number; profileViews: number; vibeRating: number;
  followers: number; posts: number; reactionsReceived: number;
}
export const getCreatorStats = (username?: string) =>
  call<CreatorStats>(`/creator/stats${username ? `?username=${encodeURIComponent(username.replace('@', ''))}` : ''}`);

export interface CreatorEarnings {
  totalThisMonth: number;
  trendPercent: number | null;
  breakdown: { source: string; emoji: string; color: string; amount: number; detail: string; available: boolean }[];
  trend6mo: { month: string; amount: number }[];
  payout: null | { nextDate: string; amount: number; upiId: string };
  payoutHistory: { date: string; amount: number; status: string }[];
}
export const getCreatorEarnings = () => call<CreatorEarnings>('/creator/earnings/monthly');

/**
 * CRT-B03: also says whether it's still loading or failed, so a screen can
 * show "Loading…" or "Couldn't load" instead of a made-up ₹0.
 */
export function useCreatorEarningsState(): { earnings: CreatorEarnings | null; loading: boolean; error: string | null; retry: () => void } {
  const [e, setE] = useState<CreatorEarnings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let a = true;
    setLoading(true);
    setError(null);
    getCreatorEarnings()
      .then((x) => { if (a) setE(x); })
      .catch((err: any) => { if (a) setError(err?.message || "Couldn't load your earnings."); })
      .finally(() => { if (a) setLoading(false); });
    return () => { a = false; };
  }, [nonce]);
  return { earnings: e, loading, error, retry: () => setNonce((n) => n + 1) };
}

export function useCreatorEarnings(): CreatorEarnings | null {
  return useCreatorEarningsState().earnings;
}

/** Your real posts, in the shape the Promote flow uses. */
export async function getMyContentItems(): Promise<{ id: string; type: 'post' | 'reel' | 'story'; title: string; thumbnail: string; views: number }[]> {
  const me = (useAuthStore.getState().user as any)?.id;
  if (!me) return [];
  const views = await listPosts({ authorIds: [me], limit: 30 });
  return views.map(v => {
    const p: any = pulsePostViewToLegacyShape(v, me);
    const reactions = Object.values(v.reactionCounts || {}).reduce((s: number, n: any) => s + (Number(n) || 0), 0);
    return {
      id: v.id,
      type: v.mediaKind === 'video' ? 'reel' : 'post',
      title: (p.title || v.caption || 'Untitled post').slice(0, 60),
      thumbnail: p.image || p.cover?.imageUrl || '',
      views: reactions, // no view counts yet — shows real engagement instead
    };
  });
}
