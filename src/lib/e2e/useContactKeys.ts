/**
 * Safety numbers round 2: React hook for one contact's key memory (verified
 * mark, "code changed", paused). Re-reads whenever contactKeys.ts announces
 * a change for that person.
 */
import { useCallback, useEffect, useState } from 'react';
import { CONTACT_KEYS_EVENT, getContactKeys, verificationState, type ContactKeyRecord, type VerificationState } from './contactKeys';

export function useContactKeys(userId: string | null | undefined): {
  record: ContactKeyRecord | undefined;
  state: VerificationState;
  refresh: () => void;
} {
  const [record, setRecord] = useState<ContactKeyRecord | undefined>(undefined);

  const refresh = useCallback(() => {
    if (!userId) { setRecord(undefined); return; }
    getContactKeys(userId).then(setRecord).catch(() => setRecord(undefined));
  }, [userId]);

  useEffect(() => {
    refresh();
    if (!userId) return;
    const on = (e: Event) => {
      if ((e as CustomEvent).detail?.userId === userId) refresh();
    };
    window.addEventListener(CONTACT_KEYS_EVENT, on);
    return () => window.removeEventListener(CONTACT_KEYS_EVENT, on);
  }, [userId, refresh]);

  return { record, state: verificationState(record), refresh };
}
