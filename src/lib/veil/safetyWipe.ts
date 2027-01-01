// Connect & Veil round 5: Veil safety wipe on this phone.
//
// The server clears Veil when it isn't opened in time (or on "Clear all Veil
// data") and tells every phone when that happened (GET /veil/account
// lastWipedAt, or the live "veil-wiped" push). Each phone then deletes its
// own Veil copy once: messages, PINs and local Veil settings.
import { clearAllVeilMessages } from '../veilMessageStore';
import { clearVeilPins } from '../veilLock';

const SEEN_KEY = 'veil_wipe_seen_at';

/** Local Veil keys removed by a clear (same list "Clear all Veil data" uses). */
const LOCAL_VEIL_KEYS = ['veil_auth_temp', 'veil_settings', 'veil_settings_updated_at', 'veil_signals', 'veil_signals_history', 'veil_setup_complete', 'veil_conversation_prefs', 'veil_stealth_enabled'];

/** Deletes every Veil thing kept on this phone. */
export async function clearVeilOnThisDevice(): Promise<void> {
  await clearAllVeilMessages();
  clearVeilPins();
  try { for (const k of LOCAL_VEIL_KEYS) localStorage.removeItem(k); } catch { /* ignore */ }
  markVeilFreshOnThisDevice();
}

/** Veil was just set up (or cleared) here: an older wipe no longer applies to this phone. */
export function markVeilFreshOnThisDevice(): void {
  try { localStorage.setItem(SEEN_KEY, new Date().toISOString()); } catch { /* ignore */ }
}

/**
 * If the server wiped this Veil after this phone last caught up, clears the
 * phone's copy and returns true. A phone set up before this feature counts
 * as "never caught up", so any wipe clears it.
 */
export async function applyVeilWipeIfNeeded(lastWipedAt: string | null | undefined): Promise<boolean> {
  if (!lastWipedAt) return false;
  let seen = '';
  try { seen = localStorage.getItem(SEEN_KEY) || ''; } catch { /* ignore */ }
  if (seen && seen >= lastWipedAt) return false;
  await clearVeilOnThisDevice();
  try { localStorage.setItem(SEEN_KEY, lastWipedAt > new Date().toISOString() ? lastWipedAt : new Date().toISOString()); } catch { /* ignore */ }
  return true;
}

/** Safety-wipe choices shown in Veil settings. */
export const VEIL_WIPE_CHOICES = [
  { label: 'Off', value: null },
  { label: '3 days', value: 3 },
  { label: '7 days', value: 7 },
  { label: '14 days', value: 14 },
  { label: '30 days', value: 30 },
] as const;

export function wipeLabel(days: number | null | undefined): string {
  return days ? `${days} days` : 'OFF';
}
