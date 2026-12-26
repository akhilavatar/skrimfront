import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Settings2, MapPin, MapPinOff, Inbox, ChevronDown, Check } from 'lucide-react';
import { useOrbit, OrbitUser } from '../hooks/useOrbit';
import { OrbitUserCard } from '../components/orbit/OrbitUserCard';
import { IcebreakerSheet } from '../components/orbit/IcebreakerSheet';
import { IcebreakerRequestsSheet } from '../components/orbit/IcebreakerRequestsSheet';
import { OrbitSettingsSheet, DateOfBirthPrompt } from '../components/orbit/OrbitSettingsSheet';
import { AnimatePresence, motion } from 'motion/react';
import { getLoveMe } from '../lib/loveApi';
import { OrbitProfileSetupSheet } from '../components/orbit/OrbitProfileSetupSheet';
import { OrbitAvatar } from '../components/orbit/OrbitAvatar';
import { Orbit3D, orbitCardId } from '../components/orbit/Orbit3D';
import { MOOD_META, IcebreakerType, MoodStatus } from '../lib/mock/mockOrbit';
import { ReportUserSheet } from '../components/ReportUserSheet';
import { FollowButton } from '../components/ui';
import { getRevealedUserIdForPublicId } from '../lib/orbitReveal';
import { followUser } from '../lib/userProfileApi';

