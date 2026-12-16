import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { useSettingsStore } from '../store/settingsStore';

/**
 * Medium round 11 (SET-B14): the "Reduce Motion" setting now also stops the
 * app's script-driven animations (sheets sliding, springs, scale pops), not
 * just CSS ones. With the setting off, the phone's own "reduce motion"
 * choice is still respected.
 */
export function A11yMotionConfig({ children }: { children: ReactNode }) {
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  return <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>{children}</MotionConfig>;
}
