import { useState, useEffect, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { getMyProfile, type UserProfile } from '../lib/userProfileApi';

/**
 * The signed-in user: Cognito identity merged with the real backend profile
 * (GET /users/me).
 *
 * Two production fixes:
 *  - The returned object is memoized. It used to be rebuilt on every render,
 *    so effects depending on `user` (e.g. IdentityScreen's loading effect)
 *    re-ran forever and the profile page stuck on "Loading identity cache".
 *  - It reads the real profile instead of the never-implemented
 *    `/skrimchat-users` endpoint (a 404 on every screen).
 */
export const PROFILE_CHANGED_EVENT = 'skrimchat_profile_changed';

export const useCurrentUser = () => {
  const authUser = useAuthStore((state) => state.user);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const userKey = authUser ? String(authUser.sub || authUser.username || '') : '';

  useEffect(() => {
    if (!userKey) {
      setProfile(null);
      return;
    }
    let active = true;
    const load = () => {
      getMyProfile()
        .then((p) => { if (active) setProfile(p); })
        .catch((err) => console.warn('Could not load profile:', err));
    };
    load();
    window.addEventListener(PROFILE_CHANGED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(PROFILE_CHANGED_EVENT, load);
    };
  }, [userKey]);

  return useMemo<any>(() => {
    if (!authUser) return null;
    const p = profile && profile.hasProfile ? profile : null;
    const fullName = p?.displayName || authUser.name || authUser.username || '';
    return {
      ...authUser,
      id: authUser.sub || p?.userId || authUser.username,
      username: p?.username || authUser.username || '',
      email: authUser.email || '',
      fullName,
      displayName: fullName,
      avatar: p?.avatarUrl || authUser.avatar || undefined,
      cover: p?.coverUrl || undefined,
      bio: p?.bio || '',
      location: p?.location || '',
      links: p?.links || [],
      statusMessage: p?.statusMessage || '',
      bannerTheme: p?.bannerTheme || '',
    };
  }, [authUser, profile]);
};
