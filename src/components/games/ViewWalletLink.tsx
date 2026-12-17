import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLastGameReward } from '../../lib/gamesApi';

/**
 * Small "View wallet" link shown on a game's result screen next to the
 * coins just earned, so a player can see their balance (fix round 3,
 * JRN-B16: no result screen led to /wallet).
 *
 * Improvement round 3 (GAM-I03): under it, the server's own coin rule for
 * this game ("How coins work"), and a plain note when the game's coin
 * limit was reached, so a lower-than-expected number makes sense.
 */
export function ViewWalletLink({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  const [showRule, setShowRule] = useState(false);
  const reward = getLastGameReward();
  return (
    <span className="relative block text-center">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); navigate('/wallet'); }}
        className={`block mx-auto mt-1 text-[11px] font-bold underline text-[#FFD54A]/90 hover:text-[#FFD54A] ${className}`}
        data-testid="view-wallet-link"
      >
        View wallet
      </button>
      {reward?.limitReached && (
        <span className="block mt-0.5 text-[11px] font-semibold text-amber-300" data-testid="coin-limit-reached">Most coins this game pays</span>
      )}
      {reward?.rule && (
        <>
          <button
            type="button"
            aria-expanded={showRule}
            onClick={(e) => { e.stopPropagation(); setShowRule(v => !v); }}
            className="block mx-auto mt-0.5 min-h-8 px-1 text-[11px] font-semibold text-white/60 underline"
          >
            How coins work
          </button>
          {showRule && (
            <span role="note" className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-20 w-56 rounded-xl bg-black/90 border border-white/15 px-3 py-2 text-[12px] font-medium leading-snug text-white/90 normal-case tracking-normal shadow-xl" data-testid="coin-rule">
              {reward.rule}
            </span>
          )}
        </>
      )}
    </span>
  );
}
