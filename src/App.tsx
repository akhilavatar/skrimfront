/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GameSaveNotice } from './components/GameSaveNotice';
import { RetryNotice } from './components/RetryNotice';
import { OwnDeviceNotice } from './components/security/OwnDeviceNotice';
import { NewBestToast } from './components/games/NewBestToast';
import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
} from "react-router-dom";
import {
  Home,
  Compass,
  PlaySquare,
  MessageCircle,
  User,
  Users,
  Bell,
  Lock,
  Zap,
} from "lucide-react";
import { useAuthStore } from "./store/authStore";
import { useRetentionStore } from "./store/retentionStore";
import { useRetentionSweep } from "./hooks/useRetentionSweep";
import RetentionSetupScreen from "./screens/RetentionSetupScreen";
import { useCurrentUser } from "./hooks/useCurrentUser";
import { initCallEngine } from "./store/callStore";
import { checkForNewDevices } from "./lib/e2e/deviceSessionWatcher";
import { markThisDeviceSeen } from "./lib/e2e/deviceDirectory";
import { SESSION_ENDED_EVENT } from "./lib/auth/serverSignOut";
import { useUserStats } from "./hooks/useUserStats";
import { BadgeCelebrationManager } from "./components/BadgeComponents";
import { RouteErrorBoundary } from "./components/RouteErrorBoundary";
import InvalidLinkScreen from "./components/InvalidLinkScreen";
import { isValidAppPath } from "./lib/appPath";
import AuthScreen from "./screens/AuthScreen";
import PulseScreen from "./screens/PulseScreen";
import SavedCallsScreen from "./screens/SavedCallsScreen";
import { getMyProfile, updateMyProfile } from "./lib/userProfileApi";
import { BottomTabs } from "./components/BottomTabs";
import { shouldShowStatBar, useHideOnScroll } from "./lib/statBarVisibility";
import TermsAgreementModal from "./components/TermsAgreementModal";
import {
  DashboardSidebar,
  MobileStatsDashboard,
  DashboardSheets,
} from "./components/DashboardSidebar";

import {
  initOnlineTracking,
  initMockUsersOnlineToggle,
} from "./hooks/useOnlineStatus";

let onlineSetupDone = false;
if (typeof window !== "undefined" && !onlineSetupDone) {
  onlineSetupDone = true;
  initOnlineTracking();
  initMockUsersOnlineToggle();
}

import { useSignalStore, wireLiveNotifications } from "./store/signalStore";
import { useNavigate, useParams } from "react-router-dom";

/** Shown for a moment while a screen's code downloads the first time. */
function ScreenLoading() {
  return (
    <div className="flex-1 flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 rounded-full border-2 border-neon-purple border-t-transparent animate-spin" aria-label="Loading" />
    </div>
  );
}

function PulseToastManager() {
  const { pulseToasts, removePulseToast } = useSignalStore();
  const navigate = useNavigate();

  if (pulseToasts.length === 0) return null;

  return (
    <div className="absolute top-4 left-4 right-4 z-[999] flex flex-col gap-2 items-center pointer-events-none">
      {pulseToasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto bg-gradient-to-r from-neon-purple to-premium-gold p-[1px] rounded-2xl shadow-[0_0_20px_rgba(176,38,255,0.4)] animate-in slide-in-from-top-4 fade-in duration-300 w-full max-w-sm cursor-pointer active:scale-95 transition-transform"
          onClick={() => {
            removePulseToast(toast.id);
            navigate("/wallet");
          }}
        >
          <div className="bg-[#0a0a0c] rounded-2xl p-3 flex flex-col items-center text-center">
            <p className="text-neon-blue font-bold text-lg mb-0.5">
              ⚡ +{toast.points} Pulse Points!
            </p>
            <p className="text-white/90 text-sm mb-1">
              {toast.message
                .replace(/\+[0-9]+ Pulse.*|\+[0-9]+ ⚡.*/, "")
                .trim()}
            </p>
          </div>
        </div>
      ))
      }
    </div >
  );
}


import { CallScreensHost } from "./components/calling/CallScreensHost";
import { VeilCurtain } from "./components/VeilCurtain";
import { VeilSignalManager } from "./components/VeilSignalManager";
import { StealthManager } from "./components/StealthManager";
import { VoiceRoom } from "./components/VoiceRoom";
import { MinimizedRoomBar } from "./components/MinimizedRoomBar";
import { WorldSignalBanner } from "./components/WorldSignalBanner";
import { CallErrorBanner } from "./components/CallErrorBanner";
import { IncomingGroupCallBanner } from "./components/IncomingGroupCallBanner";
import { ScreenTimerGuard } from "./components/ScreenTimerGuard";
import { installSkrimToastListener } from "./lib/flashToast";
import { installKeyboardActivate } from "./lib/keyboardActivate";
import { markNewBadgeVisited } from "./lib/newBadges";

