import { coinReasonLabel, coinEntryDate } from '../lib/coinReasons';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, TrendingDown, Coins, Gamepad2, Megaphone, Info, ChevronLeft } from 'lucide-react';
import { Medal3D } from '../components/three/Medal3D';
import { COINS_3D_KEY } from '../lib/threeD';
import { useDailyMissionsReal } from '../hooks/useUserStats';
import { MISSION_LABELS } from '../lib/userStatsApi';
import { getCoinsSummary, getCoinsLog, CoinsApiError, CoinsLogEntry, COINS_PER_RUPEE } from '../lib/coinsWallet';
import { useNavigate } from 'react-router-dom';
import { SharedPaymentModal } from '../components/SharedPaymentModal';
import { getCoinEarnRates, type CoinEarnRates } from '../lib/identityExtrasApi';

/** The real ways to earn, with the server's own numbers (GET /skrimchat-coins/earn-rates). */
function howToEarn(r: CoinEarnRates) {
  return [
    { icon: '🎯', label: 'Complete Daily Missions', detail: `Up to ${r.dailyMissionsTotal.toLocaleString()} coins a day (${r.missions.map(m => m.rewardCoins).join(' + ')})` },
    { icon: '🎮', label: 'Play Snake or Emoji Guess', detail: `${r.soloGame.coinsPerPoint} coins per point, up to ${r.soloGame.maxCoinsPerGame.toLocaleString()} per game` },
    { icon: '🤝', label: 'Win a 2-player game', detail: `${r.twoPlayerGame.coinsForWin} coins for a win, ${r.twoPlayerGame.coinsForDraw} for a draw` },
    // Medium round 10 (COI-B05): the Gilli Danda per-hit line is gone; no
    // game pays coins per hit, so promising it was wrong.
  ];
}

const COIN_PACKS = [
  { coins: 10000, price: '₹1', highlight: false },
  { coins: 55000, price: '₹5', highlight: false },
  { coins: 120000, price: '₹10', highlight: true, tag: 'Popular' },
  { coins: 500000, price: '₹40', highlight: false },
];

function formatCoins(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toLocaleString();
}

/** '₹40' -> 40. COIN_PACKS' prices are always a plain "₹<integer>" string. */
function priceToRupees(price: string): number {
  return Number(price.replace(/[^\d.]/g, '')) || 0;
}

