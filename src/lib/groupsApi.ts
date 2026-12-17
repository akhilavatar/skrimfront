/**
 * Real group chats (server: /groups). Groups used to be saved only on the
 * creator's device, so other members never had them.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export type GroupRole = 'owner' | 'admin' | 'member';
export interface GroupMember { userId: string; role: GroupRole; joinedAt: string; displayName: string | null; username: string | null; avatarUrl: string | null }
export type GroupVisibility = 'private' | 'public';
/** Who wasn't added and why (unknown account, blocked with someone in the group, already in it). */
export interface SkippedMember { userId: string; reason: 'not_found' | 'blocked' | 'already_member' }
export interface Group {
  conversationId: string; name: string; avatarUrl: string | null;
  description?: string | null; rules?: string | null; visibility?: GroupVisibility;
  createdBy: string | null; createdByName?: string | null; createdAt: string; memberCount: number; myRole: GroupRole; members?: GroupMember[];
  skipped?: SkippedMember[];
  /** CON-I28: the one announcement pinned at the top of the chat (message id only; text stays encrypted). */
  pinnedAnnouncement?: PinnedAnnouncement | null;
  /** CON-I34: only owners and admins can send messages. */
  onlyAdminsSend?: boolean;
  /** CON-I34: seconds a member waits between messages (0 = off). */
  slowModeSeconds?: number;
}
export interface PinnedAnnouncement { messageId: string; pinnedBy: string | null; pinnedByName: string | null; pinnedAt: string }
/** Live event other members get when an admin pins or unpins an announcement. */
export const GROUP_ANNOUNCEMENT_PINNED_TYPE = 'group-announcement-pinned';
export interface GroupDetails { description?: string | null; rules?: string | null; visibility?: GroupVisibility; onlyAdminsSend?: boolean; slowModeSeconds?: number }
/** CON-I34: the slow-mode choices the server accepts, in seconds. */
export const SLOW_MODE_CHOICES = [0, 10, 30, 60, 300, 900, 3600] as const;
export function slowModeLabel(seconds: number): string {
  if (!seconds) return 'Off';
  if (seconds < 60) return `${seconds} seconds`;
  if (seconds < 3600) return `${seconds / 60} minute${seconds === 60 ? '' : 's'}`;
  return '1 hour';
}

/** "Added 3 · 1 couldn't be added (blocked)" style summary for toasts. */
export function skippedSummary(skipped?: SkippedMember[]): string {
  const real = (skipped || []).filter(s => s.reason !== 'already_member');
  if (!real.length) return '';
  const blocked = real.filter(s => s.reason === 'blocked').length;
  const missing = real.length - blocked;
  const parts = [blocked ? `${blocked} blocked` : '', missing ? `${missing} not found` : ''].filter(Boolean).join(', ');
  return `${real.length} couldn't be added (${parts})`;
}

export class GroupsApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export const GROUPS_CHANGED_EVENT = 'skrimchat_groups_changed';
const changed = () => { try { window.dispatchEvent(new Event(GROUPS_CHANGED_EVENT)); } catch { /* ignore */ } };

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const base = getSignalingHttpUrl();
  if (!base) throw new GroupsApiError('Not connected to the server.', 0);
  const t = useAuthStore.getState().accessToken;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) throw new GroupsApiError(data?.error || `Request failed (HTTP ${res.status})`, res.status);
  return data as T;
}

/** Real group ids look like "gconv-…". */
export const isRealGroupId = (id?: string | null) => !!id && id.startsWith('gconv-');

