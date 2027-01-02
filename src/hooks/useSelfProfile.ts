/**
 * Jyotish Mitra (Jan 2027): the user's own ("Self") birth profile and the
 * rest, for the shortcuts to Ask and Palm reading. Null while loading.
 */
import { useEffect, useState } from 'react';
import { listProfiles, type BirthProfile } from '../lib/jyotishApi';

export function useProfiles(reload = 0): { profiles: BirthProfile[]; self: BirthProfile | null; ready: boolean } {
  const [profiles, setProfiles] = useState<BirthProfile[] | null>(null);
  useEffect(() => {
    let live = true;
    listProfiles().then((r) => live && setProfiles(r.profiles)).catch(() => live && setProfiles([]));
    return () => { live = false; };
  }, [reload]);
  const list = profiles ?? [];
  return { profiles: list, self: list.find((p) => p.relation === 'self') ?? null, ready: profiles !== null };
}
