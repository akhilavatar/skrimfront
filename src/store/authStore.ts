import { create } from 'zustand';
import {
  signUp as cognitoSignUp,
  confirmSignUp as cognitoConfirmSignUp,
  signIn as cognitoSignIn,
  signOut as cognitoSignOut,
  getCurrentSession,
  refreshSession as cognitoRefreshSession,
} from '../lib/auth/cognitoClient';
import { endServerSession } from '../lib/auth/serverSignOut';
import { claimDeviceForAccount, releaseDeviceFromAccount } from '../lib/accountLocalData';

export interface User {
  username: string;
  email: string;
  [key: string]: any;
}

/**
 * Minimal, unverified-signature JWT payload decode (base64url middle
 * segment -> JSON). Used only to read display fields (username/email/etc)
 * out of a Cognito ID token obtained OUTSIDE amazon-cognito-identity-js
 * (see `signInWithTokens` below) — mirrors what `session.getIdToken().payload`
 * already gives the SRP `signIn` path below, without pulling in a JWT
 * verification library just to read claims we already trust (the token
 * came directly from a Cognito RespondToAuthChallenge/InitiateAuth response
 * in the same request/response cycle, not from an untrusted source).
 */
function decodeJwtPayload(token: string): Record<string, any> {
  try {
    const payloadSegment = token.split('.')[1];
    const base64 = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return {};
  }
}

interface AuthState {
  user: User | null;
  idToken: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  signUp: (
    username: string,
    password: string,
    email: string,
    additionalAttributes?: Record<string, string>
  ) => Promise<any>;
  confirmSignUp: (username: string, code: string) => Promise<string>;
  signIn: (username: string, password: string) => Promise<void>;
  signInWithTokens: (tokens: { accessToken: string; idToken: string; refreshToken?: string }) => void;
  /**
   * Ends this login everywhere it counts: on the server (the token stops
   * working, its live connection closes), at Cognito (the refresh token is
   * revoked), and on this device (this account's local data is put away).
   * Then the page reloads so nothing the account had in memory stays on
   * screen; pass `{ stay: true }` to do that reload yourself.
   */
  signOut: (opts?: { stay?: boolean }) => Promise<void>;
  checkSession: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setAuthenticated: (val: boolean) => void;
}

type AuthSet = (partial: Partial<AuthState>) => void;
type AuthGet = () => AuthState;

let signOutInFlight: Promise<void> | null = null;

