/**
 * src/lib/calendarApi.ts
 *
 * Real Social Calendar backend (skrimchat-signaling's `calendar_events`
 * table — src/calendarRegistry.ts / src/services/calendarService.ts,
 * confirmed by reading both directly). Mirrors userProfileApi.ts's/
 * conversationsApi.ts's exact conventions: `getSignalingHttpUrl()` for the
 * base URL, an access-token `Authorization: Bearer` header (requireJwtAuth
 * on every route), a typed error class, no localStorage fallback — replaces
 * SocialCalendarScreen.tsx's 100% localStorage persistence.
 *
 * `GET /calendar-events` wraps in `{success, events}`; `POST
 * /calendar-events` / `PATCH /calendar-events/:id` wrap in `{success,
 * event}`; `DELETE /calendar-events/:id` wraps in `{success}` — every
 * shape here taken verbatim from calendarRegistry.ts's actual route
 * handlers.
 *
 * Mute is NOT a separate route — calendarRegistry.ts's own module doc
 * comment explains why: `reminderMuted` is just another optional field on
 * the same PATCH /calendar-events/:id body a dedicated mute route would be
 * a strictly narrower version of. muteCalendarEvent() below is a thin
 * convenience wrapper around updateCalendarEvent(), not a distinct
 * endpoint call.
 */

import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

function authHeaders(): Record<string, string> {
  const accessToken = useAuthStore.getState().accessToken;
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

export class CalendarApiError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "network" | "rate_limited" | "unknown";
  constructor(message: string, code: CalendarApiError["code"]) {
    super(message);
    this.code = code;
  }
}

function requireBaseUrl(): string {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new CalendarApiError("Social Calendar isn't configured on this device yet (no signaling server URL).", "network");
  }
  return baseUrl;
}

async function parseJson(res: Response): Promise<any> {
  return res.json().catch(() => ({}));
}

function codeForStatus(status: number): CalendarApiError["code"] {
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 400) return "invalid";
  if (status === 429) return "rate_limited";
  return "unknown";
}

export type CalendarEventType = "birthday" | "anniversary" | "custom";

export interface CalendarEventRow {
  id: string;
  ownerUserId: string;
  eventType: CalendarEventType;
  personName: string;
  linkedUserId: string | null;
  eventMonth: number;
  eventDay: number;
  note: string | null;
  remindDaysBefore: number;
  /** Improvements round 10 (CAL-I05): extra "days before" reminders. */
  remindOffsets?: number[];
  /** "HH:MM" in timeZone; null = the usual morning time. */
  remindTime?: string | null;
  timeZone?: string | null;
  reminderMuted: boolean;
  pushEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  /** Server-computed — see calendarService.ts's computeDaysUntilNext. 0 === today, wraps to next year once this year's date has passed. */
  daysUntilNext: number;
  isToday: boolean;
  /** The linked SkrimChat account's real name/photo, from the server. */
  linkedProfile?: { userId: string; displayName: string | null; username: string | null; avatarUrl: string | null } | null;
}

/**
 * Medium round 6 (CAL-B01): the server counts days on its own clock, which
 * can be a day off from the person's phone near midnight. Recount "days
 * until" and "today" from the device's own local date. Feb 29 falls on
 * Feb 28 in years without it, same as the server.
 */
export function daysUntilLocal(eventMonth: number, eventDay: number, now: Date = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dateFor = (year: number) => {
    const lastDay = new Date(year, eventMonth, 0).getDate();
    return new Date(year, eventMonth - 1, Math.min(eventDay, lastDay));
  };
  const thisYear = dateFor(today.getFullYear());
  const next = thisYear.getTime() >= today.getTime() ? thisYear : dateFor(today.getFullYear() + 1);
  // Round so a daylight-saving change doesn't knock the count off by one.
  return Math.round((next.getTime() - today.getTime()) / 86_400_000);
}

export function withLocalDays<T extends { eventMonth: number; eventDay: number }>(row: T): T & { daysUntilNext: number; isToday: boolean } {
  const daysUntilNext = daysUntilLocal(row.eventMonth, row.eventDay);
  return { ...row, daysUntilNext, isToday: daysUntilNext === 0 };
}

/** GET /calendar-events — every one of the caller's own events, soonest-occurring first. No pagination, no server-side filter param — see calendarService.ts's listEvents doc comment for why (matches this repo's own "return everything, let the client group" convention). */
export async function listCalendarEvents(): Promise<CalendarEventRow[]> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/calendar-events`, {
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CalendarApiError(data?.error || `GET /calendar-events failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return Array.isArray(data.events) ? data.events.map((e: CalendarEventRow) => withLocalDays(e)) : [];
}

