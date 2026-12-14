import { useNavigate } from 'react-router-dom';

/**
 * Small "View wallet" link shown on a game's result screen next to the
 * coins just earned, so a player can see their balance (fix round 3,
 * JRN-B16: no result screen led to /wallet).
 */
export function ViewWalletLink({ className = '' }: { className?: string }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); navigate('/wallet'); }}
      className={`block mx-auto mt-1 text-[11px] font-bold underline text-[#FFD54A]/90 hover:text-[#FFD54A] ${className}`}
      data-testid="view-wallet-link"
    >
      View wallet
    </button>
  );
}
