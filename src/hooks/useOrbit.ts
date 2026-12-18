import { useState, useEffect, useCallback, useRef } from 'react';
import { MoodStatus, IcebreakerType } from '../lib/mock/mockOrbit';
import { requestCurrentPosition, LocationPermissionStatus } from '../lib/permissions/locationPermission';
import {
  OrbitGender,
  OrbitProfileRow,
  OrbitCandidate,
  OrbitSafetyMode,
  OrbitRequestRow,
  UpsertOrbitProfileInput,
  getOwnOrbitProfile,
  upsertOrbitProfile,
  updateOrbitPresence,
  updateOrbitPreferences,
  getOrbitCandidates,
  getOrbitSafetyMode,
  setOrbitSafetyMode,
  blockOrbitUser,
  unblockOrbitUser,
  createOrbitRequest,
  listOrbitRequests,
  acceptOrbitRequest,
  declineOrbitRequest,
  revealOrbitRequest,
  OrbitNobodyFirstError,
  OrbitRequestBlockedError,
  OrbitRequestRateLimitedError,
  OrbitRequestConflictError,
  OrbitRevealForbiddenError,
  OrbitNoPresenceError,
  OrbitDobRequiredError,
  OrbitUnderageError,
  getOrbitPreferences,
  listOrbitBlocks,
} from '../lib/orbitApi';
import { getLoveMe } from '../lib/loveApi';
import { friendlyError, isNetworkError } from '../lib/friendlyError';
import { saveRevealedOrbitContact, chatIdForRevealedOrbitUser, saveRevealedPublicIdMapping } from '../lib/orbitReveal';
import { updateMyProfile } from '../lib/userProfileApi';

export type RadiusKm = 1 | 5 | 10 | 25 | 50; // 50 kept only so old saved settings still load
export type PresenceDuration = '15m' | '1h' | '3h' | 'always';
export type AgeFilter = '18-25' | '25-35' | '35-45' | '45+' | 'all';
export type FemaleSafetyMode = OrbitSafetyMode;

/**
 * 'received' = a real pending incoming request from this candidate exists.
 * 'nobody_first_blocked' is reactive-only, not proactive: the server never
 * exposes a candidate's own safety_mode in the nearby-matching response (see
 * findNearby in orbitService.ts — OrbitCandidate has no safetyMode field), so
 * there is no way to know in advance that a given candidate has
 * `nobody_first` enabled. This status is set only after a real attempt is
 * rejected with the server's NOBODY_FIRST code, for the remainder of this
 * session — an honest best-effort, not a guarantee the button is hidden
 * before the first attempt.
 */
export type RequestStatus = 'none' | 'sent' | 'received' | 'accepted' | 'declined' | 'nobody_first_blocked';

export type SendIcebreakerResult =
  | { ok: true; request: OrbitRequestRow }
  | { ok: false; reason: 'blocked' | 'nobody_first' | 'rate_limited' | 'error'; message: string };

export type RespondToIcebreakerResult = { ok: true } | { ok: false; message: string };

/**
 * Result of `revealMatch` — the real identity disclosure + 1:1 chat
 * handoff for an accepted Orbit match. `chatId` (only present on success)
 * is a `orbit_<realSignalingUserId>` route id — see
 * src/lib/orbitReveal.ts's chatIdForRevealedOrbitUser — ready to hand
 * directly to `navigate('/chat/' + chatId)`; ChatThreadScreen resolves the
 * real signalingUserId from it via mockChatDirectory.ts, the same way it
 * already does for a contact added via "Add Contact by Username".
 */
export type RevealMatchResult =
  | { ok: true; chatId: string }
  | { ok: false; reason: 'no_accepted_request' | 'forbidden' | 'rate_limited' | 'error'; message: string };

export type LocationStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported';

export type ProfileStatus = 'checking' | 'missing' | 'ready' | 'error';

/**
 * Real Orbit candidate, adapted from the server's OrbitCandidate for this
 * app's UI. `publicId` (never a real user_id) is the only identifier this
 * shape carries — see orbitApi.ts's "Identifier boundary" note. The real
 * user_id behind a candidate is only ever obtainable via `revealMatch`,
 * below, and only once there's an accepted icebreaker request with them.
 */
export interface OrbitUser {
  publicId: string;
  nickname: string;
  avatar: string;
  interests: string[];
  mood: MoodStatus;
  age: number;
  genderForFilter: 'male' | 'female' | 'other';
  isVerified: boolean;
  bio: string;
  /** Coarse cell-adjacency signal from the server — never a raw distance. */
  proximity: 'same_area' | 'nearby';
  compatibilityScore: number;
  sharedInterests: string[];
  lastSeenAt: string;
}