function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export default function CoinWalletScreen() {
  const navigate = useNavigate();
  // Medium round 10 (COI-B02): null until the server answers, so a failed
  // load shows "—" and a retry, never a 0 that looks real.
  const [balance, setBalance] = useState<number | null>(null);
  const [log, setLog] = useState<CoinsLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'history' | 'earn' | 'buy'>('history');
  const [walletUnconfigured, setWalletUnconfigured] = useState(false);
  const [buyingPack, setBuyingPack] = useState<typeof COIN_PACKS[0] | null>(null);
  const [earnRates, setEarnRates] = useState<CoinEarnRates | null>(null);
  const [totals, setTotals] = useState<{ earned: number; spent: number } | null>(null);
  const [earnRatesError, setEarnRatesError] = useState<string | null>(null);
  useEffect(() => {
    getCoinEarnRates().then(setEarnRates).catch(() => setEarnRatesError("Couldn't load the earning rates."));
  }, []);

  // Real balance + history — fetched fresh from skrimchat-signaling's
  // `/skrimchat-coins/*` routes on mount, and again after any purchase
  // completes (see the SharedPaymentModal's onPaymentVerified below).
  // Neither getCoins() nor getCoinsLog() falls back to a local number
  // anymore, so a failure here is a real error, not silently masked.
  const refresh = async () => {
    setLoading(true);
    setError(null);
    // Balance and history load independently: if one fails, the other
    // still shows, and How To Earn / Buy Coins always stay usable.
    const [balRes, logRes] = await Promise.allSettled([getCoinsSummary(), getCoinsLog()]);
    const failures = [balRes, logRes].filter((r): r is PromiseRejectedResult => r.status === 'rejected').map(r => r.reason);
    if (balRes.status === 'fulfilled') { setBalance(balRes.value.balance); setTotals({ earned: balRes.value.totalEarned, spent: balRes.value.totalSpent }); }
    if (logRes.status === 'fulfilled') setLog(logRes.value);
    failures.forEach(err => console.warn("Coin wallet balance/history fetch failed:", err));
    if (failures.length && failures.every(err => err instanceof CoinsApiError && err.code === 'network')) {
      // No signaling server URL configured on this device — genuinely
      // "not deployed here" rather than a transient fetch failure.
      setWalletUnconfigured(true);
    } else {
      setWalletUnconfigured(false);
      if (failures.length) setError(balRes.status === 'rejected' ? "Couldn't load your coins. Check your connection and try again." : "Couldn't load your coin history. Check your connection and try again.");
    }
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    window.addEventListener('skrimchat_coins_updated', refresh);
    return () => window.removeEventListener('skrimchat_coins_updated', refresh);
  }, []);

  // All-time totals from the server — the history list below can be shorter
  // (Data Retention deletes old entries), so it can't be used for these.
  const earned = totals?.earned ?? null;
  const spent = totals?.spent ?? null;

  if (walletUnconfigured) {
    return (
      <div className="h-screen bg-skrim-surface-5 text-white flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 pt-safe-top py-3 border-b border-white/5 shrink-0">
          <button aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition">
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>
          <h1 className="text-lg font-bold text-white">Coin Wallet</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
          <div className="bg-skrim-surface-2/40 border border-neon-purple/15 rounded-2xl p-8 max-w-sm mx-auto">
            <span className="text-4xl mb-3 block">💰</span>
            <h3 className="text-lg font-bold text-white mb-2">Coin Wallet</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Real-time coins balance and wallet transactions are currently offline. The Coin Wallet feature is coming soon!
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-skrim-surface-5 text-white flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-safe-top py-3 border-b border-white/5 shrink-0">
        <button aria-label="Back" onClick={() => navigate(-1)} className="w-11 h-11 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition">
          <ChevronLeft className="w-6 h-6 text-white" />
        </button>
        <h1 className="text-lg font-bold text-white">Coin Wallet</h1>
      </div>

      {/* Balance card */}
      <div className="mx-4 mt-3 rounded-3xl p-4 bg-gradient-to-br from-neon-purple/20 via-[#7C3AED]/10 to-transparent border border-neon-purple/20 relative overflow-hidden shrink-0">
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-neon-purple/10 blur-3xl pointer-events-none" />
        {/* 3D round C2: a Skrim coin that turns for a moment, then rests (drag to turn). Nothing on phones without 3D. */}
        <div className="absolute top-3 right-3">
          <Medal3D icon="⚡" color="#FFC93C" name="Skrim coin" label="A turning Skrim coin" size={72} prefKey={COINS_3D_KEY} fallback={null} />
        </div>
        <p className="text-white/70 text-sm font-medium mb-1">Your Balance</p>
        <div className="flex items-end gap-2 mb-3">
          <span className="text-4xl font-black text-white">{balance == null ? '—' : formatCoins(balance)}</span>
          <span className="text-premium-gold text-lg font-bold mb-1">coins</span>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-green-400" />
            <span className="text-green-400 text-sm font-semibold">{earned == null ? '—' : formatCoins(earned)} earned</span>
          </div>
          <div className="flex items-center gap-1.5">
            <TrendingDown className="w-4 h-4 text-red-400" />
            <span className="text-red-400 text-sm font-semibold">{spent == null ? '—' : formatCoins(spent)} spent</span>
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2">
          <Info className="w-4 h-4 text-white/60 shrink-0" />
          <p className="text-white/60 text-xs">
            {COINS_PER_RUPEE.toLocaleString()} coins = ₹1 in ad budget via Promote
          </p>
        </div>
      </div>

      {/* 3D round C2: today's 4 missions as coin tokens that fill up. */}
      <MissionTokens />

      {/* Tabs */}
      <div className="flex gap-2 px-4 mt-3 border-b border-white/5 pb-0 shrink-0">
        {(['history', 'earn', 'buy'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={`px-4 min-h-11 text-sm font-bold capitalize rounded-t-xl transition-all border-b-2 ${
              activeTab === tab
                ? 'text-neon-purple border-neon-purple'
                : 'text-white/70 border-transparent hover:text-white'
            }`}
          >
            {tab === 'history' ? 'History' : tab === 'earn' ? 'How to Earn' : 'Buy Coins'}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 pb-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-20">
            <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-4" />
            <p className="text-white/60 text-sm">Loading wallet transactions...</p>
          </div>
        ) : error && activeTab === 'history' ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-20">
            <p className="text-red-400 font-medium mb-3">{error}</p>
            <button onClick={() => refresh()} className="px-4 min-h-11 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
          </div>
        ) : (
          <>
            {/* History tab */}
        {activeTab === 'history' && (
          <div className="flex flex-col gap-1.5 h-full">
            {log.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-3 text-2xl">🪙</div>
                {totals && totals.earned + totals.spent > 0 ? (
                  <>
                    <p className="text-white font-bold mb-1">No recent history</p>
                    <p className="text-white/40 text-sm max-w-xs">Older entries were removed by your Data Retention setting (Settings → Data Retention → Game coins). Your balance isn't affected.</p>
                  </>
                ) : (
                  <>
                    <p className="text-white font-bold mb-1">No transactions yet</p>
                    <p className="text-white/40 text-sm">Play games or complete missions to earn coins</p>
                  </>
                )}
              </div>
            ) : log.map(entry => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 p-2.5 bg-white/5 rounded-2xl border border-white/5"
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  entry.type === 'earn' ? 'bg-green-500/15' : 'bg-red-500/15'
                }`}>
                  {entry.type === 'earn'
                    ? <TrendingUp className="w-4 h-4 text-green-400" />
                    : <Megaphone className="w-4 h-4 text-red-400" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-semibold truncate">{coinReasonLabel(entry.reason)}</p>
                  <p className="text-white/60 text-xs mt-0.5" title={new Date(entry.timestamp).toLocaleString()}>{timeAgo(entry.timestamp)} · {coinEntryDate(entry.timestamp)}</p>
                </div>
                <span className={`text-sm font-black shrink-0 ${entry.type === 'earn' ? 'text-green-400' : 'text-red-400'}`}>
                  {entry.type === 'earn' ? '+' : '-'}{formatCoins(entry.amount)}
                </span>
              </motion.div>
            ))}
          </div>
        )}

        {/* How to earn tab */}
        {activeTab === 'earn' && (
          <div className="flex flex-col gap-2">
            <p className="text-white/50 text-sm mb-1">Ways to earn Skrim Coins</p>
            {!earnRates && <p className="text-white/40 text-xs py-4 text-center">{earnRatesError || 'Loading…'}</p>}
            {earnRates && howToEarn(earnRates).map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.07 }}
                className="flex items-center gap-3 p-2.5 bg-white/5 rounded-2xl border border-white/5"
              >
                <div className="w-10 h-10 rounded-2xl bg-neon-purple/10 border border-neon-purple/20 flex items-center justify-center text-xl shrink-0">
                  {item.icon}
                </div>
                <div className="flex-1">
                  <p className="text-white font-semibold text-sm">{item.label}</p>
                  <p className="text-premium-gold text-xs font-bold mt-0.5">{item.detail}</p>
                </div>
              </motion.div>
            ))}
            <button
              onClick={() => navigate('/discover')}
              className="mt-1 w-full py-3 rounded-2xl bg-neon-purple text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#9a1fe0] transition active:scale-95"
            >
              <Gamepad2 className="w-4 h-4" /> Go Play & Earn
            </button>
          </div>
        )}

        {/* Buy coins tab */}
        {activeTab === 'buy' && (
          <div className="flex flex-col gap-2">
            <p className="text-white/50 text-sm mb-1">Purchase coins to use in Promote campaigns</p>
            {COIN_PACKS.map((pack, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className={`flex items-center justify-between p-2.5 rounded-2xl border transition-all ${
                  pack.highlight
                    ? 'bg-premium-gold/10 border-premium-gold/30'
                    : 'bg-white/5 border-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-lg shrink-0 ${
                    pack.highlight ? 'bg-premium-gold/20' : 'bg-white/10'
                  }`}>
                    🪙
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-white font-bold text-sm">{formatCoins(pack.coins)} coins</p>
                      {pack.tag && (
                        <span className="text-xs font-black bg-premium-gold text-black px-2 py-0.5 rounded-full">
                          {pack.tag}
                        </span>
                      )}
                    </div>
                    <p className="text-white/40 text-xs">≈ ₹{(pack.coins / COINS_PER_RUPEE).toFixed(2)} ad budget</p>
                  </div>
                </div>
                <button
                  onClick={() => setBuyingPack(pack)}
                  aria-label={`Buy ${formatCoins(pack.coins)} coins for ${pack.price}`}
                  className={`px-3.5 min-h-11 rounded-xl font-bold text-sm transition active:scale-95 ${
                    pack.highlight
                      ? 'bg-premium-gold text-black hover:bg-yellow-400'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {pack.price}
                </button>
              </motion.div>
            ))}
            <div className="mt-1 bg-white/5 rounded-2xl p-2.5 border border-white/5">
              <p className="text-white/40 text-xs leading-relaxed text-center">
                Coins pay for Promote campaigns and paid Worlds. They can't be withdrawn as cash.
              </p>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      <AnimatePresence>
        {buyingPack && (
          <SharedPaymentModal
            isOpen={!!buyingPack}
            onClose={() => setBuyingPack(null)}
            preview={{
              emoji: '🪙',
              title: `${formatCoins(buyingPack.coins)} coins`,
              subtitle: 'Skrim Coins pack',
            }}
            costLines={[
              { label: `${formatCoins(buyingPack.coins)} coins`, value: buyingPack.price, emphasis: true },
            ]}
            grandTotal={buyingPack.price}
            amount={priceToRupees(buyingPack.price)}
            purchaseType="coin_pack"
            availableMethods={['upi', 'card']}
            onPaymentVerified={async () => {
              // Coins were already credited server-side, inside
              // POST /payments/verify (signalingPayments.ts), the instant
              // this Razorpay payment was verified — never optimistically
              // incremented here. Re-fetch the real balance/history so
              // this screen shows exactly what the server actually has,
              // never a locally-guessed number.
              await refresh();
            }}
            success={{
              icon: '🪙',
              headline: `${formatCoins(buyingPack.coins)} coins added!`,
              detail: 'Your coins are ready to use in Promote campaigns.',
              primaryActionLabel: 'Done',
              onPrimaryAction: () => setBuyingPack(null),
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * 3D round C2 — today's Daily Missions as four coin tokens. A token fills
 * like a gauge as the mission moves, and turns gold once it is done. Plain
 * CSS, so it shows on every phone.
 */
function MissionTokens() {
  const { missions, loading } = useDailyMissionsReal();
  if (loading || missions.length === 0) return null;
  const done = missions.filter((m) => m.completed).length;
  return (
    <div className="mx-4 mt-3 shrink-0" role="group" aria-label={`Today's missions: ${done} of ${missions.length} done`}>
      <p className="text-white/60 text-xs font-bold mb-2">Today's missions · {done}/{missions.length}</p>
      <div className="flex gap-3">
        {missions.map((m) => {
          const pct = Math.max(0, Math.min(100, m.target > 0 ? (m.progress / m.target) * 100 : 0));
          const label = MISSION_LABELS[m.missionKey] ?? m.missionKey;
          return (
            <div key={m.missionKey} className="flex flex-col items-center gap-1 flex-1 min-w-0">
              <div
                className="w-12 h-12 rounded-full p-[3px]"
                style={{ background: m.completed ? 'linear-gradient(145deg,#ffe28a,#ffb800 60%,#b77900)' : `conic-gradient(#FFC93C ${pct}%, rgba(255,255,255,0.12) 0)` }}
                aria-hidden="true"
              >
                <div className={`w-full h-full rounded-full flex items-center justify-center text-lg ${m.completed ? 'bg-[#ffcf4a] shadow-[inset_0_-3px_0_rgba(0,0,0,0.25),0_0_12px_rgba(255,201,60,0.5)]' : 'bg-skrim-surface-5'}`}>
                  {m.completed ? '⚡' : ''}
                </div>
              </div>
              <span className="text-[10px] text-white/60 text-center leading-tight line-clamp-2">{label}</span>
              <span className="sr-only">{m.completed ? `${label}: done` : `${label}: ${m.progress} of ${m.target}`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