async function performSignOut(set: AuthSet, get: AuthGet, opts?: { stay?: boolean }): Promise<void> {
  const { accessToken, user } = get();
    set({ isLoading: true });
    // Low round 8 (SIG-B15): this phone stops getting this account's
    // notifications once they sign out. Best effort, never blocks sign-out.
    // Skrim Rail round 16: in the phone apps, the FCM token goes too (at most 3 s).
    if (accessToken) {
      await Promise.race([
        import('../lib/nativePush').then((m) => m.stopNativePush()).catch(() => undefined),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    }
    if (accessToken) {
      try {
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise<null>((r) => setTimeout(() => r(null), 1500)),
          ]);
          const sub = reg ? await reg.pushManager.getSubscription() : null;
          if (sub) {
            const { unsubscribeFromPush } = await import('../lib/pushNotificationsApi');
            await unsubscribeFromPush(sub.endpoint).catch(() => {});
            await sub.unsubscribe().catch(() => false);
          }
        }
      } catch {}
    }
    try {
      let deviceId: string | null = null;
      try {
        // Dynamic import: deviceDirectory imports this store.
        const { getMyDeviceId } = await import('../lib/e2e/deviceDirectory');
        deviceId = await getMyDeviceId();
      } catch {}
      await endServerSession(accessToken, deviceId);
    } catch (err) {
      console.error('Error ending the server session:', err);
    }
    try {
      await cognitoSignOut();
    } catch (err) {
      console.error('Error during Cognito signOut:', err);
    } finally {
      set({
        user: null,
        idToken: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
      // `skrimchat_user`/`skrimchat_mock_user` are legacy, UN-namespaced
      // "current user" fallback keys read by several screens. Left in
      // place, they'd let the next account fall back to this one's
      // identity, so every sign-out clears them.
      try {
        localStorage.removeItem('skrimchat_user');
        localStorage.removeItem('skrimchat_mock_user');
        // Low round 7 (DIS-B11): recent searches go with the account.
        localStorage.removeItem('recentSearches');
        if (user?.id) localStorage.removeItem(`recentSearches:${user.id}`);
      } catch {}
      // This account's drafts, notifications, game levels and other
      // per-account keys are put away for its next sign-in, so the next
      // person on this device starts clean.
      try {
        releaseDeviceFromAccount(user?.id ?? null);
      } catch {}
      if (!opts?.stay) {
        try {
          if (typeof window !== 'undefined' && (import.meta as any).env?.MODE !== 'test') {
            window.location.replace('/');
          }
        } catch {}
      }
    }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  idToken: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  setAuthenticated: (val) => set({ isAuthenticated: val }),

  signUp: async (username, password, email, additionalAttributes) => {
    set({ isLoading: true, error: null });
    try {
      const result = await cognitoSignUp(username, password, email, additionalAttributes);
      set({ isLoading: false });
      return result;
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to sign up';
      set({ isLoading: false, error: errorMessage });
      throw err;
    }
  },

  confirmSignUp: async (username, code) => {
    set({ isLoading: true, error: null });
    try {
      const result = await cognitoConfirmSignUp(username, code);
      set({ isLoading: false });
      return result;
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to confirm sign up';
      set({ isLoading: false, error: errorMessage });
      throw err;
    }
  },

  signIn: async (username, password) => {
    set({ isLoading: true, error: null });
    try {
      const session = await cognitoSignIn(username, password);
      
      const payload = session.getIdToken().payload || {};
      const user: User = {
        username: payload['cognito:username'] || payload['sub'] || username,
        email: payload['email'] || '',
        ...payload,
        // The account's real, stable id (Cognito sub) — the same id the server
        // uses for authorUserId, follows, chat senders, etc.
        id: payload['sub'] || payload['cognito:username'] || '',
      };
      claimDeviceForAccount(user.id);

      set({
        user,
        idToken: session.getIdToken().getJwtToken(),
        accessToken: session.getAccessToken().getJwtToken(),
        refreshToken: session.getRefreshToken().getToken(),
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to sign in';
      set({ isLoading: false, error: errorMessage });
      throw err;
    }
  },

  /**
   * Applies a completed sign-in that bypassed cognitoClient.ts/SRP
   * entirely (currently: passkey sign-in via passkeyAuth.ts, which calls
   * @aws-sdk/client-cognito-identity-provider's InitiateAuth/
   * RespondToAuthChallenge directly). Sets the exact same state shape as
   * `signIn`'s success branch so every consumer of this store (chat's
   * accessToken-based WS auth, deviceRegistration.ts, etc.) behaves
   * identically regardless of which sign-in path was used.
   */
  signInWithTokens: (tokens) => {
    const payload = decodeJwtPayload(tokens.idToken);
    const user: User = {
      username: payload['cognito:username'] || payload['sub'] || '',
      email: payload['email'] || '',
      ...payload,
      // The account's real, stable id (Cognito sub) — the same id the server
      // uses for authorUserId, follows, chat senders, etc.
      id: payload['sub'] || payload['cognito:username'] || '',
    };
    claimDeviceForAccount(user.id);

    set({
      user,
      idToken: tokens.idToken,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken || null,
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
  },

  signOut: (opts) => {
    // One sign-out at a time: the server closing this login's sockets, or a
    // 401 from a request already in flight, can ask again mid-way.
    if (!signOutInFlight) {
      signOutInFlight = performSignOut(set, get, opts).finally(() => {
        signOutInFlight = null;
      });
    }
    return signOutInFlight;
  },

  checkSession: async () => {
    set({ isLoading: true });
    try {
      const session = await getCurrentSession();
      if (session && session.isValid()) {
        const payload = session.getIdToken().payload || {};
        const username = payload['cognito:username'] || payload['sub'] || '';
        const user: User = {
          username,
          email: payload['email'] || '',
          ...payload,
          // The account's real, stable id (Cognito sub) — the same id the server
          // uses for authorUserId, follows, chat senders, etc.
          id: payload['sub'] || payload['cognito:username'] || '',
        };
        claimDeviceForAccount(user.id);

        set({
          user,
          idToken: session.getIdToken().getJwtToken(),
          accessToken: session.getAccessToken().getJwtToken(),
          refreshToken: session.getRefreshToken().getToken(),
          isAuthenticated: true,
          isLoading: false,
        });
      } else {
        set({
          user: null,
          idToken: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    } catch (err) {
      console.error('Error checking current session:', err);
      set({
        user: null,
        idToken: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  refreshSession: async () => {
    const { refreshToken, user } = get();
    if (!refreshToken || !user) {
      throw new Error('No active session or refresh token found');
    }

    set({ isLoading: true });
    try {
      const session = await cognitoRefreshSession(refreshToken, user.username);
      const payload = session.getIdToken().payload || {};
      const updatedUser: User = {
        username: user.username,
        email: payload['email'] || user.email,
        ...payload,
        // The account's real, stable id (Cognito sub) — the same id the server
        // uses for authorUserId, follows, chat senders, etc.
        id: payload['sub'] || user.id,
      };

      set({
        user: updatedUser,
        idToken: session.getIdToken().getJwtToken(),
        accessToken: session.getAccessToken().getJwtToken(),
        refreshToken: session.getRefreshToken().getToken(),
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      const errorMessage = err.message || 'Failed to refresh session';
      set({ isLoading: false, error: errorMessage });
      throw err;
    }
  },
}));
