import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Megaphone, Wallet, Radio, Globe, BookOpen, ChevronRight, ShieldCheck, Gamepad2 } from 'lucide-react';
import { getGameReviewerStatus } from '../../lib/creatorGamesApi';
import { creatorLevelFor } from '../../lib/creatorLevel';

/**
 * Creator round 1: "Creator tools" on your own profile. Everyone on
 * SkrimChat is a creator — no sign-up or approval — so these tools are
 * shown to every account. The level line uses your real Pulse Score; when
 * it hasn't loaded yet, the level line is left out rather than guessed.
 */
export function CreatorToolsCard({ pulseScore }: { pulseScore: number | null }) {
  const navigate = useNavigate();
  const progress = pulseScore === null ? null : creatorLevelFor(pulseScore);
  // Creator round 6: game reviewers also get a "Review games" tile.
  const [isReviewer, setIsReviewer] = useState(false);
  useEffect(() => {
    let active = true;
    getGameReviewerStatus().then((r) => { if (active) setIsReviewer(r); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const tools = [
    { label: 'Dashboard', icon: BarChart3, path: '/creator' },
    { label: 'Promote', icon: Megaphone, path: '/promote' },
    { label: 'Earnings', icon: Wallet, path: '/creator?tab=Earnings' },
    { label: 'Go live', icon: Radio, path: '/live' },
    { label: 'Worlds', icon: Globe, path: '/worlds' },
    { label: 'Books', icon: BookOpen, path: '/books' },
    { label: 'My games', icon: Gamepad2, path: '/creator?tab=Games' },
    ...(isReviewer ? [{ label: 'Review games', icon: ShieldCheck, path: '/games/review' }] : []),
  ];

  return (
    <section aria-label="Creator tools" className="mx-6 mb-8 rounded-2xl border border-neon-purple/30 bg-gradient-to-br from-neon-purple/10 to-neon-blue/5 p-4">
      <button
        type="button"
        onClick={() => navigate('/creator')}
        className="w-full flex items-center justify-between text-left min-h-11"
      >
        <div>
          <h3 className="text-sm font-bold text-white">Creator tools</h3>
          <p className="text-[11px] text-gray-400">Everyone on SkrimChat is a creator.</p>
        </div>
        <ChevronRight className="w-4 h-4 text-gray-400" aria-hidden="true" />
      </button>

      {progress && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold" style={{ color: progress.level.color }}>
              {progress.level.icon} {progress.level.name}
            </span>
            <span className="text-gray-400">
              {progress.next
                ? `${progress.pointsToNext.toLocaleString()} Pulse Score to ${progress.next.name}`
                : 'Top level reached'}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label="Progress to next creator level">
            <div className="h-full bg-neon-purple" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2">
        {tools.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => navigate(t.path)}
            className="flex flex-col items-center justify-center gap-1 min-h-16 rounded-xl bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-neon-purple transition active:scale-95"
          >
            <t.icon className="w-4 h-4" aria-hidden="true" />
            <span className="text-[11px] font-semibold">{t.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
