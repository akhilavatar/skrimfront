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

export interface ParticipantDisplay {
  name: string;
  avatar: string;
}

export function resolveParticipantDisplay(userId: string): ParticipantDisplay {
  const fromChats = getChatById(userId);
  if (fromChats.displayName !== "Chat") {
    return { name: fromChats.displayName, avatar: fromChats.avatar };
  }

  const fromUsers = mockUsers.find((u) => u.id === userId || u.username === userId);
  if (fromUsers) {
    return { name: fromUsers.displayName, avatar: fromUsers.avatar };
  }

  return {
    name: `Guest ${userId.slice(0, 6)}`,
    avatar: DEFAULT_AVATAR,
  };
}
