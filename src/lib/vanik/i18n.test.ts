import { it, expect } from 'vitest';
import { T } from './i18n';
import { GOAL_KINDS } from './sim';
import { REGIONS } from './regions';
it('every goal, map and town has text', () => {
  for (const k of GOAL_KINDS) if (!k.startsWith('sell_') && k !== 'reach') expect(T[`goal_${k}`], k).toBeTruthy();
  for (const r of REGIONS) { for (const m of r.maps) expect(T[m.key], m.key).toBeTruthy(); for (const t of r.towns) expect(T[t], t).toBeTruthy(); expect(T[r.name]).toBeTruthy(); }
});
