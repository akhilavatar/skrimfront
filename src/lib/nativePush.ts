/**
 * Skrim Rail round 16 — pushes in the SkrimChat phone apps (Firebase Cloud
 * Messaging through @capacitor/push-notifications, reached by name so the web
 * build has no new library). On the web this does nothing: the web keeps its
 * own web push.
 *
 * After sign-in inside the app: ask once for permission, register, and send
 * the phone's token to SkrimChat's server (POST /push/native-tokens). Tapping
 * a push opens what it's about: a Skrim Rail alert opens its train, anything
 * else opens Signal (notifications). Signing out removes the token.
 */
import { appPlatform, isNativeApp } from './native';
import { getSignalingHttpUrl } from './getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { pushTarget } from './pushTarget';

interface PushToken { value: string }
interface PushAction { notification?: { data?: Record<string, string> } }
interface Handle { remove: () => Promise<void> }
interface PushPlugin {
  checkPermissions(): Promise<{ receive: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' }>;
  requestPermissions(): Promise<{ receive: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' }>;
  register(): Promise<void>;
  createChannel?(c: { id: string; name: string; importance: number; description?: string }): Promise<void>;
  addListener(event: 'registration', fn: (t: PushToken) => void): Promise<Handle>;
  addListener(event: 'registrationError', fn: (e: unknown) => void): Promise<Handle>;
  addListener(event: 'pushNotificationActionPerformed', fn: (a: PushAction) => void): Promise<Handle>;
}

let started = false;
let lastToken: string | null = null;

async function plugin(): Promise<PushPlugin> {
  const m = await import('@capacitor/core');
  return m.registerPlugin<PushPlugin>('PushNotifications');
}

async function api(method: 'POST' | 'DELETE', body: unknown): Promise<void> {
  const base = getSignalingHttpUrl();
  const t = useAuthStore.getState().accessToken;
  if (!base || !t) return;
  await fetch(`${base}/push/native-tokens`, { method, headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => undefined);
}

/** Call once a user is signed in. Safe to call more than once. */
export async function startNativePush(navigate: (to: string) => void): Promise<void> {
  if (!isNativeApp() || started) return;
  started = true;
  try {
    const p = await plugin();
    await p.addListener('registration', (tok) => {
      lastToken = tok.value;
      void api('POST', { token: tok.value, platform: appPlatform() });
    });
    await p.addListener('registrationError', () => undefined);
    await p.addListener('pushNotificationActionPerformed', (a) => navigate(pushTarget(a.notification?.data)));
    if (appPlatform() === 'android' && p.createChannel) {
      await p.createChannel({ id: 'skrim_default', name: 'SkrimChat', description: 'Messages, alerts and Skrim Rail', importance: 4 }).catch(() => undefined);
    }
    let perm = await p.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await p.requestPermissions();
    if (perm.receive === 'granted') await p.register();
  } catch {
    started = false; // the plugin isn't in this build; try again next sign-in
  }
}

/** Call before signing out, so this phone stops getting that account's pushes. */
export async function stopNativePush(): Promise<void> {
  if (!isNativeApp() || !lastToken) return;
  await api('DELETE', { token: lastToken });
  lastToken = null;
}
