import { create } from 'zustand';
import {
  signUp as cognitoSignUp,
  confirmSignUp as cognitoConfirmSignUp,
  signIn as cognitoSignIn,
  signOut as cognitoSignOut,
  getCurrentSession,
  refreshSession as cognitoRefreshSession,
} from '../lib/auth/cognitoClient';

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
  signOut: () => Promise<void>;
  checkSession: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setAuthenticated: (val: boolean) => void;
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

  signOut: async () => {
    set({ isLoading: true });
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
      // "current user" fallback keys read by several screens (VibesScreen's
      // reshare flow, PulseSheets.tsx, mockSocialGraph.ts,
      // PersonalDetailsSettingsSheet.tsx, SparkRow.tsx) whenever this
      // store's own `user` is unavailable. Left in place, they'd let a
      // freshly-logged-in Account B's session silently fall back to
      // Account A's identity until Account B happens to write its own
      // copy — so every real sign-out clears them here, not just
      // IdentityScreen's manual logout button (the only place that
      // previously did this).
      try {
        localStorage.removeItem('skrimchat_user');
        localStorage.removeItem('skrimchat_mock_user');
      } catch {}
    }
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
