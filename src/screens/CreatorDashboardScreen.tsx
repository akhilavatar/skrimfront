import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronDown, Check } from 'lucide-react';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { OverviewTab } from '../components/creator/OverviewTab';
import { ContentTab } from '../components/creator/ContentTab';
import { AudienceTab } from '../components/creator/AudienceTab';
import { LiveTab } from '../components/creator/LiveTab';
import { EarningsTab } from '../components/creator/EarningsTab';
import { GamesTab } from '../components/creator/GamesTab';
import { DEFAULT_AVATAR } from '../lib/defaultAvatar';
import { useUserStats } from '../hooks/useUserStats';
import { creatorLevelFor } from '../lib/creatorLevel';

// Creator round 8: Games — make and upload games for Discover.
type TabId = 'Overview' | 'Content' | 'Audience' | 'Live' | 'Games' | 'Earnings';
const TABS: TabId[] = ['Overview', 'Content', 'Audience', 'Live', 'Games', 'Earnings'];

type DateRange = '24h' | '7d' | '30d' | '90d' | 'custom';
const RANGE_LABELS: Record<DateRange, string> = {
  '24h': 'Last 24 hours', '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', custom: 'Custom range',
};

export default function CreatorDashboardScreen() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  // Creator round 1: /creator?tab=Earnings (or any tab name) opens that tab,
  // so other screens can link straight to it.
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: TabId = (TABS as string[]).includes(tabParam ?? '') ? (tabParam as TabId) : 'Overview';
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  // Everyone is a creator: your level comes from your real Pulse Score.
  const { stats: myStats } = useUserStats();
  const level = myStats ? creatorLevelFor(myStats.pulseScore) : null;
  const [range, setRange] = useState<DateRange>('7d');
  const [rangeOpen, setRangeOpen] = useState(false);
  const [contentSeed, setContentSeed] = useState<string | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  // Toggle these to false to preview empty states
  const hasContent = true;
  const hasEarnings = true;

  useEffect(() => {
    const el = tabRefs.current[activeTab];
    if (el) {
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    }
  }, [activeTab]);

  const handleBoost = (contentId: string) => {
    navigate('/promote', { state: { prefillContentId: contentId } });
  };

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      <header className="px-4 pt-6 pb-0 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
        <div className="flex items-center justify-between mb-4">
          <button aria-label="Close" onClick={() => navigate('/identity')} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/80">
            <X className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold tracking-widest uppercase">Creator Dashboard</h1>
          <div className="w-11" />
        </div>

        <div className="flex items-center gap-3 mb-4">
          <img src={user?.avatar || DEFAULT_AVATAR || null} alt="" className="w-10 h-10 rounded-full object-cover" />
          <div>
            <p className="text-sm font-bold text-white">{user?.fullName || user?.displayName || 'You'}</p>
            {user?.username && <p className="text-xs text-gray-400">{user.username}</p>}
            {level && (
              <p className="text-[11px] font-bold" style={{ color: level.level.color }}>
                {level.level.icon} {level.level.name} creator
              </p>
            )}
          </div>
          <div className="relative ml-auto">
            <button onClick={() => setRangeOpen(!rangeOpen)} aria-label={`Date range: ${RANGE_LABELS[range]}`} aria-expanded={rangeOpen} className="flex items-center gap-1.5 text-xs font-semibold text-gray-300 bg-white/5 px-3 min-h-11 rounded-lg border border-white/10">
              📅 {RANGE_LABELS[range]} <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {rangeOpen && (
              <div className="absolute right-0 top-full mt-1 bg-skrim-surface-2 border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden w-44">
                {(Object.keys(RANGE_LABELS) as DateRange[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => { setRange(r); setRangeOpen(false); }}
                    className="flex items-center justify-between w-full text-left px-4 min-h-11 text-xs font-medium text-gray-300 hover:bg-white/5"
                  >
                    {RANGE_LABELS[r]} {range === r && <Check className="w-3.5 h-3.5 text-neon-purple" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="relative flex gap-5 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => (
            <button
              key={tab}
              ref={(el) => { tabRefs.current[tab] = el; }}
              onClick={() => { setActiveTab(tab); setContentSeed(null); }}
              aria-pressed={activeTab === tab}
              className={`text-sm min-h-11 px-1 whitespace-nowrap transition-colors ${activeTab === tab ? 'font-bold text-white' : 'font-medium text-gray-400'}`}
            >
              {tab}
            </button>
          ))}
          <motion.div
            className="absolute bottom-0 h-[2.5px] bg-neon-purple rounded-full"
            animate={{ left: indicator.left, width: indicator.width }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-32">
        <AnimatePresence mode="wait">
          {activeTab === 'Overview' && (
            <OverviewTab
              key="overview"
              rangeLabel={range}
              hasData={hasContent}
              onCreatePost={() => navigate('/vibes')}
              onViewAllContent={() => setActiveTab('Content')}
              onSelectContent={(id) => { setContentSeed(id); setActiveTab('Content'); }}
            />
          )}
          {activeTab === 'Content' && <ContentTab key="content" initialSelectedId={contentSeed} onBoost={handleBoost} />}
          {activeTab === 'Audience' && <AudienceTab key="audience" />}
          {activeTab === 'Live' && <LiveTab key="live" onBoostNextStream={() => navigate('/promote')} />}
          {activeTab === 'Games' && <GamesTab key="games" />}
          {activeTab === 'Earnings' && (
            <EarningsTab key="earnings" hasEarnings={hasEarnings} rangeLabel={range} onExploreMonetization={() => navigate('/monetization')} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
