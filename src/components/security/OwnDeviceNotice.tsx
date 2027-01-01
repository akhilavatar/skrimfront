/**
 * Safety numbers round 3 (Jan 2027): a banner when a NEW device appears on
 * your own account. Every 1:1 message is also copied to your other devices,
 * so a device you didn't add could read your chats. The server already sends
 * a "new sign-in" notification; this check is done on the phone itself, from
 * the keys it remembers (contactKeys.ts), so it works even if the server
 * were to add a device quietly.
 *
 * Checks a few seconds after the app opens, when it comes back to the front,
 * and every 15 minutes. "Open devices" opens the Devices & Sessions sheet,
 * where the device can be signed out.
 */
import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { getPeerDeviceKeys, getMyDeviceId, listMyDevices } from '../../lib/e2e/deviceDirectory';
import { takeUnshownChanges } from '../../lib/e2e/contactKeys';
import { useSnText } from '../../lib/e2e/safetyText';
import { DeviceSessionsSettingsSheet } from '../DeviceSessionsSettingsSheet';

const FIRST_CHECK_MS = 8_000;
const EVERY_MS = 15 * 60_000;

export function OwnDeviceNotice() {
  const { t } = useSnText();
  const user = useAuthStore((s) => s.user);
  const myUserId = user?.id || user?.username || '';
  const [names, setNames] = useState<string[] | null>(null);
  const [devicesOpen, setDevicesOpen] = useState(false);

  const check = useCallback(async () => {
    if (!myUserId) return;
    try {
      await getPeerDeviceKeys(myUserId);
      const myDeviceId = await getMyDeviceId();
      const changes = (await takeUnshownChanges(myUserId)).filter((c) => c.deviceId !== myDeviceId);
      if (changes.length === 0) return;
      const all = await listMyDevices().catch(() => []);
      const found = changes.map((c) => all.find((d) => d.deviceId === c.deviceId)?.deviceName || '').filter(Boolean);
      setNames(found);
    } catch {
      /* offline or not signed in yet: try again later */
    }
  }, [myUserId]);

  useEffect(() => {
    if (!myUserId) return;
    const first = setTimeout(check, FIRST_CHECK_MS);
    const every = setInterval(check, EVERY_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearTimeout(first); clearInterval(every); document.removeEventListener('visibilitychange', onVisible); };
  }, [myUserId, check]);

  return (
    <>
      {names && (
        <div className="fixed top-3 inset-x-3 z-[590] flex justify-center" role="alert" data-testid="own-device-notice">
          <div className="max-w-md w-full rounded-2xl bg-[#1A1408] border border-[#FFB800]/40 shadow-lg px-4 py-3">
            <div className="flex items-start gap-2">
              <ShieldAlert size={18} className="text-[#FFB800] shrink-0 mt-0.5" aria-hidden />
              <p className="text-white/85 text-[13px] leading-snug flex-1">
                {names.length ? t('snOwnNewDevice', { d: names.join(', ') }) : t('snOwnNewDeviceUnknown')}
              </p>
              <button onClick={() => setNames(null)} aria-label={t('snClose')} className="text-white/50 hover:text-white p-0.5"><X size={16} /></button>
            </div>
            <div className="flex gap-2 mt-2 justify-end">
              <button onClick={() => setNames(null)} className="px-3 py-1.5 rounded-full bg-white/10 text-white/80 text-xs">{t('snDismiss')}</button>
              <button onClick={() => { setNames(null); setDevicesOpen(true); }} className="px-3 py-1.5 rounded-full bg-[#FFB800]/20 text-[#FFB800] text-xs font-semibold">{t('snOwnDevices')}</button>
            </div>
          </div>
        </div>
      )}
      <DeviceSessionsSettingsSheet isOpen={devicesOpen} onClose={() => setDevicesOpen(false)} onBack={() => setDevicesOpen(false)} />
    </>
  );
}