// Screens load only when first opened (keeps the first download small on
// mobile data). The home feed and sign-in stay in the main bundle.
const ConnectScreen = React.lazy(() => import("./screens/ConnectScreen"));
const VibesScreen = React.lazy(() => import("./screens/VibesScreen"));
const WorldsScreen = React.lazy(() => import("./screens/WorldsScreen"));
const WorldDetailScreen = React.lazy(() => import("./screens/WorldDetailScreen"));
const WorldCategoryScreen = React.lazy(() => import("./screens/WorldCategoryScreen").then(m => ({ default: m.WorldCategoryScreen })));
const MonetizationSetupScreen = React.lazy(() => import("./screens/MonetizationSetupScreen"));
const DiscoverScreen = React.lazy(() => import("./screens/DiscoverScreen"));
const OrbitScreen = React.lazy(() => import("./screens/OrbitScreen"));
const LoveScreen = React.lazy(() => import("./screens/LoveScreen"));
const VyaporaScreen = React.lazy(() => import("./screens/VyaporaScreen"));
const JyotishHomeScreen = React.lazy(() => import("./screens/JyotishHomeScreen"));
const JyotishKundliScreen = React.lazy(() => import("./screens/JyotishKundliScreen"));
const JyotishAnalysisScreen = React.lazy(() => import("./screens/JyotishAnalysisScreen"));
const JyotishLearnScreen = React.lazy(() => import("./screens/JyotishLearnScreen"));
const JyotishLearnPageScreen = React.lazy(() => import("./screens/JyotishLearnPageScreen"));
const JyotishEditorScreen = React.lazy(() => import("./screens/JyotishEditorScreen"));
const JyotishPanchangScreen = React.lazy(() => import("./screens/JyotishPanchangScreen"));
const JyotishCalendarScreen = React.lazy(() => import("./screens/JyotishCalendarScreen"));
const JyotishDashaScreen = React.lazy(() => import("./screens/JyotishDashaScreen"));
const JyotishHoroscopeScreen = React.lazy(() => import("./screens/JyotishHoroscopeScreen"));
const JyotishReportScreen = React.lazy(() => import("./screens/JyotishReportScreen"));
const JyotishMatchScreen = React.lazy(() => import("./screens/JyotishMatchScreen"));
const JyotishDoshaScreen = React.lazy(() => import("./screens/JyotishDoshaScreen"));
const JyotishMuhuratScreen = React.lazy(() => import("./screens/JyotishMuhuratScreen"));
const JyotishOtherScreen = React.lazy(() => import("./screens/JyotishOtherScreen"));
const JyotishForecastScreen = React.lazy(() => import("./screens/JyotishForecastScreen"));
const JyotishExtrasScreen = React.lazy(() => import("./screens/JyotishExtrasScreen"));
const JyotishNamesScreen = React.lazy(() => import("./screens/JyotishNamesScreen"));
const JyotishNadiScreen = React.lazy(() => import("./screens/JyotishNadiScreen"));
const JyotishSectionsScreen = React.lazy(() => import("./screens/JyotishSectionsScreen"));
const JyotishToolsScreen = React.lazy(() => import("./screens/JyotishToolsScreen"));
const JyotishBookScreen = React.lazy(() => import("./screens/JyotishBookScreen"));
const JyotishBabyNamesEditorScreen = React.lazy(() => import("./screens/JyotishBabyNamesEditorScreen"));
/** Jyotish Mitra (Jan 2027): a per-person page starts fresh when you switch person. */
function ByProfile({ children }: { children: React.ReactNode }) {
  const { id = '' } = useParams();
  return <React.Fragment key={id}>{children}</React.Fragment>;
}
const JyotishAskScreen = React.lazy(() => import("./screens/JyotishAskScreen"));
const JyotishReportsPlusScreen = React.lazy(() => import("./screens/JyotishReportsPlusScreen"));
const JyotishPalmScreen = React.lazy(() => import("./screens/JyotishPalmScreen"));
const JyotishVastuHomeScreen = React.lazy(() => import("./screens/JyotishVastuHomeScreen"));
const JyotishLang = React.lazy(() => import("./components/jyotish/JyotishLang"));
// Skrim Rail (train tracker)
const RailHomeScreen = React.lazy(() => import("./screens/RailHomeScreen"));
const RailTrainScreen = React.lazy(() => import("./screens/RailTrainScreen"));
const RailStationScreen = React.lazy(() => import("./screens/RailStationScreen"));
const RailStation3DScreen = React.lazy(() => import("./screens/RailStation3DScreen"));
const RailRideScreen = React.lazy(() => import("./screens/RailRideScreen"));
const RailPassingScreen = React.lazy(() => import("./screens/RailPassingScreen"));
const RailLogScreen = React.lazy(() => import("./screens/RailLogScreen"));
const RailStationGameScreen = React.lazy(() => import("./screens/RailStationGameScreen"));
const RailBetweenScreen = React.lazy(() => import("./screens/RailBetweenScreen"));
const RailAlarmScreen = React.lazy(() => import("./screens/RailAlarmScreen"));
const RailLiveMapScreen = React.lazy(() => import("./screens/RailLiveMapScreen"));
const RailShareScreen = React.lazy(() => import("./screens/RailShareScreen"));
const RailAdminScreen = React.lazy(() => import("./screens/RailAdminScreen"));
const RailAboutScreen = React.lazy(() => import("./screens/RailAboutScreen"));
const WorldActivityScreen = React.lazy(() => import("./screens/WorldActivityScreen").then(m => ({ default: m.WorldActivityScreen })));
const WorldSignalSettingsScreen = React.lazy(() => import("./screens/WorldSignalSettingsScreen").then(m => ({ default: m.WorldSignalSettingsScreen })));
const IdentityScreen = React.lazy(() => import("./screens/IdentityScreen"));
const SignalScreen = React.lazy(() => import("./screens/SignalScreen"));
const BooksScreen = React.lazy(() => import("./screens/BooksScreen"));
const CreatorDashboardScreen = React.lazy(() => import("./screens/CreatorDashboardScreen"));
const PromoteScreen = React.lazy(() => import("./screens/PromoteScreen"));
const MonetizationHubScreen = React.lazy(() => import("./screens/MonetizationHubScreen"));
const SparkDetailScreen = React.lazy(() => import("./screens/SparkDetailScreen"));
const PostDetailScreen = React.lazy(() => import("./screens/PostDetailScreen"));
const MemberSubscriptionScreen = React.lazy(() => import("./screens/MemberSubscriptionScreen"));
const CreatorEarningsScreen = React.lazy(() => import("./screens/CreatorEarningsScreen"));
const OtherUserProfileScreen = React.lazy(() => import("./screens/OtherUserProfileScreen"));
const HashtagScreen = React.lazy(() => import("./screens/HashtagScreen"));
const ChatThreadScreen = React.lazy(() => import("./screens/ChatThreadScreen"));
// Round 1 (CON-I01): chat list + open chat side by side on wide screens.
const ChatSplitScreen = React.lazy(() => import("./screens/ChatSplitScreen"));
const GroupInfoScreen = React.lazy(() => import("./screens/GroupInfoScreen"));
const JoinGroupScreen = React.lazy(() => import("./screens/JoinGroupScreen"));
const LiveStreamScreen = React.lazy(() => import("./screens/LiveStreamScreen"));
const NeonSnakeScreen = React.lazy(() => import("./screens/NeonSnakeScreen"));
const TicTacToeScreen = React.lazy(() => import("./screens/TicTacToeScreen"));
const QuizBattleScreen = React.lazy(() => import("./screens/QuizBattleScreen"));
const SnakesLaddersScreen = React.lazy(() => import("./screens/SnakesLaddersScreen"));
const VeilScreen = React.lazy(() => import("./screens/VeilScreen"));
const LudoGameScreen = React.lazy(() => import("./screens/LudoGameScreen"));
const EmojiGuessScreen = React.lazy(() => import("./screens/EmojiGuessScreen"));
const TruthOrDareScreen = React.lazy(() => import("./screens/TruthOrDareScreen"));
const KanchaGameScreen = React.lazy(() => import("./screens/KanchaGameScreen"));
const GilliDandaGameScreen = React.lazy(() => import("./screens/GilliDandaGameScreen"));
const LagoriGameScreen = React.lazy(() => import("./screens/LagoriGameScreen"));
const GamesLeaderboardScreen = React.lazy(() => import("./screens/GamesLeaderboardScreen"));
const CreatorGamePlayerScreen = React.lazy(() => import("./screens/CreatorGamePlayerScreen"));
const CouplesSessionScreen = React.lazy(() => import("./screens/CouplesSessionScreen"));
const KnowMeScreen = React.lazy(() => import("./screens/couples/KnowMeScreen"));
const DrawGuessScreen = React.lazy(() => import("./screens/couples/DrawGuessScreen"));
const CouplesTruthDareScreen = React.lazy(() => import("./screens/couples/CouplesTruthDareScreen"));
const MemoryMatchScreen = React.lazy(() => import("./screens/couples/MemoryMatchScreen"));
const CreatorGamesReviewScreen = React.lazy(() => import("./screens/CreatorGamesReviewScreen"));
const WordChainScreen = React.lazy(() => import("./screens/WordChainScreen"));
const BluffQuizScreen = React.lazy(() => import("./screens/BluffQuizScreen"));
const BubbleShooterScreen = React.lazy(() => import("./screens/BubbleShooterScreen"));
const AwaazUchhalScreen = React.lazy(() => import("./screens/AwaazUchhalScreen"));
const VanaraVeerScreen = React.lazy(() => import("./screens/VanaraVeerScreen"));
const BetaalScreen = React.lazy(() => import("./screens/BetaalScreen"));
const ScamBusterScreen = React.lazy(() => import("./screens/ScamBusterScreen"));
const GullyCricketScreen = React.lazy(() => import("./screens/GullyCricketScreen"));
const LocalTrainScreen = React.lazy(() => import("./screens/LocalTrainScreen"));
const BulletTrainScreen = React.lazy(() => import("./screens/BulletTrainScreen"));
const GhatRoadScreen = React.lazy(() => import("./screens/GhatRoadScreen"));
const ChandrayaanScreen = React.lazy(() => import("./screens/ChandrayaanScreen"));
const CoinWalletScreen = React.lazy(() => import("./screens/CoinWalletScreen"));
const SocialCalendarScreen = React.lazy(() => import("./screens/SocialCalendarScreen"));

