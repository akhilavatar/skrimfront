/**
 * Low TRM-B25 / TRM-B43: turn a raw browser string ("Mozilla/5.0 (Windows NT
 * 10.0; …) Chrome/120…") into a name a person recognises, like
 * "Chrome on Windows". Anything that isn't a browser string is shown as is.
 */
export function friendlyDeviceName(raw: string | null | undefined): string {
  const ua = (raw || '').trim();
  if (!ua) return 'Unknown device';
  if (!/mozilla\/|applewebkit|gecko|opera|okhttp|dalvik|cfnetwork/i.test(ua)) return ua.slice(0, 60);

  let os = 'an unknown system';
  if (/iphone/i.test(ua)) os = 'iPhone';
  else if (/ipad/i.test(ua)) os = 'iPad';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'Mac';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/edg(e|a|ios)?\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/chrome|crios|chromium/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua)) browser = 'Safari';

  return `${browser} on ${os}`;
}