/** An accepted icebreaker — someone you can message, whether or not they're nearby right now. */
export interface OrbitMatch {
  publicId: string;
  nickname: string;
  avatar: string;
  requestId: string;
  createdAt: string;
}

export interface BlockedOrbitUser {
  publicId: string;
  nickname: string;
  avatar: string;
}


function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore — storage disabled or quota exceeded
  }
}

function safeParse<T>(str: string | null, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * A local cache of who this device has blocked via Orbit, purely so the
 * settings sheet can show an "unblock" list — the server has no
 * GET /presence/orbit/block list endpoint (only POST/DELETE), so the
 * authoritative block relationship lives server-side (enforced inside
 * findNearby's query) while this cache exists only to make that already-real
 * block visible and reversible from this device's UI.
 */
function getBlockedCache(): BlockedOrbitUser[] {
  return safeParse<BlockedOrbitUser[]>(safeGet('orbit_blocked_cache'), []);
}

function setBlockedCache(list: BlockedOrbitUser[]) {
  safeSet('orbit_blocked_cache', JSON.stringify(list));
  window.dispatchEvent(new Event('orbit_updated'));
}

export interface OrbitSettings {
  radiusKm: RadiusKm;
  presence: PresenceDuration;
  mood: MoodStatus;
  ageFilter: AgeFilter;
  femaleSafetyMode: FemaleSafetyMode;
}

const DEFAULT_SETTINGS: OrbitSettings = {
  radiusKm: 10,
  presence: '1h',
  mood: 'want_to_chat',
  ageFilter: 'all',
  femaleSafetyMode: 'off',
};

function getSettings(): OrbitSettings {
  const s = safeParse<OrbitSettings>(safeGet('orbit_settings'), DEFAULT_SETTINGS);
  return s.radiusKm === 50 ? { ...s, radiusKm: 25 } : s;
}

function setSettingsStorage(s: OrbitSettings) {
  safeSet('orbit_settings', JSON.stringify(s));
  window.dispatchEvent(new Event('orbit_updated'));
}

/**
 * Maps this hook's local AgeFilter enum onto the real ageMin/ageMax bounds
 * the server actually filters on (orbitSchemas.ts's updatePresenceSchema/
 * updatePreferencesSchema). 'all' explicitly clears any previously-set
 * server-side filter (null, not omitted — see OrbitPreferencesPatch's doc
 * comment for why that distinction matters).
 */
/** Medium round 6 (ORB-B19): the reverse, for settings read back from the server. */
function boundsToAgeFilter(min: number | null, max: number | null): AgeFilter {
  if (min === null && max === null) return 'all';
  if (min === 45 && max === null) return '45+';
  const key = `${min}-${max}`;
  return (['18-25', '25-35', '35-45'] as AgeFilter[]).includes(key as AgeFilter) ? (key as AgeFilter) : 'all';
}

function ageFilterToBounds(filter: AgeFilter): { ageMin: number | null; ageMax: number | null } {
  if (filter === 'all') return { ageMin: null, ageMax: null };
  if (filter === '45+') return { ageMin: 45, ageMax: null };
  const [min, max] = filter.split('-').map(Number);
  return { ageMin: min, ageMax: max };
}

/**
 * Feature: real Age Filter — the caller's own date_of_birth is genuinely
 * write-only server-side (never returned by GET /users/me, see
 * userProfileApi.ts's UpdateProfileInput doc comment), so there is no way to
 * ask the server "has this account already set one." This locally-cached
 * flag (the same `skrimchat_user.dateOfBirth` field IdentityScreen/
 * PersonalDetailsSettingsSheet already read/write) is a best-effort,
 * device-local signal only — honest limitation: a DOB set from a DIFFERENT
 * device, or before this cache existed, won't be reflected here until this
 * device also submits one (harmless to resubmit — the server's PATCH just
 * overwrites the same real value).
 */
function getCachedDateOfBirth(): string {
  try {
    const stored = localStorage.getItem('skrimchat_user');
    if (!stored) return '';
    const parsed = JSON.parse(stored);
    return typeof parsed?.dateOfBirth === 'string' ? parsed.dateOfBirth : '';
  } catch {
    return '';
  }
}

function setCachedDateOfBirth(dob: string) {
  try {
    const stored = localStorage.getItem('skrimchat_user');
    const parsed = stored ? JSON.parse(stored) : {};
    localStorage.setItem('skrimchat_user', JSON.stringify({ ...parsed, dateOfBirth: dob }));
    window.dispatchEvent(new Event('skrimchat_user_updated'));
  } catch {
    // ignore — storage disabled or quota exceeded
  }
}

function mapCandidate(c: OrbitCandidate): OrbitUser {
  return {
    publicId: c.publicId,
    nickname: c.nickname,
    avatar: c.avatar || '',
    interests: c.interests,
    mood: c.mood,
    age: c.age,
    genderForFilter: c.gender,
    isVerified: c.verified,
    bio: c.bio || '',
    proximity: c.proximity,
    compatibilityScore: c.compatibilityScore,
    sharedInterests: c.sharedInterests,
    lastSeenAt: c.lastSeenAt,
  };
}

/** Main hook: real Orbit profile/presence/matching, filtered by local settings, plus request/accept/block actions. */
export function useOrbit() {
  const [settings, setSettingsState] = useState<OrbitSettings>(() => getSettings());
  const [incomingRequests, setIncomingRequests] = useState<OrbitRequestRow[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<OrbitRequestRow[]>([]);
  // Reactive-only nobody_first tracking — see RequestStatus's doc comment above for why this can't be proactive.
  const [nobodyFirstBlockedIds, setNobodyFirstBlockedIds] = useState<Set<string>>(new Set());
  // The real allowance, counted on the server (undefined until first load;
  // null = no limit, e.g. a verified account).
  const [serverDailyLimit, setServerDailyLimit] = useState<number | null | undefined>(undefined);
  const [serverRemaining, setServerRemaining] = useState<number | null | undefined>(undefined);
  const [blockedUsers, setBlockedUsersState] = useState<BlockedOrbitUser[]>(() => getBlockedCache());

  const [locationStatus, setLocationStatus] = useState<LocationStatus>('idle');
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);

  const [profile, setProfile] = useState<OrbitProfileRow | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('checking');
  const [profileError, setProfileError] = useState<string | null>(null);

  const [users, setUsers] = useState<OrbitUser[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Feature: real Age Filter — best-effort, device-local signal for whether
  // this account has ever submitted a date_of_birth (see getCachedDateOfBirth's
  // doc comment for the honest limitation).
  const [dateOfBirth, setDateOfBirthState] = useState<string>(() => getCachedDateOfBirth());
  useEffect(() => {
    const handle = () => setDateOfBirthState(getCachedDateOfBirth());
    window.addEventListener('skrimchat_user_updated', handle);
    return () => window.removeEventListener('skrimchat_user_updated', handle);
  }, []);
  // Medium round 6 (ORB-B11): ask the server whether a date of birth is on
  // file, instead of trusting only this device's copy.
  const [serverHasDob, setServerHasDob] = useState<boolean | null>(null);
  const [ageBlock, setAgeBlock] = useState<'needs_dob' | 'underage' | null>(null);
  useEffect(() => {
    let active = true;
    getLoveMe()
      .then((r) => {
        if (!active) return;
        setServerHasDob(!!r.eligibility.hasDateOfBirth);
        if (r.eligibility.hasDateOfBirth && r.eligibility.age !== null && r.eligibility.age < 18) setAgeBlock('underage');
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  const hasDateOfBirth = serverHasDob ?? dateOfBirth.trim().length > 0;

  // Check for an existing Orbit profile once on mount (and again on retry).
  const [profileLoadNonce, setProfileLoadNonce] = useState(0);
  const retryProfile = useCallback(() => {
    setProfileError(null);
    setProfileStatus('checking');
    setProfileLoadNonce((n) => n + 1);
  }, []);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const p = await getOwnOrbitProfile();
        if (!active) return;
        if (p) {
          setProfile(p);
          setProfileStatus('ready');
        } else {
          setIsLoading(false);
          setProfileStatus('missing');
        }
      } catch (e: any) {
        if (!active) return;
        // Low round 7 (ORB-B15): plain words, never the browser's "Failed to fetch".
        setProfileError(isNetworkError(e) ? "Can't reach Orbit. Check your internet." : friendlyError(e, "Couldn't load your Orbit profile. Try again."));
        setIsLoading(false);
        setProfileStatus('error');
      }
    })();
    return () => {
      active = false;
    };
  }, [profileLoadNonce]);

  const createProfile = useCallback(async (input: UpsertOrbitProfileInput) => {
    const p = await upsertOrbitProfile(input);
    setProfile(p);
    setProfileStatus('ready');
  }, []);

  // Once a profile exists, pull the server's real safety-mode value in —
  // it's the source of truth, replacing what used to be a purely local
  // client-side preference with no server effect at all.
  useEffect(() => {
    if (profileStatus !== 'ready') return;
    let active = true;
    (async () => {
      try {
        const mode = await getOrbitSafetyMode();
        if (!active) return;
        const next = { ...getSettings(), femaleSafetyMode: mode };
        setSettingsStorage(next);
        setSettingsState(next);
      } catch (e) {
        console.error('Failed to load Orbit safety mode', e);
      }
    })();
    return () => {
      active = false;
    };
  }, [profileStatus]);

  // Medium round 6 (ORB-B19/B06): read the saved mood, radius and age filter
  // and the blocked list back from the server, so a new device or cleared
  // storage doesn't quietly reset them (an Invisible user stays invisible).
  useEffect(() => {
    if (profileStatus !== 'ready') return;
    let active = true;
    getOrbitPreferences()
      .then((prefs) => {
        if (!active || !prefs?.mood) return;
        const radius = ([1, 5, 10, 25] as RadiusKm[]).includes(prefs.radiusKm as RadiusKm) ? (prefs.radiusKm as RadiusKm) : getSettings().radiusKm;
        const next: OrbitSettings = {
          ...getSettings(),
          mood: prefs.mood as MoodStatus,
          radiusKm: radius,
          ageFilter: boundsToAgeFilter(prefs.ageMin, prefs.ageMax),
        };
        setSettingsStorage(next);
        setSettingsState(next);
      })
      .catch(() => {});
    listOrbitBlocks()
      .then((list) => {
        if (!active) return;
        const cache = list.map((b) => ({ publicId: b.publicId, nickname: b.nickname, avatar: b.avatar || '' }));
        setBlockedCache(cache);
        setBlockedUsersState(cache);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [profileStatus]);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const candidates = await getOrbitCandidates();
      setUsers(candidates.map(mapCandidate));
    } catch (e: any) {
      console.error('Failed to fetch orbit users', e);
      setError(isNetworkError(e) ? "Can't reach Orbit. Check your internet." : friendlyError(e, "Couldn't load people nearby. Try again."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const activeRequestRef = useRef<(() => void) | null>(null);

  const requestLocation = useCallback(() => {
    if (activeRequestRef.current) {
      activeRequestRef.current();
    }
    setLocationStatus('requesting');
    const cleanup = requestCurrentPosition(
      (coordsData) => {
        setCoords(coordsData);
        setLocationStatus('granted');
        // Remember the yes, so Orbit doesn't ask again on every visit.
        safeSet('orbit_location_consent', '1');
      },
      (status) => {
        setLocationStatus(status);
        // ORB-B02: without a location there is nothing to load, so stop the spinner.
        if (status === 'denied' || status === 'unsupported') setIsLoading(false);
      }
    );
    activeRequestRef.current = cleanup;
  }, []);

  // Already said yes before (and the browser still allows it)? Then find
  // nearby people straight away instead of showing the "Enable" card again.
  const autoLocationTriedRef = useRef(false);
  useEffect(() => {
    if (profileStatus !== 'ready' || autoLocationTriedRef.current) return;
    autoLocationTriedRef.current = true;
    if (safeGet('orbit_location_consent') !== '1') return;
    let cancelled = false;
    const go = () => { if (!cancelled) requestLocation(); };
    try {
      const perms: any = (navigator as any).permissions;
      if (perms?.query) {
        perms.query({ name: 'geolocation' }).then((st: any) => { if (st?.state !== 'denied') go(); }).catch(go);
      } else go();
    } catch { go(); }
    return () => { cancelled = true; };
  }, [profileStatus, requestLocation]);

  // Stop updates and cleanup on unmount
  useEffect(() => {
    return () => {
      if (activeRequestRef.current) {
        activeRequestRef.current();
      }
    };
  }, []);

  // Once we have both a real profile and a real (just-in-time, one-shot)
  // device location, send that location straight to the server — the ONLY
  // place raw coordinates travel to, never logged/persisted locally beyond
  // this in-memory `coords` state — then fetch real nearby candidates.
  useEffect(() => {
    if (profileStatus !== 'ready' || !coords) return;
    let active = true;
    (async () => {
      setIsLoading(true);
      setError(null);
      try {
        const current = getSettings();
        const { ageMin, ageMax } = ageFilterToBounds(current.ageFilter);
        await updateOrbitPresence(coords.lat, coords.lon, current.mood, current.presence, {
          radiusKm: current.radiusKm,
          ageMin,
          ageMax,
        });
        if (!active) return;
        setAgeBlock(null);
        const candidates = await getOrbitCandidates();
        if (active) setUsers(candidates.map(mapCandidate));
      } catch (e: any) {
        // Medium round 6 (ORB-B23/B07): Orbit needs a real 18+ date of birth.
        if (e instanceof OrbitDobRequiredError) { if (active) { setServerHasDob(false); setAgeBlock('needs_dob'); } return; }
        if (e instanceof OrbitUnderageError) { if (active) setAgeBlock('underage'); return; }
        if (active) setError(friendlyError(e, "Couldn't load people nearby. Try again."));
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [profileStatus, coords]);

  useEffect(() => {
    const handle = () => {
      setSettingsState(getSettings());
      setBlockedUsersState(getBlockedCache());
    };
    window.addEventListener('orbit_updated', handle);
    return () => window.removeEventListener('orbit_updated', handle);
  }, []);

  const [requestsError, setRequestsError] = useState<string | null>(null);
  const refreshRequests = useCallback(async () => {
    try {
      const { incoming, outgoing, dailyLimit, remainingToday } = await listOrbitRequests();
      setIncomingRequests(incoming);
      setOutgoingRequests(outgoing);
      if (dailyLimit !== undefined) setServerDailyLimit(dailyLimit);
      if (remainingToday !== undefined) setServerRemaining(remainingToday);
      setRequestsError(null);
    } catch (e) {
      console.error('Failed to load Orbit requests', e);
      // Low round 7 (ORB-B14): say so, instead of an inbox that just looks empty.
      setRequestsError(isNetworkError(e) ? "Couldn't load requests. Check your internet." : "Couldn't load requests. Try again.");
    }
  }, []);

  // No push/WS channel exists for icebreaker requests (same honest
  // "diff-on-fetch, not realtime" limitation this app already has for new
  // device detection — see deviceSessionWatcher.ts) — light polling is the
  // only way a pending incoming request from another device is ever
  // noticed without a manual refresh.
  useEffect(() => {
    if (profileStatus !== 'ready') return;
    let active = true;
    refreshRequests();
    // Round 9 (ORB-I07): check about every 6 seconds while the screen is
    // visible, pause while it is hidden, and check at once on return.
    const interval = setInterval(() => {
      if (active && (typeof document === 'undefined' || document.visibilityState === 'visible')) refreshRequests();
    }, 6000);
    const onVisible = () => {
      if (active && document.visibilityState === 'visible') refreshRequests();
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearInterval(interval);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
    };
  }, [profileStatus, refreshRequests]);

  const updateSettings = useCallback(async (patch: Partial<OrbitSettings>): Promise<boolean> => {
    const before = getSettings();
    const next = { ...before, ...patch };
    setSettingsStorage(next);

    if (profileStatus !== 'ready') return true;

    const radiusOrAgeChanged = patch.radiusKm !== undefined || patch.ageFilter !== undefined;

    try {
      if (patch.femaleSafetyMode) {
        await setOrbitSafetyMode(patch.femaleSafetyMode);
      }
      if ((patch.mood || patch.presence) && coords) {
        // A full presence update — carry the (possibly also just-changed)
        // radius/age filter along with it so a single call never leaves the
        // server's stored preferences stale relative to local settings.
        const { ageMin, ageMax } = ageFilterToBounds(next.ageFilter);
        await updateOrbitPresence(coords.lat, coords.lon, next.mood, next.presence, {
          radiusKm: next.radiusKm,
          ageMin,
          ageMax,
        });
      } else if (radiusOrAgeChanged) {
        // Feature: real Discovery Radius + Age Filter — the dedicated,
        // lightweight preferences update, independent of a fresh location
        // fix (see updateOrbitPreferences's doc comment).
        const { ageMin, ageMax } = ageFilterToBounds(next.ageFilter);
        await updateOrbitPreferences({ radiusKm: next.radiusKm, ageMin, ageMax });
      }
      if (patch.femaleSafetyMode || patch.mood || patch.presence || radiusOrAgeChanged) {
        await fetchUsers();
      }
      return true;
    } catch (e: any) {
      if (e instanceof OrbitNoPresenceError) {
        // No presence row yet (location never granted) — nothing to sync
        // server-side until then; the local setting above still applies and
        // will be sent as part of the very first presence update once
        // location is granted (see the coords effect above).
        return true;
      }
      console.error('Failed to sync Orbit settings', e);
      // Medium round 6 (ORB-B21): the change didn't save, so put the old
      // value back instead of showing a setting the server doesn't have.
      setSettingsStorage(before);
      setSettingsState(before);
      setError(friendlyError(e, "Couldn't save that setting. Try again."));
      return false;
    }
  }, [fetchUsers, coords, profileStatus]);

  /**
   * Feature: real Age Filter — submits the caller's own date_of_birth to the
   * real backend (PATCH /users/me) and updates the local best-effort cache
   * (see getCachedDateOfBirth's doc comment). Called from the one-time DOB
   * prompt gating Age Filter in OrbitSettingsSheet.tsx — never automatically.
   */
  const submitDateOfBirth = useCallback(async (dob: string): Promise<{ ok: true } | { ok: false; message: string }> => {
    // Medium round 6 (ORB-B20): say so before saving, rather than saving and
    // then locking the person out.
    const born = new Date(`${dob}T00:00:00`);
    if (!Number.isNaN(born.getTime())) {
      const now = new Date();
      let age = now.getFullYear() - born.getFullYear();
      if (now.getMonth() < born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() < born.getDate())) age -= 1;
      if (age < 18) return { ok: false, message: 'Orbit is only for people 18 and older. The rest of SkrimChat is still yours to use.' };
      if (age > 120) return { ok: false, message: 'Please check that date.' };
    }
    try {
      await updateMyProfile({ dateOfBirth: dob });
      setCachedDateOfBirth(dob);
      setDateOfBirthState(dob);
      setServerHasDob(true);
      setAgeBlock(null);
      // Try Orbit again now that the date is on file.
      setCoords((c) => (c ? { ...c } : c));
      return { ok: true };
    } catch (e: any) {
      return { ok: false, message: friendlyError(e, "Couldn't save your date of birth. Try again.") };
    }
  }, []);

  // Filter real candidates by local radius/age preferences. Safety-mode,
  // block exclusion, and invisible-mood exclusion are already enforced
  // server-side (see orbitApi.ts's getOrbitCandidates) — never re-applied
  // here. The server has no numeric-radius concept (only geohash-cell
  // adjacency, exposed as the coarse `proximity` field), so the km slider
  // maps onto that coarse signal rather than a real distance: <=5km means
  // "same cell only", anything larger already includes every candidate the
  // server itself would ever return (same_area + nearby is its full range).
  // Distance is decided by the server (it knows the real radius). This used
  // to also drop everyone outside your own small map square when 1 or 5 km
  // was picked, which made 1 km and 5 km show the same (too few) people.
  // Medium round 6 (ORB-B18): the server already filters by each person's
  // real date of birth. Filtering again by the age people typed themselves
  // hid real matches, so the app shows what the server sends.
  const visibleUsers: OrbitUser[] = users;

  /**
   * Real status derivation from the server's own {incoming, outgoing}
   * request lists — no local mock state. Priority: an accepted request in
   * either direction wins outright; then a real pending incoming request
   * ('received' — this candidate messaged me and I haven't responded yet);
   * then a real pending outgoing request ('sent'); then a reactive
   * nobody_first block (see RequestStatus's doc comment); then a real
   * declined request in either direction; otherwise 'none'.
   */
  const requestStatusFor = useCallback((publicId: string): RequestStatus => {
    const relevantOutgoing = outgoingRequests.filter((r) => r.counterpartPublicId === publicId);
    const relevantIncoming = incomingRequests.filter((r) => r.counterpartPublicId === publicId);

    if (relevantOutgoing.some((r) => r.status === 'accepted') || relevantIncoming.some((r) => r.status === 'accepted')) {
      return 'accepted';
    }
    if (relevantIncoming.some((r) => r.status === 'sent')) {
      return 'received';
    }
    if (relevantOutgoing.some((r) => r.status === 'sent')) {
      return 'sent';
    }
    if (nobodyFirstBlockedIds.has(publicId)) {
      return 'nobody_first_blocked';
    }
    if (relevantOutgoing.some((r) => r.status === 'declined') || relevantIncoming.some((r) => r.status === 'declined')) {
      return 'declined';
    }
    return 'none';
  }, [incomingRequests, outgoingRequests, nobodyFirstBlockedIds]);

  /** The real, pending (status 'sent') incoming request from this candidate, if any — gives the UI the real request id an accept/decline action needs. */
  const incomingRequestFor = useCallback((publicId: string): OrbitRequestRow | undefined => {
    return incomingRequests.find((r) => r.counterpartPublicId === publicId && r.status === 'sent');
  }, [incomingRequests]);

  /** The real, accepted request with this candidate (either direction), if any — the only thing `revealMatch` is allowed to act on. */
  const acceptedRequestFor = useCallback((publicId: string): OrbitRequestRow | undefined => {
    return (
      incomingRequests.find((r) => r.counterpartPublicId === publicId && r.status === 'accepted') ||
      outgoingRequests.find((r) => r.counterpartPublicId === publicId && r.status === 'accepted')
    );
  }, [incomingRequests, outgoingRequests]);

  // The server's own count wins (it used to be counted only on this phone,
  // so a new phone or browser reset it). Falls back to the local count only
  // until the first server answer arrives.
  // Low round 7 (ORB-B13): no counter on this phone at all. Until the
  // server answers, sending stays open (the server enforces the limit) and
  // the screen says it is still checking.
  const limitKnown = serverDailyLimit !== undefined;
  const effectiveLimit = serverDailyLimit;
  const requestsRemaining =
    serverRemaining === undefined || serverRemaining === null ? Infinity : serverRemaining;
  const matches: OrbitMatch[] = (() => {
    const seen = new Set<string>();
    const out: OrbitMatch[] = [];
    for (const r of [...incomingRequests, ...outgoingRequests]) {
      if (r.status !== 'accepted' || seen.has(r.counterpartPublicId)) continue;
      seen.add(r.counterpartPublicId);
      const live = users.find((u) => u.publicId === r.counterpartPublicId);
      out.push({
        publicId: r.counterpartPublicId,
        nickname: live?.nickname || r.counterpartNickname || 'Orbit match',
        avatar: live?.avatar || r.counterpartAvatar || '',
        requestId: r.id,
        createdAt: r.createdAt,
      });
    }
    return out;
  })();

  const canSendRequest = requestsRemaining > 0 || !!profile?.verified;

  /**
   * Real request creation — POST /orbit/requests via orbitApi.ts. No
   * setTimeout/coin-flip: the returned outcome only ever reflects the
   * server's own immediate response (creation succeeded/rejected); real
   * acceptance always arrives later via a real accept/decline action from
   * the actual recipient, surfaced through refreshRequests()'s polling.
   */
  const sendRequest = useCallback(async (publicId: string, type: IcebreakerType): Promise<SendIcebreakerResult> => {
    if (!canSendRequest) {
      return { ok: false, reason: 'rate_limited', message: 'Daily icebreaker limit reached — verify your account for more, or try again tomorrow.' };
    }
    try {
      const request = await createOrbitRequest(publicId, type);
      setNobodyFirstBlockedIds((prev) => {
        if (!prev.has(publicId)) return prev;
        const next = new Set(prev);
        next.delete(publicId);
        return next;
      });
      await refreshRequests();
      return { ok: true, request };
    } catch (e: any) {
      if (e instanceof OrbitNobodyFirstError) {
        setNobodyFirstBlockedIds((prev) => new Set(prev).add(publicId));
        return { ok: false, reason: 'nobody_first', message: e.message };
      }
      if (e instanceof OrbitDobRequiredError) {
        setAgeBlock('needs_dob');
        return { ok: false, reason: 'error', message: e.message };
      }
      if (e instanceof OrbitUnderageError) {
        setAgeBlock('underage');
        return { ok: false, reason: 'error', message: e.message };
      }
      if (e instanceof OrbitRequestBlockedError) {
        return { ok: false, reason: 'blocked', message: e.message };
      }
      if (e instanceof OrbitRequestRateLimitedError) {
        return { ok: false, reason: 'rate_limited', message: e.message };
      }
      return { ok: false, reason: 'error', message: e.message || 'Failed to send icebreaker.' };
    }
  }, [canSendRequest, refreshRequests]);

  /** Real accept — only actionable by the real recipient; server-enforced, not re-checked here. */
  const acceptIncomingRequest = useCallback(async (requestId: string): Promise<RespondToIcebreakerResult> => {
    try {
      await acceptOrbitRequest(requestId);
      await refreshRequests();
      return { ok: true };
    } catch (e: any) {
      if (e instanceof OrbitRequestConflictError) {
        await refreshRequests();
      }
      return { ok: false, message: e.message || 'Failed to accept request.' };
    }
  }, [refreshRequests]);

  /** Real decline — only actionable by the real recipient; server-enforced, not re-checked here. */
  const declineIncomingRequest = useCallback(async (requestId: string): Promise<RespondToIcebreakerResult> => {
    try {
      await declineOrbitRequest(requestId);
      await refreshRequests();
      return { ok: true };
    } catch (e: any) {
      if (e instanceof OrbitRequestConflictError) {
        await refreshRequests();
      }
      return { ok: false, message: e.message || 'Failed to decline request.' };
    }
  }, [refreshRequests]);

  const blockUser = useCallback(async (user: Pick<OrbitUser, 'publicId' | 'nickname' | 'avatar'>) => {
    await blockOrbitUser(user.publicId);
    setUsers((prev) => prev.filter((u) => u.publicId !== user.publicId));
    // Fix round 2 (ORB-B04): the server now closes every open or accepted
    // request with someone you block, so drop them from your requests and
    // matches straight away, then reload the real lists.
    setIncomingRequests((prev) => prev.filter((r) => r.counterpartPublicId !== user.publicId));
    setOutgoingRequests((prev) => prev.filter((r) => r.counterpartPublicId !== user.publicId));
    const cache = getBlockedCache().filter((b) => b.publicId !== user.publicId);
    cache.push({ publicId: user.publicId, nickname: user.nickname, avatar: user.avatar });
    setBlockedCache(cache);
    setBlockedUsersState(cache);
    void refreshRequests();
  }, [refreshRequests]);

  const unblockUser = useCallback(async (publicId: string) => {
    await unblockOrbitUser(publicId);
    setBlockedCache(getBlockedCache().filter((b) => b.publicId !== publicId));
    // The unblocked user may now be eligible to reappear — refresh the list.
    if (profileStatus === 'ready') {
      await fetchUsers();
    }
  }, [fetchUsers, profileStatus]);

  /**
   * Real identity reveal + 1:1 chat handoff for an accepted match. Only
   * ever called from an explicit user action (e.g. tapping "Message" on an
   * accepted OrbitUserCard) — never automatically on accept — so the
   * identity disclosure is a deliberate, visible moment, per this
   * feature's own design requirement.
   *
   * Client-side enforces the same boundary the server does, not just
   * trusting the server: `acceptedRequestFor` only ever returns a request
   * this hook has itself observed as `status === 'accepted'` from a real
   * GET /orbit/requests response, so this can never be called against a
   * pending/declined request by construction — there is no code path in
   * this hook that stores or exposes a request id any other way.
   */
  const revealMatch = useCallback(async (publicId: string): Promise<RevealMatchResult> => {
    const request = acceptedRequestFor(publicId);
    if (!request) {
      return { ok: false, reason: 'no_accepted_request', message: 'This match is no longer accepted.' };
    }
    try {
      const { revealedUserId, revealedUsername } = await revealOrbitRequest(request.id);
      const matched = users.find((u) => u.publicId === publicId);
      saveRevealedOrbitContact(
        revealedUserId,
        matched?.nickname || request.counterpartNickname || 'Orbit Match',
        matched?.avatar || request.counterpartAvatar || '',
        revealedUsername
      );
      // Lets OrbitUserCard show a real, functional FollowButton for this
      // SAME still-accepted match on a later render, without ever
      // re-invoking reveal — see orbitReveal.ts's doc comment.
      saveRevealedPublicIdMapping(publicId, revealedUserId);
      return { ok: true, chatId: chatIdForRevealedOrbitUser(revealedUserId) };
    } catch (e: any) {
      if (e instanceof OrbitRevealForbiddenError) {
        return { ok: false, reason: 'forbidden', message: e.message };
      }
      if (e instanceof OrbitRequestRateLimitedError) {
        return { ok: false, reason: 'rate_limited', message: e.message };
      }
      return { ok: false, reason: 'error', message: e.message || 'Failed to reveal identity.' };
    }
  }, [acceptedRequestFor, users]);

  return {
    profile,
    profileStatus,
    profileError,
    createProfile,
    settings,
    updateSettings,
    hasDateOfBirth,
    submitDateOfBirth,
    ageBlock,
    visibleUsers,
    incomingRequests,
    outgoingRequests,
    requestStatusFor,
    incomingRequestFor,
    acceptedRequestFor,
    sendRequest,
    acceptIncomingRequest,
    declineIncomingRequest,
    revealMatch,
    matches,
    canSendRequest,
    requestsRemaining,
    dailyLimit: effectiveLimit,
    limitKnown,
    requestsError,
    refreshRequests,
    retryProfile,
    retryUsers: fetchUsers,
    locationStatus,
    requestLocation,
    isLoading,
    error,
    blockedUsers,
    blockUser,
    unblockUser,
  };
}