// Medium round 12 (JRN-B55): a shared link (say /post/<id>) opened while
// signed out is remembered for this tab, and opened once sign-in, the Terms
// and the first setup are done, instead of landing on the home feed.
const PENDING_LINK_KEY = 'skrimchat_pending_link';
function rememberPendingLink() {
  try {
    const { pathname, search } = window.location;
    if (pathname === '/' || !pathname.startsWith('/') || pathname.startsWith('//')) return;
    sessionStorage.setItem(PENDING_LINK_KEY, pathname + search);
  } catch {}
}
function PendingLinkOpener() {
  const navigate = useNavigate();
  React.useEffect(() => {
    let target: string | null = null;
    try {
      target = sessionStorage.getItem(PENDING_LINK_KEY);
      sessionStorage.removeItem(PENDING_LINK_KEY);
    } catch {}
    if (!target || !target.startsWith('/') || target.startsWith('//')) return;
    if (window.location.pathname + window.location.search !== target) navigate(target, { replace: true });
  }, [navigate]);
  return null;
}
// Read the link as the app first loads, before anything can change the address.
if (typeof window !== 'undefined') rememberPendingLink();

function AppContent() {
  // Expose navigate globally so SparkViewer challenge-accept can deep-link
  const navigate = useNavigate();
  // Show messages screens announce with the skrimchat_toast event.
  React.useEffect(() => installSkrimToastListener(), []);
  React.useEffect(() => installKeyboardActivate(), []);
  React.useEffect(() => {
    (window as any).__skrimNavigate = navigate;
    return () => { delete (window as any).__skrimNavigate; };
  }, [navigate]);

  // Real Pulse Score/Blaze Run (userStatsApi.ts), replacing
  // achievementEngine.ts's useAchievementEngine()/useTrackingStats() — that
  // engine was a 10s-interval `Math.random() > 0.6` simulator faking
  // exactly these values (plus badge-unlock/daily-mission progress, now
  // also real — see DashboardSidebar.tsx/IdentityScreen.tsx). Its own
  // Challenges (7-day challenge) feature is unrelated to this task and is
  // left as-is via useAchievements() elsewhere — it simply no longer
  // auto-progresses via this removed tick, since that fake progress was
  // never real to begin with.
  const currentUser = useCurrentUser();
  const { stats: realStats } = useUserStats();
  const location = useLocation();

  // Sidebar NEW badges: opening a section (any way in) hides its NEW for good.
  React.useEffect(() => {
    if (currentUser?.id) markNewBadgeVisited(location.pathname, currentUser.id);
  }, [currentUser?.id, location.pathname]);

  // Connect to the real-time calling signaling server once we know who's
  // logged in, so incoming audio/video calls can ring this device.
  // Skrim Rail round 16: pushes in the phone apps (does nothing on the web)
  React.useEffect(() => {
    if (currentUser?.id) void import("./lib/nativePush").then((m) => m.startNativePush(navigate)).catch(() => undefined);
  }, [currentUser?.id, navigate]);

  React.useEffect(() => {
    if (currentUser?.id) {
      initCallEngine(currentUser.id);
      // Notifications completeness pass: this same persistent connection is
      // also how a real "notification:new" push is delivered — see
      // signalStore.ts's wireLiveNotifications doc comment for why this
      // connection (not a chat-thread-scoped one) is the right place.
      wireLiveNotifications();
    }
  }, [currentUser?.id]);

  // Phase 7: best-effort "new device signed in" check, once per app load.
  // No server push exists for this (see deviceSessionWatcher.ts's doc
  // comment) — this is a diff against the last-seen device list, not
  // realtime.
  React.useEffect(() => {
    if (currentUser?.id) {
      checkForNewDevices();
      markThisDeviceSeen();
    }
  }, [currentUser?.id]);

  // Fix round 4 (TRM-B01): the server ended this login (signed out on
  // another screen, or this device was removed from Devices & Sessions),
  // so sign out here too.
  React.useEffect(() => {
    const onEnded = () => {
      if (useAuthStore.getState().isAuthenticated) void useAuthStore.getState().signOut();
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, []);

  // Notifications completeness pass: real notifications (reactions/comments/
  // reposts/reshares/collab-accepts/world-join-approvals/new-followers/
  // new-messages/world-events) still poll every 20s as a baseline — the
  // "notification:new" WS push (wired above) delivers most of these
  // near-instantly when this device has a live connection, but the poll
  // stays as the catch-up path for anything missed while disconnected, same
  // as Orbit's icebreaker-request polling (useOrbit.ts, 20s).
  React.useEffect(() => {
    if (!currentUser?.id) return;
    useSignalStore.getState().fetchSignals();
    useSignalStore.getState().hydratePreferences();
    const interval = setInterval(() => {
      useSignalStore.getState().fetchSignals();
    }, 20000);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  // Round 15 (SET-B04): the screen time timer's Hard Logout, same as the
  // Identity screen's sign-out: end this login on the server, then reload
  // to the sign-in screen so nothing from the account stays in memory.
  const screenTimerLogout = React.useCallback(() => {
    void useAuthStore.getState().signOut({ stay: true }).finally(() => {
      window.location.replace('/');
    });
  }, []);

  return (
    <div className="w-full h-full relative">
      <WorldSignalBanner />
      <CallErrorBanner />
      <IncomingGroupCallBanner />
      <PulseToastManager />
      <StealthManager />
      {/* Round 5 (CALL-I09): call screens load on the first call; the host also rings and shows the call-ended card. */}
      <CallScreensHost />
      <RouteErrorBoundary compact><VoiceRoom /></RouteErrorBoundary>
      <MinimizedRoomBar />
      <VeilCurtain />
      <VeilSignalManager />
      <GameSaveNotice />
      <RetryNotice />
      {/* Safety numbers round 3: a new device on your own account. */}
      <RouteErrorBoundary compact><OwnDeviceNotice /></RouteErrorBoundary>
      <NewBestToast />
      {/* Round 15 (SET-B04): the screen time timer runs on every screen, not only Identity. */}
      <ScreenTimerGuard onLogout={screenTimerLogout} />

      <RouteErrorBoundary key={location.pathname}>
        {!isValidAppPath(location.pathname) ? <InvalidLinkScreen /> : (
        <React.Suspense fallback={<ScreenLoading />}>
        <Routes>
        <Route path="/" element={<PulseScreen />} />
        <Route path="/discover" element={<DiscoverScreen />} />
        <Route path="/orbit" element={<OrbitScreen />} />
        <Route path="/orbit/love" element={<LoveScreen />} />
        <Route path="/vyapora" element={<VyaporaScreen />} />
        <Route path="/orbit/vyapora" element={<Navigate to="/vyapora" replace />} />
        {/* Jyotish Mitra round 16: the reader's language sets direction (RTL) for these screens. */}
        <Route element={<JyotishLang />}>
          <Route path="/jyotish" element={<JyotishHomeScreen />} />
          <Route path="/jyotish/kundli/:id" element={<ByProfile><JyotishKundliScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/more" element={<ByProfile><JyotishAnalysisScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/dashas" element={<ByProfile><JyotishDashaScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/report" element={<ByProfile><JyotishReportScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/doshas" element={<ByProfile><JyotishDoshaScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/forecast" element={<ByProfile><JyotishForecastScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/extras" element={<ByProfile><JyotishExtrasScreen /></ByProfile>} />
          <Route path="/jyotish/names" element={<JyotishNamesScreen />} />
          <Route path="/jyotish/kundli/:id/nadi" element={<ByProfile><JyotishNadiScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/sections" element={<ByProfile><JyotishSectionsScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/tools" element={<ByProfile><JyotishToolsScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/book" element={<ByProfile><JyotishBookScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/ask" element={<ByProfile><JyotishAskScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/reports-plus" element={<ByProfile><JyotishReportsPlusScreen /></ByProfile>} />
          <Route path="/jyotish/kundli/:id/palm" element={<JyotishPalmScreen />} />
          <Route path="/jyotish/learn" element={<JyotishLearnScreen />} />
          <Route path="/jyotish/learn/:group/:id" element={<JyotishLearnPageScreen />} />
          <Route path="/jyotish/panchang" element={<JyotishPanchangScreen />} />
          <Route path="/jyotish/calendar" element={<JyotishCalendarScreen />} />
          <Route path="/jyotish/horoscope" element={<JyotishHoroscopeScreen />} />
          <Route path="/jyotish/match" element={<JyotishMatchScreen />} />
          <Route path="/jyotish/muhurat" element={<JyotishMuhuratScreen />} />
          <Route path="/jyotish/more" element={<JyotishOtherScreen />} />
          <Route path="/jyotish/vastu-home" element={<JyotishVastuHomeScreen />} />
        </Route>
        <Route path="/jyotish/editor" element={<JyotishEditorScreen />} />
        <Route path="/jyotish/editor/baby-names" element={<JyotishBabyNamesEditorScreen />} />
        {/* Skrim Rail: each screen shows "not switched on" while RAIL_ENABLED is off on the server. */}
        <Route path="/rail" element={<RailHomeScreen />} />
        <Route path="/rail/train/:number" element={<RailTrainScreen />} />
        <Route path="/rail/station/:code" element={<RailStationScreen />} />
        <Route path="/rail/station/:code/3d" element={<RailStation3DScreen />} />
        <Route path="/rail/train/:number/ride" element={<RailRideScreen />} />
        <Route path="/rail/passing" element={<RailPassingScreen />} />
        <Route path="/rail/log" element={<RailLogScreen />} />
        <Route path="/rail/khoj" element={<RailStationGameScreen />} />
        <Route path="/rail/between" element={<RailBetweenScreen />} />
        <Route path="/rail/train/:number/alarm" element={<RailAlarmScreen />} />
        <Route path="/rail/map" element={<RailLiveMapScreen />} />
        <Route path="/rail/share/:token" element={<RailShareScreen />} />
        <Route path="/rail/about" element={<RailAboutScreen />} />
        <Route path="/rail/admin" element={<RailAdminScreen />} />
        <Route path="/worlds" element={<WorldsScreen />} />
        <Route path="/live" element={<LiveStreamScreen />} />
        <Route path="/worlds/activity" element={<WorldActivityScreen />} />
        <Route
          path="/worlds/category/:categoryId"
          element={<WorldCategoryScreen />}
        />
        <Route path="/world/:id" element={<WorldDetailScreen />} />
        <Route
          path="/world/:id/signals"
          element={<WorldSignalSettingsScreen />}
        />
        <Route
          path="/world/:id/monetize"
          element={<MonetizationSetupScreen />}
        />
        <Route path="/world/:id/earnings" element={<CreatorEarningsScreen />} />
        <Route
          path="/world/:id/subscription"
          element={<MemberSubscriptionScreen />}
        />
        <Route path="/games/snake" element={<NeonSnakeScreen />} />
        <Route path="/games/tictactoe" element={<TicTacToeScreen />} />
        <Route path="/games/snakesladders" element={<SnakesLaddersScreen />} />
        <Route path="/games/ludo" element={<LudoGameScreen />} />
        <Route path="/games/emoji" element={<EmojiGuessScreen />} />
        <Route path="/games/quiz" element={<QuizBattleScreen />} />
        <Route path="/games/truthdare" element={<TruthOrDareScreen />} />
        <Route path="/games/kabaddi" element={<Navigate to="/discover" replace />} />
        <Route path="/games/kancha" element={<KanchaGameScreen />} />
        <Route path="/games/gilli" element={<GilliDandaGameScreen />} />
        <Route path="/games/lagori" element={<LagoriGameScreen />} />
        <Route path="/games/leaderboard" element={<GamesLeaderboardScreen />} />
        {/* Creator round 5: a creator-made game. */}
        <Route path="/games/c/:gameId" element={<CreatorGamePlayerScreen />} />
        {/* Couples round 2: an invite to play online with your partner. */}
        <Route path="/games/couples/s/:sessionId" element={<CouplesSessionScreen />} />
        {/* Couples round 3: Skrim's own Couples games (one phone or online). */}
        <Route path="/games/couples/knowme" element={<KnowMeScreen />} />
        <Route path="/games/couples/drawguess" element={<DrawGuessScreen />} />
        <Route path="/games/couples/truthdare" element={<CouplesTruthDareScreen />} />
        <Route path="/games/couples/memory" element={<MemoryMatchScreen />} />
        {/* Creator round 6: reviewers only (the server refuses everyone else). */}
        <Route path="/games/review" element={<CreatorGamesReviewScreen />} />
        <Route path="/games/mafia" element={<Navigate to="/discover" replace />} />
        <Route path="/games/wordchain" element={<WordChainScreen />} />
        <Route path="/games/bluffquiz" element={<BluffQuizScreen />} />
        <Route path="/games/bubbleshooter" element={<BubbleShooterScreen />} />
        <Route path="/games/awaaz" element={<AwaazUchhalScreen />} />
        <Route path="/games/vanara" element={<VanaraVeerScreen />} />
        <Route path="/games/betaal" element={<BetaalScreen />} />
        <Route path="/games/scambuster" element={<ScamBusterScreen />} />
        <Route path="/games/gully" element={<GullyCricketScreen />} />
        <Route path="/games/localtrain" element={<LocalTrainScreen />} />
        <Route path="/games/local-train" element={<LocalTrainScreen />} />
        <Route path="/games/bullettrain" element={<BulletTrainScreen />} />
        <Route path="/games/bullet-train" element={<BulletTrainScreen />} />
        <Route path="/games/ghatroad" element={<GhatRoadScreen />} />
        <Route path="/games/ghat-road" element={<GhatRoadScreen />} />
        <Route path="/games/chandrayaan" element={<ChandrayaanScreen />} />
        <Route path="/games/chandrayaan-rover" element={<ChandrayaanScreen />} />
        <Route path="/vibes" element={<VibesScreen />} />
        <Route path="/connect" element={<ChatSplitScreen mode="list" />} />
        <Route path="/veil" element={<VeilScreen />} />
        <Route path="/chat/:id" element={<ChatSplitScreen mode="chat" />} />
        <Route path="/saved-calls" element={<SavedCallsScreen />} />
        <Route path="/group/info" element={<GroupInfoScreen />} />
        <Route path="/join/:token" element={<JoinGroupScreen />} />
        <Route path="/identity" element={<IdentityScreen />} />
        <Route path="/books" element={<BooksScreen />} />
        <Route path="/books/:username" element={<BooksScreen />} />
        <Route path="/profile/:username" element={<OtherUserProfileScreen />} />
        <Route path="/hashtag/:tag" element={<HashtagScreen />} />
        <Route path="/signal" element={<SignalScreen />} />
        <Route path="/communities" element={<Navigate to="/worlds" replace />} />
        <Route path="/creator" element={<CreatorDashboardScreen />} />
        <Route path="/promote" element={<PromoteScreen />} />
        <Route path="/monetization" element={<MonetizationHubScreen />} />
        {/* DECISIONS.md #6 and #7: Creator Tips, Premium, Subscriptions,
            Tickets and the /admin screen are hidden until they're real.
            Their screens stay in the code; these addresses just go home. */}
        <Route path="/spark/:sparkId" element={<SparkDetailScreen />} />
        <Route path="/post/:postId" element={<PostDetailScreen />} />
        <Route path="/wallet" element={<CoinWalletScreen />} />
        <Route path="/calendar" element={<SocialCalendarScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </React.Suspense>
        )}
      </RouteErrorBoundary>
      <BottomTabs />

      {currentUser && (
        <BadgeCelebrationManager
          badgeIds={realStats?.badges}
          username={currentUser?.username?.replace("@", "") || ""}
        />
      )}
    </div>
  );
}

function useWindowDimensions() {
  const [width, setWidth] = React.useState(window.innerWidth);
  React.useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  return { width };
}

function MainAppLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const currentUser = useCurrentUser();
  // Low round 12 (VIS-B10): a chat has its own header, so the stats bar
  // stays out of it on phones.
  const currentPath = useLocation().pathname;
  // Improvement round 5 (VIS-I02): the stats bar shows only on the main
  // tabs, and slides away while a list scrolls down.
  const showStatBar = shouldShowStatBar(currentPath);
  const statBarHidden = useHideOnScroll(showStatBar && !isDesktop && !isTablet);

  if (isDesktop) {
    return (
      <div className="w-full h-full bg-black text-white overflow-hidden flex">
        <div className="w-[80px] lg:w-[240px] hidden lg:flex flex-col h-full border-r border-neon-purple/30 bg-skrim-bg shrink-0 z-50">
          <DashboardSidebar />
        </div>

        <div className="flex-1 h-full overflow-hidden bg-black relative">
          <AppContent />
        </div>
        <DashboardSheets />
      </div>
    );
  }

  if (isTablet) {
    return (
      <div className="w-full h-full bg-black text-white overflow-hidden flex">
        <div className="w-[240px] flex flex-col h-full border-r border-neon-purple/30 bg-skrim-bg shrink-0 z-50">
          <DashboardSidebar />
        </div>
        <div className="flex-1 w-full bg-skrim-bg relative overflow-hidden flex flex-col">
          <AppContent />
        </div>
        <DashboardSheets />
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-hidden bg-black flex flex-col">
      {showStatBar && (
        <div
          data-testid="stat-bar-wrap"
          aria-hidden={statBarHidden || undefined}
          className={`grid shrink-0 transition-[grid-template-rows] duration-200 ease-out ${statBarHidden ? "grid-rows-[0fr]" : "grid-rows-[1fr]"}`}
        >
          <div className="min-h-0 overflow-hidden" inert={statBarHidden || undefined}>
            <MobileStatsDashboard />
          </div>
        </div>
      )}
      <div className="flex-1 w-full min-h-0 relative overflow-hidden bg-skrim-bg flex flex-col">
        <AppContent />
      </div>
      <DashboardSheets />
    </div>
  );
}

export default function App() {
  const { isAuthenticated, checkSession } = useAuthStore();
  const retentionOnboarded = useRetentionStore((s) => s.onboarded);
  const retentionKnown = useRetentionStore((s) => s.onboardingKnown);
  const retentionSkipped = useRetentionStore((s) => s.setupSkipped);
  useRetentionSweep(isAuthenticated && retentionOnboarded);
  React.useEffect(() => {
    if (!isAuthenticated) rememberPendingLink();
  }, [isAuthenticated]);

  // Medium round 11: once signed in, load what belongs to this ACCOUNT from
  // the server: its settings (SET-B06), whether it did the data retention
  // setup (TRM-B09) and whether it accepted the current Terms (TRM-B07).
  const accountId = useAuthStore((s) => (s.user as { id?: string } | null)?.id || null);
  React.useEffect(() => {
    if (!isAuthenticated || !accountId) return;
    void useRetentionStore.getState().resolveOnboarding(accountId);
    void import('./lib/accountSettingsSync')
      .then((m) => m.syncAccountSettings(accountId))
      .catch((err) => console.warn('Could not load your account settings:', err));
    void import('./lib/termsConsent')
      .then((m) => m.checkTermsForAccount())
      .catch((err) => console.warn('Could not check the Terms for this account:', err));
    // TRM-B16: call bookmarks load once the account is signed in.
    void import('./store/callBookmarksStore')
      .then((m) => m.useCallBookmarksStore.getState().hydrate())
      .catch(() => { /* kept on this phone */ });
  }, [isAuthenticated, accountId]);

  // Show the boot spinner ONLY while the initial session check runs.
  // It used to key off the auth store's shared `isLoading` flag, which
  // signUp/confirmSignUp/signIn also set — so every sign-up or login
  // swapped the whole AuthScreen out for this spinner, unmounting it and
  // wiping its local state (the OTP step, error messages), dropping the
  // user back on the splash/onboarding screens.
  // A brand-new account only exists in Cognito until a profile row is saved
  // on the backend; without it other users can't find or follow them
  // ("has no saved profile yet"). After any login, if the backend has no
  // profile, create one from the sign-up details (username, name, DOB).
  const idToken = useAuthStore((s) => s.idToken);
  React.useEffect(() => {
    if (!isAuthenticated || !idToken) return;
    (async () => {
      try {
        const me = await getMyProfile();
        if (me.hasProfile) return;
        const part = idToken.split('.')[1] || '';
        const claims = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>;
        const username = String(claims['cognito:username'] || '');
        const patch: Record<string, string> = {};
        if (/^[A-Za-z0-9_]{3,30}$/.test(username)) patch.username = username;
        if (typeof claims.name === 'string' && claims.name.trim()) patch.displayName = claims.name.trim().slice(0, 100);
        if (typeof claims.birthdate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(claims.birthdate)) patch.dateOfBirth = claims.birthdate;
        if (Object.keys(patch).length > 0) {
          await updateMyProfile(patch);
          window.dispatchEvent(new Event('skrimchat_profile_changed'));
        }
      } catch (err) {
        console.warn('Could not create the initial profile:', err);
      }
    })();
  }, [isAuthenticated, idToken]);

  // Set up this device's end-to-end encryption keys as soon as you're signed
  // in, so people can message you (or send you a post) even if you've never
  // opened Connect. Used to happen only when you first opened a chat.
  React.useEffect(() => {
    if (!isAuthenticated || !idToken) return;
    const t = setTimeout(() => {
      import('./lib/e2e/deviceRegistration')
        .then(m => m.ensureDeviceRegistered())
        .catch(err => console.warn('Encryption keys not set up yet (will retry when you open a chat):', err));
    }, 1500);
    return () => clearTimeout(t);
  }, [isAuthenticated, idToken]);

  const [isBooting, setIsBooting] = React.useState(true);
  React.useEffect(() => {
    checkSession().finally(() => setIsBooting(false));
  }, [checkSession]);

  if (isBooting) {
    return (
      <div className="w-full h-full min-h-screen bg-black flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-t-transparent border-neon-purple animate-spin" />
          <span className="text-sm text-gray-400 font-mono tracking-wider">BOOTSTRAPPING SESSION...</span>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <RouteErrorBoundary compact><TermsAgreementModal /></RouteErrorBoundary>
      {!isAuthenticated ? (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            zIndex: 9999,
          }}
          className="bg-black"
        >
          <div className="w-full h-full relative">
            <RouteErrorBoundary><AuthScreen /></RouteErrorBoundary>
          </div>
        </div>
      ) : !retentionKnown ? (
        <div className="w-full h-full min-h-screen bg-black flex items-center justify-center" role="status" aria-label="Loading your account">
          <div className="w-8 h-8 rounded-full border-2 border-t-transparent border-neon-purple animate-spin" />
        </div>
      ) : (
        <>
          <PendingLinkOpener />
          <MainAppLayout />
          {/* Round 9 (ORB-I12): data-keeping setup is a sheet over the app that can be skipped. */}
          {!retentionOnboarded && !retentionSkipped && (
            <RouteErrorBoundary>
              <RetentionSetupScreen asSheet onComplete={() => {}} onSkip={() => useRetentionStore.getState().skipOnboarding()} />
            </RouteErrorBoundary>
          )}
        </>
      )}
    </Router>
  );
}
