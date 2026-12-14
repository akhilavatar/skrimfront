import React from "react";
import { useContentViewTracking } from "../hooks/useContentViewTracking";
import type { ReactionContentType } from "../lib/pulseContentApi";

/**
 * Thin wrapper — attaches useContentViewTracking.ts's IntersectionObserver
 * ref to whatever real feed card is passed as children, without that card's
 * own component needing to know about view tracking at all. Renders a
 * plain, non-visual `div` (no layout impact — feed cards already manage
 * their own width/spacing).
 */
export function ContentViewTracker({
  contentType,
  contentId,
  className,
  children,
}: {
  contentType: ReactionContentType;
  contentId: string | null | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useContentViewTracking(contentType, contentId);
  return <div ref={ref} className={className}>{children}</div>;
}
