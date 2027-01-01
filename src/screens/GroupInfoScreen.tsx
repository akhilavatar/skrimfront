import { BLOCK_EXPLANATION } from '../lib/settings/round8';
import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { MessageCircle, Bell, Search, ChevronRight, UserPlus, Shield, User, MoreVertical, LogOut, Trash2, Heart, Play, Share2, X, Image, Plus, Settings, Info, Users, Megaphone, BarChart3, Flame, ChevronLeft, Pencil } from 'lucide-react';
import { CHAT_THEMES } from "../constants/themes";
import { queueGroupAction, listAnnouncements, listPolls, readChatHistory, type PendingGroupAction } from "../lib/groupChatActions";
import { isRealGroupId, getGroup as getRealGroup, setGroupRole, removeGroupMember, addGroupMembers, leaveGroup as leaveRealGroup, updateGroup as updateRealGroup, deleteGroup as deleteRealGroup, getInviteLink, createInviteLink, updateInviteLink, skippedSummary, listJoinRequests, answerJoinRequest, SLOW_MODE_CHOICES, slowModeLabel, type Group as RealGroup, type InviteLink, type GroupVisibility, type JoinRequest } from '../lib/groupsApi';
import { QRCodeSVG } from 'qrcode.react';
import { ChatMediaSheet, type Tab as MediaTab } from '../components/chat/ChatMediaSheet';
import { collectChatMedia } from '../lib/chat/chatMedia';
import { POLL_TEMPLATES } from '../lib/chat/pollTemplates';
import { openOrRequestDirectChat } from '../lib/directChat';
import { blockUser } from '../lib/privacyApi';
import { listConversations } from '../lib/conversationsApi';
import { isTrustedMediaUrl } from '../lib/mediaHosts';
import { uploadToS3 } from '../lib/services/s3Upload';
import { getChatPrefs, setChatPrefs, getPresenceMany } from '../lib/conversationsApi';
import { formatAgo } from '../lib/timeFormat';
import { getFollowers, getFollowing } from '../lib/userProfileApi';
import { useAuthStore } from '../store/authStore';
import { groupAvatar } from '../lib/groupAvatar';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { useVerifiedMembers } from '../lib/e2e/useVerifiedMembers';
import { useSnText } from '../lib/e2e/safetyText';

/** Your own name for older device-only groups (they never stored one). */
function myDisplayName(): string {
  const u: any = useAuthStore.getState().user || {};
  return u.displayName || u.name || (u.username ? `@${u.username}` : 'You');
}


/**
 * CON-B99: muting a group member only changed this screen; the server has no
 * per-member mute, so a "muted" member could keep sending. Hidden until real.
 */
const SHOW_MEMBER_MUTE = false;

