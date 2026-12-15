// src/lib/callParticipantDisplay.ts
//
// Group calls (Phase 11.5) only ever carry a bare userId per participant —
// callStore.ts's `participants`/`groupRemoteStreams` are keyed by userId
// with no name/avatar attached (the server doesn't send those, and no
// group-call participant roster with profile info exists anywhere in this
// app yet). This resolves a userId to *something* displayable using the
// SAME lookup sources the rest of the app already uses for this purpose
// (getChatById's MOCK_CHATS cache, then mockUsers), falling back to a
// generic "Guest" label + generated avatar — same fallback convention
// VideoCallScreen/AudioCallScreen's own "Add User" modal already uses for
// unresolvable ids (DEFAULT_AVATAR).
import { getChatById } from "./mock/mockChatDirectory";
import { mockUsers } from "./mock/mockData";
import { DEFAULT_AVATAR } from './defaultAvatar';
import { groupNameCache } from './groupChatMembership';
import { listResolvedContacts } from './contactResolution';

export interface ParticipantDisplay {
  name: string;
  avatar: string;
}

export function resolveParticipantDisplay(userId: string): ParticipantDisplay {
  // Real names first: group members loaded for this call (the group call
  // fetches its roster before starting) and contacts added by username.
  const member = groupNameCache.get(userId);
  if (member && (member.displayName || member.username)) {
    return { name: member.displayName || member.username!, avatar: member.avatarUrl || DEFAULT_AVATAR };
  }
  const contact = listResolvedContacts().find((c) => c.signalingUserId === userId);
  if (contact) {
    return { name: contact.username, avatar: DEFAULT_AVATAR };
  }

  const fromChats = getChatById(userId);
  if (fromChats.displayName !== "Chat") {
    return { name: fromChats.displayName, avatar: fromChats.avatar };
  }

  const fromUsers = mockUsers.find((u) => u.id === userId || u.username === userId);
  if (fromUsers) {
    return { name: fromUsers.displayName, avatar: fromUsers.avatar };
  }

  return {
    // Never show a raw account id.
    name: "Group member",
    avatar: DEFAULT_AVATAR,
  };
}