export default function OrbitScreen() {
  const navigate = useNavigate();
  // Love mode is 18+: hide its button for accounts we know are under 18.
  const [loveHidden, setLoveHidden] = useState(false);
  useEffect(() => {
    getLoveMe().then((r) => setLoveHidden(r.eligibility.hasDateOfBirth && !r.eligibility.eligible)).catch(() => {});
  }, []);
  const {
    profile,
    matches,
    profileStatus,
    profileError,
    createProfile,
    settings,
    updateSettings,
    hasDateOfBirth,
    submitDateOfBirth,
    ageBlock,
    visibleUsers,
    incomingRequests,
    requestStatusFor,
    incomingRequestFor,
    sendRequest,
    acceptIncomingRequest,
    declineIncomingRequest,
    revealMatch,
    requestsRemaining,
    dailyLimit,
    limitKnown,
    requestsError,
    refreshRequests,
    retryProfile,
    retryUsers,
    locationStatus,
    requestLocation,
    isLoading,
    error,
    blockedUsers,
    blockUser,
    unblockUser,
  } = useOrbit();

  const [icebreakerUser, setIcebreakerUser] = useState<OrbitUser | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Round 9 (ORB-I05): the mood pill has its own quick picker, and the
  // date-of-birth card opens the one date picker directly.
  const [moodOpen, setMoodOpen] = useState(false);
  const [dobOpen, setDobOpen] = useState(false);
  const [requestsSheetOpen, setRequestsSheetOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [matchBusy, setMatchBusy] = useState<string | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);
  // ORB-B05: report or block a match from the matches list.
  const [reportMatch, setReportMatch] = useState<{ publicId: string; nickname: string } | null>(null);
  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);
  const blockMatch = async (m: { publicId: string; nickname: string; avatar: string }) => {
    setMatchBusy(m.publicId);
    setMatchError(null);
    try {
      await blockUser(m);
      setConfirmBlockId(null);
    } catch (e) {
      setMatchError(e instanceof Error && e.message ? e.message : "We couldn't block them. Please try again.");
    } finally {
      setMatchBusy(null);
    }
  };
  const [searchParams, setSearchParams] = useSearchParams();
  // Opened from an Orbit notification: show the inbox / your matches.
  useEffect(() => {
    if (profileStatus !== 'ready') return;
    if (searchParams.get('inbox') === '1') {
      setRequestsSheetOpen(true);
      setSearchParams({}, { replace: true });
    } else if (searchParams.get('matches') === '1') {
      setTimeout(() => document.getElementById('orbit-matches')?.scrollIntoView({ behavior: 'smooth' }), 300);
      setSearchParams({}, { replace: true });
    }
  }, [profileStatus, searchParams, setSearchParams]);

  // Round 9 (ORB-I07): Follow sits beside Message. Following shows your
  // account to them, the same as Message does, so it reveals first.
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const [, setFollowTick] = useState(0);
  const followMatch = async (publicId: string) => {
    setFollowBusy(publicId);
    setMatchError(null);
    try {
      let userId = getRevealedUserIdForPublicId(publicId);
      if (!userId) {
        const result = await revealMatch(publicId);
        if (result.ok === false) { setMatchError(result.message); return; }
        userId = getRevealedUserIdForPublicId(publicId);
      }
      if (!userId) { setMatchError("Couldn't follow right now. Try again."); return; }
      await followUser(userId);
      setFollowTick((n) => n + 1);
    } catch (e: any) {
      setMatchError(e?.message || "Couldn't follow right now. Try again.");
    } finally {
      setFollowBusy(null);
    }
  };

  // Message a match — works even when they aren't nearby any more.
  const openMatchChat = async (publicId: string) => {
    setMatchBusy(publicId);
    setMatchError(null);
    const result = await revealMatch(publicId);
    setMatchBusy(null);
    if (result.ok === false) {
      setMatchError(result.message);
      return;
    }
    navigate(`/chat/${result.chatId}`);
  };
  const pendingIncomingCount = incomingRequests.filter((r) => r.status === 'sent').length;
  // Improvements round 3 (ORB-I01): a match shows once, in Your matches.
  const matchedIds = new Set(matches.map((m) => m.publicId));
  const peopleNotMatched = visibleUsers.filter((u) => !matchedIds.has(u.publicId));

  const myMood = MOOD_META[settings.mood];

  const handleOpenProfile = (user: OrbitUser) => {
    // Only ever reached for a non-accepted candidate — OrbitUserCard routes
    // an accepted match's avatar tap straight to handleStartChat instead
    // (see its onStartChat prop below), never here. Identity stays hidden
    // until accepted, so show the icebreaker flow.
    setIcebreakerUser(user);
  };

  /**
   * Real identity reveal + 1:1 chat handoff — the ONLY place in this
   * screen that ever obtains a real signalingUserId for an Orbit match
   * (via useOrbit.ts's revealMatch, which itself only calls
   * POST /orbit/requests/:id/reveal). Thrown errors are caught by
   * OrbitUserCard's own onStartChat handler and shown inline; nothing
   * here logs or otherwise surfaces the real id beyond handing it to the
   * existing chat route, which resolves it back out of `chatId` itself
   * (see mockChatDirectory.ts's `orbit_` branch) rather than this
   * function threading it through any broader app state.
   */
  const handleStartChat = async (user: OrbitUser) => {
    const result = await revealMatch(user.publicId);
    if (result.ok === false) {
      throw new Error(result.message);
    }
    navigate(`/chat/${result.chatId}`);
  };

  const handleSend = (type: IcebreakerType) => {
    if (!icebreakerUser) {
      return Promise.resolve({ ok: false as const, reason: 'error' as const, message: 'No recipient selected.' });
    }
    return sendRequest(icebreakerUser.publicId, type);
  };

  return (
    <div className="tap-targets-44 w-full h-full flex flex-col bg-skrim-bg text-white overflow-hidden relative">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/5 shrink-0">
        <div>
          <h1 className="text-xl font-black text-glow-purple">Orbit</h1>
          <p className="text-[11px] text-white/40">People orbit, by interest — not followers</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMoodOpen(true)}
            className="min-h-11 text-[11px] font-bold px-2.5 py-1 rounded-full glass-panel active:scale-95 transition whitespace-nowrap inline-flex items-center gap-1"
            style={{ color: myMood.color }}
            aria-label="Change your Orbit mood"
            title="Change your mood"
          >
            {myMood.emoji} {myMood.label} <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {/* Improvements round 3 (ORB-I01): one Requests chip with its count. */}
          <button
            onClick={() => setRequestsSheetOpen(true)}
            className={`min-h-11 px-3 rounded-full glass-panel inline-flex items-center gap-1.5 text-[11px] font-bold ${pendingIncomingCount > 0 ? 'text-white' : 'text-white/70'}`}
            aria-label={pendingIncomingCount > 0 ? `Requests, ${pendingIncomingCount} waiting` : 'Requests'}
          >
            <Inbox className="w-4 h-4" />
            Requests
            {pendingIncomingCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-neon-purple text-black text-[10px] font-black flex items-center justify-center">
                {pendingIncomingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="min-h-11 p-2 rounded-full glass-panel min-w-11 inline-flex items-center justify-center"
            aria-label="Orbit settings"
          >
            <Settings2 className="w-4 h-4 text-white/70" />
          </button>
        </div>
      </div>

      {/* Love mode entry (big, easy to tap) */}
      {!loveHidden && (
        <div className="px-4 pt-3 shrink-0">
          <button
            onClick={() => navigate('/orbit/love')}
            className="w-full rounded-2xl px-3 py-2.5 text-left bg-gradient-to-r from-pink-500/80 to-neon-purple/80 active:scale-[0.98] transition"
            aria-label="Open Love mode"
          >
            <p className="text-sm font-black">💜 Love</p>
            <p className="text-[10px] font-bold opacity-80 leading-tight">Dating for 18+ — Compatibility meets Vibe Check</p>
          </button>
        </div>
      )}

      {/* Location permission banner */}
      {profileStatus === 'ready' && locationStatus === 'requesting' && (
        <div className="px-4 py-2 flex items-center gap-2 text-[11px] text-white/50 bg-white/5 border-b border-white/5 shrink-0">
          <MapPin className="w-3.5 h-3.5 animate-pulse text-neon-blue" />
          Finding people near your current location...
        </div>
      )}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h)+3rem)]">
        {profileStatus === 'checking' ? (
          <div className="flex flex-col items-center justify-center py-20 text-center animate-pulse">
            <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-blue animate-spin mb-4" />
            <p className="text-white/60 text-sm">Loading your Orbit profile...</p>
          </div>
        ) : profileStatus === 'error' ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-6">
            <p className="text-red-400 font-medium mb-3">{profileError}</p>
            <button onClick={retryProfile} className="min-h-11 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
          </div>
        ) : profileStatus === 'missing' ? (
          <OrbitProfileSetupSheet onCreate={createProfile} />
        ) : ageBlock === 'underage' ? (
          // ORB-B23: Orbit is 18+ only, checked on the server.
          <div className="p-6 flex flex-col items-center justify-center text-center max-w-sm mx-auto my-12 glass-panel rounded-3xl border border-white/10 shadow-xl">
            <h3 className="text-lg font-black mb-2 text-white">Orbit is for people 18 and older</h3>
            <p className="text-xs text-white/60 leading-relaxed">
              You can still use the rest of SkrimChat. Orbit will open for you once you turn 18.
            </p>
          </div>
        ) : ageBlock === 'needs_dob' ? (
          <div className="p-6 flex flex-col items-center justify-center text-center max-w-sm mx-auto my-12 glass-panel rounded-3xl border border-white/10 shadow-xl">
            <h3 className="text-lg font-black mb-2 text-white">Add your date of birth</h3>
            <p className="text-xs text-white/60 leading-relaxed mb-6">
              Orbit is only for people 18 and older, so we need your date of birth before showing you to people nearby. Only your age is shown, never the date.
            </p>
            <button
              onClick={() => setDobOpen(true)}
              className="btn-primary w-full text-sm"
            >
              Add date of birth
            </button>
          </div>
        ) : locationStatus === 'idle' ? (
          <div className="p-6 flex flex-col items-center justify-center text-center max-w-sm mx-auto my-12 glass-panel rounded-3xl border border-white/10 shadow-xl">
            <div className="w-16 h-16 rounded-full bg-neon-blue/10 flex items-center justify-center mb-4">
              <MapPin className="w-8 h-8 text-neon-blue animate-pulse" />
            </div>
            <h3 className="text-lg font-black mb-2 text-white animate-fade-in">Privacy-First Orbit Discovery</h3>
            <p className="text-xs text-white/60 leading-relaxed mb-6">
              Orbit connects you with interesting people nearby. To protect your privacy, we only query your location just-in-time and never track you in the background.
            </p>
            <button
              onClick={requestLocation}
              className="btn-primary w-full text-sm"
            >
              Enable Nearby Discovery
            </button>
            <p className="text-xs text-white/60 mt-3">
              You can withdraw consent or turn location off at any time.
            </p>
          </div>
        ) : locationStatus === 'denied' || locationStatus === 'unsupported' ? (
          // ORB-B02: Orbit only shows people near you, so without a location
          // there is nothing to show. Say so instead of spinning forever.
          <div className="p-6 flex flex-col items-center justify-center text-center max-w-sm mx-auto my-12 glass-panel rounded-3xl border border-white/10 shadow-xl">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <MapPinOff className="w-8 h-8 text-white/50" />
            </div>
            <h3 className="text-lg font-black mb-2 text-white">
              {locationStatus === 'unsupported' ? "Location isn't available here" : 'Turn on location to see people nearby'}
            </h3>
            <p className="text-xs text-white/60 leading-relaxed mb-6">
              {locationStatus === 'unsupported'
                ? 'Orbit needs your location to find people near you, and this device or browser doesn\'t share it. Try Orbit on your phone.'
                : 'Orbit needs your location to find people near you. If nothing happens when you tap Enable, allow location for SkrimChat in your browser or phone settings.'}
            </p>
            {locationStatus === 'denied' && (
              <button
                onClick={requestLocation}
                className="btn-primary w-full text-sm"
              >
                Enable
              </button>
            )}
          </div>
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center animate-pulse">
            <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-blue animate-spin mb-4" />
            <p className="text-white/60 text-sm">Finding people near you...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-6">
            <p className="text-red-400 font-medium mb-3">{error}</p>
            <button onClick={() => retryUsers()} className="min-h-11 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
          </div>
        ) : (
          <>
            {/* Radius / count bar */}
        <div className="px-4 py-3 flex items-center justify-between">
          <p className="text-xs text-white/50">
            <span className="text-white font-bold">{visibleUsers.length}</span> {visibleUsers.length === 1 ? 'person' : 'people'} within{' '}
            <span className="text-neon-blue font-bold">{settings.radiusKm} km</span>
          </p>
          <p className="text-[11px] text-white/55">
            {!limitKnown ? 'Checking icebreakers left…' : dailyLimit === null || !isFinite(requestsRemaining) ? 'Unlimited icebreakers' : `${requestsRemaining}/${dailyLimit} icebreakers left today`}
          </p>
        </div>

        {/* Low round 7 (ORB-B17): the sample events and activity rooms are gone
            until Orbit has real ones; no made-up speakers or counts. */}

        {/* Your matches — always reachable, even when they aren't nearby */}
        {matches.length > 0 && (
          <div className="px-4 mb-4" id="orbit-matches" data-testid="orbit-matches">
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-white/55 mb-2">
              Your matches
            </p>
            <div className="flex flex-col gap-2">
              {matches.map((m) => (
                <div key={m.publicId} className="glass-panel rounded-2xl p-3 flex items-center gap-3">
                  <OrbitAvatar src={m.avatar} name={m.nickname} size={40} className="border-2 border-neon-purple" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-white truncate">{m.nickname}</p>
                    <p className="text-[11px] text-white/40">Matched in Orbit</p>
                  </div>
                  {/* Medium round 12 (JRN-B25): follow a match once you've both revealed. */}
                  {getRevealedUserIdForPublicId(m.publicId) ? (
                    <FollowButton userId={getRevealedUserIdForPublicId(m.publicId)!} />
                  ) : (
                    <button
                      onClick={() => followMatch(m.publicId)}
                      disabled={followBusy === m.publicId}
                      title="Following shows them your account"
                      className="min-h-11 text-[11px] font-bold text-white px-3 py-1.5 rounded-full bg-white/10 border border-white/15 active:scale-95 transition disabled:opacity-50"
                    >
                      {followBusy === m.publicId ? '…' : 'Follow'}
                    </button>
                  )}
                  <button
                    onClick={() => openMatchChat(m.publicId)}
                    disabled={matchBusy === m.publicId}
                    className="min-h-11 text-[11px] font-bold text-black px-3 py-1.5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple active:scale-95 transition disabled:opacity-50"
                  >
                    {matchBusy === m.publicId ? 'Connecting…' : 'Message'}
                  </button>
                  {confirmBlockId === m.publicId ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => blockMatch(m)}
                        disabled={matchBusy === m.publicId}
                        className="min-h-11 text-[11px] font-bold text-red-300 px-2 py-1.5 rounded-full bg-red-500/15 active:scale-95 transition disabled:opacity-50"
                      >
                        Block
                      </button>
                      <button
                        onClick={() => setConfirmBlockId(null)}
                        className="min-h-11 text-[11px] font-bold text-white/60 px-2 py-1.5 rounded-full glass-panel active:scale-95 transition"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setReportMatch({ publicId: m.publicId, nickname: m.nickname })}
                        className="min-h-11 text-[11px] font-bold text-amber-300 px-2 py-1.5 rounded-full glass-panel active:scale-95 transition"
                        aria-label={`Report ${m.nickname}`}
                      >
                        Report
                      </button>
                      <button
                        onClick={() => setConfirmBlockId(m.publicId)}
                        className="min-h-11 text-[11px] font-bold text-white/60 px-2 py-1.5 rounded-full glass-panel active:scale-95 transition"
                        aria-label={`Block ${m.nickname}`}
                      >
                        Block
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {matchError && <p className="text-[11px] text-red-400 mt-2">{matchError}</p>}
          </div>
        )}

        {/* 3D round O1: the people below as balls on two rings (same area / nearby), places shuffled. */}
        {peopleNotMatched.length > 0 && <Orbit3D users={peopleNotMatched} myMood={settings.mood} statusFor={requestStatusFor} />}

        {/* Orbit people list */}
        <div className="px-4">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-white/55 mb-2">
            Orbit People
          </p>
          <div className="flex flex-col gap-2">
            {peopleNotMatched.length === 0 ? (
              <div className="glass-panel rounded-2xl p-6 text-center text-white/40 text-sm">
                {visibleUsers.length > 0 ? 'Everyone nearby is already in Your matches above.' : 'No one matches your filters right now. Try widening your radius.'}
              </div>
            ) : (
              peopleNotMatched.map((user) => {
                const status = requestStatusFor(user.publicId);
                const incomingReq = status === 'received' ? incomingRequestFor(user.publicId) : undefined;
                return (
                  <div key={user.publicId} id={orbitCardId(user.publicId)} tabIndex={-1} className="outline-none focus:ring-2 focus:ring-neon-purple/60 rounded-2xl">
                  <OrbitUserCard
                    user={user}
                    status={status}
                    incomingType={incomingReq?.type}
                    onOpenIcebreaker={setIcebreakerUser}
                    onOpenProfile={handleOpenProfile}
                    onStartChat={handleStartChat}
                    onBlock={blockUser}
                    onAccept={incomingReq ? () => acceptIncomingRequest(incomingReq.id) : undefined}
                    onDecline={incomingReq ? () => declineIncomingRequest(incomingReq.id) : undefined}
                    onOpenRequests={() => setRequestsSheetOpen(true)}
                    onWave={(u) => sendRequest(u.publicId, 'sayhi')}
                  />
                  </div>
                );
              })
            )}
          </div>
        </div>
          </>
        )}
      </div>

      <ReportUserSheet
        isOpen={reportMatch !== null}
        onClose={() => setReportMatch(null)}
        reportedUserId={reportMatch?.publicId ?? ''}
        displayName={reportMatch?.nickname ?? ''}
        onAlsoBlock={reportMatch ? (() => { const m = reportMatch; return blockUser({ publicId: m.publicId, nickname: m.nickname, avatar: '' }); }) : undefined}
      />

      <IcebreakerSheet
        user={icebreakerUser}
        onClose={() => setIcebreakerUser(null)}
        onSend={handleSend}
        requestsRemaining={requestsRemaining}
        limitKnown={limitKnown}
      />

      <IcebreakerRequestsSheet
        open={requestsSheetOpen}
        incoming={incomingRequests}
        users={visibleUsers}
        onAccept={acceptIncomingRequest}
        onDecline={declineIncomingRequest}
        onClose={() => setRequestsSheetOpen(false)}
        loadError={requestsError}
        onRetry={() => { void refreshRequests(); }}
      />

      <AnimatePresence>
        {moodOpen && (
          <motion.div
            role="dialog" aria-modal="true" aria-label="Choose your mood"
            className="tap-targets-44 fixed inset-0 bg-black/60 z-[200] flex items-end justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setMoodOpen(false)}
          >
            <motion.div
              className="glass-panel w-full max-w-md rounded-t-3xl p-5 pb-8"
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-bold text-white mb-3">Your mood</h3>
              <div className="flex flex-col gap-2">
                {(Object.keys(MOOD_META) as MoodStatus[]).map((mood) => (
                  <button
                    key={mood}
                    onClick={() => { void updateSettings({ mood }); setMoodOpen(false); }}
                    className={`min-h-11 flex items-center gap-2 p-2.5 rounded-xl border text-left transition ${settings.mood === mood ? 'border-neon-purple bg-neon-purple/10' : 'border-white/10 bg-white/[0.02]'}`}
                  >
                    <span>{MOOD_META[mood].emoji}</span>
                    <span className="text-sm text-white flex-1">{MOOD_META[mood].label}</span>
                    {settings.mood === mood && <Check className="w-4 h-4 text-neon-purple" />}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dobOpen && (
          <DateOfBirthPrompt
            reason="Orbit is only for people 18 and older, so it needs your date of birth before showing you to people nearby. Only your age is used, never the date."
            onCancel={() => setDobOpen(false)}
            onSaved={() => setDobOpen(false)}
            onSubmit={submitDateOfBirth}
          />
        )}
      </AnimatePresence>

      <OrbitSettingsSheet
        open={settingsOpen}
        settings={settings}
        hasDateOfBirth={hasDateOfBirth}
        blockedUsers={blockedUsers}
        onClose={() => setSettingsOpen(false)}
        onUpdate={updateSettings}
        onUnblock={unblockUser}
        onSubmitDateOfBirth={submitDateOfBirth}
        onEditProfile={profile ? () => { setSettingsOpen(false); setEditProfileOpen(true); } : undefined}
      />

      {editProfileOpen && profile && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm overflow-y-auto" onClick={() => setEditProfileOpen(false)}>
          <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <OrbitProfileSetupSheet existing={profile} onCreate={createProfile} onCancel={() => setEditProfileOpen(false)} />
          </div>
        </div>
      )}

    </div>
  );
}
