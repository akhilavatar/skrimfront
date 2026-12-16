import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Settings2, Users, Sparkles, X, Mic, LogIn, MapPin, MapPinOff, FlaskConical, Inbox } from 'lucide-react';
import { useOrbit, OrbitUser } from '../hooks/useOrbit';
import { OrbitUserCard } from '../components/orbit/OrbitUserCard';
import { IcebreakerSheet } from '../components/orbit/IcebreakerSheet';
import { IcebreakerRequestsSheet } from '../components/orbit/IcebreakerRequestsSheet';
import { OrbitSettingsSheet } from '../components/orbit/OrbitSettingsSheet';
import { getLoveMe } from '../lib/loveApi';
import { OrbitProfileSetupSheet } from '../components/orbit/OrbitProfileSetupSheet';
import { OrbitAvatar } from '../components/orbit/OrbitAvatar';
import { MOOD_META, mockActivityRooms, mockOrbitEvents, IcebreakerType, ActivityRoom } from '../lib/mock/mockOrbit';
import { useVoiceRoomStore, VoiceRoomData } from '../store/voiceRoomStore';
import { ReportUserSheet } from '../components/ReportUserSheet';
import { FollowButton } from '../components/ui';
import { getRevealedUserIdForPublicId } from '../lib/orbitReveal';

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
  const [requestsSheetOpen, setRequestsSheetOpen] = useState(false);
  const [activeRoomModal, setActiveRoomModal] = useState<ActivityRoom | null>(null);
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
  const { setActiveRoom } = useVoiceRoomStore();
  const pendingIncomingCount = incomingRequests.filter((r) => r.status === 'sent').length;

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

  const handleJoinRoom = (room: ActivityRoom) => {
    const roomData: VoiceRoomData = {
      id: `room_${room.id}`,
      title: room.name,
      community: 'Orbit',
      atmosphere: 'nebula',
      startedAt: Date.now() - 5 * 60 * 1000,
      isLive: true,
      isLocked: false,
      speakers: [
        { id: 's1', name: 'Host', initial: room.emoji, role: 'host', muted: false, speaking: false },
      ],
      listeners: Array.from({ length: Math.min(room.orbitCount - 1, 8) }, (_, i) => ({
        id: `l${i + 1}`,
        initial: String.fromCharCode(65 + i),
      })),
      totalListeners: room.orbitCount,
    };
    setActiveRoom(roomData, 'pre-entry');
    setActiveRoomModal(null);
  };

  const handleSend = (type: IcebreakerType) => {
    if (!icebreakerUser) {
      return Promise.resolve({ ok: false as const, reason: 'error' as const, message: 'No recipient selected.' });
    }
    return sendRequest(icebreakerUser.publicId, type);
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-hidden relative">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/5 shrink-0">
        <div>
          <h1 className="text-xl font-black text-glow-purple">Orbit</h1>
          <p className="text-[11px] text-white/40">People orbit, by interest — not followers</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className="min-h-11 text-[11px] font-bold px-2.5 py-1 rounded-full glass-panel active:scale-95 transition whitespace-nowrap"
            style={{ color: myMood.color }}
            aria-label="Change your Orbit mood"
            title="Change your mood"
          >
            {myMood.emoji} {myMood.label} ▾
          </button>
          <button
            onClick={() => setRequestsSheetOpen(true)}
            className="min-h-11 relative p-2 rounded-full glass-panel min-w-11 inline-flex items-center justify-center"
            aria-label="Icebreaker requests"
          >
            <Inbox className="w-4 h-4 text-white/70" />
            {pendingIncomingCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-neon-purple text-black text-[10px] font-black flex items-center justify-center">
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
            <button onClick={() => window.location.reload()} className="min-h-11 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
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
              onClick={() => setSettingsOpen(true)}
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
            <button onClick={() => window.location.reload()} className="min-h-11 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
          </div>
        ) : (
          <>
            {/* Radius / count bar */}
        <div className="px-4 py-3 flex items-center justify-between">
          <p className="text-xs text-white/50">
            <span className="text-white font-bold">{visibleUsers.length}</span> people within{' '}
            <span className="text-neon-blue font-bold">{settings.radiusKm} km</span>
          </p>
          <p className="text-[11px] text-white/55">
            {dailyLimit === null || !isFinite(requestsRemaining) ? 'Unlimited icebreakers' : `${requestsRemaining}/${dailyLimit} icebreakers left today`}
          </p>
        </div>

        {/* Orbit events */}
        {mockOrbitEvents.length > 0 && (
          <div className="px-4 mb-4">
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {mockOrbitEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="glass-panel rounded-2xl p-3 min-w-[200px] shrink-0 flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-1.5 text-xs text-white/60">
                    <Sparkles className="w-3.5 h-3.5 text-neon-purple" />
                    {evt.text}
                  </div>
                  <p className="text-sm font-bold">{evt.cta}</p>
                  <button
                    onClick={() => {
                      const matchedRoom = mockActivityRooms.find((r) =>
                        evt.text.toLowerCase().includes(r.name.split(' ')[0].toLowerCase())
                      ) || mockActivityRooms[0];
                      setActiveRoomModal(matchedRoom);
                    }}
                    className="min-h-11 self-start text-[11px] font-bold text-neon-blue mt-1"
                  >
                    Join →
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Activity rooms (hidden until real rooms exist) */}
        {mockActivityRooms.length > 0 && (
        <div className="px-4 mb-4">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-white/55 mb-2 flex items-center gap-1.5">
            <Users className="w-3 h-3" /> Activity Rooms
            <span className="normal-case tracking-normal text-amber-300/80 font-bold">· demo</span>
          </p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {mockActivityRooms.map((room) => (
              <button
                key={room.id}
                onClick={() => setActiveRoomModal(room)}
                className="min-h-11 glass-panel rounded-xl px-3 py-2 min-w-[110px] shrink-0 text-left active:scale-95 transition"
              >
                <p className="text-lg">{room.emoji}</p>
                <p className="text-xs font-bold truncate">{room.name}</p>
                <p className="text-[10px] text-white/40">{room.orbitCount} orbit</p>
              </button>
            ))}
          </div>
        </div>
        )}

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
                  {getRevealedUserIdForPublicId(m.publicId) && <FollowButton userId={getRevealedUserIdForPublicId(m.publicId)!} />}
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

        {/* Orbit people list */}
        <div className="px-4">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-white/55 mb-2">
            Orbit People
          </p>
          <div className="flex flex-col gap-2">
            {visibleUsers.length === 0 ? (
              <div className="glass-panel rounded-2xl p-6 text-center text-white/40 text-sm">
                No one matches your filters right now. Try widening your radius.
              </div>
            ) : (
              visibleUsers.map((user) => {
                const status = requestStatusFor(user.publicId);
                const incomingReq = status === 'received' ? incomingRequestFor(user.publicId) : undefined;
                return (
                  <OrbitUserCard
                    key={user.publicId}
                    user={user}
                    status={status}
                    incomingType={incomingReq?.type}
                    onOpenIcebreaker={setIcebreakerUser}
                    onOpenProfile={handleOpenProfile}
                    onStartChat={handleStartChat}
                    onBlock={blockUser}
                    onAccept={incomingReq ? () => acceptIncomingRequest(incomingReq.id) : undefined}
                    onDecline={incomingReq ? () => declineIncomingRequest(incomingReq.id) : undefined}
                  />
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
      />

      <IcebreakerSheet
        user={icebreakerUser}
        onClose={() => setIcebreakerUser(null)}
        onSend={handleSend}
        requestsRemaining={requestsRemaining}
      />

      <IcebreakerRequestsSheet
        open={requestsSheetOpen}
        incoming={incomingRequests}
        users={visibleUsers}
        onAccept={acceptIncomingRequest}
        onDecline={declineIncomingRequest}
        onClose={() => setRequestsSheetOpen(false)}
      />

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

      {/* Activity Room Modal */}
      {activeRoomModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={() => setActiveRoomModal(null)}>
          <div
            className="w-full max-w-lg glass-panel rounded-t-3xl p-6 pb-10 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{activeRoomModal.emoji}</span>
                <div>
                  <p className="font-black text-lg text-white">{activeRoomModal.name}</p>
                  <p className="text-[11px] text-white/40">{activeRoomModal.orbitCount} people orbit in this room</p>
                </div>
              </div>
              <button aria-label="Close" onClick={() => setActiveRoomModal(null)} className="min-h-11 p-2 rounded-full glass-panel min-w-11 inline-flex items-center justify-center">
                <X className="w-4 h-4 text-white/60" />
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 rounded-xl px-3 py-2">
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
              Demo room — preview only, not a real live voice room yet
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => handleJoinRoom(activeRoomModal)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm text-black bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple active:scale-95 transition"
              >
                <Mic className="w-4 h-4" /> Join as Speaker
              </button>
              <button
                onClick={() => handleJoinRoom(activeRoomModal)}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm text-white glass-panel active:scale-95 transition"
              >
                <LogIn className="w-4 h-4" /> Join as Listener
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
