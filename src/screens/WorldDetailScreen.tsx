import { COLORS } from '../constants/colors';
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useScroll, useTransform } from "motion/react";
import { PulseSendSheet } from "../components/PulseSheets";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { MoreVertical, Bell, Share2, Users, MapPin, Calendar, Check, Volume2, X, Lock, ChevronRight, Plus, Trash2, ChevronLeft, Mic, Circle } from 'lucide-react';
import { ownerChecklist, isOwnerChecklistHidden, hideOwnerChecklist, whatsAppInviteUrl } from "../lib/worldRound9";
import { useWorlds, useWorldMembership, getPendingRequests, approveJoinRequest, denyJoinRequest, updateWorldAtmosphere, changeRole } from "../hooks/useWorldMembership";
import * as worldWikiApi from "../lib/worldWikiApi";
import { WorldWikiApiError } from "../lib/worldWikiApi";
import * as worldsApi from "../lib/worldsApi";
import { FollowButton } from "../components/ui";
import { WorldsApiError } from "../lib/worldsApi";
import { listResolvedContacts, type ResolvedContact } from "../lib/contactResolution";
import { CommunityFeed } from "../components/CommunityFeed";
import { PaymentModal } from "../components/PaymentModal";
import { useVoiceRoomStore, myRealUserId } from "../store/voiceRoomStore";
import { WORLD_ATMOSPHERES, WORLD_ATMOSPHERES_MAP as PRESET_ATMOSPHERES } from "../constants/worldAtmospheres";
import { WorldLobby3D } from "../components/worlds/WorldLobby3D";
import { worldCategoryMeta, formatRupees, formatCount } from "../constants/worldCategories";
import { warmAuthorDirectory, getCachedAuthor } from "../lib/pulseContentApi";
import { createPortal } from "react-dom";
import { useAuthStore } from "../store/authStore";
import { friendlyError } from "../lib/friendlyError";
import { JoinRequestsSheet } from "../components/worlds/JoinRequestsSheet";
// Sanatana Dharma round 1: the Yuga Yatra layer, loaded only when opened.
const YugaYatra = React.lazy(() => import("../components/dharma/YugaYatra"));
// Gyana Kosha: the World's library, loaded only when opened.
const GyanaKosha = React.lazy(() => import("../components/dharma/kosha/GyanaKosha"));

