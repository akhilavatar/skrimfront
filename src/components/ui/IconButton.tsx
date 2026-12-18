/**
 * Improvement round 5 (VIS-I01): one icon button for back, close and more,
 * used across the app.
 *
 * Always 44×44 (an easy tap target), a round glass circle, a neon ring when
 * focused from the keyboard, and a required `label` that screen readers
 * read out (and that shows as a tooltip on desktop).
 */
import React from "react";
import type { LucideIcon } from "./icons";

type Variant = "glass" | "plain" | "danger";

export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  icon: LucideIcon;
  /** What the button does, read aloud: "Back", "Close", "More options". */
  label: string;
  variant?: Variant;
  /** Pressed state for toggles (mute, speaker). */
  pressed?: boolean;
  iconClassName?: string;
}

const VARIANT: Record<Variant, string> = {
  glass: "bg-white/[0.07] backdrop-blur-md border border-white/10 text-white hover:bg-white/[0.14]",
  plain: "bg-transparent text-white/80 hover:bg-white/10 hover:text-white",
  danger: "bg-red-500/90 text-white hover:bg-red-500 border border-red-400/40",
};

export function iconButtonClasses(variant: Variant = "glass", pressed = false, extra = ""): string {
  return [
    "relative shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full transition-colors",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-blue focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A14]",
    "disabled:opacity-40 disabled:pointer-events-none",
    VARIANT[variant],
    pressed ? "!bg-white !text-black" : "",
    extra,
  ].filter(Boolean).join(" ");
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, label, variant = "glass", pressed, className = "", iconClassName = "w-5 h-5", type = "button", title, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={title ?? label}
      aria-pressed={pressed}
      className={iconButtonClasses(variant, !!pressed, className)}
      {...rest}
    >
      <Icon className={iconClassName} aria-hidden />
    </button>
  );
});

export default IconButton;
