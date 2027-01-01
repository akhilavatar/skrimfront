// Improvements round 11 (VEL-I02, VEL-I03, VEL-I06): small helpers for Veil.
// Nothing here talks to the server; it only keeps choices on this phone.

const CHAT_TIMERS_KEY = 'skrim_veil_chat_timers';
const OPEN_INVITE_KEY = 'skrim_veil_open_invite';
const OPEN_INVITE_SEARCH_KEY = 'skrim_veil_open_invite_search';

export const VEIL_TIMER_CHOICES = ['after_read', '5m', '1h', '24h', '7d'] as const;
export type VeilTimer = typeof VEIL_TIMER_CHOICES[number];

function store(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}
function session(): Storage | null {
  try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch { return null; }
}

function readTimers(): Record<string, string> {
  try {
    const raw = store()?.getItem(CHAT_TIMERS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

/** VEL-I03: the timer this chat starts with. `undefined` means "no choice saved
 *  for this chat", so the Veil-wide default applies. `null` means "no timer". */
export function readChatTimer(peerId: string | undefined): VeilTimer | null | undefined {
  if (!peerId) return undefined;
  const all = readTimers();
  if (!(peerId in all)) return undefined;
  const v = all[peerId];
  if (v === 'off') return null;
  return (VEIL_TIMER_CHOICES as readonly string[]).includes(v) ? (v as VeilTimer) : undefined;
}

export function saveChatTimer(peerId: string | undefined, timer: string | null): void {
  if (!peerId) return;
  const all = readTimers();
  all[peerId] = timer && (VEIL_TIMER_CHOICES as readonly string[]).includes(timer) ? timer : 'off';
  try { store()?.setItem(CHAT_TIMERS_KEY, JSON.stringify(all)); } catch { /* storage full */ }
}

/** Start value for a chat: its own saved choice, then the Veil-wide default. */
export function startTimer(peerId: string | undefined, globalDefault: string | null | undefined): VeilTimer | null {
  const own = readChatTimer(peerId);
  if (own !== undefined) return own;
  return globalDefault && (VEIL_TIMER_CHOICES as readonly string[]).includes(globalDefault) ? (globalDefault as VeilTimer) : null;
}

export function timerWords(timer: string | null | undefined): string {
  switch (timer) {
    case 'after_read': return 'after read';
    case '5m': return '5 min';
    case '1h': return '1h';
    case '24h': return '24h';
    case '7d': return '7 days';
    default: return 'off';
  }
}

/** The one chip above the typing box: "Disappears: 1h · Cloak on". */
export function chatChipLabel(timer: string | null | undefined, cloakOn: boolean): string {
  return `Disappears: ${timerWords(timer)} · Cloak ${cloakOn ? 'on' : 'off'}`;
}

/** VEL-I02: "New secret chat" on the locked screen asks for the invite sheet
 *  to open right after unlock. Kept for this tab only and used once. */
export function requestOpenInviteAfterUnlock(searchFor?: string): void {
  try {
    session()?.setItem(OPEN_INVITE_KEY, '1');
    // Connect & Veil round 1: "Start a Veil chat" in a Connect chat opens the
    // invite sheet already searching for that person.
    if (searchFor) session()?.setItem(OPEN_INVITE_SEARCH_KEY, searchFor.slice(0, 64));
    else session()?.removeItem(OPEN_INVITE_SEARCH_KEY);
  } catch { /* ignore */ }
}
export function takeOpenInviteRequest(): boolean {
  try {
    const s = session();
    if (s?.getItem(OPEN_INVITE_KEY) !== '1') return false;
    s.removeItem(OPEN_INVITE_KEY);
    return true;
  } catch { return false; }
}
/** The name to search for when the invite sheet opens (used once). */
export function takeOpenInviteSearch(): string {
  try {
    const s = session();
    const v = s?.getItem(OPEN_INVITE_SEARCH_KEY) || '';
    s?.removeItem(OPEN_INVITE_SEARCH_KEY);
    return v;
  } catch { return ''; }
}

/** VEL-I02: a link the sender can share. Opening it in Veil shows the sender's
 *  name on the invite straight away, so there is no Reveal step. It carries the
 *  sender's user id only; the invite itself still has to exist on the server. */
export function veilInviteLink(origin: string, senderUserId: string): string {
  return `${origin.replace(/\/$/, '')}/veil?from=${encodeURIComponent(senderUserId)}`;
}

export function inviteFromParam(search: string): string | null {
  try {
    const v = new URLSearchParams(search).get('from');
    return v && /^[A-Za-z0-9_-]{1,80}$/.test(v) ? v : null;
  } catch { return null; }
}

/** VEL-I06: keep the contact list for a few minutes so opening the invite
 *  sheet again does not ask the server three more times. */
const CONTACTS_TTL_MS = 5 * 60 * 1000;
let contactsCache: { owner: string; at: number; items: unknown[] } | null = null;

export function getCachedContacts<T>(owner: string, now = Date.now()): T[] | null {
  if (!contactsCache || contactsCache.owner !== owner) return null;
  if (now - contactsCache.at > CONTACTS_TTL_MS) return null;
  return contactsCache.items as T[];
}
export function setCachedContacts<T>(owner: string, items: T[], now = Date.now()): void {
  contactsCache = { owner, at: now, items };
}
export function clearCachedContacts(): void { contactsCache = null; }