export default function WorldDetailScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { communities: ALL_COMMUNITIES = [], loading, error, refresh: refreshList } = useWorlds();
  const listWorld = ALL_COMMUNITIES.find((c) => c.id === id);
  // A World that isn't in your list (a private World you haven't joined, or
  // a link someone shared) is loaded on its own, so the page can show a
  // "request to join" card — or "not found" if it was deleted — instead of
  // spinning on "Loading world details..." forever.
  const [single, setSingle] = useState<worldsApi.WorldSummary | null>(null);
  const [singleState, setSingleState] = useState<"idle" | "loading" | "not_found" | "error">("idle");
  const [singleError, setSingleError] = useState<string | null>(null);
  const loadSingle = React.useCallback(() => {
    if (!id) return;
    setSingleState("loading");
    worldsApi
      .getWorldSummary(id)
      .then((w) => { setSingle(w); setSingleState("idle"); })
      .catch((err: any) => {
        if (err instanceof WorldsApiError && err.code === "not_found") setSingleState("not_found");
        else { setSingleError(err?.message || "Couldn't load this World."); setSingleState("error"); }
      });
  }, [id]);
  useEffect(() => {
    if (!loading && !listWorld && id) loadSingle();
  }, [loading, listWorld, id, loadSingle]);
  const world: any = listWorld ?? single;
  const refresh = async () => {
    await refreshList();
    if (!listWorld) loadSingle();
  };
  const [showReport, setShowReport] = useState(false);
  const { joined, join, leave, deleteWorld, level, role, daysActive, pending, requestJoin, cancelRequest } = useWorldMembership(
    world?.id || "",
  );
  // Low round 11 (JRN-B26): admins of a private World see how many join
  // requests wait, on the About tab where they're answered.
  const [joinRequestCount, setJoinRequestCount] = useState(0);
  // Improvements round 3 (WLD-I01): "Requests (n)" in the header opens the
  // inbox sheet; the "asked to join" notification opens it with ?requests=1.
  const [showRequestsSheet, setShowRequestsSheet] = useState(() => new URLSearchParams(location.search).get("requests") === "1");
  useEffect(() => {
    if (!world?.id || !world.isPrivate || level !== "admin") { setJoinRequestCount(0); return; }
    let alive = true;
    getPendingRequests(world.id).then((r) => { if (alive) setJoinRequestCount(r.length); }).catch(() => {});
    return () => { alive = false; };
  }, [world?.id, world?.isPrivate, level]);
  const colors = world
    ? (PRESET_ATMOSPHERES[world.atmosphere] || PRESET_ATMOSPHERES.slate)
    : PRESET_ATMOSPHERES.slate;

  const [activeTab, setActiveTab] = useState("world");
  // Sanatana Dharma round 1: ?yatra=1 opens the Yuga Yatra over this page, so
  // the phone's back button closes it.
  const yatraOpen = new URLSearchParams(location.search).get("yatra") === "1";
  /** Where the Yuga Yatra opens (a story or Gita verse from the library), if anywhere. */
  const yatraAt = new URLSearchParams(location.search).get("at") || undefined;
  const openYatra = () => navigate(`${location.pathname}?yatra=1`, { state: { yatraPushed: true } });
  // Gyana Kosha: ?kosha=1 opens the library the same way.
  const koshaOpen = new URLSearchParams(location.search).get("kosha") === "1";
  const openKosha = () => navigate(`${location.pathname}?kosha=1`, { state: { koshaPushed: true } });
  const closeKosha = () => {
    if ((location.state as { koshaPushed?: boolean } | null)?.koshaPushed) navigate(-1);
    else navigate(location.pathname, { replace: true });
  };
  /** From the library into the Yuga Yatra (a story or a Gita verse); back returns to the library. */
  const yatraFromKosha = (at: string) => navigate(`${location.pathname}?yatra=1&at=${encodeURIComponent(at)}`, { state: { yatraPushed: true } });
  const closeYatra = () => {
    if ((location.state as { yatraPushed?: boolean } | null)?.yatraPushed) navigate(-1);
    else navigate(location.pathname, { replace: true });
  };
  const [bellActive, setBellActive] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPortalAnimating, setIsPortalAnimating] = useState(true);

  // Flow states
  const [isJoining, setIsJoining] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [isRejoin, setIsRejoin] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [showDisablePaidConfirm, setShowDisablePaidConfirm] = useState(false);
  const [disablingPaidAccess, setDisablingPaidAccess] = useState(false);
  const [disablePaidError, setDisablePaidError] = useState<string | null>(null);
  const [disablePaidSuccessNote, setDisablePaidSuccessNote] = useState<string | null>(null);
  const [disablePaidMemberCount, setDisablePaidMemberCount] = useState<number | null>(null);
  const [loadingDisablePaidMemberCount, setLoadingDisablePaidMemberCount] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showWorldSettings, setShowWorldSettings] = useState(false);
  const [previewAtmosphere, setPreviewAtmosphere] = useState("");
  // 3D round W3: the 3D lobby's look, picked with the colours.
  const [previewLobbyTheme, setPreviewLobbyTheme] = useState<"plaza" | "garden" | "night">("plaza");
  const [savingAtmosphere, setSavingAtmosphere] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [particles, setParticles] = useState<
    { id: number; angle: number; speed: number }[]
  >([]);

  const [showShareSheet, setShowShareSheet] = useState(false);
  const handleShareWorld = () => {
    setShowShareSheet(true);
  };

  // Improvements round 9 (WLD-I07): "Go live" sits in the header next to the
  // bell, so starting (or joining) a voice room is one tap from the top.
  const voiceRemote = useVoiceRoomStore((s) => s.remoteSession);
  const voiceActiveRoom = useVoiceRoomStore((s) => s.activeRoom);
  const headerRoomLive =
    !!world && ((voiceActiveRoom?.worldId === world.id && !!voiceActiveRoom?.isLive) ||
      (voiceRemote?.worldId === world.id && !!voiceRemote?.session));
  const handleGoLive = () => {
    if (!world) return;
    const store = useVoiceRoomStore.getState();
    const opts = {
      title: (voiceRemote?.worldId === world.id && voiceRemote?.session?.title) || world.voiceRoomTitle || `${world.name} Voice Room`,
      community: world.name,
      atmosphere: world.atmosphere || "nebula",
      isPaidWorld: world.paid,
    };
    if (voiceActiveRoom?.worldId === world.id && voiceActiveRoom.isLive) {
      useVoiceRoomStore.setState({ status: "pre-entry" });
    } else if (headerRoomLive) {
      store.previewJoinWorldRoom(world.id, opts);
    } else {
      store.previewStartWorldRoom(world.id, opts);
    }
  };

  useEffect(() => {
    setTimeout(() => {
      setIsPortalAnimating(false);
    }, 400);

    const handleOpenPayment = () => setShowPaymentModal(true);
    window.addEventListener("open_payment_modal", handleOpenPayment);
    return () =>
      window.removeEventListener("open_payment_modal", handleOpenPayment);
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollTop > 200) {
      setScrolled(true);
    } else {
      setScrolled(false);
    }
  };

  const fireParticles = () => {
    const newParticles = Array.from({ length: 12 }).map((_, i) => ({
      id: Date.now() + i,
      angle: i * 30 * (Math.PI / 180),
      speed: 50 + Math.random() * 50,
    }));
    setParticles(newParticles);
    setTimeout(() => setParticles([]), 400);
  };

  const handleJoinClick = () => {
    if (joined || isJoining || pending) return;
    setActionError(null);

    if (world.isPrivate) {
      requestJoin().catch((err: any) => {
        setActionError(err?.message || "Failed to send join request. Please try again.");
      });
      fireParticles();
      return;
    }

    if (world.paid) {
      setShowPaymentModal(true);
      return;
    }

    setIsJoining(true);
    fireParticles();

    // Trigger hero pulse animation
    window.dispatchEvent(new Event("world_hero_pulse"));

    // Sequence
    setTimeout(async () => {
      // End of phase 1 & 2 -> trigger phase 3 & 4
      try {
        const rejoined = await join();
        setIsRejoin(rejoined);
        setShowWelcome(true);
        // Auto close welcome after 3s
        setTimeout(() => setShowWelcome(false), 3000);
      } catch (err: any) {
        setActionError(err?.message || "Failed to join this world. Please try again.");
      } finally {
        setIsJoining(false);
      }
    }, 1400); // Welcome moment at 1400ms
  };

  const handlePaymentSuccess = async () => {
    setShowPaymentModal(false);
    setActionError(null);
    try {
      const rejoined = await join();
      setIsRejoin(rejoined);
      setShowWelcome(true);
      fireParticles();
      window.dispatchEvent(new Event("world_hero_pulse"));
      setTimeout(() => setShowWelcome(false), 3000);
    } catch (err: any) {
      setActionError(err?.message || "Payment succeeded, but joining this world failed. Please try again.");
    }
  };

  const handleLeaveConfirm = () => {
    setShowLeaveConfirm(false);
    setIsLeaving(true);
    setActionError(null);

    // Phase 1: Detach
    window.dispatchEvent(new Event("world_hero_shrink"));

    setTimeout(async () => {
      // Phase 3 & 4
      fireParticles(); // Reverse burst visually simulation
      try {
        await leave();
        setShowToast(true);
        setTimeout(() => setShowToast(false), 4000);
      } catch (err: any) {
        setActionError(err?.message || "Failed to leave this world. Please try again.");
      } finally {
        setIsLeaving(false);
      }
    }, 1100);
  };

  const handleDeleteWorld = () => {
    if (deleteConfirmText.trim().toLowerCase() !== world.name.trim().toLowerCase()) return;
    setIsDeleting(true);
    setActionError(null);
    setTimeout(async () => {
      try {
        await deleteWorld();
        setShowDeleteConfirm(false);
        navigate("/worlds", { replace: true });
      } catch (err: any) {
        setActionError(err?.message || "Failed to delete this world. Please try again.");
      } finally {
        setIsDeleting(false);
      }
    }, 600);
  };

  // Phase 17b (Monetization Pass A) — real POST /worlds/:worldId/disable-paid-access.
  // Owner-only server-side (stricter than the shared admin `level` cutoff
  // used elsewhere on this screen), so the confirm sheet is only reachable
  // via the menu button below, itself gated on `role === "owner"`.
  useEffect(() => {
    if (!showDisablePaidConfirm || !world?.id) return;
    let active = true;
    setLoadingDisablePaidMemberCount(true);
    worldsApi
      .getWorldEarnings(world.id)
      .then((earnings) => {
        if (active) setDisablePaidMemberCount(earnings.totalPaidMembers);
      })
      .catch(() => {
        // Non-blocking — the confirm sheet still works without this count,
        // it just omits the "current paid members" line below.
        if (active) setDisablePaidMemberCount(null);
      })
      .finally(() => {
        if (active) setLoadingDisablePaidMemberCount(false);
      });
    return () => { active = false; };
  }, [showDisablePaidConfirm, world?.id]);

  const handleDisablePaidAccess = async () => {
    if (!world?.id || disablingPaidAccess) return;
    setDisablingPaidAccess(true);
    setDisablePaidError(null);
    try {
      const result = await worldsApi.disablePaidAccess(world.id);
      await refresh();
      setShowDisablePaidConfirm(false);
      setDisablePaidSuccessNote(result.note);
      setTimeout(() => setDisablePaidSuccessNote(null), 6000);
    } catch (err: any) {
      setDisablePaidError(err instanceof WorldsApiError ? err.message : "Failed to disable paid access. Please try again.");
    } finally {
      setDisablingPaidAccess(false);
    }
  };

  const handleApplyAtmosphere = async () => {
    if (!world || !previewAtmosphere || savingAtmosphere) return;
    setSavingAtmosphere(true);
    setActionError(null);
    try {
      await updateWorldAtmosphere(world.id, previewAtmosphere, previewLobbyTheme);
      await refresh();
      setShowWorldSettings(false);
    } catch (err: any) {
      setActionError(err?.message || "Failed to update world branding. Please try again.");
    } finally {
      setSavingAtmosphere(false);
    }
  };

  if (!world && singleState === "not_found") {
    return (
      <div className="w-full h-full bg-[#0A0A12] flex flex-col items-center justify-center py-20 text-center px-8" data-testid="world-not-found">
        <div className="text-4xl mb-3">🌫️</div>
        <p className="text-white font-bold mb-1">This World doesn't exist</p>
        <p className="text-white/50 text-sm mb-5">It may have been deleted by its owner, or the link is wrong.</p>
        <button onClick={() => navigate("/worlds", { replace: true })} className="min-h-11 px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Browse Worlds</button>
      </div>
    );
  }

  if (!world && (error || singleState === "error")) {
    return (
      <div className="w-full h-full bg-[#0A0A12] flex flex-col items-center justify-center py-20 text-center px-8">
        <p className="text-red-400 font-medium mb-3">{singleError || error}</p>
        <button onClick={() => { refreshList(); loadSingle(); }} className="min-h-11 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
      </div>
    );
  }

  if (!world) {
    return (
      <div className="w-full h-full bg-[#0A0A12] flex flex-col items-center justify-center py-20 text-center px-8">
        <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-4" />
        <p className="text-white/60 text-sm">Loading world details...</p>
      </div>
    );
  }

  // Private World you're not in: only the card + "Request to Join".
  const lockedOut = world.isPrivate && !(joined || world.joined);

  if (isPortalAnimating) {
    return (
      <div className="fixed inset-0 z-[200] bg-[#0A0A14] flex items-center justify-center overflow-hidden">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, borderRadius: "50%" }}
          animate={{ scale: 10, opacity: 1, borderRadius: "0%" }}
          transition={{ duration: 0.4, ease: "circIn" }}
          className="w-40 h-40"
          style={{
            background: `linear-gradient(to bottom, ${colors[0]}, ${colors[0]}40)`,
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="w-full h-full bg-[#0A0A14] overflow-y-auto text-white relative pb-[calc(var(--bottom-nav-h)+3rem)]"
      onScroll={handleScroll}
      ref={scrollRef}
    >
      {/* Top Nav */}
      <div
        className={`sticky top-0 inset-x-0 z-50 pt-safe-top transition-all duration-300 ${scrolled ? "bg-[#0A0A14] border-b border-white/5" : "bg-transparent"}`}
      >
        <div className="flex items-center justify-between px-4 h-14">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="min-w-11 min-h-11 -ml-2 rounded-full flex items-center justify-center bg-black/20 backdrop-blur-md hover:bg-black/40 transition-colors"
          >
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>

          <AnimatePresence>
            {scrolled && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex items-center gap-2"
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold"
                  style={{
                    background: `linear-gradient(to bottom right, ${colors[0]}, ${colors[1]})`,
                  }}
                >
                  {world.initials}
                </div>
                <span className="font-bold">{world.name}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {level === "admin" && world.isPrivate && joinRequestCount > 0 && (
            <button
              type="button"
              onClick={() => setShowRequestsSheet(true)}
              aria-label={`${joinRequestCount} join ${joinRequestCount === 1 ? "request" : "requests"}, open`}
              className="ml-auto mr-3 min-h-10 px-3 rounded-full bg-neon-purple text-black text-xs font-bold flex items-center gap-1"
            >
              Requests ({joinRequestCount})
            </button>
          )}
          {showRequestsSheet && level === "admin" && world.isPrivate && (
            <JoinRequestsSheet
              worldId={world.id}
              worldName={world.name}
              onClose={() => setShowRequestsSheet(false)}
              onCountChange={setJoinRequestCount}
            />
          )}

          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              aria-label="More options"
              className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center bg-black/20 backdrop-blur-md hover:bg-black/40 transition-colors"
            >
              <MoreVertical className="w-5 h-5 text-white" />
            </button>

            <AnimatePresence>
              {showMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  className="absolute top-12 right-0 w-48 bg-skrim-surface-2 border border-white/10 rounded-2xl shadow-xl overflow-hidden py-1 z-50"
                >
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      handleShareWorld();
                    }}
                    className="w-full text-left px-4 py-3 text-sm text-white hover:bg-white/5 transition-colors"
                  >
                    Share this World
                  </button>
                  {joined && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        navigate(`/world/${world.id}/subscription`);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-white hover:bg-white/5 transition-colors font-bold"
                    >
                      My Membership
                    </button>
                  )}
                  {role !== "owner" && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        setShowReport(true);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-red-500 border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      Report World
                    </button>
                  )}
                  {role === "owner" && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        navigate(`/world/${world.id}/monetize`);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-premium-gold hover:bg-white/5 transition-colors font-bold flex items-center justify-between"
                    >
                      Paid Access <span>💎</span>
                    </button>
                  )}
                  {level === "admin" && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        navigate(`/world/${world.id}/earnings`);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-premium-gold hover:bg-white/5 transition-colors font-bold flex items-center justify-between"
                    >
                      World Earnings <span>📊</span>
                    </button>
                  )}
                  {joined && <button
                    onClick={() => {
                      setShowMenu(false);
                      navigate(`/world/${world.id}/signals`);
                    }}
                    className="w-full text-left px-4 py-3 text-sm text-white hover:bg-white/5 transition-colors border-b border-white/5 flex items-center justify-between"
                  >
                    Notifications <Bell size={14} className="text-skrim-muted" />
                  </button>}
                  {level === "admin" && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        setPreviewAtmosphere(world.atmosphere);
                        setPreviewLobbyTheme(world.lobbyTheme === "garden" || world.lobbyTheme === "night" ? world.lobbyTheme : "plaza");
                        setShowWorldSettings(true);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-skrim-grey hover:bg-white/5 transition-colors border-b border-white/5 flex items-center justify-between"
                    >
                      World Settings <span>🎨</span>
                    </button>
                  )}
                  {world.paid && role === "owner" && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        setDisablePaidError(null);
                        setDisablePaidMemberCount(null);
                        setShowDisablePaidConfirm(true);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-red-500 hover:bg-white/5 transition-colors font-bold"
                    >
                      Disable Paid Access
                    </button>
                  )}
                  {level === "admin" && (
                    <button
                      onClick={() => {
                        setShowMenu(false);
                        setDeleteConfirmText("");
                        setShowDeleteConfirm(true);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-red-500 hover:bg-red-500/10 transition-colors font-bold flex items-center justify-between"
                    >
                      Delete World <span>🗑</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <HeroSection world={world} colors={colors} />

      {/* Action Bar (Sticky) */}
      <div className="sticky top-[env(safe-area-inset-top,20px)+56px] z-40 bg-[#0A0A14]/90 backdrop-blur-xl border-b border-white/5 px-4 py-3 flex items-center gap-3 mt-4">
        <div className="flex-1 relative">
          <AnimatePresence>
            {particles.length > 0 && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-1 h-1 z-0">
                {particles.map((p) => (
                  <motion.div
                    key={p.id}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                    animate={{
                      x: Math.cos(p.angle) * p.speed,
                      y: Math.sin(p.angle) * p.speed,
                      opacity: 0,
                      scale: 0.2,
                    }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="absolute w-2 h-2 rounded-full"
                    style={{ background: colors[0], filter: "blur(1px)" }}
                  />
                ))}
              </div>
            )}
          </AnimatePresence>

          <motion.button
            onClick={() =>
              joined ? setShowLeaveConfirm(true) : handleJoinClick()
            }
            animate={{ scale: isJoining || isLeaving ? 0.95 : 1 }}
            className={`w-full h-12 rounded-full font-bold text-[15px] flex items-center justify-center transition-all relative z-10 ${
              joined
                ? "bg-transparent border border-[rgba(255,255,255,0.2)] text-white hover:bg-white/5"
                : pending
                  ? "bg-transparent border border-white/10 text-white/50"
                  : world.paid
                    ? "text-black shadow-[0_4px_20px_rgba(212,175,55,0.4)] bg-gradient-to-r from-premium-gold to-premium-gold-light overflow-hidden"
                    : "text-white shadow-[0_4px_20px_rgba(0,0,0,0.3)]"
            }`}
            style={
              !joined && !world.paid && !pending
                ? {
                    background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})`,
                  }
                : {}
            }
            disabled={isJoining || isLeaving || pending}
          >
            {/* Gold shimmer animation */}
            {!joined && world.paid && !pending && (
              <motion.div
                animate={{ x: ["-200%", "200%"] }}
                transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
                className="absolute inset-0 z-0 bg-gradient-to-r from-transparent via-white/40 to-transparent w-full"
              />
            )}
            <span className="relative z-10 flex items-center justify-center pointer-events-none">
              {isJoining ? (
                <span className="flex items-center gap-2 text-current">
                  Joining<span className="animate-pulse">...</span>
                </span>
              ) : joined ? (
                <>
                  <Check className="w-4 h-4 mr-2" /> In this World
                </>
              ) : pending ? (
                "Request Sent"
              ) : world.isPrivate ? (
                "🔒 Request to Join"
              ) : world.paid ? (
                <>
                  💎 <span className="mx-2">Join · {formatRupees(world.price)} one-time</span>
                </>
              ) : (
                "Join World"
              )}
            </span>
          </motion.button>
          {/* Medium round 7 (WLD-B06): a waiting request can be withdrawn. */}
          {pending && !joined && (
            <button
              onClick={() => {
                setActionError(null);
                cancelRequest().catch((err: any) => setActionError(err?.message || "Couldn't cancel your request. Please try again."));
              }}
              className="w-full mt-1 text-[12px] font-bold text-white/60 hover:text-white py-2"
            >
              Cancel request
            </button>
          )}
        </div>


        {joined && <button
          onClick={() => navigate(`/world/${world.id}/signals`)}
          aria-label="World notifications"
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all shrink-0 ${
            bellActive || joined
              ? "bg-white/10 text-white shadow-[0_0_15px_rgba(255,255,255,0.1)] border border-white/20"
              : "bg-skrim-surface-4 text-white/50 border border-white/5 hover:bg-white/5"
          }`}
        >
          <Bell
            className="w-5 h-5"
            fill={bellActive || joined ? "currentColor" : "none"}
          />
        </button>}

        {joined && (
          <button
            onClick={handleGoLive}
            aria-label={headerRoomLive ? "Join the live voice room" : "Go live in a voice room"}
            className={`h-12 px-3 rounded-full flex items-center justify-center gap-1.5 transition-all shrink-0 text-[12px] font-bold border ${
              headerRoomLive
                ? "bg-skrim-error/15 text-skrim-error border-skrim-error/40"
                : "bg-skrim-surface-4 text-white/80 border-white/5 hover:bg-white/10"
            }`}
          >
            {headerRoomLive ? <Circle className="w-2.5 h-2.5 fill-current animate-pulse" /> : <Mic className="w-4 h-4" />}
            {headerRoomLive ? "Live" : "Go live"}
          </button>
        )}

        <button
          onClick={handleShareWorld}
          aria-label="Share this World"
          className="w-12 h-12 rounded-full bg-skrim-surface-4 text-white/70 border border-white/5 flex items-center justify-center hover:bg-white/10 transition-all shrink-0"
        >
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      {lockedOut ? (
        <div className="px-4 py-10" data-testid="world-private-card">
          <div className="bg-skrim-surface-4 rounded-2xl p-6 border border-white/10 text-center">
            <Lock className="w-8 h-8 mx-auto mb-3 text-white/60" />
            <p className="text-white font-bold mb-1">This World is private</p>
            <p className="text-white/50 text-sm">
              {pending
                ? "Your request was sent. You'll get a notification when the owner approves it."
                : "Posts, members and voice rooms are only visible to members. Tap “Request to Join” and the owner will review it."}
            </p>
            {actionError && <p className="text-red-400 text-xs mt-3">{actionError}</p>}
          </div>
        </div>
      ) : (<>
      {/* Tabs */}
      <div className="sticky top-[env(safe-area-inset-top,20px)+128px] z-40 bg-[#0A0A14]/95 backdrop-blur-md px-4 pt-2 border-b border-white/10 flex gap-6">
        {["world", "members", "about"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={`min-h-11 pb-3 text-sm font-bold uppercase tracking-wider relative transition-colors ${activeTab === tab ? "text-white" : "text-skrim-muted"}`}
          >
            {tab}
            {tab === "about" && joinRequestCount > 0 && (
              <span className="ml-1.5 align-middle rounded-full bg-neon-purple px-1.5 py-0.5 text-xs normal-case tracking-normal text-black" aria-label={`${joinRequestCount} join ${joinRequestCount === 1 ? "request" : "requests"}`}>{joinRequestCount}</span>
            )}
            {activeTab === tab && (
              <motion.div
                layoutId="world-tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t-full"
                style={{ background: colors[0] }}
              />
            )}
          </button>
        ))}
      </div>

      <div className="px-4 py-6">
        <AnimatePresence mode="wait">
          {activeTab === "world" && (
            <div key="world">
              {/* 3D round W1 / 2.5D round 12: the World's lobby on every device; each place does what today's buttons do. */}
              <WorldLobby3D
                world={world}
                colors={colors}
                joined={!!joined}
                onVoice={handleGoLive}
                onPosts={() => document.getElementById('world-tab-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                onMembers={() => setActiveTab("members")}
                onAbout={() => setActiveTab("about")}
                onYatra={world.experience === "dharma" ? openYatra : undefined}
                onKosha={world.experience === "dharma" ? openKosha : undefined}
              />
              <div id="world-tab-content">
                <WorldTab world={world} colors={colors} joined={joined} level={level} role={role} />
              </div>
            </div>
          )}
          {activeTab === "members" && (
            <MembersTab key="members" world={world} colors={colors} joined={joined} role={role} />
          )}
          {activeTab === "about" && (
            <AboutTab key="about" world={world} colors={colors} isAdmin={level === "admin"} joined={joined} onRulesSaved={refresh} />
          )}
        </AnimatePresence>
      </div>
      </>)}

      {world.experience === "dharma" && yatraOpen && (
        <React.Suspense fallback={null}>
          <YugaYatra worldName={world.name} worldId={world.id} joined={!!joined} onClose={closeYatra} onOpenVoice={handleGoLive} at={yatraAt} onOpenKosha={openKosha} />
        </React.Suspense>
      )}
      {world.experience === "dharma" && koshaOpen && !yatraOpen && (
        <React.Suspense fallback={null}>
          <GyanaKosha
            onClose={closeKosha}
            links={{
              onStory: (ref) => yatraFromKosha(`story:${ref}`),
              onGita: (ref) => yatraFromKosha(`gita:${ref}`),
              onJyotish: () => navigate("/jyotish"),
              onYuga: (yuga) => yatraFromKosha(`yuga:${yuga}`),
            }}
          />
        </React.Suspense>
      )}

      {showReport && <ReportWorldSheet worldId={world.id} worldName={world.name} onClose={() => setShowReport(false)} />}

      {/* Welcome Overlay */}
      <AnimatePresence>
        {showWelcome && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 text-center cursor-pointer"
            onClick={() => setShowWelcome(false)}
          >
            <div
              className="absolute inset-0 z-0 opacity-90 backdrop-blur-xl"
              style={{
                background: `linear-gradient(to bottom, ${colors[0]}80, #0A0A14 80%)`,
              }}
            />

            <motion.div
              initial={{ y: -50, scale: 0 }}
              animate={{ y: 0, scale: 1 }}
              transition={{ type: "spring", damping: 12, delay: 0.1 }}
              className="relative z-10 text-6xl mb-8 drop-shadow-[0_0_20px_rgba(255,255,255,0.5)]"
            >
              ✦
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="relative z-10 text-3xl font-black mb-2 uppercase tracking-widest text-shadow-sm"
            >
              {isRejoin ? "Welcome back to" : "Welcome to"}
            </motion.h2>

            <motion.h1
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.5 }}
              className="relative z-10 text-5xl font-black mb-6 bg-clip-text text-transparent"
              style={{
                backgroundImage: `linear-gradient(to right, white, ${colors[1]})`,
              }}
            >
              {world.name}
            </motion.h1>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="relative z-10 flex flex-col items-center gap-4"
            >
              {isRejoin ? (
                <p className="text-xl text-white/90 font-medium">
                  The world missed you 🌌
                </p>
              ) : (
                <p className="text-xl text-white/90 font-medium tracking-wide">
                  You are now part of <br />
                  <strong
                    className="text-white text-2xl"
                    dangerouslySetInnerHTML={{
                      __html: world.members.toLocaleString(),
                    }}
                  />{" "}
                  members
                </p>
              )}

              <div className="bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 mt-4 flex items-center gap-2 shadow-[0_0_15px_rgba(255,255,255,0.05)]">
                <span className="text-lg">
                  {isRejoin
                    ? level === "legend"
                      ? "🏆"
                      : level === "pioneer"
                        ? "🌟"
                        : "🗺"
                    : "🗺"}
                </span>
                <span className="font-bold text-sm tracking-wide">
                  {isRejoin
                    ? `${level.charAt(0).toUpperCase() + level.slice(1)} status restored`
                    : "You joined as Explorer"}
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.5 }}
              className="relative z-10 mt-16 text-white/60 font-bold uppercase tracking-widest flex flex-col items-center text-sm"
            >
              [Start Exploring →]
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Leave Confirmation Sheet */}
      <AnimatePresence>
        {showLeaveConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowLeaveConfirm(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="sheet-panel w-full fixed bottom-0 inset-x-0 z-[120] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 px-6 pt-6 pb-safe-bottom"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">Leave {world.name}?</h3>
                <button aria-label="Close"
                  onClick={() => setShowLeaveConfirm(false)}
                  className="hit-44 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-4 mb-6 bg-white/5 p-4 rounded-2xl border border-white/5">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
                  }}
                >
                  {world.initials}
                </div>
                <div>
                  <h4 className="font-bold text-lg">{world.name}</h4>
                  <p className="text-sm text-skrim-grey font-medium flex items-center gap-1.5 mt-0.5">
                    <span>
                      {level === "legend"
                        ? "🏆 Legend"
                        : level === "pioneer"
                          ? "🌟 Pioneer"
                          : "🗺 Explorer"}
                    </span>
                    <span>·</span>
                    <span>{daysActive}d</span>
                  </p>
                </div>
              </div>

              <p className="text-skrim-grey text-sm leading-relaxed mb-8 px-2">
                You've been a {level.charAt(0).toUpperCase() + level.slice(1)}{" "}
                here for {daysActive} days. Leaving will remove you from this
                world. Your posts will remain.
              </p>

              <div className="flex flex-col gap-3 pb-4">
                <button
                  onClick={() => setShowLeaveConfirm(false)}
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-sm shadow-[0_4px_20px_rgba(0,0,0,0.4)]"
                  style={{
                    background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})`,
                  }}
                >
                  Stay in this World
                </button>
                <button
                  onClick={handleLeaveConfirm}
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-skrim-grey text-sm bg-transparent hover:bg-white/5"
                >
                  Leave World
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Disable Paid Access Sheet — real POST /worlds/:worldId/disable-paid-access */}
      <AnimatePresence>
        {showDisablePaidConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm"
              onClick={() => !disablingPaidAccess && setShowDisablePaidConfirm(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="sheet-panel w-full fixed bottom-0 inset-x-0 z-[120] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 px-6 pt-6 pb-safe-bottom"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <span className="text-red-500">⚠️</span> Disable Paid Access?
                </h3>
                <button aria-label="Close"
                  onClick={() => !disablingPaidAccess && setShowDisablePaidConfirm(false)}
                  disabled={disablingPaidAccess}
                  className="hit-44 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-skrim-surface-2 rounded-2xl border border-white/5 p-5 mb-6">
                {(loadingDisablePaidMemberCount || disablePaidMemberCount !== null) && (
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-white/60 font-medium">
                      Current paid members:
                    </span>
                    <span className="text-white font-bold text-lg">
                      {loadingDisablePaidMemberCount ? "…" : disablePaidMemberCount}
                    </span>
                  </div>
                )}
                {/* Real grandfathering behavior, verbatim from the server —
                    this schema has no subscription/expiry concept, so
                    "until their billing period ends" would be a lie. */}
                <p className="text-sm text-skrim-grey leading-relaxed mb-4">
                  Existing paid members keep their access <strong className="text-white">permanently</strong> — this can't be undone for them.
                </p>
                <p className="text-sm text-skrim-grey leading-relaxed mb-4">
                  New members joining from now on will not be asked to pay.
                </p>
                <p className="text-sm text-red-400 font-bold leading-relaxed">
                  You will stop earning revenue from new members.
                </p>
              </div>

              {disablePaidError && (
                <p className="text-[12px] text-red-400 font-medium bg-red-500/10 border border-red-500/20 rounded-lg p-2.5 mb-4">
                  {disablePaidError}
                </p>
              )}

              <div className="flex flex-col gap-3 pb-4">
                <button
                  onClick={() => !disablingPaidAccess && setShowDisablePaidConfirm(false)}
                  disabled={disablingPaidAccess}
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-black text-sm shadow-[0_4px_20px_rgba(212,175,55,0.2)] bg-gradient-to-r from-premium-gold to-premium-gold-light disabled:opacity-50"
                >
                  Keep Paid Access
                </button>
                <button
                  onClick={handleDisablePaidAccess}
                  disabled={disablingPaidAccess}
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-red-500 hover:text-white hover:bg-red-500/20 text-sm bg-red-500/10 transition-colors disabled:opacity-50"
                >
                  {disablingPaidAccess ? "Disabling…" : "Disable Paid Access"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Delete World Sheet */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm"
              onClick={() => !isDeleting && setShowDeleteConfirm(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="sheet-panel w-full fixed bottom-0 inset-x-0 z-[120] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 px-6 pt-6 pb-safe-bottom"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <span className="text-red-500">⚠️</span> Delete World?
                </h3>
                <button aria-label="Close"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                  className="hit-44 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-4 mb-6 bg-white/5 p-4 rounded-2xl border border-white/5">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
                  }}
                >
                  {world.initials}
                </div>
                <div>
                  <h4 className="font-bold text-lg">{world.name}</h4>
                  <p className="text-sm text-skrim-grey font-medium mt-0.5">
                    {world.members.toLocaleString()} members
                  </p>
                </div>
              </div>

              <div className="bg-skrim-surface-2 rounded-2xl border border-red-500/20 p-5 mb-6">
                <p className="text-sm text-red-400 font-bold leading-relaxed mb-2">
                  This permanently deletes the world for everyone.
                </p>
                <p className="text-sm text-skrim-grey leading-relaxed">
                  All posts, the voice room, and member access are removed.
                  This can't be undone.
                </p>
              </div>

              <label className="text-xs font-bold text-skrim-grey uppercase tracking-widest mb-2 block">
                Type "{world.name}" to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={world.name}
                disabled={isDeleting}
                className="w-full bg-skrim-surface-2 border border-white/10 rounded-xl px-4 py-3 text-[14px] text-white outline-none focus:border-red-500/50 transition-colors mb-6 disabled:opacity-50"
              />

              <div className="flex flex-col gap-3 pb-4">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-sm shadow-[0_4px_20px_rgba(0,0,0,0.4)] disabled:opacity-50"
                  style={{
                    background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})`,
                  }}
                >
                  Keep this World
                </button>
                <button
                  onClick={handleDeleteWorld}
                  disabled={
                    isDeleting ||
                    deleteConfirmText.trim().toLowerCase() !== world.name.trim().toLowerCase()
                  }
                  className="w-full py-4 rounded-xl font-bold uppercase tracking-widest text-white text-sm bg-red-500/90 hover:bg-red-500 transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isDeleting ? "Deleting..." : "Delete World Permanently"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* World Settings Sheet — branding (Phase 13 item 5) */}
      <AnimatePresence>
        {showWorldSettings && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm"
              onClick={() => setShowWorldSettings(false)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="sheet-panel w-full fixed bottom-0 inset-x-0 z-[120] bg-skrim-surface-3 rounded-t-3xl border-t border-white/10 px-6 pt-6 pb-safe-bottom max-h-[85vh] flex flex-col"
            >
              <div className="flex justify-between items-center mb-6 shrink-0">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <span>🎨</span> World Branding
                </h3>
                <button aria-label="Close"
                  onClick={() => setShowWorldSettings(false)}
                  className="hit-44 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 no-scrollbar">
                <div
                  className="w-full h-24 rounded-2xl mb-6 relative overflow-hidden border border-white/10 flex items-center px-5"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, ${(WORLD_ATMOSPHERES.find(a => a.id === previewAtmosphere) || WORLD_ATMOSPHERES[0]).colors[0]}, ${(WORLD_ATMOSPHERES.find(a => a.id === previewAtmosphere) || WORLD_ATMOSPHERES[0]).colors[1]} 80%)`,
                  }}
                >
                  <span className="font-bold text-white drop-shadow-md">{world.name}</span>
                </div>

                <p className="text-[10px] font-bold text-skrim-muted uppercase tracking-widest mb-3">
                  Choose Atmosphere
                </p>
                <div className="grid grid-cols-3 gap-4 content-start mb-6">
                  {WORLD_ATMOSPHERES.map((atm) => {
                    const isSelected = previewAtmosphere === atm.id;
                    return (
                      <div role="button" tabIndex={0}
                        key={atm.id}
                        onClick={() => setPreviewAtmosphere(atm.id)}
                        className="flex flex-col items-center gap-2 cursor-pointer relative group"
                      >
                        <motion.div
                          animate={{ scale: isSelected ? 1.1 : 1 }}
                          className={`w-16 h-16 rounded-2xl relative flex items-center justify-center transition-all ${isSelected ? "shadow-2xl z-10" : ""}`}
                          style={{
                            background: `radial-gradient(circle at 30% 30%, ${atm.colors[0]}, ${atm.colors[1]} 80%)`,
                            boxShadow: isSelected ? `0 0 20px ${atm.colors[0]}80` : "",
                          }}
                        >
                          <div className="absolute inset-0 rounded-2xl bg-black/10 mix-blend-overlay shadow-inner" />
                          {isSelected && <Check className="w-6 h-6 text-white relative z-10 drop-shadow-md" />}
                        </motion.div>
                        <span className={`text-[11px] font-bold ${isSelected ? "text-white" : "text-skrim-muted group-hover:text-white/80"}`}>
                          {atm.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {/* 3D round W3: the look of the World's 3D lobby. */}
                <p className="text-[10px] font-bold text-skrim-muted uppercase tracking-widest mb-3">
                  3D lobby
                </p>
                <div role="radiogroup" aria-label="3D lobby look" className="grid grid-cols-3 gap-2 mb-6">
                  {([
                    { id: "plaza", label: "Plaza", emoji: "🏛️" },
                    { id: "garden", label: "Garden", emoji: "🌳" },
                    { id: "night", label: "Night", emoji: "🌙" },
                  ] as const).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={previewLobbyTheme === t.id}
                      onClick={() => setPreviewLobbyTheme(t.id)}
                      className={`min-h-12 rounded-xl text-[12px] font-bold border flex items-center justify-center gap-1.5 ${previewLobbyTheme === t.id ? "bg-white/15 border-white/40 text-white" : "bg-white/5 border-white/10 text-skrim-muted"}`}
                    >
                      <span aria-hidden="true">{t.emoji}</span> {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleApplyAtmosphere}
                disabled={savingAtmosphere || !previewAtmosphere}
                className="w-full mt-2 mb-4 py-4 rounded-xl font-bold uppercase tracking-widest text-black text-sm bg-white hover:bg-white/90 active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                {savingAtmosphere ? "Applying…" : "✓ Apply Branding"}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Farewell Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/80 backdrop-blur-xl border border-white/10 p-4 rounded-2xl shadow-xl flex flex-col overflow-hidden"
            style={{ borderLeft: `4px solid ${colors[0]}` }}
          >
            <span className="font-bold text-white mb-1">
              You've left {world.name} 🌌
            </span>
            <span className="text-skrim-grey text-sm">
              Your {level.charAt(0).toUpperCase() + level.slice(1)} journey was
              epic.
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action Error Toast — real backend failures (join/leave/delete/branding/request) surface here instead of silently degrading */}
      <AnimatePresence>
        {actionError && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/90 backdrop-blur-xl border border-red-500/30 p-4 rounded-2xl shadow-xl flex items-start gap-3"
            style={{ borderLeft: `4px solid ${COLORS.semantic.error}` }}
          >
            <span className="text-red-400 font-bold text-sm flex-1">{actionError}</span>
            <button aria-label="Close"
              onClick={() => setActionError(null)}
              className="hit-44 w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Disable Paid Access Success Toast — surfaces the server's own grandfathering note verbatim, per this fix's instruction not to leave it a silent toggle */}
      <AnimatePresence>
        {disablePaidSuccessNote && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-2xl shadow-xl flex items-start gap-3"
            style={{ borderLeft: `4px solid ${COLORS.premium.gold}` }}
          >
            <span className="text-sm flex-1">
              <span className="font-bold text-white block mb-1">Paid access disabled</span>
              <span className="text-skrim-grey">{disablePaidSuccessNote}</span>
            </span>
            <button aria-label="Close"
              onClick={() => setDisablePaidSuccessNote(null)}
              className="hit-44 w-6 h-6 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <PaymentModal
        world={world}
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onSuccess={handlePaymentSuccess}
      />

      {/* Share Toast */}
      <AnimatePresence>
        {shareToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-[env(safe-area-inset-bottom,20px)+40px] inset-x-4 z-[150] bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-xl shadow-2xl flex items-center gap-3"
            style={{ borderLeft: `4px solid ${colors[0]}` }}
          >
            <Share2 className="w-5 h-5" style={{ color: colors[0] }} />
            <span className="font-bold text-white text-sm">{shareToast}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <PulseSendSheet
        isOpen={showShareSheet}
        onClose={() => setShowShareSheet(false)}
        post={{ id: `world_${world.id}`, caption: world.name, handle: world.name, user: world.name, image: (world as any).cover }}
        worldId={world.id}
        onShareComplete={(_type, message) => {
          // Low round 5 (WLD-B42): say what happened, e.g. "Link copied".
          setShowShareSheet(false);
          if (message) { setShareToast(message); setTimeout(() => setShareToast(null), 2500); }
        }}
      />
    </div>
  );
}

function HeroSection({
  world,
  colors,
  key,
}: {
  world: any;
  colors: string[];
  key?: React.Key;
}) {
  const [membersCount, setMembersCount] = useState(0);
  const [pulse, setPulse] = useState(false);
  const [shrink, setShrink] = useState(false);
  const { joined } = useWorldMembership(world.id);
  const voiceRoomActive = useVoiceRoomStore((st) => st.activeRoom);
  const voiceRemote = useVoiceRoomStore((st) => st.remoteSession);
  const voiceStatusHere = useVoiceRoomStore((st) => st.status);
  const voiceLive =
    (!!voiceRoomActive && voiceRoomActive.worldId === world.id && voiceRoomActive.isLive &&
      (voiceStatusHere === "active" || voiceStatusHere === "minimized")) ||
    (voiceRemote?.worldId === world.id && !!voiceRemote.session);

  useEffect(() => {
    let startTime: number;
    const animateCount = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = timestamp - startTime;
      const t = Math.min(progress / 800, 1);
      const easing = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setMembersCount(Math.floor(easing * world.members));
      if (t < 1) requestAnimationFrame(animateCount);
    };
    requestAnimationFrame(animateCount);
  }, [world.members]);

  useEffect(() => {
    const onPulse = () => {
      setPulse(true);
      setTimeout(() => setPulse(false), 500);
    };
    const onShrink = () => {
      setShrink(true);
      setTimeout(() => setShrink(false), 500);
    };
    window.addEventListener("world_hero_pulse", onPulse);
    window.addEventListener("world_hero_shrink", onShrink);

    return () => {
      window.removeEventListener("world_hero_pulse", onPulse);
      window.removeEventListener("world_hero_shrink", onShrink);
    };
  }, []);

  return (
    <div className="relative h-[40vh] min-h-[320px] w-full mt-[-60px] pt-[60px] flex flex-col justify-end overflow-hidden pb-4">
      {/* Cover photo, if the creator chose one from their gallery */}
      {(world as any).cover && (
        <div
          className="absolute inset-0 z-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${(world as any).cover})` }}
        />
      )}
      {/* Background with Atmosphere Colors */}
      <div
        className="absolute inset-0 z-0 opacity-80"
        style={{
          background: (world as any).cover
            ? `linear-gradient(to bottom, ${colors[0]}30 0%, #0A0A14CC 60%, #0A0A14 100%)`
            : `linear-gradient(to bottom, ${colors[0]}40 0%, ${colors[1]}20 60%, #0A0A14 100%)`,
        }}
      />

      {/* Animated Particles */}
      <div className="absolute inset-0 z-0">
        {Array.from({ length: pulse ? 60 : 30 }).map((_, i) => (
          <motion.div
            key={i}
            animate={
              pulse
                ? {
                    y: [0, -100],
                    opacity: [0, 1, 0],
                    x: [0, (Math.random() - 0.5) * 100],
                    scale: [1, 2, 0.5],
                  }
                : {
                    y: [-10, -50],
                    opacity: [0, 0.5, 0],
                    x: [0, (Math.random() - 0.5) * 20],
                  }
            }
            transition={
              pulse
                ? { duration: 0.8, ease: "easeOut" }
                : {
                    duration: 3 + Math.random() * 4,
                    repeat: Infinity,
                    delay: Math.random() * 5,
                  }
            }
            className="absolute w-1 h-1 bg-white rounded-full blur-[1px]"
            style={{
              left: `${Math.random() * 100}%`,
              bottom: `${Math.random() * 100}%`,
            }}
          />
        ))}
      </div>

      {/* Rotating Atmosphere Blob */}
      <motion.div
        animate={{
          rotate: 360,
          scale: pulse ? [1, 1.5, 1] : shrink ? [1, 0.95, 1] : 1,
          opacity: pulse
            ? [0.25, 0.5, 0.25]
            : shrink
              ? [0.25, 0.15, 0.25]
              : 0.25,
        }}
        transition={{
          rotate: { duration: 60, repeat: Infinity, ease: "linear" },
          scale: { duration: pulse ? 0.8 : shrink ? 0.8 : 0 },
          opacity: { duration: pulse ? 0.8 : shrink ? 0.8 : 0 },
        }}
        className="absolute top-[10%] -right-[20%] w-[80vw] h-[80vw] rounded-full blur-[80px] pointer-events-none origin-center"
        style={{ background: colors[0] }}
      />

      {/* Overlay gradient to blend into background */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A14] via-transparent to-transparent z-10" />

      {/* Content */}
      <div className="relative z-20 px-4">
        <div className="flex items-end gap-4 mb-3">
          <div
            className="w-[72px] h-[72px] rounded-full flex items-center justify-center text-2xl font-black text-white shadow-lg border-2 border-[#0A0A14] relative"
            style={{
              background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
              boxShadow: `0 8px 30px ${colors[0]}60`,
            }}
          >
            {world.initials}
            {world.active && (
              <div className="absolute top-0 right-0 w-4 h-4 bg-veil-green border-2 border-[#0A0A14] rounded-full animate-pulse z-10" />
            )}
          </div>

          <div className="pb-1">
            <h1 className="text-2xl font-bold text-white mb-1 drop-shadow-md">
              {world.name}
            </h1>
            <div className="flex items-center gap-2">
              <div
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border"
                style={{
                  backgroundColor: `${colors[0]}30`,
                  borderColor: `${colors[0]}60`,
                }}
              >
                <span className="text-xs">{worldCategoryMeta(world.category)?.emoji ?? "🌐"}</span>
                <span
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: "#fff" }}
                >
                  {worldCategoryMeta(world.category)?.label ?? "Community"}
                </span>
              </div>

              {world.paid && (
                <div
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-premium-gold/40"
                  style={{
                    background:
                      "linear-gradient(45deg, rgba(212,175,55,0.1), rgba(212,175,55,0.2))",
                  }}
                >
                  <span className="text-xs text-premium-gold">💎</span>
                  <span className="text-[11px] font-black uppercase tracking-wider text-premium-gold">
                    PAID WORLD
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Stat Pills */}
        <div className="flex flex-wrap gap-2 mt-4 relative">
          {/* Members Stat */}
          <div className="bg-skrim-surface-4/80 backdrop-blur-md rounded-lg px-3 py-1.5 flex items-center gap-2 border border-white/5 shadow-inner">
            <Users className="w-3.5 h-3.5 text-skrim-grey" />
            <span
              className="text-[13px] font-bold font-mono tracking-tight"
              style={{ color: colors[0] }}
            >
              {formatCount(membersCount)}
            </span>
            {pulse && (
              <motion.span
                initial={{ opacity: 0, y: 10, scale: 0.5 }}
                animate={{ opacity: 1, y: -20, scale: 1 }}
                transition={{ duration: 0.6 }}
                className="absolute text-veil-green font-black text-xs pointer-events-none drop-shadow-md"
                style={{ left: 40, top: -5 }}
              >
                +1
              </motion.span>
            )}
            {shrink && (
              <motion.span
                initial={{ opacity: 0, y: 0, scale: 1 }}
                animate={{ opacity: 1, y: -20, scale: 1.5 }}
                transition={{ duration: 0.6 }}
                className="absolute text-skrim-error font-black text-xs pointer-events-none drop-shadow-md"
                style={{ left: 40, top: -5 }}
              >
                -1
              </motion.span>
            )}
          </div>

          {/* Live — only while a voice room is actually running */}
          {voiceLive && (
            <div className="bg-skrim-surface-4/80 backdrop-blur-md rounded-lg px-3 py-1.5 flex items-center gap-2 border border-white/5 shadow-inner" data-testid="world-live-badge">
              <span className="text-[10px] uppercase font-bold text-veil-green animate-pulse">
                ● Live
              </span>
              <span className="text-[13px] font-bold text-white">Voice room</span>
            </div>
          )}

          {/* Location — only if the World has one */}
          {world.location && (
            <div className="bg-skrim-surface-4/80 backdrop-blur-md rounded-lg px-3 py-1.5 flex items-center gap-2 border border-white/5 shadow-inner">
              <MapPin className="w-3.5 h-3.5 text-skrim-grey" />
              <span className="text-[13px] font-bold text-white">
                {world.location}
              </span>
            </div>
          )}

          {/* Established Stat */}
          <div className="bg-skrim-surface-4/80 backdrop-blur-md rounded-lg px-3 py-1.5 flex items-center gap-2 border border-white/5 shadow-inner">
            <Calendar className="w-3.5 h-3.5 text-skrim-grey" />
            <span className="text-[13px] font-bold text-skrim-grey whitespace-nowrap">
              Est. {world.createdAt ? new Date(world.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : world.established ? world.established.split(" ").pop() : "Now"}
            </span>
          </div>
        </div>
      </div>
      
    </div>
  );
}

