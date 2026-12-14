import React from 'react';
import { Zap } from 'lucide-react';
import { COLORS } from '../constants/colors';

/**
 * Shared "nothing here yet" card for empty sections. It shows only fixed
 * welcome text and a real action — never invented names, numbers or photos —
 * and callers render it ONLY when the real data for that section is empty.
 */
export interface WelcomeCardProps {
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Optional extra line (e.g. a greeting in another language). */
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

export const WelcomeCard: React.FC<WelcomeCardProps> = ({
  title = 'Welcome to SkrimChat!',
  message,
  actionLabel,
  onAction,
  subtitle,
  compact = false,
  className = '',
}) => (
  <div
    className={`w-full rounded-2xl border border-white/10 bg-white/[0.03] flex flex-col items-center text-center ${compact ? 'px-4 py-5 gap-2' : 'px-6 py-10 gap-3'} ${className}`}
  >
    <div className="flex items-center gap-2">
      <Zap className={compact ? 'w-5 h-5 text-neon-purple' : 'w-7 h-7 text-neon-purple'} style={{ filter: `drop-shadow(0 0 6px ${COLORS.primary.neonPurple})` }} />
      <span
        className={`${compact ? 'text-lg' : 'text-2xl'} font-black tracking-tight italic`}
        style={{
          background: `linear-gradient(90deg, ${COLORS.text.primary} 0%, ${COLORS.primary.neonPurple} 60%, #7C3AED 100%)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        SkrimChat
      </span>
    </div>
    <p className={`${compact ? 'text-sm' : 'text-base'} font-bold text-white`}>{title}</p>
    {subtitle && <p className="text-sm text-neon-purple/90 font-semibold">{subtitle}</p>}
    <p className={`${compact ? 'text-xs' : 'text-sm'} text-white/60 max-w-md`}>{message}</p>
    {actionLabel && onAction && (
      <button
        onClick={onAction}
        className="mt-1 px-5 py-2 rounded-full bg-neon-purple text-white text-sm font-bold active:scale-95 transition hover:brightness-110"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export default WelcomeCard;
