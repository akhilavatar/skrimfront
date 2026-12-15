import { useAuthStore } from '../store/authStore';

/** A device-storage key that belongs to the signed-in account, so another account on this phone doesn't see it. */
export function perUserKey(base: string): string {
  const user = useAuthStore.getState().user as { id?: string; username?: string } | null;
  const id = user?.id || user?.username || 'guest';
  return `${base}:${id}`;
}
