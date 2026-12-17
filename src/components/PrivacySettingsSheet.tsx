import { useState, useEffect } from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { setMyOnlineStatusVisible, getMyOnlineStatusVisible } from "../lib/conversationsApi";
import { motion, AnimatePresence } from 'motion/react';
import { X, Lock, Globe, Shield, UserX, VolumeX, Check, ChevronRight, ChevronLeft, AlertTriangle, Users, Filter, Eye, EyeOff, Ban, Plus, Trash2, Circle, Keyboard } from 'lucide-react';
// Real Privacy & Safety backend (skrimchat-signaling's users.is_private +
// blocked_users/muted_users/restricted_users, plus keyword_filters/
// hidden_words — see privacyApi.ts's own doc comment for the exact
// enforcement semantics of each). Sensitive Content stays on the mock
// import above — this backend has no sensitive-content-filter concept
// (confirmed by reading the migration directly); Keyword Filters, Hidden
// Words, and (as of the Private Account approval-gating fix) Follow
// Requests are ALL real as of this pass.
import {
  updatePrivacy, getBlockedUsers, unblockUser, getMutedUsers, unmuteUser, getRestrictedUsers, unrestrictUser,
  getKeywordFilters, addKeywordFilter, removeKeywordFilter,
  getHiddenWords, addHiddenWord, removeHiddenWord,
  getCloseFriends, addCloseFriend, removeCloseFriend,
  PrivacyApiError, type PrivacyRelationView,
} from '../lib/privacyApi';
import { setHiddenWordsLocal } from '../lib/hiddenWordsLocal';
import {
  getMyProfile, UserProfileApiError,
  getPendingFollowRequests, approveFollowRequest, denyFollowRequest,
  type IncomingFollowRequestView, type UserProfile,
} from '../lib/userProfileApi';
import { searchDiscover } from '../lib/discoverApi';
import { useSettingsStore } from '../store/settingsStore';
import { SettingSwitch } from './ui/SettingSwitch';
import { privacyCheckupItems, checkupScore, type CheckupId, type CheckupItem } from '../lib/settings/privacyCheckup';

/** Same limit the server applies to keywords and hidden words. */
const HIDDEN_WORD_MAX = 100;
import { friendlyError } from '../lib/friendlyError';

interface Props {
  onClose: () => void;
  /** Round 14 (SET-B28): go back to the settings menu. */
  onBack?: () => void;
}

type SubView = null | 'blocked' | 'muted' | 'follow_requests' | 'keyword_filters' | 'restricted' | 'hidden_words' | 'close_friends' | 'privacy_center';

