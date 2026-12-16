/**
 * Improvements round 2 (SET-I23): what a settings switch shows while it
 * saves. Changes show at once; "Saved ✓" appears briefly once the save
 * lands; a failed save puts the switch back and offers Retry.
 */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface SettingSaveState {
  /** What the switch shows right now. */
  shown: boolean | null;
  status: SaveStatus;
  /** The value we tried to save, kept so Retry can try it again. */
  pending: boolean | null;
}

export type SettingSaveEvent =
  | { type: 'external'; value: boolean | null }
  | { type: 'toggle'; next: boolean }
  | { type: 'success' }
  | { type: 'failure'; previous: boolean | null }
  | { type: 'settle' };

export function settingSaveReducer(state: SettingSaveState, event: SettingSaveEvent): SettingSaveState {
  switch (event.type) {
    case 'external':
      // The real value changed from elsewhere; follow it unless a save is
      // still running (the save's own answer decides then).
      return state.status === 'saving' ? state : { ...state, shown: event.value };
    case 'toggle':
      return { shown: event.next, status: 'saving', pending: event.next };
    case 'success':
      return { ...state, status: 'saved' };
    case 'failure':
      return { ...state, shown: event.previous, status: 'error' };
    case 'settle':
      return state.status === 'saved' ? { ...state, status: 'idle', pending: null } : state;
    default:
      return state;
  }
}