/** Round 4 (CON-I38): on a wide screen the chat opens this as a side panel. */
export default function GroupInfoScreen({ embeddedId, onClose, onJumpToMessage }: { embeddedId?: string; onClose?: () => void; onJumpToMessage?: (messageId: string) => void } = {}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const groupId = embeddedId || searchParams.get('id');
  const goBack = () => { if (onClose) onClose(); else navigate(-1); };
  // CON-I31: member search once the group is bigger than 8.
  const [memberQuery, setMemberQuery] = useState('');
  // CON-I30: the Photos/Links/Files/Voice gallery.
  const [galleryTab, setGalleryTab] = useState<MediaTab | null>(null);
  // CON-I32: QR code for the invite link, and people waiting to be let in.
  const [showInviteQr, setShowInviteQr] = useState(false);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [joinBusy, setJoinBusy] = useState<string | null>(null);
  // CON-I34: send rules (owner and admins only).
  const [onlyAdminsSend, setOnlyAdminsSend] = useState(false);
  const [slowModeSeconds, setSlowModeSeconds] = useState(0);
  // CON-I37: starter ideas for a first announcement.
  const NEWS_STARTERS = ['Welcome to the group! 👋', 'Meeting moved to tomorrow, same time.', 'Reminder: please read the group rules.'];

  const [activeTab, setActiveTab] = useState<
    "info" | "members" | "polls" | "vibes" | "announcements"
  >("info");

  const isReal = isRealGroupId(groupId);
  const [group, setGroup] = useState<any>(() => {
    // 0. Real groups (server) — placeholder until the real data loads below.
    if (isReal) {
      let cached: any = null;
      try { cached = JSON.parse(localStorage.getItem('skrimchat_server_groups') || '[]').find((g: any) => g.conversationId === groupId); } catch { /* ignore */ }
      return { id: groupId, name: cached?.name || 'Group', avatar: groupAvatar(groupId, cached?.avatarUrl), description: '', createdBy: '', memberCount: cached?.memberCount || 0, members: [], isAdmin: false, adminRules: [], real: true };
    }
    // 1. Try custom groups from localStorage
    if (groupId && groupId.startsWith('group_')) {
      try {
        const storedStr = localStorage.getItem('skrimchat_custom_groups');
        if (storedStr) {
          const customGroups = JSON.parse(storedStr);
          const found = customGroups.find((g: any) => g.id === groupId);
          if (found) {
            let resolvedMembers = found.membersWithRoles;
            if (!resolvedMembers) {
              const creatorMember = {
                id: "me",
                name: `${myDisplayName()} (You)`,
                role: "Admin",
                isMe: true,
                isOnline: true
              };
              const mappedMembers = (found.members || []).map((mid: string) => {
                const contact = { name: found.memberNames?.[mid] || 'Member', online: false };
                return {
                  id: mid,
                  name: contact.name,
                  role: "Member",
                  isMe: false,
                  isOnline: contact.online
                };
              });
              resolvedMembers = [creatorMember, ...mappedMembers];
            }
            return {
              id: found.id,
              name: found.name,
              avatar: found.avatar || "💬",
              description: found.description || '"No description provided."',
              createdBy: found.createdBy || myDisplayName(),
              memberCount: resolvedMembers.length,
              members: resolvedMembers,
              isAdmin: true,
              adminRules: found.adminRules || []
            };
          }
        }
      } catch (e) {
        console.error(e);
      }
    }

    // Not a group this app knows (used to fall back to a made-up "Telugu Squad").
    return { id: groupId || '', name: 'Group not found', avatar: '💬', description: '', createdBy: '', memberCount: 0, members: [], isAdmin: false, adminRules: [], notFound: true };
  });

  const [members, setMembers] = useState(group.members);
  // Safety numbers round 4: members whose security code this phone checked (in their 1:1 chat).
  const { t: snT } = useSnText();
  const otherMemberIds: string[] = (members || []).filter((m: any) => !m.isMe && typeof m.id === 'string').map((m: any) => m.id);
  const memberCodeStates = useVerifiedMembers(isRealGroupId(group?.id || '') ? otherMemberIds : []);
  const checkedCount = otherMemberIds.filter((id) => memberCodeStates.get(id) === 'verified').length;
  const codeMark = (m: any) => {
    if (m.isMe) return null;
    const st = memberCodeStates.get(m.id);
    if (st === 'verified') return <ShieldCheck size={13} className="text-[#2EE59D] shrink-0" aria-label={snT('snVerifiedBadge')} />;
    if (st === 'changed') return <ShieldAlert size={13} className="text-[#FFB800] shrink-0" aria-label={snT('snChangedBadge')} />;
    return null;
  };
  // Round 1 (CON-I28): which announcement admins pinned at the top of the chat.
  const [pinnedAnnouncementId, setPinnedAnnouncementId] = useState<string | null>(null);

  // Real group from the server: members, roles and what you're allowed to do.
  const meId = (useAuthStore.getState().user as any)?.id || '';
  const applyRealGroup = (g: RealGroup) => {
    setPinnedAnnouncementId(g.pinnedAnnouncement?.messageId ?? null);
    setOnlyAdminsSend(!!g.onlyAdminsSend);
    setSlowModeSeconds(Number(g.slowModeSeconds) || 0);
    const mapped = (g.members || []).map(m => ({
      id: m.userId,
      name: m.userId === meId ? `${m.displayName || m.username || 'You'} (You)` : (m.displayName || (m.username ? `@${m.username}` : 'Member')),
      username: m.username,
      avatar: isTrustedMediaUrl(m.avatarUrl) ? m.avatarUrl : undefined,
      role: m.role === 'owner' ? 'Owner' : m.role === 'member' ? 'Member' : 'Admin',
      isOwner: m.role === 'owner',
      isMe: m.userId === meId,
      isOnline: false,
    }));
    const rulesText = g.rules || '';
    setGroup((prev: any) => ({
      ...prev, id: g.conversationId, name: g.name, avatar: groupAvatar(g.conversationId, g.avatarUrl), memberCount: g.memberCount, members: mapped,
      isAdmin: g.myRole !== 'member', myRole: g.myRole, createdBy: g.createdByName || (g.createdBy && g.members?.find(m => m.userId === g.createdBy)?.displayName) || '', real: true, notFound: false,
      // CON-B02: description, rules and type now come from the server.
      description: g.description || '', rulesText, adminRules: rulesText.split('\n').map(r => r.trim()).filter(Boolean), visibility: g.visibility || 'private',
    }));
    setMembers(mapped);
    // Low round 3 (CON-B90): real online status and "last active" for the members list.
    getPresenceMany(mapped.filter(m => !m.isMe).map(m => m.id)).then((statuses) => {
      const apply = (list: any[]) => list.map((m: any) => {
        const st = statuses[m.id];
        if (!st) return m;
        return { ...m, isOnline: ['online', 'busy', 'in_call', 'away'].includes(st.status), presenceHidden: st.status === 'hidden', lastActiveAt: st.lastActiveAt };
      });
      setMembers(prev => apply(prev));
      setGroup((prev: any) => (prev?.members ? { ...prev, members: apply(prev.members) } : prev));
    }).catch(() => { /* leave the status out */ });
    setRealLoaded(true);
  };
  const [realError, setRealError] = useState<string | null>(null);
  // CON-B89: only a 404/403 means "not found"; anything else (offline, server
  // down) offers Retry instead, and nothing shows until the group has loaded.
  const [realLoaded, setRealLoaded] = useState(false);
  const [realLoadFailed, setRealLoadFailed] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  useEffect(() => {
    if (!isReal || !groupId) return;
    let active = true;
    setRealLoadFailed(null);
    getRealGroup(groupId)
      .then(g => { if (active) applyRealGroup(g); })
      .catch((e: any) => {
        if (!active) return;
        if (e?.status === 403 || e?.status === 404) {
          setRealError(e.status === 403 ? "You're not in this group any more." : 'Group not found.');
          setGroup((prev: any) => ({ ...prev, notFound: true, name: 'Group not found' }));
        } else {
          setRealLoadFailed(typeof navigator !== 'undefined' && navigator.onLine === false ? "You're offline." : (e?.message || "The server didn't answer."));
        }
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, reloadTick]);
  const runReal = async (fn: () => Promise<RealGroup | void>, okMsg?: string) => {
    try {
      const g = await fn();
      if (g) applyRealGroup(g);
      const skippedNote = g ? skippedSummary(g.skipped) : '';
      if (okMsg || skippedNote) window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: [okMsg, skippedNote].filter(Boolean).join(' · ') }));
      return true;
    }
    catch (e: any) { window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "That didn't work"}` })); return false; }
  };
  // Your real people, for "Add members".
  const [realContacts, setRealContacts] = useState<{ id: string; name: string; online: boolean; avatar?: string }[]>([]);
  useEffect(() => {
    if (!meId) return;
    // CON-B91: people you chat with come first, then people you follow / who follow you.
    Promise.all([listConversations().catch(() => []), getFollowing(meId).catch(() => []), getFollowers(meId).catch(() => [])]).then(([chats, a, b]) => {
      const seen = new Map<string, { id: string; name: string; online: boolean }>();
      for (const c of chats) {
        if (c.isGroup) continue;
        for (const u of c.participants) if (u?.userId && !seen.has(u.userId)) seen.set(u.userId, { id: u.userId, name: u.displayName || (u.username ? `@${u.username}` : 'Someone'), online: false });
      }
      for (const u of [...a, ...b] as any[]) if (u?.userId && !seen.has(u.userId)) seen.set(u.userId, { id: u.userId, name: u.displayName || (u.username ? `@${u.username}` : 'Someone'), online: false });
      setRealContacts(Array.from(seen.values()));
    });
  }, [isReal, meId]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync state if groupId changes
  useEffect(() => {
    let active = true;
    const fetchGroup = async () => {
      // Real groups load from the server (effect above) — nothing to do here.
      if (isReal) { setLoading(false); return; }
      setLoading(true);
      setError(null);
      try {
        await new Promise((resolve) => setTimeout(resolve, 400));
        if (!active) return;
        
        // Unknown group: say so (this used to fall back to a made-up "Telugu Squad").
        let resolvedGroup: any = { id: groupId || '', name: 'Group not found', avatar: '💬', description: '', createdBy: '', memberCount: 0, members: [], isAdmin: false, adminRules: [], notFound: true };

        if (groupId) {
          if (groupId.startsWith('group_')) {
            try {
              const storedStr = localStorage.getItem('skrimchat_custom_groups');
              if (storedStr) {
                const customGroups = JSON.parse(storedStr);
                const found = customGroups.find((g: any) => g.id === groupId);
                if (found) {
                  let resolvedMembers = found.membersWithRoles;
                  if (!resolvedMembers) {
                    const creatorMember = {
                      id: "me",
                      name: `${myDisplayName()} (You)`,
                      role: "Admin",
                      isMe: true,
                      isOnline: true
                    };
                    const mappedMembers = (found.members || []).map((mid: string) => {
                      const contact = { name: found.memberNames?.[mid] || 'Member', online: false };
                      return {
                        id: mid,
                        name: contact.name,
                        role: "Member",
                        isMe: false,
                        isOnline: contact.online
                      };
                    });
                    resolvedMembers = [creatorMember, ...mappedMembers];
                  }
                  resolvedGroup = {
                    id: found.id,
                    name: found.name,
                    avatar: found.avatar || "💬",
                    description: found.description || '"No description provided."',
                    createdBy: found.createdBy || myDisplayName(),
                    memberCount: resolvedMembers.length,
                    members: resolvedMembers,
                    isAdmin: true,
                    adminRules: found.adminRules || []
                  };
                }
              }
            } catch (e) {
              console.error(e);
            }
          }
        }

        setGroup(resolvedGroup);
        setMembers(resolvedGroup.members);
      } catch (err: any) {
        if (active) {
          setError(err.message || "Failed to load group");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchGroup();
    return () => {
      active = false;
    };
  }, [groupId]);

  // Save changes to custom group when members change
  useEffect(() => {
    if (groupId && groupId.startsWith('group_')) {
      try {
        const storedStr = localStorage.getItem('skrimchat_custom_groups');
        if (storedStr) {
          const customGroups = JSON.parse(storedStr);
          const updatedGroups = customGroups.map((g: any) => {
            if (g.id === groupId) {
              return {
                ...g,
                membersWithRoles: members
              };
            }
            return g;
          });
          localStorage.setItem('skrimchat_custom_groups', JSON.stringify(updatedGroups));
        }
      } catch (e) {
        console.error(e);
      }
    }
    setGroup((prev: any) => ({
      ...prev,
      members: members,
      memberCount: members.length
    }));
  }, [members, groupId]);

  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [showMemberActions, setShowMemberActions] = useState(false);
  const [showConfirmAction, setShowConfirmAction] = useState<null | {
    type: string;
    member: any;
  }>(null);
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false);
  // Real invite link. CON-B103: it's only made when an admin asks for one,
  // and it can be turned off, set to expire, or limited to a number of joins.
  const [inviteLinkCode, setInviteLinkCode] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<InviteLink | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const isRealGroup = !!group?.real && String(group?.id || '').startsWith('gconv-');
  const applyInviteLink = (l: InviteLink) => {
    setInviteLink(l);
    setInviteLinkCode(l.token && l.enabled ? `${window.location.origin}/join/${l.token}` : null);
    setInviteError(null);
  };
  useEffect(() => {
    if (!isRealGroup || !group.isAdmin) return;
    let alive = true;
    getInviteLink(group.id)
      .then((l) => alive && applyInviteLink(l))
      .catch((e: any) => alive && setInviteError(e?.message || "Couldn't load the invite link."));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRealGroup, group?.isAdmin, group?.id]);
  const changeInvite = async (fn: () => Promise<InviteLink>) => {
    if (inviteBusy) return;
    setInviteBusy(true);
    try { applyInviteLink(await fn()); }
    catch (e: any) { setInviteError(e?.message || "Couldn't change the invite link."); }
    finally { setInviteBusy(false); }
  };
  useEffect(() => {
    if (!isRealGroup || !group.isAdmin || !inviteLink?.requireApproval) { setJoinRequests([]); return; }
    let alive = true;
    listJoinRequests(group.id).then((r) => alive && setJoinRequests(r)).catch(() => { /* strip stays hidden */ });
    return () => { alive = false; };
  }, [isRealGroup, group?.isAdmin, group?.id, inviteLink?.requireApproval, inviteLink?.pendingRequests]);
  const decideJoin = async (r: JoinRequest, approve: boolean) => {
    if (joinBusy) return;
    setJoinBusy(r.userId);
    try {
      await answerJoinRequest(group.id, r.userId, approve);
      setJoinRequests((list) => list.filter((x) => x.userId !== r.userId));
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: approve ? `✅ ${r.displayName || r.username || 'They'} joined` : 'Request declined' }));
      if (approve) setReloadTick((t) => t + 1);
    } catch (e: any) {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "That didn't work"}` }));
      listJoinRequests(group.id).then(setJoinRequests).catch(() => {});
    } finally { setJoinBusy(null); }
  };
  const setSendRule = async (patch: { onlyAdminsSend?: boolean; slowModeSeconds?: number }) => {
    const before = { onlyAdminsSend, slowModeSeconds };
    if (patch.onlyAdminsSend !== undefined) setOnlyAdminsSend(patch.onlyAdminsSend);
    if (patch.slowModeSeconds !== undefined) setSlowModeSeconds(patch.slowModeSeconds);
    const msg = patch.onlyAdminsSend !== undefined
      ? (patch.onlyAdminsSend ? 'Only admins can send now' : 'Everyone can send again')
      : (patch.slowModeSeconds ? `Slow mode: ${slowModeLabel(patch.slowModeSeconds)}` : 'Slow mode off');
    const ok = await runReal(() => updateRealGroup(group.id, patch), msg);
    if (!ok) { setOnlyAdminsSend(before.onlyAdminsSend); setSlowModeSeconds(before.slowModeSeconds); }
  };
  const copyInvite = async () => {
    if (!inviteLinkCode) return;
    // Low round 3 (CON-B95): only say "Copied" when it really was.
    try { await navigator.clipboard.writeText(inviteLinkCode); } catch {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: "Couldn't copy the link. Press and hold it to copy." }));
      return;
    }
    setInviteLinkCopied(true);
    setTimeout(() => setInviteLinkCopied(false), 2000);
  };
  const shareInvite = async () => {
    if (!inviteLinkCode) return;
    const text = `Join "${group.name}" on SkrimChat`;
    if (navigator.share) {
      try { await navigator.share({ title: group.name, text, url: inviteLinkCode }); return; } catch { /* cancelled */ }
    }
    await copyInvite();
  };
  const resetInvite = async () => {
    if (!window.confirm("Reset the link? The old link will stop working.")) return;
    await changeInvite(() => createInviteLink(group.id, true));
  };

  // CON-B03: the owner can delete the group for everyone (after a confirm).
  const [deletingGroup, setDeletingGroup] = useState(false);
  const handleDeleteGroup = async () => {
    if (!isReal || !groupId || deletingGroup) return;
    if (!window.confirm(`Delete "${group.name}" for everyone? All ${group.memberCount} members lose the group, and this can't be undone.`)) return;
    setDeletingGroup(true);
    try {
      await deleteRealGroup(groupId);
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: 'Group deleted' }));
      navigate('/connect', { replace: true });
    } catch (e: any) {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "Couldn't delete the group"}` }));
    } finally {
      setDeletingGroup(false);
    }
  };

  // CON-B100: the member sheet's buttons.
  const messageMember = async (m: any) => {
    setShowMemberActions(false);
    try {
      const out = await openOrRequestDirectChat(m.id);
      if (out.kind === 'conversation') { navigate(`/chat/${out.conversation.conversationId}`); return; }
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: out.kind === 'request_sent' ? "Request sent — you don't follow each other yet." : out.message }));
    } catch (e: any) {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "Couldn't open that chat"}` }));
    }
  };
  const viewMemberProfile = (m: any) => {
    setShowMemberActions(false);
    if (m.username) navigate(`/profile/${encodeURIComponent(m.username)}`);
    else window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: "This person hasn't set up a profile yet." }));
  };
  const blockMember = async (m: any) => {
    setShowMemberActions(false);
    if (!window.confirm(`Block ${m.name}? ${BLOCK_EXPLANATION}`)) return;
    try {
      await blockUser(m.id);
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `Blocked ${m.name}` }));
    } catch (e: any) {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "Couldn't block"}` }));
    }
  };

  const [showMuteSheet, setShowMuteSheet] = useState(false);
  // Your own mute for this group, saved on the server (it used to live only
  // on this screen, so it was lost on reload and didn't stop notifications).
  const [isMuted, setIsMuted] = useState(false);
  const [mutedUntil, setMutedUntil] = useState<string | null>(null);
  useEffect(() => {
    if (!isReal || !groupId) return;
    let active = true;
    getChatPrefs(groupId).then(p => { if (active) { setIsMuted(p.muted); setMutedUntil(p.mutedUntil ?? null); } }).catch(() => {});
    return () => { active = false; };
  }, [isReal, groupId]);
  const applyMute = async (muted: boolean, hours?: number) => {
    setShowMuteSheet(false);
    if (!isReal || !groupId) { setIsMuted(muted); return; }
    try {
      const p = await setChatPrefs(groupId, muted ? { muted: true, ...(hours ? { muteForHours: hours } : {}) } : { muted: false });
      setIsMuted(p.muted);
      setMutedUntil(p.mutedUntil ?? null);
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: !p.muted ? 'Group unmuted' : hours ? `Muted for ${hours === 8 ? '8 hours' : '1 week'}` : 'Muted' }));
    } catch (e: any) {
      window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "Couldn't change the mute"}` }));
    }
  };

  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const [showEditGroup, setShowEditGroup] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRules, setEditRules] = useState("");
  const [editVisibility, setEditVisibility] = useState<GroupVisibility>('private');
  const openEditGroup = () => {
    setEditName(group.name);
    setEditDescription(group.description || '');
    setEditRules(group.rulesText || '');
    setEditVisibility(group.visibility === 'public' ? 'public' : 'private');
    setEditAvatar(group.avatar);
    setEditPhotoFile(null);
    setShowEditGroup(true);
  };
  const [editAvatar, setEditAvatar] = useState("");
  // The photo picked in Edit Group Info, uploaded when you save.
  const [editPhotoFile, setEditPhotoFile] = useState<File | null>(null);
  const [savingGroupInfo, setSavingGroupInfo] = useState(false);

  const [showAddMember, setShowAddMember] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [addMemberSearch, setAddMemberSearch] = useState("");

  // ---------------------------------------------------------------------------
  // Polls & announcements — REAL (see lib/groupChatActions.ts). They live in
  // the chat itself: an announcement is an encrypted group message only
  // admins/owner can post; a poll is the chat's real server poll. This tab
  // lists what this device has in the chat history, and new ones are handed
  // to the chat screen, which sends them once it's connected.
  // ---------------------------------------------------------------------------
  const isRealGroupChat = isRealGroupId(groupId || '');
  const [historyTick, setHistoryTick] = useState(0);
  useEffect(() => {
    const refresh = () => setHistoryTick(t => t + 1);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh); };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const polls = React.useMemo(() => (groupId && isRealGroupChat ? listPolls(groupId) : []), [groupId, isRealGroupChat, historyTick, activeTab]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const announcements = React.useMemo(() => (groupId && isRealGroupChat ? listAnnouncements(groupId) : []), [groupId, isRealGroupChat, historyTick, activeTab]);

  // Real media counts and shared posts/Sparks from this device's chat history.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const chatHistory = React.useMemo(() => (groupId ? readChatHistory(groupId) : []), [groupId, historyTick, activeTab]);
  const mediaCounts = React.useMemo(() => {
    const live = chatHistory.filter((m: any) => !m.recalled && !m.viewOnce);
    const n = (t: string) => live.filter((m: any) => m.type === t).length;
    const counts = { photos: n('photo'), videos: n('video'), voice: n('voice'), files: n('file') };
    return { ...counts, total: counts.photos + counts.videos + counts.voice + counts.files };
  }, [chatHistory]);
  const galleryCounts = React.useMemo(() => {
    const c = collectChatMedia(chatHistory);
    return { media: c.media.length, links: c.links.length, docs: c.docs.length, voice: c.voice.length };
  }, [chatHistory]);
  const sharedContent = React.useMemo(() => chatHistory.filter((m: any) => (m.type === 'post_share' || m.type === 'spark_share') && !m.recalled).reverse(), [chatHistory]);

  const [newPollQuestion, setNewPollQuestion] = useState("");
  const [newPollOptions, setNewPollOptions] = useState<string[]>(["", ""]);
  const [newAnnouncementText, setNewAnnouncementText] = useState("");

  const openChatWith = (action: PendingGroupAction) => {
    if (!groupId) return;
    queueGroupAction(groupId, action);
    navigate(`/chat/${groupId}`);
  };

  const handleCreatePoll = () => {
    const question = newPollQuestion.trim();
    const options = newPollOptions.map(o => o.trim()).filter(Boolean);
    if (!question || options.length < 2) return;
    setNewPollQuestion("");
    setNewPollOptions(["", ""]);
    openChatWith({ kind: 'poll', question, options });
  };

  const handlePostAnnouncement = () => {
    const text = newAnnouncementText.trim();
    if (!text || !group.isAdmin) return;
    setNewAnnouncementText("");
    openChatWith({ kind: 'announcement', text });
  };

  const authorOf = (m: any) => (m.sender === 'me' ? 'You' : (m.senderName || 'Group admin'));
  const whenOf = (m: any) => (m.createdAt ? new Date(m.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : m.time || '');

  // Tab Content Renders
  const renderInfoTab = () => (
    <div className="flex flex-col">
      {/* Group Rules & Guidelines */}
      {group.adminRules && group.adminRules.length > 0 && (
        <div className="bg-skrim-surface border-y border-white/5 py-4 px-4 mb-4">
          <div className="flex justify-between items-center mb-3">
            <span className="text-white/60 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              🛡️ Group Rules & Guidelines
            </span>
          </div>
          <div className="space-y-3 bg-black/40 border border-white/5 rounded-xl p-3">
            {group.adminRules.map((rule: string, idx: number) => (
              <div key={idx} className="flex gap-2.5 text-xs text-white/90 leading-relaxed items-start border-b border-white/[0.03] pb-2 last:border-0 last:pb-0">
                <span className="font-bold text-neon-blue shrink-0 mt-[1px]">
                  {idx + 1}.
                </span>
                <span className="text-white/80">
                  {rule}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Media & Files */}
      <div className="bg-skrim-surface border-y border-white/5 py-4 px-4 mb-4">
        <div className="flex justify-between items-center mb-3">
          <span className="text-white/60 text-xs font-bold uppercase tracking-wider">
            Media & Files
          </span>
          <button onClick={() => groupId && navigate(`/chat/${groupId}`)} className="hit-44 min-h-[32px] px-2 -mr-2 text-neon-blue text-sm font-medium flex items-center">
            Open chat <ChevronRight size={14} className="ml-1" />
          </button>
        </div>
        {/* CON-I30: tap a tile to open the gallery on that tab. */}
        <div className="grid grid-cols-4 gap-2" data-testid="group-media-tabs">
          {([
            ['🖼️', 'Photos', galleryCounts.media, '#7c3aed', 'media'],
            ['🔗', 'Links', galleryCounts.links, '#0e7490', 'links'],
            ['📄', 'Files', galleryCounts.docs, '#334155', 'docs'],
            ['🎙️', 'Voice', galleryCounts.voice, '#be185d', 'voice'],
          ] as const).map(([icon, label, n, color, tab]) => (
            <button key={label} type="button" onClick={() => setGalleryTab(tab)} className="min-h-16 rounded-xl flex flex-col items-center justify-center py-2" style={{ background: `${color}40`, boxShadow: `inset 0 0 0 1px ${color}` }}>
              <span className="text-xl leading-none">{icon}</span>
              <span className="text-white text-[10px] font-bold mt-1">{n} {label}</span>
            </button>
          ))}
        </div>
        {mediaCounts.total === 0 && galleryCounts.links === 0 && (
          <p className="text-white/40 text-xs mt-2">Nothing shared yet. Photos, links, files and voice notes sent in this chat show up here.</p>
        )}
      </div>

      {/* Members Preview */}
      <div className="bg-skrim-surface border-y border-white/5 py-4 px-4 mb-4">
        <div className="flex justify-between items-center mb-3">
          <span className="text-white/60 text-xs font-bold uppercase tracking-wider">
            Members ({members.length})
            {checkedCount > 0 && (
              <span className="ml-2 normal-case tracking-normal font-medium text-[#2EE59D]/80" data-testid="group-codes-checked">
                · {snT('snGroupVerified', { n: checkedCount, m: otherMemberIds.length })}
              </span>
            )}
          </span>
          {group.isAdmin && (
            <button
              onClick={() => {
                setSelectedContactIds([]);
                setAddMemberSearch("");
                setShowAddMember(true);
              }}
              className="text-neon-blue text-xs font-medium flex items-center gap-1 hover:opacity-85"
            >
              <UserPlus size={14} /> Add
            </button>
          )}
        </div>
        <div className="flex flex-col gap-3">
          {members.slice(0, 3).map((m) => (
            <div key={m.id} className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center text-white font-bold shrink-0 relative">
                {m.name.charAt(0)}
                {m.isOnline && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-skrim-surface rounded-full" />
                )}
              </div>
              <div className="flex flex-col flex-1">
                <span className="text-white text-sm font-medium flex items-center gap-1">
                  {m.name}{" "}
                  {codeMark(m)}
                  {(m.role === "Admin" || m.role === "Owner") && (
                    <Shield size={12} className="text-yellow-500 ml-1" />
                  )}
                </span>
                <span className="text-white/40 text-[11px]">{m.role}</span>
              </div>
            </div>
          ))}
          {members.length > 3 && (
            <button
              onClick={() => setActiveTab("members")}
              className="text-white/40 text-sm mt-1 hover:text-white transition-colors text-left pl-1"
            >
              View all {members.length} members...
            </button>
          )}
        </div>
      </div>

      {/* Invite Link */}
      {group.isAdmin && isRealGroup && (
        <div className="bg-skrim-surface border-y border-white/5 py-4 px-4 mb-4" data-testid="group-invite-link">
          <div className="flex justify-between items-center mb-3">
            <span className="text-white/60 text-xs font-bold uppercase tracking-wider">
              Invite Link
            </span>
            {inviteLink?.token && (
              <button
                onClick={() => changeInvite(() => updateInviteLink(group.id, { enabled: !inviteLink.enabled }))}
                disabled={inviteBusy}
                className="text-xs font-bold text-neon-blue disabled:opacity-50"
                data-testid="group-invite-toggle"
              >
                {inviteLink.enabled ? 'Turn off' : 'Turn on'}
              </button>
            )}
          </div>
          {!inviteLink ? (
            <p className="text-white/40 text-xs">{inviteError ? '' : 'Loading…'}</p>
          ) : !inviteLink.token ? (
            <button
              onClick={() => changeInvite(() => createInviteLink(group.id))}
              disabled={inviteBusy}
              className="w-full rounded-lg bg-white/10 py-2.5 text-sm font-bold text-white hover:bg-white/20 disabled:opacity-50"
              data-testid="group-invite-create"
            >
              Create invite link
            </button>
          ) : !inviteLink.enabled ? (
            <p className="text-white/50 text-xs">The link is off. Nobody can join with it until you turn it on.</p>
          ) : (
            <>
              <div className="w-full flex items-center justify-between bg-black rounded-lg p-3 border border-white/5">
                <span className="text-neon-blue font-mono text-xs truncate mr-2 min-w-0" data-testid="group-invite-url">
                  {inviteLinkCode ? inviteLinkCode.replace(/^https?:\/\//, '') : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button onClick={shareInvite} aria-label="Share invite link" className="hit-44 p-2 bg-white/5 rounded-md text-white/80 hover:bg-white/10 transition-colors">
                    <Share2 size={16} />
                  </button>
                  <button onClick={copyInvite} className="hit-44 px-3 py-2 bg-white/10 rounded-md text-xs font-bold text-white hover:bg-white/20 transition-colors">
                    {inviteLinkCopied ? "Copied!" : "Copy"}
                  </button>
                  <button onClick={resetInvite} className="hit-44 px-3 py-2 bg-white/5 rounded-md text-xs font-medium text-white/60 hover:bg-white/10 transition-colors">
                    Reset
                  </button>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-[11px] text-white/50">
                  Expires
                  <select
                    className="mt-1 w-full rounded-md bg-white/5 border border-white/10 px-2 py-1.5 text-xs text-white"
                    disabled={inviteBusy}
                    value=""
                    onChange={(e) => { const v = e.target.value; if (!v) return; void changeInvite(() => updateInviteLink(group.id, { expiresInHours: v === 'never' ? null : Number(v) })); }}
                    data-testid="group-invite-expiry"
                  >
                    <option value="">{inviteLink.expiresAt ? `Ends ${new Date(inviteLink.expiresAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Never'}</option>
                    <option value="never">Never</option>
                    <option value="24">In 1 day</option>
                    <option value="168">In 7 days</option>
                    <option value="720">In 30 days</option>
                  </select>
                </label>
                <label className="text-[11px] text-white/50">
                  Max joins
                  <select
                    className="mt-1 w-full rounded-md bg-white/5 border border-white/10 px-2 py-1.5 text-xs text-white"
                    disabled={inviteBusy}
                    value=""
                    onChange={(e) => { const v = e.target.value; if (!v) return; void changeInvite(() => updateInviteLink(group.id, { maxUses: v === 'none' ? null : Number(v) })); }}
                    data-testid="group-invite-max-uses"
                  >
                    <option value="">{inviteLink.maxUses ? `${inviteLink.uses} of ${inviteLink.maxUses} used` : `No limit (${inviteLink.uses} joined)`}</option>
                    <option value="none">No limit</option>
                    <option value="10">10 people</option>
                    <option value="50">50 people</option>
                    <option value="100">100 people</option>
                  </select>
                </label>
              </div>
              {/* CON-I32: approve each new member, and a QR code to show in person. */}
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs text-white/80">Approve new members<span className="block text-[11px] text-white/45">People ask to join and an admin lets them in</span></span>
                <button
                  role="switch"
                  aria-checked={!!inviteLink.requireApproval}
                  aria-label="Approve new members"
                  disabled={inviteBusy}
                  onClick={() => changeInvite(() => updateInviteLink(group.id, { requireApproval: !inviteLink.requireApproval }))}
                  className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${inviteLink.requireApproval ? 'bg-neon-purple' : 'bg-white/15'} disabled:opacity-50`}
                  data-testid="group-invite-approval"
                >
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${inviteLink.requireApproval ? 'left-[22px]' : 'left-0.5'}`} />
                </button>
              </div>
              <button onClick={() => setShowInviteQr((v) => !v)} className="mt-3 text-xs font-bold text-neon-blue min-h-11" data-testid="group-invite-qr-toggle">
                {showInviteQr ? 'Hide QR code' : 'Show QR code'}
              </button>
              {showInviteQr && inviteLinkCode && (
                <div className="mt-2 flex justify-center" data-testid="group-invite-qr">
                  <div className="bg-white p-3 rounded-xl"><QRCodeSVG value={inviteLinkCode} size={168} /></div>
                </div>
              )}
            </>
          )}
          {joinRequests.length > 0 && (
            <div className="mt-3 border-t border-white/10 pt-3" data-testid="group-join-requests">
              <p className="text-white/60 text-xs font-bold uppercase tracking-wider mb-2">Join requests ({joinRequests.length})</p>
              <div className="flex flex-col gap-2">
                {joinRequests.map((r) => (
                  <div key={r.userId} className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-neon-purple/40 to-neon-blue/30 flex items-center justify-center text-white text-sm font-bold shrink-0">{(r.displayName || r.username || '?').charAt(0)}</div>
                    <span className="flex-1 min-w-0 text-sm text-white truncate">{r.displayName || (r.username ? `@${r.username}` : 'Someone')}</span>
                    <button disabled={joinBusy === r.userId} onClick={() => decideJoin(r, true)} className="min-h-11 px-3 rounded-lg bg-neon-purple text-white text-xs font-bold disabled:opacity-50">Let in</button>
                    <button disabled={joinBusy === r.userId} onClick={() => decideJoin(r, false)} className="min-h-11 px-3 rounded-lg bg-white/10 text-white/80 text-xs font-bold disabled:opacity-50">Decline</button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {inviteError && <p className="text-red-400 text-xs mt-2">{inviteError}</p>}
          <p className="text-white/40 text-[11px] mt-2">{inviteLink?.requireApproval ? 'People with the link ask to join, and an admin lets them in.' : 'Anyone with an active link can join.'} People you remove can't rejoin with it. Reset it to stop the old one working.</p>
        </div>
      )}

      {/* CON-I34: who can send, and slow mode (owner and admins). */}
      {group.isAdmin && isRealGroup && (
        <div className="bg-skrim-surface border-y border-white/5 py-4 px-4 mb-4" data-testid="group-send-rules">
          <span className="text-white/60 text-xs font-bold uppercase tracking-wider">Who can send</span>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-sm text-white">Only admins can send<span className="block text-[11px] text-white/45">Members can still read, react and vote</span></span>
            <button
              role="switch"
              aria-checked={onlyAdminsSend}
              aria-label="Only admins can send"
              onClick={() => setSendRule({ onlyAdminsSend: !onlyAdminsSend })}
              className={`w-11 h-6 rounded-full relative transition-colors shrink-0 ${onlyAdminsSend ? 'bg-neon-purple' : 'bg-white/15'}`}
              data-testid="group-only-admins"
            >
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${onlyAdminsSend ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          </div>
          <label className="mt-3 flex items-center justify-between gap-3 text-sm text-white">
            <span>Slow mode<span className="block text-[11px] text-white/45">How long members wait between messages</span></span>
            <select
              value={slowModeSeconds}
              onChange={(e) => setSendRule({ slowModeSeconds: Number(e.target.value) })}
              className="rounded-md bg-white/5 border border-white/10 px-2 py-1.5 text-xs text-white"
              data-testid="group-slow-mode"
            >
              {SLOW_MODE_CHOICES.map((sec) => <option key={sec} value={sec}>{slowModeLabel(sec)}</option>)}
            </select>
          </label>
        </div>
      )}

      {/* Settings */}
      <div className="bg-skrim-surface border-y border-white/5 py-2 mb-8">
        {group.isAdmin && (
          <button onClick={openEditGroup} data-testid="group-settings" className="w-full flex items-center px-4 py-3 text-white hover:bg-white/5 transition-colors">
            <Settings size={18} className="w-6 mr-1 text-white/60" aria-hidden />
            <span className="text-sm font-medium">Group Settings</span>
          </button>
        )}
        <button
          onClick={() => setShowMuteSheet(true)}
          className="w-full flex justify-between items-center px-4 py-3 text-white hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center">
            <Bell size={18} className="w-6 mr-1 text-white/60" aria-hidden />
            <span className="text-sm font-medium">Signals</span>
          </div>
          {isMuted && (
            <span className="text-xs text-white/50 bg-white/10 px-2 py-0.5 rounded">
              {mutedUntil ? `Muted until ${new Date(mutedUntil).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Muted'}
            </span>
          )}
        </button>
        {/* CON-B120: the leave and delete rows sit apart from the rest. */}
        <div className="h-px bg-white/10 my-2 mx-4" />
        <button
          onClick={() => setShowExitConfirm(true)}
          className="w-full flex items-center px-4 py-3 text-red-400 hover:bg-white/5 transition-colors"
        >
          <LogOut size={18} className="w-6 mr-1" aria-hidden />
          <span className="text-sm font-medium">Exit Group</span>
        </button>
        {isRealGroup && group.myRole === 'owner' && (
          <button onClick={handleDeleteGroup} disabled={deletingGroup} data-testid="group-delete" className="w-full flex items-center px-4 py-3 text-red-500 hover:bg-white/5 transition-colors mt-2 disabled:opacity-50">
            <Trash2 size={18} className="w-6 mr-1" aria-hidden />
            <span className="text-sm font-medium">{deletingGroup ? 'Deleting…' : 'Delete Group'}</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderMembersTab = () => {
    // Low round 3 (CON-B84): the owner is listed with the admins, labelled Owner.
    const needle = memberQuery.trim().toLowerCase();
    const shown = needle ? members.filter((m: any) => `${m.name} ${m.username || ''}`.toLowerCase().includes(needle)) : members;
    const adminMembers = shown.filter((m: any) => m.role === "Admin" || m.role === "Owner");
    const regularMembers = shown.filter((m: any) => m.role !== "Admin" && m.role !== "Owner");

    const renderMemberRow = (m: any) => (
      <div
        key={m.id}
        className="flex items-center justify-between p-4 border-b border-white/5 hover:bg-white/[0.02] transition-colors group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-neon-purple/20 to-neon-blue/20 border border-white/10 flex items-center justify-center text-white font-bold text-base shrink-0 relative">
            {m.name.charAt(0)}
            {m.isOnline && (
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-black rounded-full" />
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-white font-medium flex items-center gap-1.5 text-[15px] truncate">
              {m.name}
              {codeMark(m)}
              {m.isMe && (
                <span className="text-neon-blue text-[10px] bg-neon-blue/10 px-1 py-0.5 rounded font-bold">
                  You
                </span>
              )}
              {/* Round 1 (CON-I33): everyone gets a clear role pill. */}
              <span
                data-testid="member-role-pill"
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 border ${
                  m.role === "Owner" ? "bg-amber-400/15 text-amber-300 border-amber-400/30"
                  : m.role === "Admin" ? "bg-yellow-500/10 text-yellow-500 border-yellow-500/20"
                  : "bg-white/5 text-white/55 border-white/10"
                }`}
              >
                {m.role === "Owner" ? "Owner" : m.role === "Admin" ? "Admin" : "Member"}
              </span>
              {m.isMuted && (
                <span className="bg-orange-500/10 text-orange-500 border border-orange-500/20 text-[9px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wider shrink-0">
                  Muted
                </span>
              )}
            </span>
            <span className={`text-[12px] ${m.isOnline ? "text-green-400" : "text-white/50"}`}>
              {m.isMe ? "You" : m.isOnline ? "Online now" : m.presenceHidden ? "" : m.lastActiveAt ? `Active ${formatAgo(m.lastActiveAt)}` : "Offline"}
            </span>
          </div>
        </div>
        
        {/* Actions Row (never on the owner, whose role can't change) */}
        {!m.isMe && !m.isOwner && group.isAdmin && (
          <div className="flex items-center gap-3 shrink-0">
            {/* Round 1 (CON-I33): Make admin / Dismiss / Remove all live in the one ⋮ sheet. */}
            {/* Mute/Unmute: hidden, see SHOW_MEMBER_MUTE */}
            {SHOW_MEMBER_MUTE && (
            <button aria-label="Notifications"
              onClick={() => {
                setShowConfirmAction({
                  type: m.isMuted ? "unmute" : "mute",
                  member: m,
                });
              }}
              title={m.isMuted ? "Unmute Member" : "Mute Member"}
              className={`p-2 rounded-xl border transition-all ${
                m.isMuted
                  ? "bg-orange-500/10 border-orange-500/25 text-orange-500 hover:bg-orange-500/20"
                  : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:bg-white/10 hover:border-white/25"
              }`}
            >
              <Bell size={14} className={m.isMuted ? "fill-orange-500/10" : ""} />
            </button>
            )}

            {/* Remove lives in the ⋮ sheet (it sat right next to ⋮ and was easy to tap by mistake). */}
            {/* More menu */}
            <button
              onClick={() => {
                setSelectedMember(m);
                setShowMemberActions(true);
              }}
              aria-label={`More options for ${m.name}`}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white/5 border border-white/15 text-white/80 hover:text-white hover:bg-white/10 hover:border-white/25 rounded-xl transition-all"
            >
              <MoreVertical size={18} />
            </button>
          </div>
        )}

        {!m.isMe && !group.isAdmin && (
          <button
            onClick={() => {
              setSelectedMember(m);
              setShowMemberActions(true);
            }}
            aria-label={`More options for ${m.name}`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 rounded-full"
          >
            <MoreVertical size={20} />
          </button>
        )}
      </div>
    );

    return (
      <div className="flex flex-col h-full bg-black mt-[1px]">
        {/* Top Header */}
        <div className="p-4 flex justify-between items-center border-b border-white/5">
          <h4 className="text-white/60 text-xs font-bold uppercase tracking-wider">
            SQUAD MEMBERS ({members.length})
          </h4>
          {group.isAdmin && (
            <button 
              onClick={() => {
                setSelectedContactIds([]);
                setAddMemberSearch("");
                setShowAddMember(true);
              }}
              className="text-neon-blue text-xs font-bold px-3 py-1.5 rounded-full bg-neon-blue/10 flex items-center gap-1 hover:opacity-85 active:scale-95 transition-all"
            >
              <UserPlus size={14} /> Add Friend
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+7rem)]">
          {members.length > 8 && (
            <div className="px-4 pb-3">
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3">
                <Search size={14} className="text-white/40 shrink-0" aria-hidden />
                <input
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Search members"
                  aria-label="Search members"
                  className="flex-1 bg-transparent py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
                  data-testid="member-search"
                />
              </div>
            </div>
          )}
          {memberQuery.trim() && adminMembers.length + regularMembers.length === 0 && (
            <p className="text-white/50 text-sm text-center py-6">No member matches “{memberQuery.trim()}”.</p>
          )}
          {/* Admins Section */}
          {adminMembers.length > 0 && (
            <div className="mb-6">
              <div className="px-4 py-2 bg-skrim-surface border-y border-white/5 flex justify-between items-center">
                <span className="text-yellow-500 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                  👑 Admins ({adminMembers.length})
                </span>
                <span className="text-[10px] text-white/40 font-medium">Can moderate rules & settings</span>
              </div>
              <div className="divide-y divide-white/[0.02]">
                {adminMembers.map(renderMemberRow)}
              </div>
            </div>
          )}

          {/* Members Section */}
          {regularMembers.length > 0 && (
            <div>
              <div className="px-4 py-2 bg-skrim-surface border-y border-white/5 flex justify-between items-center">
                <span className="text-white/60 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                  👤 Members ({regularMembers.length})
                </span>
                <span className="text-[10px] text-white/40 font-medium">Standard participants</span>
              </div>
              <div className="divide-y divide-white/[0.02]">
                {regularMembers.map(renderMemberRow)}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const notAvailable = (icon: string, label: string) => (
    <div className="flex flex-col items-center justify-center py-12 text-center bg-[#101018] rounded-xl border border-white/5 m-4">
      <span className="text-4xl mb-3">{icon}</span>
      <p className="text-white/60 font-bold text-sm">{label} aren't available here</p>
      <p className="text-white/40 text-xs mt-1 px-6">This is an older group saved only on this device. Create a new group to use {label.toLowerCase()}.</p>
    </div>
  );

  const renderPollsTab = () => {
    if (!isRealGroupChat) return notAvailable('📊', 'Polls');
    return (
      <div className="flex flex-col p-4 gap-4 pb-[calc(env(safe-area-inset-bottom)+7rem)]">
        <div className="bg-[#141420] border border-dashed border-neon-purple/40 rounded-xl p-4 flex flex-col gap-3 shadow-lg">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <span className="text-base">📊</span> Start a poll
          </div>
          <input
            type="text"
            value={newPollQuestion}
            onChange={(e) => setNewPollQuestion(e.target.value)}
            maxLength={300}
            placeholder="Ask the group something…"
            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-neon-purple placeholder:text-white/30"
          />
          <div className="flex flex-col gap-2">
            {newPollOptions.map((option, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={option}
                  maxLength={100}
                  onChange={(e) => { const updated = [...newPollOptions]; updated[idx] = e.target.value; setNewPollOptions(updated); }}
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-neon-blue placeholder:text-white/30"
                />
                {newPollOptions.length > 2 && (
                  <button aria-label="Remove option" onClick={() => setNewPollOptions(newPollOptions.filter((_, i) => i !== idx))} className="text-white/30 hover:text-red-400 p-1.5" title="Remove option">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
            {newPollOptions.length < 5 && (
              <button onClick={() => setNewPollOptions([...newPollOptions, ""])} className="self-start min-h-[44px] text-neon-blue text-sm font-bold px-2">+ Add option</button>
            )}
          </div>
          <div className="flex justify-between items-center">
            <span className="text-white/40 text-[11px]">Posts in the chat · everyone votes there</span>
            <button
              onClick={handleCreatePoll}
              disabled={!newPollQuestion.trim() || newPollOptions.filter(o => o.trim()).length < 2}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold text-xs shadow-lg shadow-neon-purple/25 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Start poll
            </button>
          </div>
        </div>

        {polls.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center bg-[#101018] rounded-xl border border-white/5">
            <span className="text-4xl mb-3">📊</span>
            <p className="text-white/60 font-bold text-sm">No polls yet</p>
            <p className="text-white/40 text-xs mt-1 px-6">Polls started in this chat show up here. Try one:</p>
            {/* CON-I37: starter ideas fill the form above. */}
            <div className="flex flex-wrap justify-center gap-2 mt-3 px-4" data-testid="poll-starters">
              {POLL_TEMPLATES.map((t) => (
                <button key={t.label} onClick={() => { setNewPollQuestion(t.question); setNewPollOptions(t.options.slice(0, 5)); }} className="min-h-11 px-3 rounded-full bg-white/10 border border-white/10 text-white/85 text-xs font-semibold hover:bg-white/20">
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          polls.map((m: any) => {
            const p = m.poll;
            const total = p.options.reduce((sum: number, o: any) => sum + (o.votes?.length || 0), 0);
            return (
              <div key={m.id} className="bg-[#1A1A2A] border border-white/10 rounded-xl p-4 shadow-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black tracking-widest uppercase text-neon-blue">📊 Poll · {authorOf(m)}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.ended ? 'bg-white/10 text-white/50' : 'bg-neon-blue/15 text-neon-blue'}`}>{p.ended ? 'Ended' : 'Open'}</span>
                </div>
                <div className="text-white font-bold text-[15px] mb-3">{p.question}</div>
                <div className="flex flex-col gap-2">
                  {p.options.map((o: any) => {
                    const n = o.votes?.length || 0;
                    const pct = total ? Math.round((n / total) * 100) : 0;
                    return (
                      <div key={o.id} className="relative overflow-hidden rounded-lg bg-white/5 border border-white/10 px-3 py-2">
                        <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-neon-purple/30 to-neon-blue/20" style={{ width: `${pct}%` }} />
                        <div className="relative flex justify-between text-sm text-white">
                          <span className="truncate pr-2">{o.text}</span>
                          <span className="text-white/60 font-mono text-xs">{n} · {pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between items-center mt-3 text-[11px] text-white/40">
                  <span>{total} vote{total === 1 ? '' : 's'} · {whenOf(m)}</span>
                  {!p.ended && (
                    <button onClick={() => navigate(`/chat/${groupId}`)} className="text-neon-purple font-bold">Vote in chat →</button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  };

  /** Posts, Sparks and Vibes members actually shared in this chat (from this device's chat history). */
  const renderVibesTab = () => (
    <div className="flex flex-col p-4 gap-4 pb-[calc(env(safe-area-inset-bottom)+7rem)]">
      <h3 className="text-white font-bold ml-1">🔥 Shared in this group</h3>
      {sharedContent.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center bg-[#101018] rounded-xl border border-white/5">
          <span className="text-4xl mb-3">🔥</span>
          <p className="text-white/60 font-bold text-sm">Nothing shared yet</p>
          <p className="text-white/40 text-xs mt-1 px-6">Posts, Sparks and Vibes shared in this group's chat show up here. To share one, copy its link and send it in the group chat (the Send-to list shows people only for now).</p>
          {chatHistory.length === 0 && <p className="text-white/30 text-[11px] mt-2 px-6">This list comes from the messages on this device. Open the chat to load them.</p>}
        </div>
      ) : (
        sharedContent.map((m: any) => {
          const isSpark = m.type === 'spark_share';
          const thumb = isSpark ? m.sparkThumbnail : m.postThumbnail;
          const caption = isSpark ? m.sparkCaption : m.postCaption;
          const author = (isSpark ? m.sparkUser : m.postUser)?.user || 'Someone';
          const target = isSpark ? `/spark/${m.sparkId}` : `/post/${m.postId}`;
          return (
            <button key={m.id} onClick={() => navigate(target)} className="flex gap-3 bg-skrim-surface-2 border border-white/5 rounded-xl p-3 text-left hover:bg-white/5 transition-colors">
              <div className="w-16 h-20 rounded-lg bg-gradient-to-br from-neon-purple/40 to-neon-blue/30 shrink-0 overflow-hidden flex items-center justify-center text-2xl">
                {thumb ? <img src={thumb} alt="" className="w-full h-full object-cover" /> : (isSpark ? '✨' : '🔥')}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-black tracking-widest uppercase text-neon-blue">{isSpark ? 'Spark' : 'Post'} · by {author}</span>
                <p className="text-white text-sm font-medium mt-1 line-clamp-2">{caption || 'No caption'}</p>
                <p className="text-white/40 text-[11px] mt-auto">Shared by {m.sender === 'me' ? 'you' : (m.senderName || 'a member')} · {m.time || ''}</p>
              </div>
            </button>
          );
        })
      )}
    </div>
  );

  const renderAnnouncementsTab = () => {
    if (!isRealGroupChat) return notAvailable('📢', 'Announcements');
    return (
      <div className="flex flex-col p-4 gap-4 pb-[calc(env(safe-area-inset-bottom)+7rem)]">
        {group.isAdmin && (
          <div className="bg-[#141420] border border-dashed border-neon-purple/40 rounded-xl p-4 flex flex-col gap-3 shadow-lg">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <span className="text-base">📢</span> New announcement
            </div>
            <textarea
              value={newAnnouncementText}
              onChange={(e) => setNewAnnouncementText(e.target.value)}
              maxLength={2000}
              placeholder="Something everyone in the group should see…"
              className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-neon-purple placeholder:text-white/30 resize-none min-h-[80px]"
              rows={3}
            />
            <div className="flex justify-between items-center">
              <span className="text-white/40 text-[11px]">End-to-end encrypted · posted in the chat</span>
              <button
                onClick={handlePostAnnouncement}
                disabled={!newAnnouncementText.trim()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold text-xs shadow-lg shadow-neon-purple/25 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                Post
              </button>
            </div>
          </div>
        )}

        {announcements.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center bg-[#101018] rounded-xl border border-white/5">
            <span className="text-4xl mb-3">📢</span>
            <p className="text-white/60 font-bold text-sm">No announcements yet</p>
            <p className="text-white/40 text-xs mt-1 px-6">{chatHistory.length === 0 ? "Announcements are end-to-end encrypted, so they're read from the messages on this device. Open the chat to load them." : group.isAdmin ? 'Post one above — it appears in the chat for everyone.' : "Admins haven't posted any announcements yet."}</p>
            {group.isAdmin && (
              <div className="flex flex-wrap justify-center gap-2 mt-3 px-4" data-testid="news-starters">
                {NEWS_STARTERS.map((t) => (
                  <button key={t} onClick={() => setNewAnnouncementText(t)} className="min-h-11 px-3 rounded-full bg-white/10 border border-white/10 text-white/85 text-xs font-semibold hover:bg-white/20">
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          announcements.map((m: any, i: number) => (
            <div key={m.id} className={`bg-[#1A1A2A] border-t-[3px] rounded-xl shadow-lg p-4 ${i === 0 ? 'border-neon-purple' : 'border-white/20 opacity-90'}`}>
              <div className={`text-[11px] font-black tracking-widest uppercase mb-3 ${i === 0 ? 'text-neon-purple' : 'text-white/50'}`}>📢 Announcement{i === 0 ? ' · Latest' : ''}{pinnedAnnouncementId === String(m.id) ? <span className="ml-2 text-neon-blue" data-testid="news-pinned">· Pinned</span> : null}</div>
              <div className="text-white font-bold text-[15px] whitespace-pre-wrap leading-relaxed mb-4">{m.text}</div>
              <div className="w-full h-px bg-white/10 mb-3" />
              <div className="flex justify-between text-[11px] text-white/50">
                <span className="font-bold text-white/80">👑 {authorOf(m)}</span>
                <span>{whenOf(m)}{m.editedAt ? ' · edited' : ''}</span>
              </div>
            </div>
          ))
        )}
      </div>
    );
  };


  if (isReal && realLoadFailed && !realLoaded) {
    return (
      <div className="flex flex-col w-full h-[100dvh] bg-black items-center justify-center text-center p-6" data-testid="group-load-failed">
        <span className="text-4xl mb-3">📡</span>
        <p className="text-white font-bold mb-1">Couldn't load this group</p>
        <p className="text-white/50 text-sm mb-4">{realLoadFailed}</p>
        <div className="flex gap-2">
          <button onClick={() => setReloadTick(t => t + 1)} className="px-4 py-2 bg-neon-purple text-white font-bold rounded-full text-xs">Retry</button>
          <button onClick={() => navigate(-1)} className="px-4 py-2 bg-white/10 text-white font-bold rounded-full text-xs">Back</button>
        </div>
      </div>
    );
  }

  if (isReal && !realLoaded && !group?.notFound) {
    return (
      <div className="flex flex-col w-full h-[100dvh] bg-black items-center justify-center text-center p-6" data-testid="group-loading">
        <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-blue animate-spin mb-4" />
        <p className="text-white/60 text-xs">Loading group…</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col w-full h-[100dvh] bg-black items-center justify-center text-center p-6">
        <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-blue animate-spin mb-4" />
        <p className="text-neon-blue text-xs font-mono tracking-wider">DECODING SUB-SPACE COMMS...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col w-full h-[100dvh] bg-black items-center justify-center text-center p-6">
        <p className="text-red-400 font-medium mb-3">{error}</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
      </div>
    );
  }

  if (group?.notFound) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-skrim-bg p-8 text-center text-white">
        <span className="text-4xl">👥</span>
        <h1 className="text-lg font-bold">Group not found</h1>
        <p className="max-w-xs text-sm text-white/50">{realError || "This group doesn't exist, or you're no longer a member."}</p>
        <button onClick={() => navigate('/connect')} className="mt-2 rounded-full bg-neon-purple px-5 py-2 text-sm font-bold">Back to chats</button>
      </div>
    );
  }

  return (
    <div className={`flex flex-col w-full ${embeddedId ? 'h-full bg-transparent' : 'h-[100dvh] bg-black'} relative`}>
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-[rgba(10,10,18,0.95)] backdrop-blur-md border-b border-white/5">
        <div className="flex items-center gap-3">
          <button aria-label={embeddedId ? 'Close group info' : 'Back'}
            onClick={goBack}
            className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-white font-bold text-lg">Group Info</h1>
        </div>
        {group.isAdmin && (
          <button 
            onClick={openEditGroup}
            className="min-h-[44px] px-2 -mr-2 text-neon-blue text-sm font-bold flex items-center gap-1 hover:opacity-80 active:scale-95 transition-all"
          >
            <Pencil size={14} /> Edit
          </button>
        )}
      </header>
      {galleryTab && (
        <ChatMediaSheet
          messages={chatHistory}
          withVoice
          initialTab={galleryTab}
          title="Media, links, files & voice"
          onClose={() => setGalleryTab(null)}
          onShowMessage={(id) => { setGalleryTab(null); if (onJumpToMessage) onJumpToMessage(id); else if (groupId) navigate(`/chat/${groupId}?jump=${encodeURIComponent(id)}`); }}
        />
      )}

      {/* Medium round 13 (CON-B107, CON-B117): room at the bottom so the last
          row (Delete Group) isn't under the tab bar, and a readable width on
          a wide screen. */}
      <div className={`flex-1 overflow-y-auto no-scrollbar ${embeddedId ? 'pb-10' : 'pb-[calc(var(--bottom-nav-h)+48px)]'}`}>
        <div className="content-width">
        {/* Identity Section */}
        <div className="flex flex-col items-center pt-8 pb-6 bg-[#0A0A0C]">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-orange-500 to-red-500 border border-white/10 flex items-center justify-center text-5xl mb-4 shadow-lg shadow-orange-500/20 overflow-hidden">
            {group.avatar.startsWith('http') || group.avatar.startsWith('data:image/') ? (
              <img src={group.avatar || null} alt={group.name} className="w-full h-full object-cover" />
            ) : (
              group.avatar
            )}
          </div>
          <h2 className="text-white text-xl font-bold text-center flex items-center justify-center gap-2 mb-1">
            {group.name}
          </h2>
          <div className="text-white/50 text-sm mb-2">
            Group · {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
          </div>
          <div className="text-white/40 text-xs mb-4">
            {group.createdBy ? `Created by ${group.createdBy}` : ''}
          </div>
          {group.description ? (
            <p className="text-white/90 text-sm px-8 text-center italic whitespace-pre-wrap" data-testid="group-description">
              {group.description}
            </p>
          ) : null}
          {isReal && realLoaded && (
            <span className="mt-2 text-[11px] text-white/50 bg-white/5 border border-white/10 rounded-full px-2 py-0.5" data-testid="group-visibility">
              {group.visibility === 'public' ? 'Public group' : 'Private group'}
            </span>
          )}
        </div>

        {/* Quick Actions */}
        <div className="flex justify-center gap-5 sm:gap-8 py-5 bg-[#0A0A0C] border-t border-white/5">
          <button
            onClick={() => groupId && navigate(`/chat/${groupId}`)}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
              <MessageCircle size={20} className="text-neon-blue" />
            </div>
            <span className="text-xs text-neon-blue font-medium">Message</span>
          </button>
          {/* Round 1 (CON-I35): the common group jobs, one tap each. */}
          <button
            onClick={() => groupId && navigate(`/chat/${groupId}?search=1`)}
            className="flex flex-col items-center gap-2 group"
            data-testid="group-quick-search"
          >
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
              <Search size={20} className="text-white" />
            </div>
            <span className="text-xs text-white/70 font-medium">Search</span>
          </button>
          {group.isAdmin && (
          <button
            onClick={() => { setSelectedContactIds([]); setAddMemberSearch(""); setShowAddMember(true); }}
            className="flex flex-col items-center gap-2 group"
            data-testid="group-quick-add"
          >
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
              <UserPlus size={20} className="text-white" />
            </div>
            <span className="text-xs text-white/70 font-medium">Add</span>
          </button>
          )}
          {group.isAdmin && isReal && (
          <button
            onClick={() => {
              if (inviteLinkCode) { void shareInvite(); return; }
              setActiveTab("info");
              requestAnimationFrame(() => document.querySelector('[data-testid="group-invite-link"]')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }));
            }}
            className="flex flex-col items-center gap-2 group"
            data-testid="group-quick-link"
          >
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
              <Share2 size={20} className="text-white" />
            </div>
            <span className="text-xs text-white/70 font-medium">Link</span>
          </button>
          )}
          <button
            onClick={() => setShowMuteSheet(true)}
            className="flex flex-col items-center gap-2 group"
          >
            <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
              <Bell size={20} className="text-white" />
              {isMuted && (
                <div className="absolute w-5 h-[1.5px] bg-white rotate-45" />
              )}
            </div>
            <span className="text-xs text-white/70 font-medium">Mute</span>
          </button>
        </div>

        {/* Tabs */}
        <div role="tablist" aria-label="Group sections" className="flex overflow-x-auto no-scrollbar border-y border-white/5 bg-[#0A0A0C]/95 backdrop-blur-md sticky top-0 z-10">
          {[
            // Medium round 13 (CON-B110): line icons like the rest of the app,
            // full names, and inactive tabs you can read.
            // Round 1 (CON-I29): each tab shows how many things are inside.
            { id: "info", icon: Info, label: "Info", count: null as number | null },
            { id: "members", icon: Users, label: "Members", count: members.length },
            { id: "announcements", icon: Megaphone, label: "News", count: isRealGroupChat ? announcements.length : null },
            { id: "polls", icon: BarChart3, label: "Polls", count: isRealGroupChat ? polls.length : null },
            { id: "vibes", icon: Flame, label: "Vibes", count: sharedContent.length },
          ].map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 shrink-0 min-w-[68px] min-h-[48px] py-2 text-[11px] font-semibold relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-colors ${activeTab === tab.id ? "text-white" : "text-white/60 hover:text-white/80"}`}
            >
              <tab.icon size={16} aria-hidden className={activeTab === tab.id ? "text-neon-blue" : ""} />
              <span className="whitespace-nowrap">
                {tab.label}
                {tab.count != null && tab.count > 0 && (
                  <span className="ml-1 text-white/50 tabular-nums" data-testid={`tab-count-${tab.id}`}>{tab.count > 99 ? '99+' : tab.count}</span>
                )}
              </span>
              {activeTab === tab.id && (
                <div className="absolute bottom-0 inset-x-0 mx-auto w-1/2 h-0.5 bg-neon-blue rounded-t-full shadow-[0_-2px_10px_rgba(0,240,255,0.5)]" />
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 bg-black">
          {activeTab === "info" && renderInfoTab()}
          {activeTab === "members" && renderMembersTab()}
          {activeTab === "announcements" && renderAnnouncementsTab()}
          {activeTab === "polls" && renderPollsTab()}
          {activeTab === "vibes" && renderVibesTab()}
        </div>
        </div>
      </div>

      {/* Admin Action Sheet */}
      <AnimatePresence>
        {showMemberActions && selectedMember && (
          <div className="fixed inset-0 z-[70] flex flex-col justify-end">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowMemberActions(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="sheet-panel w-full relative z-50 bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl pt-2 pb-[calc(6rem+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto flex flex-col items-center"
            >
              <div className="w-12 h-1.5 bg-white/20 rounded-full mb-6" />
              <div className="flex flex-col items-center mb-6">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-2xl mb-2 overflow-hidden">
                  {selectedMember.avatar ? <img src={selectedMember.avatar} alt="" className="w-full h-full object-cover" /> : selectedMember.name.charAt(0)}
                </div>
                <div className="text-white text-lg font-bold">
                  {selectedMember.name}
                </div>
              </div>

              <div className="w-full px-4 space-y-2">
                {!selectedMember.isMe && isReal && (
                  <>
                    <button onClick={() => messageMember(selectedMember)} data-testid="member-message" className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-white flex items-center gap-3 hover:bg-white/10 transition">
                      <MessageCircle size={18} className="text-blue-400" /> Message{" "}
                      {selectedMember.name.split(" ")[0]}
                    </button>
                    <button onClick={() => viewMemberProfile(selectedMember)} data-testid="member-profile" className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-white flex items-center gap-3 hover:bg-white/10 transition">
                      <User size={18} className="text-gray-400" /> View Profile
                    </button>
                  </>
                )}

                {group.isAdmin && !selectedMember.isMe && !selectedMember.isOwner && (
                  <>
                    <div className="h-px w-full bg-white/5 my-2" />
                    {selectedMember.role !== "Admin" ? (
                      <button
                        onClick={() => {
                          setShowMemberActions(false);
                          setShowConfirmAction({
                            type: "promote",
                            member: selectedMember,
                          });
                        }}
                        className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-white flex items-center gap-3 hover:bg-white/10 transition"
                      >
                        <Shield size={18} className="text-yellow-500" /> Make Admin
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setShowMemberActions(false);
                          setShowConfirmAction({
                            type: "demote",
                            member: selectedMember,
                          });
                        }}
                        className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-white flex items-center gap-3 hover:bg-white/10 transition"
                      >
                        <Shield size={18} className="text-red-400" /> Dismiss as Admin
                      </button>
                    )}
                    
                    {SHOW_MEMBER_MUTE && (
                    <button
                      onClick={() => {
                        setShowMemberActions(false);
                        setShowConfirmAction({
                          type: selectedMember.isMuted ? "unmute" : "mute",
                          member: selectedMember,
                        });
                      }}
                      className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-white flex items-center gap-3 hover:bg-white/10 transition"
                    >
                      <Bell size={18} className={selectedMember.isMuted ? "text-green-400" : "text-orange-400"} />
                      {selectedMember.isMuted ? "Unmute in Group" : "Mute in Group"}
                    </button>
                    )}
                    
                    <button
                      onClick={() => {
                        setShowMemberActions(false);
                        setShowConfirmAction({
                          type: "remove",
                          member: selectedMember,
                        });
                      }}
                      className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-red-500 flex items-center gap-3 hover:bg-red-500/10 transition border border-transparent hover:border-red-500/30"
                    >
                      <LogOut size={18} /> Remove from Group
                    </button>
                  </>
                )}

                {!selectedMember.isMe && isReal && (
                  <button onClick={() => blockMember(selectedMember)} data-testid="member-block" className="w-full bg-white/5 rounded-xl px-4 py-3.5 text-red-500 flex items-center gap-3 hover:bg-red-500/10 transition border border-transparent hover:border-red-500/30">
                    <Shield size={18} /> Block
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Action Modal */}
      <AnimatePresence>
        {showConfirmAction && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowConfirmAction(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-50 bg-skrim-surface-2 border border-white/10 w-full max-w-[320px] rounded-2xl p-6 flex flex-col items-center text-center shadow-2xl"
            >
              {showConfirmAction.type === "promote" && (
                <>
                  <div className="w-12 h-12 rounded-full bg-yellow-500/20 text-yellow-500 flex items-center justify-center mb-4">
                    <Shield size={24} />
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">
                    Make {showConfirmAction.member.name} an admin?
                  </h3>
                  <p className="text-white/60 text-sm mb-6">
                    Admins can manage members and settings.
                  </p>
                  <div className="flex w-full gap-3">
                    <button
                      onClick={() => setShowConfirmAction(null)}
                      className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (isReal) { const id = showConfirmAction.member.id; setShowConfirmAction(null); void runReal(() => setGroupRole(groupId!, id, 'admin'), 'Made admin'); return; }
                        setMembers((prev) =>
                          prev.map((m) =>
                            m.id === showConfirmAction.member.id
                              ? { ...m, role: "Admin" }
                              : m,
                          ),
                        );
                        setShowConfirmAction(null);
                      }}
                      className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3 rounded-xl transition"
                    >
                      Make Admin
                    </button>
                  </div>
                </>
              )}

              {showConfirmAction.type === "demote" && (
                <>
                  <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center mb-4">
                    <Shield size={24} />
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">
                    Dismiss {showConfirmAction.member.name} as admin?
                  </h3>
                  <p className="text-white/60 text-sm mb-6">
                    They will lose admin privileges and become a regular member.
                  </p>
                  <div className="flex w-full gap-3">
                    <button
                      onClick={() => setShowConfirmAction(null)}
                      className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (isReal) { const id = showConfirmAction.member.id; setShowConfirmAction(null); void runReal(() => setGroupRole(groupId!, id, 'member'), 'Dismissed as admin'); return; }
                        setMembers((prev) =>
                          prev.map((m) =>
                            m.id === showConfirmAction.member.id
                              ? { ...m, role: "Member" }
                              : m,
                          ),
                        );
                        setShowConfirmAction(null);
                      }}
                      className="flex-1 bg-red-500 hover:bg-red-400 text-white font-bold py-3 rounded-xl transition"
                    >
                      Dismiss
                    </button>
                  </div>
                </>
              )}

              {showConfirmAction.type === "mute" && (
                <>
                  <div className="w-12 h-12 rounded-full bg-orange-500/20 text-orange-500 flex items-center justify-center mb-4">
                    <Bell size={24} />
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">
                    Mute {showConfirmAction.member.name}?
                  </h3>
                  <p className="text-white/60 text-sm mb-6">
                    They will be muted from sending messages in the group chat.
                  </p>
                  <div className="flex w-full gap-3">
                    <button
                      onClick={() => setShowConfirmAction(null)}
                      className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        setMembers((prev) =>
                          prev.map((m) =>
                            m.id === showConfirmAction.member.id
                              ? { ...m, isMuted: true }
                              : m,
                          ),
                        );
                        setShowConfirmAction(null);
                      }}
                      className="flex-1 bg-orange-500 hover:bg-orange-400 text-black font-bold py-3 rounded-xl transition"
                    >
                      Mute
                    </button>
                  </div>
                </>
              )}

              {showConfirmAction.type === "unmute" && (
                <>
                  <div className="w-12 h-12 rounded-full bg-green-500/20 text-green-500 flex items-center justify-center mb-4">
                    <Bell size={24} />
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">
                    Unmute {showConfirmAction.member.name}?
                  </h3>
                  <p className="text-white/60 text-sm mb-6">
                    They will be allowed to send messages in the group chat again.
                  </p>
                  <div className="flex w-full gap-3">
                    <button
                      onClick={() => setShowConfirmAction(null)}
                      className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        setMembers((prev) =>
                          prev.map((m) =>
                            m.id === showConfirmAction.member.id
                              ? { ...m, isMuted: false }
                              : m,
                          ),
                        );
                        setShowConfirmAction(null);
                      }}
                      className="flex-1 bg-green-500 hover:bg-green-400 text-black font-bold py-3 rounded-xl transition"
                    >
                      Unmute
                    </button>
                  </div>
                </>
              )}

              {showConfirmAction.type === "remove" && (
                <>
                  <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center mb-4">
                    <LogOut size={24} />
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">
                    Remove {showConfirmAction.member.name} from{" "}
                    {group.name}?
                  </h3>
                  <p className="text-white/60 text-sm mb-6">
                    They will be removed from this squad completely.
                  </p>
                  <div className="flex w-full gap-3">
                    <button
                      onClick={() => setShowConfirmAction(null)}
                      className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (isReal) { const id = showConfirmAction.member.id; setShowConfirmAction(null); void runReal(() => removeGroupMember(groupId!, id), 'Removed from the group'); return; }
                        setMembers((prev) =>
                          prev.filter(
                            (m) => m.id !== showConfirmAction.member.id,
                          ),
                        );
                        setShowConfirmAction(null);
                      }}
                      className="flex-1 bg-red-500 hover:bg-red-400 text-white font-bold py-3 rounded-xl transition"
                    >
                      Remove
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Exit Confirm Modal */}
      <AnimatePresence>
        {showExitConfirm && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowExitConfirm(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-50 bg-skrim-surface-2 border border-white/10 w-full max-w-[320px] rounded-2xl p-6 flex flex-col items-center text-center shadow-2xl"
            >
              <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center mb-4">
                <LogOut size={24} />
              </div>
              <h3 className="text-white font-bold text-lg mb-2">
                Leave {group.name}?
              </h3>
              <p className="text-white/60 text-sm mb-6">
                You won't receive messages anymore.
                {/* Low round 3 (CON-B94/B118): say who takes over when the owner leaves. */}
                {group.myRole === 'owner' && (group.memberCount || 0) > 1 && ' You own this group, so the longest-standing admin (or member, if there are no admins) becomes the owner.'}
              </p>
              <div className="flex w-full gap-3">
                <button
                  onClick={() => setShowExitConfirm(false)}
                  className="flex-1 bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    setShowExitConfirm(false);
                    if (isReal) {
                      const ok = await runReal(() => leaveRealGroup(groupId!), 'You left the group');
                      if (!ok) return;
                    }
                    navigate("/connect", { replace: true });
                  }}
                  className="flex-1 bg-red-500 hover:bg-red-400 text-white font-bold py-3 rounded-xl transition"
                >
                  Leave
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mute Sheet */}
      <AnimatePresence>
        {showMuteSheet && (
          <div className="fixed inset-0 z-[60] flex flex-col justify-end">
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowMuteSheet(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="sheet-panel w-full relative z-50 bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl pt-6 pb-8 px-6 flex flex-col rounded-2xl shadow-2xl pb-10"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-white font-bold text-lg">
                  Mute signals
                </h3>
                <button aria-label="Close"
                  onClick={() => setShowMuteSheet(false)}
                  className="text-white/50 bg-white/10 rounded-full p-1"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex flex-col gap-2 mb-6">
                <button
                  onClick={() => { void applyMute(true, 8); }}
                  className="w-full text-left py-4 px-4 bg-white/5 hover:bg-white/10 rounded-xl text-white font-medium"
                >
                  8 hours
                </button>
                <button
                  onClick={() => { void applyMute(true, 168); }}
                  className="w-full text-left py-4 px-4 bg-white/5 hover:bg-white/10 rounded-xl text-white font-medium"
                >
                  1 week
                </button>
                <button
                  onClick={() => { void applyMute(true); }}
                  className="w-full text-left py-4 px-4 bg-white/5 hover:bg-white/10 rounded-xl text-white font-medium text-red-400"
                >
                  Always
                </button>
              </div>
              {isMuted && (
                <button
                  onClick={() => { void applyMute(false); }}
                  className="w-full bg-neon-blue/10 text-neon-blue hover:bg-neon-blue/20 font-bold py-4 rounded-xl transition"
                >
                  Unmute Signals
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Group Modal */}
      <AnimatePresence>
        {showEditGroup && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowEditGroup(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative z-50 w-full max-w-md bg-skrim-surface-2 border border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-white font-bold text-lg">Edit Group Info</h3>
                <button aria-label="Close"
                  onClick={() => setShowEditGroup(false)}
                  className="text-white/50 hover:text-white bg-white/10 hover:bg-white/20 rounded-full p-1 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4">
                {/* Group Avatar Picker */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-white/60 text-xs font-bold uppercase tracking-wider">
                      Group Avatar
                    </label>
                    <span className="text-white/30 text-[10px]">{isReal ? "Photo" : "Emoji or custom photo"}</span>
                  </div>
                  
                  {/* Custom Photo Preview / Selector */}
                  <div className="flex gap-3 items-center mb-4 p-3 bg-white/5 border border-white/5 rounded-xl">
                    <div className="w-16 h-16 rounded-xl bg-[#252530] border border-white/10 flex items-center justify-center text-3xl overflow-hidden shrink-0">
                      {editAvatar.startsWith('http') || editAvatar.startsWith('data:image/') ? (
                        <img src={editAvatar || null} alt="Group Avatar" className="w-full h-full object-cover" />
                      ) : (
                        editAvatar
                      )}
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5">
                      <span className="text-white text-xs font-bold">Upload Custom Photo</span>
                      <p className="text-white/50 text-[11px]">Choose a clean picture from your gallery</p>
                      <button
                        type="button"
                        onClick={() => document.getElementById('group-photo-upload')?.click()}
                        className="self-start px-3 py-1.5 rounded-lg bg-neon-blue/15 text-neon-blue text-xs font-bold hover:bg-neon-blue/25 transition-all flex items-center gap-1"
                      >
                        <Image className="w-3.5 h-3.5" /> Browse Gallery
                      </button>
                      <input
                        id="group-photo-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setEditPhotoFile(file);
                            const reader = new FileReader();
                            reader.onload = (event) => {
                              if (event.target?.result) {
                                setEditAvatar(event.target.result as string);
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </div>
                  </div>

{!isReal && (<>
                  <label className="text-white/40 text-[11px] font-medium block mb-2">
                    Or select an Emoji:
                  </label>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                    {['🔥', '⚡', '👑', '🎮', '🏏', '💃', '🌍', '🎵', '🚀', '💜', '🌟', '🎭', '🤝'].map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setEditAvatar(emoji)}
                        className={`w-11 h-11 rounded-xl shrink-0 flex items-center justify-center text-xl transition-all ${
                          editAvatar === emoji
                            ? "bg-neon-blue/20 border-2 border-neon-blue scale-110 shadow-lg shadow-neon-blue/20"
                            : "bg-white/5 border border-white/10 hover:bg-white/10"
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  </>)}
                </div>

                {/* Group Name */}
                <div>
                  <label className="text-white/60 text-xs font-bold uppercase tracking-wider block mb-2">
                    Group Name
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Enter group name"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-neon-blue transition-colors"
                  />
                </div>

                {/* Group Description (saved on the server for real groups, CON-B02) */}
                {(
                <div>
                  <label className="text-white/60 text-xs font-bold uppercase tracking-wider block mb-2">
                    Description
                  </label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Enter group description..."
                    rows={3}
                    maxLength={500}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-neon-blue transition-colors resize-none"
                  />
                </div>
                )}
                {isReal && (
                  <>
                    <div>
                      <label className="text-white/60 text-xs font-bold uppercase tracking-wider block mb-2">Rules (one per line)</label>
                      <textarea
                        value={editRules}
                        onChange={(e) => setEditRules(e.target.value)}
                        placeholder="Be kind&#10;No spam"
                        rows={3}
                        maxLength={2000}
                        data-testid="edit-group-rules"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-neon-blue transition-colors resize-none"
                      />
                    </div>
                    <div>
                      <label className="text-white/60 text-xs font-bold uppercase tracking-wider block mb-2">Type</label>
                      <div className="flex gap-2">
                        {(['private', 'public'] as const).map(v => (
                          <button key={v} type="button" onClick={() => setEditVisibility(v)}
                            className={`flex-1 rounded-xl py-2 text-sm font-bold border ${editVisibility === v ? 'border-neon-blue text-neon-blue bg-neon-blue/10' : 'border-white/10 text-white/60 bg-white/5'}`}>
                            {v === 'private' ? 'Private' : 'Public'}
                          </button>
                        ))}
                      </div>
                      <p className="text-white/40 text-[11px] mt-1">Shown on the group. Either way, people join only when an admin adds them or they use an invite link.</p>
                    </div>
                  </>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowEditGroup(false)}
                  className="flex-1 bg-white/5 hover:bg-white/10 text-white font-medium py-3 rounded-xl transition-colors border border-white/5"
                >
                  Cancel
                </button>
                <button
                  disabled={savingGroupInfo}
                  onClick={async () => {
                    if (!editName.trim() || savingGroupInfo) return;
                    if (!isReal || !groupId) {
                      setGroup((prev: any) => ({
                        ...prev,
                        name: editName,
                        description: editDescription,
                        avatar: editAvatar
                      }));
                      setShowEditGroup(false);
                      return;
                    }
                    // Real groups: save on the server so everyone sees it
                    // (this used to change only this phone's copy).
                    setSavingGroupInfo(true);
                    try {
                      const patch: { name?: string; avatarUrl?: string; description?: string | null; rules?: string | null; visibility?: GroupVisibility } = {};
                      if (editName.trim() !== group.name) patch.name = editName.trim();
                      if (editDescription.trim() !== (group.description || '')) patch.description = editDescription.trim() || null;
                      if (editRules.trim() !== (group.rulesText || '')) patch.rules = editRules.trim() || null;
                      if (editVisibility !== (group.visibility || 'private')) patch.visibility = editVisibility;
                      if (editPhotoFile) {
                        try {
                          const up = await uploadToS3(editPhotoFile, 'profile-pictures', `group-${groupId}`, editPhotoFile.name);
                          patch.avatarUrl = up.url;
                        } catch (e: any) {
                          window.dispatchEvent(new CustomEvent('skrimchat_toast', { detail: `⚠️ ${e?.message || "The photo couldn't be uploaded"}` }));
                          return;
                        }
                      }
                      if (Object.keys(patch).length === 0) { setShowEditGroup(false); return; }
                      const ok = await runReal(() => updateRealGroup(groupId, patch), 'Group info saved');
                      if (ok) setShowEditGroup(false);
                    } finally {
                      setSavingGroupInfo(false);
                    }
                  }}
                  className="flex-1 bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold py-3 rounded-xl shadow-lg shadow-neon-purple/20 active:scale-95 transition-transform disabled:opacity-60"
                >
                  {savingGroupInfo ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Member Modal */}
      <AnimatePresence>
        {showAddMember && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowAddMember(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative z-50 w-full max-w-md bg-skrim-surface-2 border border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col h-[80vh] max-h-[600px]"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white font-bold text-lg">Add Members</h3>
                <button aria-label="Close"
                  onClick={() => setShowAddMember(false)}
                  className="text-white/50 hover:text-white bg-white/10 hover:bg-white/20 rounded-full p-1 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Search contacts input */}
              <div className="relative mb-4">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search contacts..."
                  value={addMemberSearch}
                  onChange={(e) => setAddMemberSearch(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm focus:outline-none focus:border-neon-blue transition-colors"
                />
              </div>

              {/* Contacts List */}
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 pr-1">
                {(() => {
                  const availableContacts = realContacts.filter(
                    contact => !members.some((m: any) => m.id === contact.id)
                  ).filter(contact => 
                    contact.name.toLowerCase().includes(addMemberSearch.toLowerCase())
                  );

                  if (availableContacts.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <span className="text-3xl mb-2">👥</span>
                        <p className="text-white/40 text-sm">No contacts available to add</p>
                      </div>
                    );
                  }

                  return availableContacts.map((contact) => {
                    const isSelected = selectedContactIds.includes(contact.id);
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setSelectedContactIds(prev => prev.filter(id => id !== contact.id));
                          } else {
                            setSelectedContactIds(prev => [...prev, contact.id]);
                          }
                        }}
                        className={`w-full flex items-center justify-between p-3 rounded-xl transition-all border ${
                          isSelected
                            ? "bg-neon-blue/10 border-neon-blue/30"
                            : "bg-white/5 border-transparent hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg relative">
                            {contact.avatar}
                            {contact.online && (
                              <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-skrim-surface-2 rounded-full" />
                            )}
                          </div>
                          <span className="text-white text-sm font-medium text-left">
                            {contact.name}
                          </span>
                        </div>
                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                          isSelected
                            ? "bg-neon-blue border-neon-blue text-black"
                            : "border-white/20"
                        }`}>
                          {isSelected && <span className="text-xs font-bold">✓</span>}
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddMember(false)}
                  className="flex-1 bg-white/5 hover:bg-white/10 text-white font-medium py-3 rounded-xl transition-colors border border-white/5"
                >
                  Cancel
                </button>
                <button
                  disabled={selectedContactIds.length === 0}
                  onClick={() => {
                    if (isReal) {
                      const ids = selectedContactIds;
                      setShowAddMember(false);
                      setSelectedContactIds([]);
                      void runReal(() => addGroupMembers(groupId!, ids), `Added ${ids.length} ${ids.length === 1 ? 'person' : 'people'}`);
                      return;
                    }
                    const newMembersToAdd = selectedContactIds.map(id => {
                      const contact = realContacts.find(c => c.id === id);
                      return {
                        id: id,
                        name: contact ? contact.name : id,
                        role: "Member",
                        isMe: false,
                        isOnline: contact ? contact.online : false
                      };
                    });
                    setMembers(prev => [...prev, ...newMembersToAdd]);
                    setShowAddMember(false);
                    setSelectedContactIds([]);
                  }}
                  className={`flex-1 text-white font-bold py-3 rounded-xl shadow-lg transition-all ${
                    selectedContactIds.length > 0
                      ? "bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple/20 active:scale-95 cursor-pointer"
                      : "bg-white/10 text-white/40 cursor-not-allowed"
                  }`}
                >
                  Add {selectedContactIds.length > 0 ? `(${selectedContactIds.length})` : ""}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