export const PrivacySettingsSheet = ({ onClose, onBack }: Props) => {
  const readReceiptsEnabled = useSettingsStore(s => s.readReceiptsEnabled);
  const setReadReceiptsEnabled = useSettingsStore(s => s.setReadReceiptsEnabled);
  const onlineStatusVisible = useSettingsStore(s => s.onlineStatusVisible);
  const setOnlineStatusVisible = useSettingsStore(s => s.setOnlineStatusVisible);
  // Low round 4 (SET-B22): a failed load says so, with Retry, instead of
  // quietly showing an old value.
  const [onlineStatusLoadFailed, setOnlineStatusLoadFailed] = useState(false);
  const loadOnlineStatus = () => {
    setOnlineStatusLoadFailed(false);
    getMyOnlineStatusVisible()
      .then((v) => { if (v !== useSettingsStore.getState().onlineStatusVisible) setOnlineStatusVisible(v); })
      .catch(() => setOnlineStatusLoadFailed(true));
  };
  useEffect(() => { loadOnlineStatus(); }, []);
  const typingIndicatorsEnabled = useSettingsStore(s => s.typingIndicatorsEnabled);
  const setTypingIndicatorsEnabled = useSettingsStore(s => s.setTypingIndicatorsEnabled);
  const [isPrivate, setIsPrivate] = useState<boolean | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<PrivacyRelationView[]>([]);
  const [mutedUsers, setMutedUsers] = useState<PrivacyRelationView[]>([]);
  const [followRequests, setFollowRequests] = useState<IncomingFollowRequestView[]>([]);
  const [respondingFollowRequestId, setRespondingFollowRequestId] = useState<string | null>(null);
  const [restrictedUsers, setRestrictedUsers] = useState<PrivacyRelationView[]>([]);
  const [keywordFilters, setKeywordFilters] = useState<string[]>([]);
  const [hiddenWords, setHiddenWords] = useState<string[]>([]);
  const [closeFriends, setCloseFriends] = useState<PrivacyRelationView[]>([]);
  const [closeFriendSearch, setCloseFriendSearch] = useState('');
  const [closeFriendSearchResults, setCloseFriendSearchResults] = useState<UserProfile[]>([]);
  const [closeFriendSearchLoading, setCloseFriendSearchLoading] = useState(false);
  const [subView, setSubView] = useState<SubView>(null);
  // Round 14 (IDN-B23): Esc steps back one level, like the header button.
  useEscapeKey(true, () => (subView ? setSubView(null) : (onBack ?? onClose)()));
  const [toast, setToast] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [newKeyword, setNewKeyword] = useState('');
  const [newHiddenWord, setNewHiddenWord] = useState('');

  const refresh = async () => {
    try {
      const [profile, blocked, muted, restricted, reqs, keywords, hidden, closeFr] = await Promise.all([
        getMyProfile(),
        getBlockedUsers(),
        getMutedUsers(),
        getRestrictedUsers(),
        getPendingFollowRequests(),
        getKeywordFilters(),
        getHiddenWords(),
        getCloseFriends(),
      ]);

      setLoadFailed(false);
      setIsPrivate(profile.isPrivate);
      setBlockedUsers(blocked);
      setMutedUsers(muted);
      setRestrictedUsers(restricted);
      setFollowRequests(reqs);
      setKeywordFilters(keywords);
      setHiddenWords(hidden);
      setCloseFriends(closeFr);
    } catch (e) {
      console.error("Failed to load privacy settings", e);
      // SET-B11: leave switches that never loaded as "unknown", not OFF.
      setLoadFailed(true);
      showToast(friendlyError(e, "Couldn't load your privacy settings. Please try again."));
    }
  };

  useEffect(() => {
    refresh();
    window.addEventListener('skrimchat_privacy_updated', refresh);
    // Diff-on-fetch polling for real follow requests — no push channel
    // exists for these, same limitation this app already accepts for
    // message requests / Orbit incoming requests / new-device detection.
    const interval = setInterval(refresh, 20000);
    return () => {
      window.removeEventListener('skrimchat_privacy_updated', refresh);
      clearInterval(interval);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  // SET-B24: one add path for the Enter key and the + button.
  const addHiddenWordFromInput = async () => {
    const trimmed = newHiddenWord.trim();
    if (!trimmed) return;
    if (trimmed.length > HIDDEN_WORD_MAX) { showToast(`Keep it to ${HIDDEN_WORD_MAX} characters or fewer`); return; }
    if (hiddenWords.some((w) => w.toLowerCase() === trimmed.toLowerCase())) { showToast('That word is already hidden'); return; }
    setNewHiddenWord('');
    try {
      await addHiddenWord(trimmed);
      { const fresh = await getHiddenWords(); setHiddenWords(fresh); setHiddenWordsLocal(fresh); }
      showToast('Hidden word added');
    } catch (e) {
      console.error(e);
      setNewHiddenWord(trimmed);
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not add that word. Please try again.'));
    }
  };

  // Improvements round 2 (SET-I23): save functions the shared switch row
  // can wait on, so it shows "Saved ✓" or puts itself back on failure.
  const savePrivate = async (next: boolean) => {
    try {
      const saved = await updatePrivacy(next);
      setIsPrivate(saved);
    } catch (e) {
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not update privacy setting'));
      throw e;
    }
  };

  const saveOnlineStatus = async (next: boolean) => {
    setOnlineStatusVisible(next);
    // Saved on the server: this is what actually hides you (and, in
    // return, hides others' status from you).
    try {
      await setMyOnlineStatusVisible(next);
    } catch (e) {
      setOnlineStatusVisible(!next);
      showToast(friendlyError(e, "Couldn't save that. Please try again."));
      throw e;
    }
  };

  const checkupItems = privacyCheckupItems({
    isPrivate,
    onlineStatusVisible,
    typingIndicatorsEnabled,
    readReceiptsEnabled,
    hiddenWordCount: hiddenWords.length,
  });

  const handleCheckupFix = (id: CheckupId) => {
    if (id === 'private_account') void savePrivate(true).then(() => showToast('🔒 Account set to Private'), () => undefined);
    else if (id === 'online_status') void saveOnlineStatus(false).catch(() => undefined);
    else if (id === 'typing') setTypingIndicatorsEnabled(false);
    else if (id === 'read_receipts') setReadReceiptsEnabled(false);
    else if (id === 'hidden_words') setSubView('hidden_words');
  };

  const handleUnblock = async (row: PrivacyRelationView) => {
    try {
      await unblockUser(row.userId);
      setBlockedUsers(prev => prev.filter(u => u.userId !== row.userId));
      showToast(`${row.username ? '@' + row.username : row.displayName || 'User'} unblocked`);
    } catch (e) {
      console.error(e);
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not unblock'));
    }
  };

  const handleUnmute = async (row: PrivacyRelationView) => {
    try {
      await unmuteUser(row.userId);
      setMutedUsers(prev => prev.filter(u => u.userId !== row.userId));
      showToast(`${row.username ? '@' + row.username : row.displayName || 'User'} unmuted`);
    } catch (e) {
      console.error(e);
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not unmute'));
    }
  };

  const handleUnrestrict = async (row: PrivacyRelationView) => {
    try {
      await unrestrictUser(row.userId);
      setRestrictedUsers(prev => prev.filter(u => u.userId !== row.userId));
      showToast(`${row.username ? '@' + row.username : row.displayName || 'User'} unrestricted`);
    } catch (e) {
      console.error(e);
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not unrestrict'));
    }
  };

  const handleRemoveCloseFriend = async (row: PrivacyRelationView) => {
    try {
      await removeCloseFriend(row.userId);
      setCloseFriends(prev => prev.filter(u => u.userId !== row.userId));
      showToast(`${row.username ? '@' + row.username : row.displayName || 'User'} removed from Close Friends`);
    } catch (e) {
      console.error(e);
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not remove close friend'));
    }
  };

  const handleAddCloseFriend = async (user: UserProfile) => {
    try {
      await addCloseFriend(user.userId);
      showToast(`⭐ ${user.username ? '@' + user.username : user.displayName || 'User'} added to Close Friends`);
      await refresh();
    } catch (e) {
      console.error(e);
      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not add close friend'));
    }
  };

  // Debounced real search (searchDiscover — same 300ms convention
  // DiscoverScreen.tsx already uses) for the "add someone" half of the
  // Close Friends sub-view — mirrors the Blocked/Muted management UI in
  // spirit (a real list you manage), but those two only ever REMOVE (you
  // block/mute someone from their profile elsewhere); Close Friends has no
  // other real "add" entry point besides OtherUserProfileScreen.tsx's own
  // toggle, so this sub-view needs its own way to find someone to add.
  useEffect(() => {
    if (subView !== 'close_friends') return;
    const q = closeFriendSearch.trim();
    if (!q) {
      setCloseFriendSearchResults([]);
      setCloseFriendSearchLoading(false);
      return;
    }
    setCloseFriendSearchLoading(true);
    const handle = setTimeout(() => {
      searchDiscover(q)
        .then((result) => setCloseFriendSearchResults(result.users))
        .catch((e) => {
          console.error(e);
          setCloseFriendSearchResults([]);
        })
        .finally(() => setCloseFriendSearchLoading(false));
    }, 300);
    return () => clearTimeout(handle);
  }, [closeFriendSearch, subView]);

  const handleAccept = async (requestId: string) => {
    setRespondingFollowRequestId(requestId);
    try {
      await approveFollowRequest(requestId);
      setFollowRequests(prev => prev.filter(r => r.id !== requestId));
      showToast('Follow request accepted ✓');
    } catch (e) {
      console.error(e);
      showToast(e instanceof UserProfileApiError ? e.message : friendlyError(e, 'Could not accept request'));
    } finally {
      setRespondingFollowRequestId(null);
    }
  };

  const handleDecline = async (requestId: string) => {
    setRespondingFollowRequestId(requestId);
    try {
      await denyFollowRequest(requestId);
      setFollowRequests(prev => prev.filter(r => r.id !== requestId));
      showToast('Follow request declined');
    } catch (e) {
      console.error(e);
      showToast(e instanceof UserProfileApiError ? e.message : friendlyError(e, 'Could not decline request'));
    } finally {
      setRespondingFollowRequestId(null);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 z-[300] backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        role="dialog" aria-modal="true" aria-label="Privacy and safety"
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[90vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[301] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
      >
        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />

        {/* Header */}
        <div className="px-6 flex justify-between items-center pb-4 shrink-0 border-b border-white/5">
          <div className="flex items-center gap-2">
            {(subView || onBack) && (
              <button
                aria-label={subView ? 'Back' : 'Back to settings'}
                onClick={() => (subView ? setSubView(null) : onBack?.())}
                className="w-11 h-11 -ml-2 flex items-center justify-center hover:bg-white/10 rounded-full mr-1 transition"
              >
                <ChevronLeft className="w-5 h-5 text-white/70" />
              </button>
            )}
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-neon-purple" />
              {subView === 'blocked' ? 'Blocked Users'
                : subView === 'muted' ? 'Muted Users'
                : subView === 'follow_requests' ? 'Follow Requests'
                : subView === 'keyword_filters' ? 'Keyword Filters'
                : subView === 'restricted' ? 'Restricted Users'
                : subView === 'hidden_words' ? 'Hidden Words'
                : subView === 'close_friends' ? 'Close Friends'
                : subView === 'privacy_center' ? 'Privacy Center'
                : 'Privacy & Safety'}
            </h2>
          </div>
          <button aria-label="Close" onClick={onClose} className="w-11 h-11 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-full transition text-white/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 pb-10 flex flex-col gap-3">

          {/* ── MAIN VIEW ── */}
          {/* Improvements round 2: a privacy check-up first (SET-I14), then the
              rows in three groups (Visibility, Interactions, Lists). Every
              on/off row is one big switch you can tap anywhere (IDN-I02,
              SET-I23). */}
          {!subView && (
            <>
              <PrivacyCheckupCard
                items={checkupItems}
                onFix={handleCheckupFix}
              />

              <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-1">Visibility</p>

              <SettingSwitch
                testId="privacy-private-account"
                title="Private Account"
                icon={isPrivate ? <Lock className="w-5 h-5 text-neon-purple" /> : <Globe className="w-5 h-5 text-neon-purple" />}
                description={isPrivate === null
                  ? (loadFailed ? "Couldn't load this setting. Reopen to try again." : 'Loading…')
                  : isPrivate ? 'Only followers you approve can see your posts' : 'Anyone can see your posts and follow you'}
                checked={isPrivate}
                onChange={(next) => savePrivate(next)}
              />

              <button
                onClick={() => setSubView('close_friends')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-[#00F0FF]" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Close Friends</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {closeFriends.length > 0 ? `${closeFriends.length} close friend${closeFriends.length === 1 ? '' : 's'}` : 'Who sees your Close Friends-only Sparks'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>

              <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-2">Interactions</p>

              <SettingSwitch
                testId="privacy-online-status"
                title="Online Status"
                icon={<Circle className={`w-4 h-4 ${onlineStatusVisible ? 'text-green-400 fill-green-400' : 'text-neon-purple'}`} />}
                description={onlineStatusVisible ? "People you chat with can see when you're online" : "Hidden, and you won't see others' online status either"}
                checked={onlineStatusVisible}
                onChange={(next) => saveOnlineStatus(next)}
              />
              {onlineStatusLoadFailed && (
                <p className="text-red-400 text-xs -mt-1 px-1 flex items-center gap-2" role="alert">
                  Couldn't load your online status setting.
                  <button type="button" onClick={loadOnlineStatus} className="underline font-semibold text-[#00F0FF] min-h-8">Retry</button>
                </p>
              )}

              <SettingSwitch
                testId="privacy-typing"
                title="Typing Indicators"
                icon={<Keyboard className="w-5 h-5 text-neon-purple" />}
                description={typingIndicatorsEnabled ? 'Others see "typing…" while you write' : 'Your typing stays private'}
                checked={typingIndicatorsEnabled}
                onChange={setTypingIndicatorsEnabled}
              />

              <SettingSwitch
                testId="privacy-read-receipts"
                title="Read Receipts"
                icon={readReceiptsEnabled ? <Eye className="w-5 h-5 text-neon-purple" /> : <EyeOff className="w-5 h-5 text-neon-purple" />}
                description={<>{readReceiptsEnabled ? "Others see when you've read their messages" : "You won't send or see read receipts"}. Each chat's menu can change this for that chat.</>}
                checked={readReceiptsEnabled}
                onChange={setReadReceiptsEnabled}
              />

              <button
                onClick={() => setSubView('follow_requests')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-[#00F0FF]" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Follow Requests</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {followRequests.length > 0 ? `${followRequests.length} waiting for you` : 'Approve who can follow you'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>

              <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-2">Lists</p>

              <button
                onClick={() => setSubView('blocked')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 flex items-center justify-center shrink-0">
                    <UserX className="w-5 h-5 text-[#00F0FF]" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Blocked Users</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {blockedUsers.length > 0 ? `${blockedUsers.length} blocked` : 'People who can no longer see you or message you'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>
              <button
                onClick={() => setSubView('muted')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 flex items-center justify-center shrink-0">
                    <VolumeX className="w-5 h-5 text-[#00F0FF]" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Muted Users</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {mutedUsers.length > 0 ? `${mutedUsers.length} muted` : 'Hide their posts and Sparks without unfollowing'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>
              <button
                onClick={() => setSubView('restricted')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 flex items-center justify-center shrink-0">
                    <EyeOff className="w-5 h-5 text-[#00F0FF]" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Restricted Users</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {restrictedUsers.length > 0 ? `${restrictedUsers.length} restricted` : 'Their comments on your posts only show to them'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>
              <button
                onClick={() => setSubView('keyword_filters')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 flex items-center justify-center shrink-0">
                    <Filter className="w-5 h-5 text-[#00F0FF]" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Keyword Filters</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {keywordFilters.length > 0 ? `${keywordFilters.length} word${keywordFilters.length === 1 ? '' : 's'}: matching comments hidden for you` : 'Hide comments with these words, for you only'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>
              <button
                onClick={() => setSubView('hidden_words')}
                className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition group text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center shrink-0">
                    <EyeOff className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Hidden Words</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      {hiddenWords.length > 0 ? `${hiddenWords.length} word${hiddenWords.length === 1 ? '' : 's'}: matching posts hidden from your feeds` : 'Hide posts, Sparks and Vibes with these words from your feeds'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>

              {/* Privacy Center Button */}
              <button
                onClick={() => setSubView('privacy_center')}
                className="flex items-center justify-between p-4 bg-gradient-to-r from-neon-purple/10 to-pink-500/5 hover:from-neon-purple/20 hover:to-pink-500/10 rounded-2xl border border-neon-purple/25 transition group text-left shadow-[0_0_15px_rgba(176,38,255,0.05)]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-neon-purple/20 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-neon-purple" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Privacy Center</p>
                    <p className="text-white/40 text-xs mt-0.5">
                      How we protect your microphone, camera and location
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/30 group-hover:text-white/70 transition" />
              </button>
            </>
          )}

          {/* ── BLOCKED USERS VIEW ── */}
          {subView === 'blocked' && (
            <>
              {blockedUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <UserX className="w-8 h-8 text-white/20 mb-3" />
                  <p className="text-white font-bold mb-1">No blocked users</p>
                  <p className="text-white/40 text-sm">When you block someone, they cannot see your profile</p>
                </div>
              ) : blockedUsers.map(row => (
                <div key={row.userId} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                  <img
                    src={row.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.userId)}`}
                    alt={row.username || row.displayName || 'User'}
                    className="w-11 h-11 rounded-full object-cover border border-white/10"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold truncate">{row.displayName || (row.username ? '@' + row.username : `User #${row.userId.slice(-6)}`)}</p>
                    <p className="text-white/40 text-xs">Blocked</p>
                  </div>
                  <button
                    onClick={() => handleUnblock(row)}
                    className="px-3 py-1.5 rounded-full bg-neon-purple/10 hover:bg-neon-purple/20 text-neon-purple text-xs font-bold border border-neon-purple/20 transition active:scale-95"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </>
          )}

          {/* ── MUTED USERS VIEW ── */}
          {subView === 'muted' && (
            <>
              {mutedUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <VolumeX className="w-8 h-8 text-white/20 mb-3" />
                  <p className="text-white font-bold mb-1">No muted users</p>
                  <p className="text-white/40 text-sm">You can mute accounts from their posts or profiles</p>
                </div>
              ) : mutedUsers.map(row => (
                <div key={row.userId} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                  <img
                    src={row.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.userId)}`}
                    alt={row.username || row.displayName || 'User'}
                    className="w-11 h-11 rounded-full object-cover border border-white/10"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold truncate">{row.displayName || (row.username ? '@' + row.username : `User #${row.userId.slice(-6)}`)}</p>
                    <p className="text-white/40 text-xs">Muted</p>
                  </div>
                  <button
                    onClick={() => handleUnmute(row)}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/10 transition active:scale-95"
                  >
                    Unmute
                  </button>
                </div>
              ))}
            </>
          )}

          {/* ── KEYWORD FILTERS VIEW ── */}
          {subView === 'keyword_filters' && (
            <>
              <div className="flex gap-2 bg-blue-500/10 rounded-2xl p-4 border border-blue-500/20 mb-1">
                <AlertTriangle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <p className="text-white/60 text-xs leading-relaxed">
                  Comments that contain any of these words are hidden for you, on every post you open. Other people still see them. Matching ignores capital letters, and a word also matches inside longer words (“cat” also hides “category”).
                </p>
              </div>

              {/* Add keyword input */}
              <div className="flex gap-2">
                <input
                  value={newKeyword}
                  maxLength={HIDDEN_WORD_MAX}
                  onChange={e => setNewKeyword(e.target.value)}
                  onKeyDown={async e => {
                    if (e.key === 'Enter' && newKeyword.trim()) {
                      const trimmed = newKeyword.trim();
                      setNewKeyword('');
                      try {
                        await addKeywordFilter(trimmed);
                        setKeywordFilters(await getKeywordFilters());
                        showToast('Keyword added');
                      } catch (e) {
                        console.error(e);
                        showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not add keyword'));
                      }
                    }
                  }}
                  placeholder="Add a word or phrase…"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-blue-400/50"
                />
                <button aria-label="Add filtered word"
                  onClick={async () => {
                    if (!newKeyword.trim()) return;
                    const trimmed = newKeyword.trim();
                    setNewKeyword('');
                    try {
                      await addKeywordFilter(trimmed);
                      setKeywordFilters(await getKeywordFilters());
                      showToast('Keyword added');
                    } catch (e) {
                      console.error(e);
                      showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not add keyword'));
                    }
                  }}
                  className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center hover:bg-blue-500/40 transition"
                >
                  <Plus className="w-5 h-5 text-blue-400" />
                </button>
              </div>
              {keywordFilters.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Filter className="w-8 h-8 text-white/20 mb-3" />
                  <p className="text-white font-bold mb-1">No keyword filters</p>
                  <p className="text-white/40 text-sm">Add words above to hide matching content</p>
                </div>
              ) : keywordFilters.map(word => (
                <div key={word} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold break-all">{word}</p>
                  </div>
                  <button aria-label={`Remove ${word}`}
                    onClick={async () => {
                      try {
                        await removeKeywordFilter(word);
                        setKeywordFilters(await getKeywordFilters());
                        showToast(`"${word}" removed`);
                      } catch (e) {
                        console.error(e);
                        showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not remove keyword'));
                      }
                    }}
                    className="w-11 h-11 shrink-0 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center hover:bg-red-500/30 transition"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>
              ))}
            </>
          )}

          {/* ── RESTRICTED USERS VIEW ── */}
          {subView === 'restricted' && (
            <>
              <div className="flex gap-2 bg-yellow-500/10 rounded-2xl p-4 border border-yellow-500/20 mb-1">
                <Ban className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                <p className="text-white/60 text-xs leading-relaxed">
                  Restricted users can still see your posts, but their comments are only visible to them. They won't know they're restricted.
                </p>
              </div>
              {restrictedUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Ban className="w-8 h-8 text-white/20 mb-3" />
                  <p className="text-white font-bold mb-1">No restricted users</p>
                  <p className="text-white/40 text-sm">Restrict users from their profile or post comments</p>
                </div>
              ) : restrictedUsers.map(row => (
                <div key={row.userId} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                  <img
                    src={row.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.userId)}`}
                    alt={row.username || row.displayName || 'User'}
                    className="w-11 h-11 rounded-full object-cover border border-white/10"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold truncate">{row.displayName || (row.username ? '@' + row.username : `User #${row.userId.slice(-6)}`)}</p>
                    <p className="text-white/40 text-xs">Restricted · comments hidden from others</p>
                  </div>
                  <button
                    onClick={() => handleUnrestrict(row)}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/10 transition active:scale-95"
                  >
                    Unrestrict
                  </button>
                </div>
              ))}
            </>
          )}

          {/* ── HIDDEN WORDS VIEW ── */}
          {subView === 'hidden_words' && (
            <>
              {/* The "Sensitive Content Filter" toggle was removed: posts have no
                  sensitive flag anywhere, so it never blurred anything. Hidden
                  Words below is real (enforced by the server). */}
              <div className="flex gap-2 bg-purple-500/10 rounded-2xl p-4 border border-purple-500/20">
                <EyeOff className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <p className="text-white/60 text-xs leading-relaxed">
                  Posts, Sparks and Vibes that contain any of these words are hidden from your feeds, hashtag pages and profile lists. Only you are affected. Matching ignores capital letters, and a word also matches inside longer words.
                </p>
              </div>
              <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-2">Your Hidden Words</p>

              {/* Add word input (SET-B24: same 100-character limit as the
                  server, with a counter and a plain message for repeats). */}
              <div className="flex gap-2">
                <input
                  value={newHiddenWord}
                  maxLength={HIDDEN_WORD_MAX}
                  aria-label="Word to hide"
                  onChange={e => setNewHiddenWord(e.target.value.slice(0, HIDDEN_WORD_MAX))}
                  onKeyDown={e => { if (e.key === 'Enter') void addHiddenWordFromInput(); }}
                  placeholder="Add a word to hide…"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-purple-400/50"
                />
                <button
                  type="button"
                  aria-label="Add hidden word"
                  disabled={!newHiddenWord.trim()}
                  onClick={() => void addHiddenWordFromInput()}
                  className="w-11 h-11 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center hover:bg-purple-500/40 transition disabled:opacity-40"
                >
                  <Plus className="w-5 h-5 text-purple-400" />
                </button>
              </div>
              {newHiddenWord.length >= HIDDEN_WORD_MAX - 20 && (
                <p className="text-white/40 text-[11px] px-1 -mt-1">{newHiddenWord.length} / {HIDDEN_WORD_MAX} characters</p>
              )}

              {hiddenWords.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <EyeOff className="w-8 h-8 text-white/20 mb-3" />
                  <p className="text-white font-bold mb-1">No hidden words</p>
                  <p className="text-white/40 text-sm">Posts and comments with these words will be hidden</p>
                </div>
              ) : hiddenWords.map(word => (
                <div key={word} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold break-all">{word}</p>
                  </div>
                  <button aria-label={`Remove ${word}`}
                    onClick={async () => {
                      try {
                        await removeHiddenWord(word);
                        { const fresh = await getHiddenWords(); setHiddenWords(fresh); setHiddenWordsLocal(fresh); }
                        showToast(`"${word}" removed`);
                      } catch (e) {
                        console.error(e);
                        showToast(e instanceof PrivacyApiError ? e.message : friendlyError(e, 'Could not remove hidden word'));
                      }
                    }}
                    className="w-11 h-11 shrink-0 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center hover:bg-red-500/30 transition"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>
              ))}
            </>
          )}

          {/* ── CLOSE FRIENDS VIEW ── */}
          {subView === 'close_friends' && (
            <>
              <p className="text-white/40 text-xs px-1">
                Sparks posted with "Close Friends" visibility are only shown to people on this list.
              </p>

              {/* Search + add */}
              <div className="relative">
                <input
                  value={closeFriendSearch}
                  onChange={e => setCloseFriendSearch(e.target.value)}
                  placeholder="Search by username or name…"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-green-400/50"
                />
              </div>

              {closeFriendSearch.trim() && (
                <div className="flex flex-col gap-2">
                  {closeFriendSearchLoading ? (
                    <p className="text-white/30 text-xs text-center py-3">Searching…</p>
                  ) : closeFriendSearchResults.length === 0 ? (
                    <p className="text-white/30 text-xs text-center py-3">No accounts found.</p>
                  ) : closeFriendSearchResults.map(user => {
                    const alreadyAdded = closeFriends.some(cf => cf.userId === user.userId);
                    return (
                      <div key={user.userId} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                        <img
                          src={user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.userId)}`}
                          alt={user.username || user.displayName || 'User'}
                          className="w-11 h-11 rounded-full object-cover border border-white/10"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-white font-semibold truncate">{user.displayName || (user.username ? '@' + user.username : `User #${user.userId.slice(-6)}`)}</p>
                          {user.username && <p className="text-white/40 text-xs">@{user.username}</p>}
                        </div>
                        <button
                          onClick={() => handleAddCloseFriend(user)}
                          disabled={alreadyAdded}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition active:scale-95 ${
                            alreadyAdded
                              ? 'bg-white/5 text-white/30 border-white/10 cursor-default'
                              : 'bg-green-500/10 hover:bg-green-500/20 text-green-400 border-green-500/20'
                          }`}
                        >
                          {alreadyAdded ? 'Added ✓' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="text-white/40 text-xs font-semibold uppercase tracking-widest px-1 pt-2">Your Close Friends</p>

              {closeFriends.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Users className="w-8 h-8 text-white/20 mb-3" />
                  <p className="text-white font-bold mb-1">No close friends yet</p>
                  <p className="text-white/40 text-sm">Search above to add someone to your Close Friends list</p>
                </div>
              ) : closeFriends.map(row => (
                <div key={row.userId} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                  <img
                    src={row.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.userId)}`}
                    alt={row.username || row.displayName || 'User'}
                    className="w-11 h-11 rounded-full object-cover border border-white/10"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold truncate">{row.displayName || (row.username ? '@' + row.username : `User #${row.userId.slice(-6)}`)}</p>
                    <p className="text-white/40 text-xs">Close Friend ⭐</p>
                  </div>
                  <button
                    onClick={() => handleRemoveCloseFriend(row)}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/10 transition active:scale-95"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </>
          )}

          {subView === 'follow_requests' && (
            <>
              {followRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                    <Users className="w-8 h-8 text-white/20" />
                  </div>
                  <p className="text-white font-bold mb-1">No pending requests</p>
                  <p className="text-white/40 text-sm">Follow requests will appear here</p>
                </div>
              ) : followRequests.map(req => {
                const requester = req.requester;
                const name = requester.displayName || (requester.username ? `@${requester.username}` : `User ${requester.userId.slice(-6)}`);
                const avatar = requester.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(requester.userId)}`;
                const busy = respondingFollowRequestId === req.id;
                return (
                  <div key={req.id} className="flex items-center gap-3 p-3 bg-white/5 rounded-2xl border border-white/5">
                    <img
                      src={avatar}
                      alt={name}
                      className="w-11 h-11 rounded-full object-cover border border-white/10"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-semibold truncate">{name}</p>
                      <p className="text-white/40 text-xs">wants to follow you</p>
                    </div>
                    {/* Improvements round 2 (IDN-I02): words, not just icons, and 44 px tall. */}
                    <div className="flex gap-2">
                      <button aria-label={`Accept follow request from ${name}`}
                        onClick={() => handleAccept(req.id)}
                        disabled={busy}
                        className="min-h-11 px-4 rounded-full bg-neon-purple/25 border border-neon-purple/50 flex items-center gap-1.5 text-sm font-bold text-white hover:bg-neon-purple/40 transition active:scale-95 disabled:opacity-40"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" /> Accept
                      </button>
                      <button aria-label={`Decline follow request from ${name}`}
                        onClick={() => handleDecline(req.id)}
                        disabled={busy}
                        className="min-h-11 px-4 rounded-full bg-white/5 border border-white/15 flex items-center text-sm font-semibold text-white/80 hover:bg-white/10 transition active:scale-95 disabled:opacity-40"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {subView === 'privacy_center' && (
            <div className="flex flex-col gap-4">
              <div className="bg-neon-purple/10 border border-neon-purple/20 rounded-2xl p-4 flex gap-3">
                <Shield className="w-5 h-5 text-neon-purple shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-white font-bold text-sm">Just-In-Time Philosophy</h4>
                  <p className="text-white/60 text-xs mt-1 leading-relaxed">
                    We believe in zero trust and absolute control. Your device's sensitive resources (microphone, camera, location) are only requested when you actively trigger a feature. No background tracking, no pre-scanning, and immediate release.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {/* Camera & Mic */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-pink-500/10 flex items-center justify-center shrink-0">
                    <span className="text-pink-400 font-bold text-sm">📷</span>
                  </div>
                  <div>
                    <h5 className="text-white font-bold text-sm">Camera & Microphone</h5>
                    <p className="text-white/55 text-xs mt-1 leading-relaxed">
                      Only activated when you start a video/audio call or record a Spark. When the call or recording ends (or the view is closed), all hardware tracks are stopped immediately to guarantee your mic and camera are off.
                    </p>
                  </div>
                </div>

                {/* Location */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
                    <span className="text-green-400 font-bold text-sm">📍</span>
                  </div>
                  <div>
                    <h5 className="text-white font-bold text-sm">Location Services</h5>
                    <p className="text-white/55 text-xs mt-1 leading-relaxed">
                      We never trace your movements in the background. Your precise location is only requested when using active localized search (like Orbit). Updates stop instantly the moment you navigate away or close the screen.
                    </p>
                  </div>
                </div>

                {/* Gallery */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                    <span className="text-blue-400 font-bold text-sm">🖼️</span>
                  </div>
                  <div>
                    <h5 className="text-white font-bold text-sm">Native Media Gallery</h5>
                    <p className="text-white/55 text-xs mt-1 leading-relaxed">
                      Unlike other social apps, we do not require permission to "scan" your entire camera roll. Every file is chosen through your operating system's native picker, meaning the app only sees files you explicitly select.
                    </p>
                  </div>
                </div>

                {/* Temp Files */}
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0">
                    <span className="text-purple-400 font-bold text-sm">🗑️</span>
                  </div>
                  <div>
                    <h5 className="text-white font-bold text-sm">Ephemeral Local Media</h5>
                    <p className="text-white/55 text-xs mt-1 leading-relaxed">
                      Any temporary files or memory blobs created during camera capture or voice recording are strictly short-lived. They are immediately released from memory once successfully uploaded to secure storage.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white/10 backdrop-blur-md border border-white/20 px-5 py-2.5 rounded-full text-white text-sm font-semibold whitespace-nowrap"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
};

/**
 * Improvements round 2 (SET-I14): five quick questions about settings that
 * already exist, each with its current answer and a one-tap change to the
 * more private choice. Folds away once opened and closed.
 */
function PrivacyCheckupCard({ items, onFix }: { items: CheckupItem[]; onFix: (id: CheckupId) => void }) {
  const [open, setOpen] = useState(false);
  const { done, total } = checkupScore(items);
  return (
    <div className="rounded-2xl border border-neon-purple/30 bg-gradient-to-br from-neon-purple/15 to-transparent" data-testid="privacy-checkup">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className="w-full min-h-[64px] flex items-center gap-3 p-4 text-left"
      >
        <span className="w-10 h-10 rounded-full bg-neon-purple/25 flex items-center justify-center shrink-0">
          <Shield className="w-5 h-5 text-neon-purple" />
        </span>
        <span className="flex-1">
          <span className="block font-bold text-white">Privacy check-up</span>
          <span className="block text-white/60 text-xs mt-0.5">{done} of {total} set to the more private choice · 1 minute</span>
        </span>
        <ChevronRight className={`w-5 h-5 text-white/50 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <ol className="px-4 pb-4 flex flex-col gap-2">
          {items.map((item, i) => (
            <li key={item.id} className="rounded-xl bg-black/30 border border-white/5 p-3">
              <p className="text-white text-sm font-semibold">{i + 1}. {item.question}</p>
              <p className="text-white/60 text-xs mt-0.5">Now: {item.answer}</p>
              {item.fixLabel ? (
                <button
                  type="button"
                  onClick={() => onFix(item.id)}
                  className="mt-2 min-h-11 px-4 rounded-full bg-neon-purple/25 border border-neon-purple/40 text-sm font-bold text-white hover:bg-neon-purple/40 transition"
                >
                  {item.fixLabel}
                </button>
              ) : (
                <p className="mt-1 text-green-400 text-xs font-semibold flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Private choice</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
