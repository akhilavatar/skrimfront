/**
 * Safety numbers round 4: which group members this phone has checked the
 * security code with (from each person's 1:1 check; groups use the same
 * device keys). Re-reads when any contact's key memory changes.
 */
import { useEffect, useState } from 'react';
import { CONTACT_KEYS_EVENT, getContactKeysMany, verificationState, type VerificationState } from './contactKeys';

export function useVerifiedMembers(userIds: string[]): Map<string, VerificationState> {
  const [states, setStates] = useState<Map<string, VerificationState>>(new Map());
  const key = [...userIds].sort().join(',');

  useEffect(() => {
    let alive = true;
    const ids = key ? key.split(',') : [];
    const load = () => {
      getContactKeysMany(ids).then((records) => {
        if (!alive) return;
        const next = new Map<string, VerificationState>();
        for (const id of ids) next.set(id, verificationState(records.get(id)));
        setStates(next);
      }).catch(() => undefined);
    };
    load();
    const on = (e: Event) => { if (ids.includes((e as CustomEvent).detail?.userId)) load(); };
    window.addEventListener(CONTACT_KEYS_EVENT, on);
    return () => { alive = false; window.removeEventListener(CONTACT_KEYS_EVENT, on); };
  }, [key]);

  return states;
}