function WorldTab({
  world,
  colors,
  joined,
  level,
  role,
}: {
  world: any;
  colors: string[];
  joined?: boolean;
  level?: string;
  role?: string | null;
  key?: React.Key;
}) {
  const { activeRoom, status: voiceStatus, previewJoinWorldRoom, previewStartWorldRoom, setIsWorldAdmin, remoteSession, refreshActiveVoiceRoom } = useVoiceRoomStore();

  // Phase 16: a world owner/admin sees/can-use moderation controls in
  // this world's voice room even when they aren't the session's current
  // host (authorizationService.ts's isHostOrModerator owner/admin
  // override, decision #1) — a real UI change, not just a backend
  // capability, since the store has no other way to learn this.
  useEffect(() => {
    setIsWorldAdmin(level === "admin");
  }, [level, setIsWorldAdmin]);

  // Real cross-device discovery — worldVoiceApi.ts's GET
  // /worlds/:worldId/voice-rooms/active. Closes the gap the comment below
  // used to describe: previously "isLive" could only ever reflect THIS
  // device's own connection, since there was no way to peek at a room's
  // live membership without joining it first. Polled every 20s while this
  // device hasn't joined yet — the same "diff-on-fetch, not realtime"
  // convention this app already uses for message requests / follow
  // requests / Orbit incoming requests (no WS push exists for this
  // either). Stops polling once THIS device is itself connected, since at
  // that point activeRoom's own real, event-driven state is authoritative.
  // Medium round 7 (WLD-B26): only a room this device actually got into
  // counts — not the screen before entering, a failed start or a closed one.
  const connectedHere =
    !!activeRoom && activeRoom.worldId === world.id && activeRoom.isLive &&
    (voiceStatus === "active" || voiceStatus === "minimized");
  useEffect(() => {
    if (connectedHere) return;
    let cancelled = false;
    const tick = () => {
      if (!cancelled) void refreshActiveVoiceRoom(world.id);
    };
    tick();
    const interval = setInterval(tick, 20000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [world.id, connectedHere, refreshActiveVoiceRoom]);

  const remoteLive = remoteSession?.worldId === world.id ? remoteSession.session : null;
  const isLive = connectedHere || !!remoteLive;

  // Improvements round 9 (WLD-I12): a short checklist for a new World's owner.
  const [postCount, setPostCount] = useState<number | null>(null);
  const [checklistHidden, setChecklistHidden] = useState(() => isOwnerChecklistHidden(world.id));
  const checklist = ownerChecklist({
    hasCover: !!(world.cover || world.coverUrl),
    hasRules: Array.isArray(world.rules) && world.rules.length > 0,
    memberCount: Number(world.members ?? world.memberCount ?? 1),
    postCount: postCount ?? 0,
  });
  const checklistDone = checklist.filter((c) => c.done).length;
  const showChecklist = role === "owner" && !checklistHidden && postCount !== null && checklistDone < checklist.length;
  const inviteLink = `${window.location.origin}/world/${world.id}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex flex-col gap-6"
    >
      {showChecklist && (
        <div className="bg-skrim-surface-4 rounded-2xl p-5 border border-white/10" data-testid="owner-checklist">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-sm font-bold text-white">Get your World going</h3>
            <button
              onClick={() => { hideOwnerChecklist(world.id); setChecklistHidden(true); }}
              aria-label="Hide this checklist"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-skrim-grey mb-3">{checklistDone} of {checklist.length} done</p>
          <div className="h-1.5 rounded-full bg-white/10 mb-4 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(checklistDone / checklist.length) * 100}%`, background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})` }} />
          </div>
          <ul className="flex flex-col gap-2.5">
            {checklist.map((item) => (
              <li key={item.id} className="flex items-center gap-3 text-sm">
                <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${item.done ? "bg-skrim-success/20 text-skrim-success" : "border border-white/20"}`}>
                  {item.done && <Check className="w-3 h-3" />}
                </span>
                <span className={item.done ? "text-white/40 line-through" : "text-white"}>{item.label}</span>
              </li>
            ))}
          </ul>
          {!checklist.find((c) => c.id === "invite")?.done && (
            <a
              href={whatsAppInviteUrl(world.name, inviteLink)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 min-h-11 w-full rounded-xl flex items-center justify-center gap-2 text-sm font-bold text-white bg-[#25D366]/90 hover:bg-[#25D366]"
            >
              Invite on WhatsApp
            </a>
          )}
        </div>
      )}

      {/* Earnings — owners/admins of a paid World only, real numbers */}
      {world.paid && level === "admin" && <WorldEarningsWidget worldId={world.id} />}

      {/* Voice Room Card */}
      {isLive ? (
        <div className="bg-gradient-to-b from-skrim-surface-2 to-skrim-surface-4 rounded-2xl p-5 border border-white/10 shadow-[0_4px_20px_rgba(0,0,0,0.3)] relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-skrim-error to-transparent opacity-50" />
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-skrim-error/10 rounded-full blur-[30px]" />

          <div className="flex items-center gap-2 mb-3">
            {connectedHere && activeRoom?.isLocked ? (
              <>
                <Lock className="w-3 h-3 text-skrim-error" />
                <span className="text-[10px] font-black text-skrim-error tracking-widest uppercase">
                  Locked
                </span>
              </>
            ) : (
              <>
                <div className="w-2 h-2 rounded-full bg-skrim-error animate-pulse shadow-[0_0_8px_var(--color-skrim-error)]" />
                <span className="text-[10px] font-black text-skrim-error tracking-widest uppercase">
                  Live Now
                </span>
              </>
            )}
          </div>

          <h3 className="text-lg font-bold text-white mb-4 relative z-10">
            {connectedHere
              ? activeRoom!.title
              : remoteLive?.title || world.voiceRoomTitle}
          </h3>

          <div className="flex items-center gap-3 mb-6 relative z-10">
            {connectedHere && (
              <div className="flex -space-x-2">
                {(activeRoom!.speakers?.slice(0, 3).map((s: any) => s.initial) || []).map((init, i) => (
                  <div
                    key={i}
                    className="w-8 h-8 rounded-full bg-[#202030] border-2 border-skrim-surface-4 flex items-center justify-center text-[10px] font-bold text-white shadow-sm z-10 relative"
                  >
                    {init}
                  </div>
                ))}
              </div>
            )}
            <span className="text-xs text-skrim-grey font-medium grow group-hover:text-white transition-colors">
              {/* Real participant count — connectedHere uses this device's
                  own live roster (activeRoom.totalListeners); otherwise
                  the real cross-device count from getActiveVoiceRoom's
                  live Redis-backed participantCount (remoteSession) — not
                  a per-speaker avatar list, since that data isn't part of
                  the discovery response and shouldn't be fabricated. */}
              {connectedHere
                ? activeRoom!.speakers.length +
                  activeRoom!.listeners.length +
                  (activeRoom!.speakers.some((sp: any) => sp.id === myRealUserId()) ? 0 : 1)
                : (remoteSession?.participantCount ?? 0)}{" "}
              inside
            </span>

            {/* Simple Audio Wave */}
            {!(connectedHere && activeRoom?.isLocked) && (!world.paid || joined) && (
              <div className="flex items-center gap-1 h-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <motion.div
                    key={i}
                    animate={{ height: ["4px", "16px", "4px"] }}
                    transition={{
                      duration: 0.8 + Math.random() * 0.4,
                      repeat: Infinity,
                      delay: i * 0.1,
                    }}
                    className="w-1 rounded-full opacity-80"
                    style={{ backgroundColor: colors[0] }}
                  />
                ))}
              </div>
            )}
          </div>

          {world.paid && !joined ? (
            <div className="flex flex-col gap-2">
              <div className="bg-premium-gold/10 border border-premium-gold/30 rounded-lg p-2 flex items-center gap-2 mb-1">
                <span className="text-base text-premium-gold">🔒</span>
                <span className="text-[11px] font-bold text-premium-gold">
                  Members only room
                </span>
              </div>
              <button
                onClick={() =>
                  window.dispatchEvent(new Event("open_payment_modal"))
                }
                className="w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(212,175,55,0.2)] bg-gradient-to-r from-premium-gold to-premium-gold-light active:scale-[0.98] transition-all relative z-10 text-black text-sm"
              >
                Join to Enter 💎
              </button>
            </div>
          ) : (
            !(connectedHere && activeRoom?.isLocked) && (
              <button
                onClick={() => {
                  // Rejoins THIS device's already-known-live session (see
                  // isLive's own doc comment above) — real
                  // world_members-gated join, not a mock preview.
                  // Otherwise, real cross-device discovery told us a
                  // session IS live for this world (remoteLive) even
                  // though we haven't joined yet — either way,
                  // previewJoinWorldRoom's pre-entry screen leads into
                  // connectWorldVoiceRoom, which does the real REST
                  // discovery/join + WS/LiveKit connect itself.
                  if (connectedHere) {
                    useVoiceRoomStore.setState({ status: "pre-entry" });
                  } else {
                    previewJoinWorldRoom(world.id, {
                      title: remoteLive?.title || world.voiceRoomTitle || `${world.name} Voice Room`,
                      community: world.name,
                      atmosphere: world.atmosphere || "nebula",
                      isPaidWorld: world.paid,
                    });
                  }
                }}
                className="w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg hover:brightness-110 active:scale-[0.98] transition-all relative z-10 text-sm"
                style={{
                  background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})`,
                }}
              >
                <Volume2 className="w-4 h-4" />
                Join Voice Room →
              </button>
            )
          )}
        </div>
      ) : (
        <div className="bg-skrim-surface-4 rounded-2xl p-5 border border-white/5">
          <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
            🎙 Voice Rooms
          </h3>
          <p className="text-xs text-skrim-grey mb-4">
            {joined ? "No active room right now — start a campfire, roundtable, stage and more" : "No active room right now."}
          </p>
          {joined ? (
          <button
            onClick={() => {
              previewStartWorldRoom(world.id, {
                title: world.voiceRoomTitle || `${world.name} Voice Room`,
                community: world.name,
                atmosphere: world.atmosphere || "nebula",
                isPaidWorld: world.paid,
              });
            }}
            className="min-h-11 text-xs font-bold text-white bg-white/5 py-2 px-4 rounded-lg border border-white/10 hover:bg-white/10 transition-colors"
          >
            + Start a Room
          </button>
          ) : (
            <p className="text-xs text-skrim-muted">Join this World to start a voice room.</p>
          )}
        </div>
      )}

      {/* Community Feed takes over the rest of the tab */}
      <CommunityFeed world={world} colors={colors} joined={joined} isAdmin={level === "admin"} userRole={level as any} myRole={role ?? null} onPostCount={setPostCount} />
    </motion.div>
  );
}

type ManagedMemberStatus = "pending" | "done" | "error";

interface ManagedMember {
  userId: string;
  label: string;
  role: string;
  status: ManagedMemberStatus;
  errorMessage?: string;
}

const WORLD_ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: "member", label: "Member" },
  { value: "moderator", label: "Moderator" },
  { value: "admin", label: "Admin" },
];

const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  owner: { label: "Owner", cls: "bg-premium-gold/15 text-premium-gold border-premium-gold/30" },
  admin: { label: "Admin", cls: "bg-neon-purple/15 text-neon-purple border-neon-purple/30" },
  moderator: { label: "Moderator", cls: "bg-neon-blue/15 text-neon-blue border-neon-blue/30" },
  member: { label: "Member", cls: "bg-white/5 text-white/60 border-white/10" },
};

/** Real members list (names, photos, roles). Owners/admins can change roles here. */
function MembersTab({
  world,
  colors,
  joined,
  role,
}: {
  world: any;
  colors: string[];
  joined?: boolean;
  role?: "owner" | "admin" | "moderator" | "member" | null;
  key?: React.Key;
}) {
  const navigate = useNavigate();
  const canManageRoles = role === "owner" || role === "admin";
  const myId = useAuthStoreUserId();
  const [members, setMembers] = useState<worldsApi.WorldMemberItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const [memberTotal, setMemberTotal] = useState<number | null>(null);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const load = React.useCallback(() => {
    setLoadError(null);
    worldsApi
      .listWorldMembersPage(world.id)
      .then((page) => { setMembers(page.members); setMemberTotal(page.total); setNextOffset(page.nextOffset); })
      .catch((err: any) => setLoadError(friendlyError(err, "Couldn't load members.")));
  }, [world.id]);
  const loadMore = () => {
    if (nextOffset == null || loadingMore) return;
    setLoadingMore(true);
    worldsApi
      .listWorldMembersPage(world.id, nextOffset)
      .then((page) => { setMembers((list) => [...(list ?? []), ...page.members]); setMemberTotal(page.total); setNextOffset(page.nextOffset); })
      .catch((err: any) => setLoadError(friendlyError(err, "Couldn't load more members.")))
      .finally(() => setLoadingMore(false));
  };
  useEffect(() => { if (joined) load(); }, [joined, load]);

  const handleRole = async (userId: string, next: string) => {
    setSavingId(userId);
    setRowError((e) => ({ ...e, [userId]: "" }));
    try {
      await changeRole(world.id, userId, next);
      setMembers((list) => (list ?? []).map((m) => (m.userId === userId ? { ...m, role: next as any } : m)));
    } catch (err: any) {
      const msg = err instanceof WorldsApiError && err.serverCode === "last_owner"
        ? "You're the only owner — make someone else owner first."
        : err?.message || "Couldn't change the role.";
      setRowError((e) => ({ ...e, [userId]: msg }));
    } finally {
      setSavingId(null);
    }
  };

  const shown = (members ?? []).filter((m) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (m.displayName || "").toLowerCase().includes(q) || (m.username || "").toLowerCase().includes(q);
  });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col" data-testid="world-members-tab">
      <div className="text-center mb-5 mt-2">
        <h2
          className="text-4xl font-black tracking-tight"
          style={{ background: `linear-gradient(to right, white, ${colors[1]})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}
        >
          {(memberTotal ?? members?.length ?? world.members).toLocaleString("en-IN")}
        </h2>
        <p className="text-[13px] text-skrim-grey font-bold uppercase tracking-[0.1em] mt-1">
          {(memberTotal ?? members?.length ?? world.members) === 1 ? "Member" : "Members"} in this World
        </p>
      </div>

      {!joined ? (
        <p className="text-center text-sm text-white/50">Join this World to see who's in it.</p>
      ) : loadError ? (
        <div className="text-center">
          <p className="text-sm text-red-400 mb-2">{loadError}</p>
          <button onClick={load} className="min-h-11 text-xs font-bold px-4 py-2 rounded-full bg-white/10 text-white">Try again</button>
        </div>
      ) : !members ? (
        <p className="text-center text-sm text-white/50">Loading members…</p>
      ) : (
        <>
          {members.length > 6 && (
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search members"
              aria-label="Search members"
              className="w-full mb-3 bg-skrim-surface-2 text-white text-[13px] border border-white/10 rounded-xl px-3 py-2.5 outline-none placeholder:text-skrim-muted"
            />
          )}
          <div className="flex flex-col gap-2">
            {shown.map((m) => {
              // Only owners/admins get account ids (to change roles); everyone gets isMe.
              const key = m.userId ?? `${m.role}-${m.joinedAt}-${m.username ?? ""}`;
              const name = m.isMe ? "You" : m.displayName || (m.username ? `@${m.username}` : "SkrimChat user");
              const badge = ROLE_BADGE[m.role] ?? ROLE_BADGE.member;
              const canEditThis = canManageRoles && !!m.userId && !m.isMe && (m.role !== "owner" || role === "owner");
              return (
                <div key={key} className="flex items-center gap-3 bg-skrim-surface-4 border border-white/5 rounded-xl p-3" data-testid="world-member-row">
                  <button
                    onClick={() => m.username && !m.isMe && navigate(`/profile/${m.username}`)}
                    className="min-h-11 flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    {m.avatar ? (
                      <img src={m.avatar} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-bold text-white" style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }}>
                        {name.replace("@", "").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-white truncate">{name}</p>
                      <p className="text-[11px] text-skrim-muted truncate">
                        {m.username && !m.isMe ? `@${m.username} · ` : ""}joined {new Date(m.joinedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                      {m.userId && rowError[m.userId] && <p className="text-[11px] text-red-400">{rowError[m.userId]}</p>}
                    </div>
                  </button>
                  {canEditThis ? (
                    <select
                      value={m.role}
                      disabled={savingId === m.userId}
                      onChange={(e) => m.userId && handleRole(m.userId, e.target.value)}
                      aria-label={`Role for ${name}`}
                      className="bg-skrim-surface-2 text-white text-[12px] border border-white/10 rounded-lg px-2 py-1.5 outline-none"
                    >
                      {WORLD_ROLE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                      {role === "owner" && <option value="owner">Owner</option>}
                    </select>
                  ) : (
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md border ${badge.cls}`}>{badge.label}</span>
                  )}
                </div>
              );
            })}
            {shown.length === 0 && <p className="text-center text-sm text-white/50 py-4">No members match.</p>}
            {nextOffset != null && (
              <button onClick={loadMore} disabled={loadingMore} className="min-h-11 mt-2 self-center px-5 rounded-full bg-white/10 text-white text-xs font-bold disabled:opacity-50">
                {loadingMore ? "Loading…" : "Show more members"}
              </button>
            )}
          </div>
        </>
      )}
    </motion.div>
  );
}

function useAuthStoreUserId(): string {
  const user = useAuthStore((st: any) => st.user);
  return user?.id || user?.username || "";
}

const DEFAULT_MEMBER_RULES = [
  "Respect all members of the world.",
  "No spam, self-promo, or advertising.",
  "Stay on topic and keep content relevant.",
  "No hate speech, harassment, or toxicity.",
  "Follow general community standards."
];

const DEFAULT_ADMIN_RULES = [
  "Lead by example: Set a constructive, friendly tone.",
  "Fair moderation: Handle flags objectively without bias.",
  "Active presence: Keep spam and hostile conflicts out.",
  "Respect privacy: Keep member data and logs private.",
  "Collaborative bans: Consult with co-admins before banning."
];

function AboutTab({
  world,
  colors,
  isAdmin,
  joined,
  onRulesSaved,
}: {
  world: any;
  colors: string[];
  isAdmin?: boolean;
  joined?: boolean;
  onRulesSaved?: () => void | Promise<void>;
  key?: React.Key;
}) {
  const navigate = useNavigate();
  const { communities: allWorlds = [] } = useWorlds();
  const [, setNamesVersion] = useState(0);
  const [rulesError, setRulesError] = useState<string | null>(null);
  // The server sends the creator's public profile (never their account id).
  const owner: { username: string | null; displayName: string | null; avatarUrl: string | null } | null = world.owner
    ? { username: world.owner.username ?? null, displayName: world.owner.displayName ?? null, avatarUrl: world.owner.avatar ?? null }
    : null;
  // Real Worlds in the same category that you haven't joined.
  const similar = allWorlds
    .filter((w: any) => w.id !== world.id && !w.joined && world.category && w.category === world.category)
    .slice(0, 6);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [pendingRequestsError, setPendingRequestsError] = useState<string | null>(null);
  const [requestActionError, setRequestActionError] = useState<string | null>(null);

  // World Wiki (Phase 17a) — real GET/PUT /worlds/:worldId/wiki. Read is
  // membership-gated server-side, so this only fetches while `joined`
  // (mirrors CommunityFeed.tsx's loadPosts precedent exactly). Write is
  // owner/admin-only server-side; `isAdmin` here already matches that
  // cutoff (level === "admin", excludes moderator — see worldWikiApi.ts's
  // doc comment for why that's the correct boundary).
  const [wikiContent, setWikiContent] = useState("");
  const [wikiLoading, setWikiLoading] = useState(false);
  const [wikiError, setWikiError] = useState<string | null>(null);
  const [wikiEditing, setWikiEditing] = useState(false);
  const [wikiDraft, setWikiDraft] = useState("");
  const [wikiSaving, setWikiSaving] = useState(false);
  const [wikiSaveError, setWikiSaveError] = useState<string | null>(null);

  const loadWiki = async () => {
    if (!joined || !world.id) return;
    setWikiLoading(true);
    setWikiError(null);
    try {
      const page = await worldWikiApi.getWikiPage(world.id);
      setWikiContent(page.content);
    } catch (err: any) {
      setWikiError(err instanceof WorldWikiApiError ? err.message : "Failed to load the wiki.");
    } finally {
      setWikiLoading(false);
    }
  };

  useEffect(() => {
    loadWiki();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.id, joined]);

  const handleStartEditWiki = () => {
    setWikiDraft(wikiContent);
    setWikiSaveError(null);
    setWikiEditing(true);
  };

  const handleCancelEditWiki = () => {
    setWikiEditing(false);
    setWikiSaveError(null);
  };

  const handleSaveWiki = async () => {
    if (wikiSaving) return;
    setWikiSaving(true);
    setWikiSaveError(null);
    try {
      const page = await worldWikiApi.updateWikiPage(world.id, wikiDraft);
      setWikiContent(page.content);
      setWikiEditing(false);
    } catch (err: any) {
      setWikiSaveError(err instanceof WorldWikiApiError ? err.message : "Failed to save the wiki.");
    } finally {
      setWikiSaving(false);
    }
  };

  const loadRequests = async () => {
    if (!isAdmin || !world.isPrivate) return;
    try {
      const reqs = await getPendingRequests(world.id);
      setPendingRequests(reqs);
      setPendingRequestsError(null);
      // Show real names instead of the raw account id.
      warmAuthorDirectory(reqs.map((r: any) => r.id)).then(() => setNamesVersion((v) => v + 1)).catch(() => {});
    } catch (err: any) {
      // Non-admin/non-owner callers get a 403 here (requireManager gate) —
      // this panel is only rendered for isAdmin already, but a stale
      // client (role changed elsewhere) should show a message, not crash.
      setPendingRequestsError(err?.message || "Failed to load join requests.");
    }
  };

  useEffect(() => {
    loadRequests();
    const refresh = () => {
      loadRequests();
    };
    window.addEventListener('worlds_updated', refresh);
    return () => window.removeEventListener('worlds_updated', refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.id, isAdmin]);

  const [memberRules, setMemberRules] = useState<string[]>(() => world.rules ?? []);
  // Medium round 7 (WLD-B32): show only the rules really saved. The
  // starter list is offered to admins as a suggestion, never shown as if
  // it were this World's rules, and an emptied list stays empty.
  const [adminRules, setAdminRules] = useState<string[]>(() => world.adminRules ?? []);

  const [activeRulesSubTab, setActiveRulesSubTab] = useState<"member" | "admin">("member");
  const [newRuleText, setNewRuleText] = useState("");
  const [showAddRuleInput, setShowAddRuleInput] = useState(false);

  // Sync state if world rules change
  useEffect(() => {
    setMemberRules(world.rules ?? []);
    setAdminRules(world.adminRules ?? []);
  }, [world.rules, world.adminRules]);

  // Rules are saved on the server so every member sees them (they used to
  // be kept only on this phone).
  const saveRules = async (updatedMember: string[], updatedAdmin: string[]) => {
    const prevMember = memberRules;
    const prevAdmin = adminRules;
    setMemberRules(updatedMember);
    setAdminRules(updatedAdmin);
    setRulesError(null);
    try {
      const saved = await worldsApi.saveWorldRules(world.id, { rules: updatedMember, adminRules: updatedAdmin });
      setMemberRules(saved.rules);
      setAdminRules(saved.adminRules);
      await onRulesSaved?.();
    } catch (err: any) {
      setMemberRules(prevMember);
      setAdminRules(prevAdmin);
      setRulesError(err?.message || "Couldn't save the rules. Please try again.");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex flex-col gap-6"
    >
      {/* Channel Mode Badge */}
      {world.channelMode === "announcement" && (
        <div className="bg-skrim-surface-4 rounded-2xl p-4 border border-amber-400/20 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-amber-400/10 flex items-center justify-center shrink-0">
            <span className="text-lg">📣</span>
          </div>
          <div>
            <p className="text-[13px] font-bold text-amber-400">Announcement Channel</p>
            <p className="text-[11px] text-skrim-muted mt-0.5">Only admins & moderators can post in the feed</p>
          </div>
        </div>
      )}

      {/* Description */}
      <div>
        <h3 className="text-[12px] font-bold text-skrim-grey uppercase tracking-[0.1em] mb-3">
          About this World
        </h3>
        <p className="text-[15px] leading-relaxed text-white/90 bg-skrim-surface-4 p-4 rounded-2xl border border-white/5">
          {world.description || <span className="text-white/40">No description yet.</span>}
        </p>
      </div>

      {/* World Wiki (Phase 17a — real GET/PUT /worlds/:worldId/wiki) */}
      <div>
        <div className="bg-skrim-surface-3 rounded-2xl border border-white/5 overflow-hidden shadow-sm">
          <div className="bg-white/5 px-4 py-3 border-b border-white/5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📖</span>
              <h3 className="text-[13px] font-bold text-white uppercase tracking-wider">
                World Wiki
              </h3>
            </div>
            {joined && isAdmin && !wikiEditing && !wikiLoading && !wikiError && (
              <button
                type="button"
                onClick={handleStartEditWiki}
                className="min-h-11 text-[11px] font-bold px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                Edit
              </button>
            )}
          </div>
          <div className="p-4">
            {!joined ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <span className="text-xl mb-2">🔒</span>
                <p className="text-[13px] font-bold text-white/70">
                  Join this World to view the wiki
                </p>
              </div>
            ) : wikiLoading ? (
              <p className="text-[13px] text-skrim-muted text-center py-4">Loading wiki…</p>
            ) : wikiError ? (
              <p className="text-[13px] text-red-400 text-center py-4">{wikiError}</p>
            ) : wikiEditing ? (
              <div className="flex flex-col gap-3">
                <textarea
                  value={wikiDraft}
                  onChange={(e) => setWikiDraft(e.target.value.slice(0, 50_000))}
                  rows={10}
                  placeholder={"## Heading\n### Subheading\n- bullet point\nPlain paragraph text"}
                  disabled={wikiSaving}
                  className="w-full bg-skrim-surface-2 text-white text-[13px] leading-relaxed border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-white/20 transition-all resize-y disabled:opacity-50"
                />
                {wikiSaveError && (
                  <p className="text-[12px] text-red-400 font-medium bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">
                    {wikiSaveError}
                  </p>
                )}
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={handleCancelEditWiki}
                    disabled={wikiSaving}
                    className="min-h-11 px-3 py-1.5 rounded-lg bg-white/5 text-white text-xs hover:bg-white/10 font-bold transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveWiki}
                    disabled={wikiSaving}
                    className="min-h-11 px-3 py-1.5 rounded-lg text-black text-xs font-bold transition-all disabled:opacity-50"
                    style={{ background: `linear-gradient(to right, ${colors[0]}, ${colors[1]})` }}
                  >
                    {wikiSaving ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            ) : wikiContent ? (
              wikiContent.split("\n").map((line: string, i: number) => {
                if (line.startsWith("## ")) {
                  return <h2 key={i} className="text-[16px] font-black text-white mt-3 mb-1 first:mt-0">{line.replace("## ", "")}</h2>;
                }
                if (line.startsWith("### ")) {
                  return <h3 key={i} className="text-[13px] font-bold text-white/80 uppercase tracking-wider mt-3 mb-1">{line.replace("### ", "")}</h3>;
                }
                if (line.startsWith("- ")) {
                  return <div key={i} className="flex items-start gap-2 text-[14px] text-white/80 mb-1"><span className="text-skrim-muted mt-0.5">•</span><span>{line.replace("- ", "")}</span></div>;
                }
                if (line.trim() === "") {
                  return <div key={i} className="h-2" />;
                }
                return <p key={i} className="text-[14px] text-white/80 leading-relaxed">{line}</p>;
              })
            ) : (
              <p className="text-[13px] text-skrim-muted text-center py-4">
                {isAdmin ? "No wiki content yet — tap Edit to add some." : "No wiki content yet."}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Pending Join Requests (private worlds, admin-only) */}
      {isAdmin && world.isPrivate && (
        <div>
          <div className="bg-skrim-surface-3 rounded-2xl border border-white/5 overflow-hidden shadow-sm">
            <div className="bg-white/5 px-4 py-3 border-b border-white/5 flex items-center gap-2">
              <span className="text-lg">🔒</span>
              <h3 className="text-[13px] font-bold text-white uppercase tracking-wider">
                Join Requests {pendingRequests.length > 0 && `(${pendingRequests.length})`}
              </h3>
            </div>
            <div className="p-4 flex flex-col gap-3">
              {requestActionError && (
                <p className="text-[12px] text-red-400 font-medium bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">
                  {requestActionError}
                </p>
              )}
              {pendingRequestsError ? (
                <p className="text-[13px] text-red-400 text-center py-2">{pendingRequestsError}</p>
              ) : pendingRequests.length === 0 ? (
                <p className="text-[13px] text-skrim-muted text-center py-2">No pending requests right now.</p>
              ) : (
                pendingRequests.map((req) => {
                  const who = getCachedAuthor(req.id);
                  const reqName = who?.displayName || (who?.username ? `@${who.username}` : "SkrimChat user");
                  return (
                  <div key={req.id} className="flex items-center justify-between gap-3 bg-[#13131D] border border-white/[0.02] p-3 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-[13px] font-bold text-white shrink-0">
                        {who?.avatarUrl ? <img src={who.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" /> : reqName.replace("@", "").slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-[13px] font-bold text-white" data-testid="join-request-name">{reqName}</p>
                        <p className="text-[11px] text-skrim-muted">{who?.username && who.displayName ? `@${who.username} · ` : ""}Requested to join</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {/* req.id is the requester's real userId (Cognito sub) — see worldsRegistry.ts's GET .../pending doc comment — so this is a genuinely real, functional follow, unlike Discover's mock creator rows. */}
                      <FollowButton userId={req.id} />
                      <button
                        type="button"
                        onClick={async () => {
                          setRequestActionError(null);
                          try {
                            await approveJoinRequest(world.id, req.id);
                            await loadRequests();
                          } catch (err: any) {
                            setRequestActionError(err?.message || "Failed to approve this request.");
                          }
                        }}
                        className="min-h-11 text-[11px] font-bold px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setRequestActionError(null);
                          try {
                            await denyJoinRequest(world.id, req.id);
                            await loadRequests();
                          } catch (err: any) {
                            setRequestActionError(err?.message || "Failed to deny this request.");
                          }
                        }}
                        className="min-h-11 text-[11px] font-bold px-3 py-1.5 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                      >
                        Deny
                      </button>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rules */}
      <div>
        <div className="bg-skrim-surface-3 rounded-2xl border border-white/5 overflow-hidden shadow-lg">
          <div className="bg-white/5 px-4 py-3 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">📜</span>
              <h3 className="text-[13px] font-bold text-white uppercase tracking-wider">
                World Guidelines
              </h3>
            </div>
            
            {/* Rules Sub-Tabs selector */}
            <div className="flex bg-skrim-surface-4 p-0.5 rounded-lg border border-white/5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setActiveRulesSubTab("member");
                  setShowAddRuleInput(false);
                  setNewRuleText("");
                }}
                className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-all ${activeRulesSubTab === "member" ? "bg-white/5 text-white border border-white/5" : "text-skrim-muted hover:text-white"}`}
              >
                👥 Member Rules
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveRulesSubTab("admin");
                  setShowAddRuleInput(false);
                  setNewRuleText("");
                }}
                className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-all ${activeRulesSubTab === "admin" ? "bg-white/5 text-white border border-white/5" : "text-skrim-muted hover:text-white"}`}
              >
                🛡️ Admin Rules
              </button>
            </div>
          </div>

          <div className="p-5 flex flex-col gap-4">
            {/* Sub-header description */}
            <p className="text-xs text-skrim-muted italic leading-relaxed">
              {activeRulesSubTab === "member" 
                ? "Rules that all community members must follow to keep this world safe, civil, and aligned with its core theme." 
                : "Operational guidelines and standards of conduct for world creators, administrators, and moderators."}
            </p>

            {rulesError && (
              <p className="text-[12px] text-red-400 font-medium bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">{rulesError}</p>
            )}
            <div className="flex flex-col gap-3">
              {activeRulesSubTab === "member" && memberRules.length === 0 && (
                <p className="text-[13px] text-skrim-muted text-center py-2">
                  {isAdmin ? "No rules yet — add the first one below." : "The owner hasn't added rules yet."}
                </p>
              )}
              {activeRulesSubTab === "admin" && adminRules.length === 0 && (
                <div className="text-center py-2 flex flex-col items-center gap-2">
                  <p className="text-[13px] text-skrim-muted">No admin rules yet.</p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => saveRules(memberRules, DEFAULT_ADMIN_RULES)}
                      className="min-h-11 text-[12px] font-bold text-white bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 hover:bg-white/10"
                    >
                      Use suggested admin rules
                    </button>
                  )}
                </div>
              )}
              {(activeRulesSubTab === "member" ? memberRules : adminRules).map((rule: string, i: number) => (
                <div key={i} className="flex items-start justify-between gap-3 bg-[#13131D] border border-white/[0.02] p-3 rounded-xl group transition-all hover:border-white/5">
                  <div className="flex items-start gap-3 flex-1">
                    <span className="text-[13px] font-bold text-skrim-muted mt-[1.5px] w-5 text-center">
                      {i + 1}.
                    </span>
                    <p className="text-[14px] text-white/90 leading-relaxed">{rule}</p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeRulesSubTab === "member") {
                          const updated = memberRules.filter((_, idx) => idx !== i);
                          saveRules(updated, adminRules);
                        } else {
                          const updated = adminRules.filter((_, idx) => idx !== i);
                          saveRules(memberRules, updated);
                        }
                      }}
                      className="min-h-11 text-skrim-muted hover:text-red-400 transition-colors p-1 min-w-11 inline-flex items-center justify-center"
                      title="Remove Rule"
                      aria-label="Remove rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Admin Add Rule section */}
            {isAdmin && (
              <div className="mt-2 border-t border-white/5 pt-4">
                {showAddRuleInput ? (
                  <div className="flex flex-col gap-2.5">
                    <input
                      type="text"
                      placeholder={activeRulesSubTab === "member" ? "Add member rule (e.g., No spamming)..." : "Add admin/mod rule..."}
                      value={newRuleText}
                      maxLength={300}
                      onChange={(e) => setNewRuleText(e.target.value.substring(0, 80))}
                      className="w-full bg-skrim-surface-2 text-white text-xs font-bold border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-white/20 transition-all"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newRuleText.trim()) {
                          const rule = newRuleText.trim();
                          if (activeRulesSubTab === "member") {
                            saveRules([...memberRules, rule], adminRules);
                          } else {
                            saveRules(memberRules, [...adminRules, rule]);
                          }
                          setNewRuleText("");
                          setShowAddRuleInput(false);
                        }
                      }}
                    />
                    <div className="flex items-center gap-2 self-end">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddRuleInput(false);
                          setNewRuleText("");
                        }}
                        className="min-h-11 px-3 py-1.5 rounded-lg bg-white/5 text-white text-xs hover:bg-white/10 font-bold transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (newRuleText.trim()) {
                            const rule = newRuleText.trim();
                            if (activeRulesSubTab === "member") {
                              saveRules([...memberRules, rule], adminRules);
                            } else {
                              saveRules(memberRules, [...adminRules, rule]);
                            }
                          }
                          setNewRuleText("");
                          setShowAddRuleInput(false);
                        }}
                        className="min-h-11 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md text-white"
                        style={{
                          background: `linear-gradient(to right, ${colors[0]}, ${colors[1] || colors[0]})`,
                        }}
                      >
                        Add Rule
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAddRuleInput(true)}
                    className="min-h-11 flex items-center gap-1.5 text-xs font-bold text-skrim-muted hover:text-white transition-all"
                  >
                    <Plus className="w-4 h-4" /> Add custom {activeRulesSubTab === "member" ? "member" : "admin"} rule
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Created By — the real owner */}
      {owner && (
        <div>
          <button
            type="button"
            onClick={() => owner?.username && navigate(`/profile/${owner.username}`)}
            className="w-full text-left bg-skrim-surface-4 rounded-2xl p-4 border border-white/5 flex items-center gap-3"
            data-testid="world-created-by"
          >
            {owner?.avatarUrl ? (
              <img src={owner.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-skrim-surface-2 border border-white/10 flex items-center justify-center text-xs font-bold text-white">
                {(owner?.displayName || owner?.username || "?").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h3 className="text-[10px] font-bold text-skrim-muted uppercase tracking-widest">Created By</h3>
              <span className="text-[14px] font-bold text-white">{owner?.displayName || (owner?.username ? `@${owner.username}` : "SkrimChat user")}</span>
              {world.createdAt && (
                <span className="block text-[11px] text-skrim-muted">
                  {new Date(world.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </span>
              )}
            </div>
          </button>
        </div>
      )}

      {/* Similar Worlds — real ones in the same category */}
      {similar.length > 0 && (
        <div>
          <h3 className="text-[12px] font-bold text-skrim-grey uppercase tracking-[0.1em] mb-4">
            You might also like
          </h3>
          <div className="flex gap-4 overflow-x-auto snap-x hide-scrollbar -mx-4 px-4 pb-4">
            {similar.map((w: any) => (
              <button
                key={w.id}
                type="button"
                onClick={() => navigate(`/world/${w.id}`)}
                className="min-h-11 w-[200px] h-[100px] shrink-0 text-left bg-skrim-surface-4 rounded-xl border border-white/5 snap-start p-3 relative overflow-hidden min-w-11 inline-flex items-center justify-center"
              >
                <h4 className="text-[14px] font-bold text-white mb-1 truncate">{w.name}</h4>
                <p className="text-[11px] text-skrim-muted mb-3 line-clamp-1">{w.description || worldCategoryMeta(w.category)?.label}</p>
                <span className="text-[10px] font-bold text-blue-400 bg-blue-400/10 px-2 py-1 rounded-sm">
                  👥 {formatCount(w.members ?? 0)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

const WORLD_REPORT_REASONS: { id: string; label: string }[] = [
  { id: "spam", label: "Spam or scams" },
  { id: "hate", label: "Hate speech or harassment" },
  { id: "nudity", label: "Nudity or sexual content" },
  { id: "violence", label: "Violence or dangerous content" },
  { id: "misinformation", label: "False information" },
  { id: "impersonation", label: "Pretending to be someone else" },
  { id: "other", label: "Something else" },
];

/** Real "Report World" — saved on the server for review. */
function ReportWorldSheet({ worldId, worldName, onClose }: { worldId: string; worldName: string; onClose: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!reason || sending) return;
    setSending(true);
    setErr(null);
    try {
      await worldsApi.reportWorld(worldId, reason, details.trim() || undefined);
      setDone(true);
    } catch (e: any) {
      setErr(e?.message || "Couldn't send the report. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[300] bg-black/70 flex items-end justify-center" onClick={onClose} data-testid="report-world-sheet">
      <div className="w-full max-w-md bg-skrim-surface-2 rounded-t-3xl border-t border-white/10 p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        {done ? (
          <div className="text-center py-6">
            <div className="text-3xl mb-2">✅</div>
            <p className="text-white font-bold mb-1">Thanks for telling us</p>
            <p className="text-white/50 text-sm mb-5">We'll review {worldName}. The owner won't know who reported it.</p>
            <button onClick={onClose} className="min-h-11 px-6 py-2.5 rounded-full bg-white/10 text-white text-sm font-bold">Done</button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold">Report {worldName}</h3>
              <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center"><X className="w-4 h-4 text-white" /></button>
            </div>
            <div className="flex flex-col gap-2 mb-4">
              {WORLD_REPORT_REASONS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setReason(r.id)}
                  className={`text-left px-4 py-3 rounded-xl text-sm border transition ${reason === r.id ? "border-red-400/60 bg-red-500/10 text-white" : "border-white/10 text-white/70"}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 1000))}
              rows={2}
              placeholder="Anything else? (optional)"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none resize-none mb-3"
            />
            {err && <p className="text-xs text-red-400 mb-3">{err}</p>}
            <button
              onClick={submit}
              disabled={!reason || sending}
              className="w-full py-3 rounded-2xl font-bold text-sm text-white bg-red-500 disabled:opacity-40"
            >
              {sending ? "Sending…" : "Send report"}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Owner/admin only: real earnings for a paid World (was a fixed "₹2,376 · 24 paid members" for everyone). */
function WorldEarningsWidget({ worldId }: { worldId: string }) {
  const navigate = useNavigate();
  const [data, setData] = useState<{ total: number; members: number } | null>(null);
  useEffect(() => {
    let alive = true;
    worldsApi
      .getWorldEarnings(worldId)
      .then((e) => alive && setData({ total: e.grossRevenuePaise ?? 0, members: e.totalPaidMembers ?? 0 }))
      .catch(() => alive && setData(null));
    return () => { alive = false; };
  }, [worldId]);
  if (!data) return null;
  return (
    <button
      type="button"
      onClick={() => navigate(`/world/${worldId}/earnings`)}
      className="min-h-11 text-left bg-gradient-to-r from-skrim-surface-7 to-skrim-bg rounded-2xl p-5 border border-premium-gold/30 relative overflow-hidden min-w-11 inline-flex items-center justify-center"
      data-testid="world-earnings-widget"
    >
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-[11px] font-bold text-premium-gold uppercase tracking-widest flex items-center gap-1.5">
          <span className="text-sm">💎</span> Your Earnings
        </h3>
        <ChevronRight className="w-4 h-4 text-white/40" />
      </div>
      <p className="text-3xl font-black text-white mb-1">{formatRupees(data.total)}</p>
      <p className="text-sm font-medium text-white/70">
        {data.members} paid {data.members === 1 ? "member" : "members"}
      </p>
    </button>
  );
}
