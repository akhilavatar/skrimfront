import { useLevelReward } from '../../lib/levelReward';

/** "Win this level: +24 coins", shown on a level's start screen (GAM-D01). */
export function LevelRewardNote({ level }: { level: number }) {
  const coins = useLevelReward(level);
  return (
    <p className="text-amber-200 text-xs font-bold tracking-wide">
      Win this level: +{coins.toLocaleString('en-IN')} coins
    </p>
  );
}