export interface CreateCalendarEventInput {
  eventType: CalendarEventType;
  personName: string;
  /** Real signalingUserId of a platform account this reminder is linked to, if one was selected — no FK/existence check server-side, see calendarSchemas.ts's linkedUserIdSchema doc comment. Omit entirely for a reminder about someone not on the platform. */
  linkedUserId?: string | null;
  eventMonth: number;
  eventDay: number;
  note?: string;
  remindDaysBefore?: number;
  remindOffsets?: number[];
  remindTime?: string | null;
  timeZone?: string | null;
  pushEnabled?: boolean;
}

/** POST /calendar-events — creates an event owned by the caller. */
export async function createCalendarEvent(input: CreateCalendarEventInput): Promise<CalendarEventRow> {
  const baseUrl = requireBaseUrl();
  const body: Record<string, unknown> = {
    eventType: input.eventType,
    personName: input.personName,
    eventMonth: input.eventMonth,
    eventDay: input.eventDay,
  };
  if (input.linkedUserId) body.linkedUserId = input.linkedUserId;
  if (input.note) body.note = input.note;
  if (input.remindDaysBefore !== undefined) body.remindDaysBefore = input.remindDaysBefore;
  if (input.pushEnabled !== undefined) body.pushEnabled = input.pushEnabled;
  if (input.remindOffsets?.length) body.remindOffsets = input.remindOffsets;
  if (input.remindTime) body.remindTime = input.remindTime;
  if (input.timeZone) body.timeZone = input.timeZone;

  const res = await fetch(`${baseUrl}/calendar-events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CalendarApiError(data?.error || `POST /calendar-events failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return withLocalDays(data.event as CalendarEventRow);
}

export interface UpdateCalendarEventInput {
  eventType?: CalendarEventType;
  personName?: string;
  /** null explicitly unlinks; undefined leaves the existing link untouched. */
  linkedUserId?: string | null;
  eventMonth?: number;
  eventDay?: number;
  note?: string | null;
  remindDaysBefore?: number;
  remindOffsets?: number[];
  remindTime?: string | null;
  timeZone?: string | null;
  reminderMuted?: boolean;
  pushEnabled?: boolean;
}

/** PATCH /calendar-events/:id — owner-only partial update. A mismatched or nonexistent id is reported identically as not_found (never a 403 — see calendarService.ts's own "don't leak existence via 403 vs 404" posture). */
export async function updateCalendarEvent(id: string, patch: UpdateCalendarEventInput): Promise<CalendarEventRow> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/calendar-events/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(patch),
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CalendarApiError(data?.error || `PATCH /calendar-events/${id} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
  return withLocalDays(data.event as CalendarEventRow);
}

/** DELETE /calendar-events/:id — owner-only delete. Idempotent-shaped (a repeat delete of an already-gone id is a 404, not a crash) is left to the caller to interpret via CalendarApiError's "not_found" code. */
export async function deleteCalendarEvent(id: string): Promise<void> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}/calendar-events/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) {
    throw new CalendarApiError(data?.error || `DELETE /calendar-events/${id} failed: HTTP ${res.status}`, codeForStatus(res.status));
  }
}

/** Convenience wrapper — reminderMuted lives on the same PATCH body as every other field, see this module's own doc comment for why there's no dedicated mute route. */
export async function muteCalendarEvent(id: string, muted: boolean): Promise<CalendarEventRow> {
  return updateCalendarEvent(id, { reminderMuted: muted });
}

// -----------------------------------------------------------------------------
// Improvements round 10 (CAL-I07): "Show my birthday" and birthdays of people
// you chat with who turned it on (day and month only).
// -----------------------------------------------------------------------------

export interface BirthdaySharing { showBirthday: boolean; hasDateOfBirth: boolean }
export interface BirthdaySuggestion { userId: string; displayName: string | null; username: string | null; avatarUrl: string | null; month: number; day: number }

async function calendarJson(path: string, init?: RequestInit): Promise<any> {
  const baseUrl = requireBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers: { "Content-Type": "application/json", ...authHeaders(), ...(init?.headers || {}) } });
  const data = await parseJson(res);
  if (!res.ok || !data?.success) throw new CalendarApiError(data?.error || `${path} failed: HTTP ${res.status}`, codeForStatus(res.status));
  return data;
}

export async function getBirthdaySharing(): Promise<BirthdaySharing> {
  const d = await calendarJson("/calendar/birthday-sharing");
  return { showBirthday: !!d.showBirthday, hasDateOfBirth: !!d.hasDateOfBirth };
}

export async function setBirthdaySharing(showBirthday: boolean): Promise<BirthdaySharing> {
  const d = await calendarJson("/calendar/birthday-sharing", { method: "PUT", body: JSON.stringify({ showBirthday }) });
  return { showBirthday: !!d.showBirthday, hasDateOfBirth: !!d.hasDateOfBirth };
}

export async function listBirthdaySuggestions(): Promise<BirthdaySuggestion[]> {
  const d = await calendarJson("/calendar/birthday-suggestions");
  return Array.isArray(d.people) ? d.people : [];
}