export const listMyGroups = async () => (await call<{ groups: Group[] }>('GET', '/groups')).groups;
export const getGroup = async (id: string) => (await call<{ group: Group }>('GET', `/groups/${encodeURIComponent(id)}`)).group;
export async function createGroup(input: { name: string; memberIds: string[]; avatarUrl?: string } & GroupDetails) {
  const g = (await call<{ group: Group }>('POST', '/groups', input)).group; changed(); return g;
}
export async function updateGroup(id: string, patch: { name?: string; avatarUrl?: string | null } & GroupDetails) {
  const g = (await call<{ group: Group }>('PATCH', `/groups/${encodeURIComponent(id)}`, patch)).group; changed(); return g;
}
export async function addGroupMembers(id: string, userIds: string[]) {
  const g = (await call<{ group: Group }>('POST', `/groups/${encodeURIComponent(id)}/members`, { userIds })).group; changed(); return g;
}
export async function removeGroupMember(id: string, userId: string) {
  const g = (await call<{ group: Group }>('DELETE', `/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`)).group; changed(); return g;
}
export async function setGroupRole(id: string, userId: string, role: 'admin' | 'member') {
  const g = (await call<{ group: Group }>('PATCH', `/groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, { role })).group; changed(); return g;
}
export async function leaveGroup(id: string) {
  await call('POST', `/groups/${encodeURIComponent(id)}/leave`); changed();
}
/** CON-I28: owner/admins pin one announcement for the whole group (null unpins). */
export async function setPinnedAnnouncement(id: string, messageId: string | null): Promise<PinnedAnnouncement | null> {
  const r = await call<{ pinnedAnnouncement: PinnedAnnouncement | null }>('PUT', `/groups/${encodeURIComponent(id)}/pinned-announcement`, { messageId });
  changed();
  return r.pinnedAnnouncement;
}
/** Owner only: deletes the group for everyone. */
export async function deleteGroup(id: string) {
  await call('DELETE', `/groups/${encodeURIComponent(id)}`); changed();
}

/** Invite link settings. A link exists only once an admin creates one. */
export interface InviteLink { token: string | null; enabled: boolean; expiresAt: string | null; maxUses: number | null; uses: number; requireApproval?: boolean; pendingRequests?: number }
export const getInviteLink = async (id: string) => (await call<{ link: InviteLink }>('GET', `/groups/${encodeURIComponent(id)}/invite-link`)).link;
export const createInviteLink = async (id: string, reset = false) => (await call<{ link: InviteLink }>('POST', `/groups/${encodeURIComponent(id)}/invite-link`, { reset })).link;
export const updateInviteLink = async (id: string, patch: { enabled?: boolean; reset?: boolean; expiresInHours?: number | null; maxUses?: number | null; requireApproval?: boolean }) =>
  (await call<{ link: InviteLink }>('PATCH', `/groups/${encodeURIComponent(id)}/invite-link`, patch)).link;

/** Group messages Part 2 — membership notices ("Priya added Ravi"), since you joined. */
export type GroupEventKind = 'created' | 'added' | 'removed' | 'left' | 'role' | 'owner' | 'renamed' | 'photo';
export interface GroupEvent {
  id: string;
  conversationId: string;
  kind: GroupEventKind;
  actorUserId: string | null;
  actorName: string | null;
  targetUserId: string | null;
  targetName: string | null;
  detail: Record<string, unknown>;
  createdAt: string;
}
export async function listGroupEvents(id: string, afterId?: string): Promise<GroupEvent[]> {
  const q = afterId ? `?after=${encodeURIComponent(afterId)}` : '';
  return (await call<{ events: GroupEvent[] }>('GET', `/groups/${encodeURIComponent(id)}/events${q}`)).events;
}

/** Round 4 (CON-I32): people waiting for an admin to let them in through the link. */
export interface JoinRequest { userId: string; displayName: string | null; username: string | null; avatarUrl: string | null; requestedAt: string }
export const listJoinRequests = async (id: string) =>
  (await call<{ requests: JoinRequest[] }>('GET', `/groups/${encodeURIComponent(id)}/join-requests`)).requests;
export const answerJoinRequest = async (id: string, userId: string, approve: boolean) =>
  (await call<{ outcome: 'approved' | 'declined' }>('POST', `/groups/${encodeURIComponent(id)}/join-requests/${encodeURIComponent(userId)}`, { approve })).outcome;
