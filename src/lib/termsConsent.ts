/**
 * Medium round 11 (TRM-B07): which version of the Terms each ACCOUNT
 * accepted is recorded on the server (a consent record with the time).
 *
 *  - Before signing in, accepting is remembered on this phone for the
 *    current version only, plus a note for this visit so the account that
 *    signs in next is recorded without being asked twice.
 *  - After signing in, the server is asked. If this account hasn't accepted
 *    the current version, the Terms open again and can't be skipped.
 */
import { TERMS_VERSION } from "./services/TermsAgreementService";
import { acceptTermsOnServer, fetchAccountSettings } from "./accountSettingsApi";
import { useAuthStore } from "../store/authStore";

export const TERMS_LOCAL_KEY = "skrimchat_accepted_terms_v1";
const PENDING_KEY = "skrimchat_terms_pending";
export const REQUIRE_TERMS_EVENT = "skrimchat_require_terms";

/** True only if this phone accepted the CURRENT version (a stray or old value doesn't count). */
export function locallyAcceptedCurrentTerms(): boolean {
  try {
    const raw = localStorage.getItem(TERMS_LOCAL_KEY);
    if (!raw) return false;
    const v = JSON.parse(raw);
    return v && v.accepted === true && v.version === TERMS_VERSION;
  } catch {
    return false;
  }
}

/** Called when the person presses Accept. Records it for the signed-in account, or for whoever signs in next in this visit. */
export async function recordTermsAccepted(): Promise<void> {
  try { sessionStorage.setItem(PENDING_KEY, TERMS_VERSION); } catch { /* ignore */ }
  if (!useAuthStore.getState().accessToken) return;
  await acceptTermsOnServer(TERMS_VERSION);
  try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
}

/** After sign-in: make sure this account has accepted the current Terms. */
export async function checkTermsForAccount(): Promise<void> {
  const settings = await fetchAccountSettings();
  if (settings.termsAcceptedVersion === TERMS_VERSION) return;
  let pending: string | null = null;
  try { pending = sessionStorage.getItem(PENDING_KEY); } catch { /* ignore */ }
  if (pending === TERMS_VERSION) {
    await acceptTermsOnServer(TERMS_VERSION);
    try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
    return;
  }
  window.dispatchEvent(new Event(REQUIRE_TERMS_EVENT));
}
