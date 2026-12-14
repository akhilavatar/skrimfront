/**
 * Real group chats (server: /groups). Groups used to be saved only on the
 * creator's device, so other members never had them.
 */
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';

export type GroupRole = 'owner' | 'admin' | 'member';
export interface GroupMember { userId: string; role: GroupRole; joinedAt: string; displayName: string | null; username: string | null; avatarUrl: string | null }
export interface Group { conversationId: string; name: string; avatarUrl: string | null; createdBy: string | null; createdAt: string; memberCount: number; myRole: GroupRole; members?: GroupMember[] }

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
export async function createGroup(input: { name: string; memberIds: string[]; avatarUrl?: string }) {
  const g = (await call<{ group: Group }>('POST', '/groups', input)).group; changed(); return g;
}
export async function updateGroup(id: string, patch: { name?: string; avatarUrl?: string | null }) {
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
