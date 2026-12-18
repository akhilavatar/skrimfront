// Improvements round 4 (CON-I19, CON-I25): live touches on the chat list —
// a friend's mood on their photo, "typing…" in the preview, and the pin cap.
import { useEffect, useState } from 'react';
import { CHAT_MOODS } from '../../constants/moods';
import { callEngine } from '../e2e/calling/callEngine';
import { getUserMood, onUserMoodUpdated } from '../userProfileApi';

export const PIN_LIMIT = 3;
/** How long a "typing…" lasts without a fresh signal. */
export const TYPING_TTL_MS = 6000;

export function moodEmoji(moodId: string | null | undefined): string | null {
  if (!moodId) return null;
  return CHAT_MOODS.find((m) => m.id === moodId)?.emoji ?? null;
}

export function pinLimitReached(pinnedCount: number): boolean {
  return pinnedCount >= PIN_LIMIT;
}

/** Room ids that are typing right now (signals newer than the TTL). */
export function activeTyping(map: Record<string, number>, now: number): Set<string> {
  return new Set(Object.entries(map).filter(([, until]) => until > now).map(([room]) => room));
}

export function applyTypingSignal(map: Record<string, number>, roomId: string, isTyping: boolean, now: number): Record<string, number> {
  const next = { ...map };
  if (isTyping) next[roomId] = now + TYPING_TTL_MS;
  else delete next[roomId];
  return next;
}

/** Room ids whose other person is typing, kept fresh from the live connection. */
export function useInboxTyping(): Set<string> {
  const [map, setMap] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => callEngine.on('unhandledMessage', (data: any) => {
    if (data?.type !== 'inbox-typing' || typeof data.roomId !== 'string') return;
    setMap((m) => applyTypingSignal(m, data.roomId, !!data.isTyping, Date.now()));
    setNow(Date.now());
  }), []);
  const hasAny = Object.keys(map).length > 0;
  useEffect(() => {
    if (!hasAny) return;
    const t = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      setMap((m) => {
        const kept = Object.fromEntries(Object.entries(m).filter(([, until]) => until > n));
        return Object.keys(kept).length === Object.keys(m).length ? m : kept;
      });
    }, 1500);
    return () => window.clearInterval(t);
  }, [hasAny]);
  return activeTyping(map, now);
}

const moodCache = new Map<string, string | null>();
const MAX_MOOD_LOOKUPS = 20;

/** Each friend's current mood emoji, for the first few 1:1 chats. */
export function usePeerMoods(peerIds: string[]): Record<string, string | null> {
  const key = peerIds.slice(0, MAX_MOOD_LOOKUPS).join(',');
  const [moods, setMoods] = useState<Record<string, string | null>>(() => Object.fromEntries(moodCache));
  useEffect(() => {
    let cancelled = false;
    const ids = key ? key.split(',') : [];
    for (const id of ids) {
      if (moodCache.has(id)) continue;
      moodCache.set(id, null);
      getUserMood(id)
        .then((m) => { moodCache.set(id, m.mood); if (!cancelled) setMoods((s) => ({ ...s, [id]: m.mood })); })
        .catch(() => { /* no mood shown */ });
    }
    return () => { cancelled = true; };
  }, [key]);
  useEffect(() => onUserMoodUpdated((userId, mood) => {
    moodCache.set(userId, mood);
    setMoods((s) => ({ ...s, [userId]: mood }));
  }), []);
  return moods;
}
