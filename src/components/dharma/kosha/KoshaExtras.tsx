/**
 * Gyana Kosha: the parts that belong to you (saved entries, temples you've
 * visited, temples near you). Filled in by round 5; until then nothing shows.
 */
import type React from 'react';
import type { KoshaEntry } from '../../../lib/dharma/kosha/types';

export interface KoshaExtrasProps {
  /** On an entry page: that entry. */
  entry?: KoshaEntry;
  /** On the home page: opens an entry. */
  onOpen?: (id: string) => void;
  /** A small mark beside an entry in a list (saved, visited). */
  badge?: (e: KoshaEntry) => React.ReactNode;
}

export function KoshaExtras(_: KoshaExtrasProps) {
  return null;
}
