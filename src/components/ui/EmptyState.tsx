/**
 * Improvement round 5 (VIS-I03): a friendly glass card for empty areas — an
 * icon, one short line, and one button that leads to the next step.
 */
import React from "react";
import type { LucideIcon } from "./icons";

export interface EmptyStateProps {
  /** A line icon, or an emoji where a screen already has its own. */
  icon?: LucideIcon;
  emoji?: string;
  title: string;
  line?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
  testId?: string;
  /** A custom action (e.g. a "Try again" button) in place of actionLabel. */
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, emoji, title, line, actionLabel, onAction, action, className = "", testId }: EmptyStateProps) {
  return (
    <div
      className={`mx-auto w-full max-w-sm flex flex-col items-center text-center gap-3 rounded-3xl bg-white/[0.04] backdrop-blur-xl border border-white/10 px-6 py-8 ${className}`}
      data-testid={testId}
    >
      <div className="relative w-16 h-16 rounded-full flex items-center justify-center bg-gradient-to-br from-neon-blue/15 to-neon-purple/20 border border-white/10 shadow-[0_0_30px_rgba(176,38,255,0.25)]">
        {Icon ? <Icon className="w-7 h-7 text-neon-blue" aria-hidden /> : <span className="text-3xl" aria-hidden>{emoji ?? "✨"}</span>}
      </div>
      <p className="text-white font-semibold text-[15px] leading-snug">{title}</p>
      {line && <p className="text-white/55 text-[13px] leading-snug -mt-1">{line}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 min-h-11 px-5 rounded-full bg-gradient-to-r from-neon-purple to-neon-blue text-white text-sm font-bold shadow-[0_0_20px_rgba(0,212,255,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A14]"
        >
          {actionLabel}
        </button>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export default EmptyState;
