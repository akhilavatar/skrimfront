// Mock data for the parts of Orbit that remain unbuilt server-side: activity
// rooms and events. Real profile/presence/matching now live in
// src/lib/orbitApi.ts + src/hooks/useOrbit.ts — see this repo's CLAUDE.md
// for what's real vs still-mock in Orbit.

import { apiClient } from '../apiClient';

export type MoodStatus = 'want_to_chat' | 'busy' | 'looking_for_friends' | 'study_partner' | 'invisible';

export const MOOD_META: Record<MoodStatus, { label: string; emoji: string; color: string }> = {
  want_to_chat: { label: 'Want to Chat', emoji: '🟢', color: '#22C55E' },
  busy: { label: 'Busy', emoji: '🟡', color: '#EAB308' },
  looking_for_friends: { label: 'Looking for Friends', emoji: '🔵', color: '#3B82F6' },
  study_partner: { label: 'Study Partner', emoji: '🟣', color: '#B026FF' },
  invisible: { label: 'Invisible', emoji: '🔴', color: '#EF4444' },
};

export type PresenceDuration = '15m' | '1h' | '3h' | 'always';

export const PRESENCE_META: Record<PresenceDuration, { label: string; ms: number | null }> = {
  '15m': { label: '15 minutes', ms: 15 * 60 * 1000 },
  '1h': { label: '1 hour', ms: 60 * 60 * 1000 },
  '3h': { label: '3 hours', ms: 3 * 60 * 60 * 1000 },
  always: { label: 'Always', ms: null },
};

/** Reused by OrbitProfileSetupSheet's interest picker for real profile creation. */
export const ORBIT_INTEREST_OPTIONS = [
  'Photography', 'Music', 'Travel', 'Movies', 'Anime', 'Cricket', 'AI',
  'Gaming', 'Cooking', 'Fitness', 'Books', 'Coding', 'Coffee', 'Art',
  'Dance', 'Hiking', 'Cars', 'Fashion', 'Startups', 'Comedy',
];

export type IcebreakerType = 'coffee' | 'gaming' | 'movie' | 'sayhi';

export const ICEBREAKER_META: Record<IcebreakerType, { label: string; emoji: string }> = {
  coffee: { label: 'Coffee?', emoji: '☕' },
  gaming: { label: 'Gaming?', emoji: '🎮' },
  movie: { label: 'Movie fan?', emoji: '🎬' },
  sayhi: { label: 'Say Hi', emoji: '👋' },
};

export interface ActivityRoom {
  id: string;
  name: string;
  emoji: string;
  orbitCount: number;
}

const mockActivityRoomsSeed: ActivityRoom[] = [
  { id: 'room_coffee', name: 'Coffee Lovers', emoji: '☕', orbitCount: 6 },
  { id: 'room_gamers', name: 'Gamers', emoji: '🎮', orbitCount: 11 },
  { id: 'room_devs', name: 'Developers', emoji: '💻', orbitCount: 4 },
  { id: 'room_gym', name: 'Gym Buddies', emoji: '💪', orbitCount: 8 },
  { id: 'room_books', name: 'Book Readers', emoji: '📚', orbitCount: 3 },
];

export interface OrbitEvent {
  id: string;
  text: string;
  cta: string;
  count: number;
}

const mockOrbitEventsSeed: OrbitEvent[] = [
  { id: 'evt_dev', text: '4 developers orbit', cta: 'Create a coding room?', count: 4 },
  { id: 'evt_cricket', text: '8 cricket fans orbit', cta: 'Start a discussion?', count: 8 },
  { id: 'evt_movie', text: '5 movie buffs orbit', cta: 'Start a watch party chat?', count: 5 },
];

export async function getActivityRoomsAsync(): Promise<ActivityRoom[]> {
  try {
    return await apiClient.get<ActivityRoom[]>('/presence/orbit/rooms');
  } catch (err) {
    console.warn("TODO: Real backend GET /presence/orbit/rooms not ready. Returning mock.", err);
    return []; // production: no sample rooms
  }
}

export async function getOrbitEventsAsync(): Promise<OrbitEvent[]> {
  try {
    return await apiClient.get<OrbitEvent[]>('/presence/orbit/events');
  } catch (err) {
    console.warn("TODO: Real backend GET /presence/orbit/events not ready. Returning mock.", err);
    return []; // production: no sample events
  }
}

// Production: no sample/fake entries. (Seed kept only for its type.)
export const mockActivityRooms: typeof mockActivityRoomsSeed = [];

// Production: no sample/fake entries. (Seed kept only for its type.)
export const mockOrbitEvents: typeof mockOrbitEventsSeed = [];
