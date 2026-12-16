/**
 * Local test login — shown instead of the normal sign-in when the app runs
 * on your own computer with Docker and no AWS (config.json
 * `"localTestLogin": true`, set by LOCAL_TEST_LOGIN=true on the frontend
 * container). Type any username (or tap a quick pick) — no password. The
 * backend (also in local test mode) makes the account if it's new and
 * returns Cognito-shaped tokens, which are stored exactly where the Cognito
 * library keeps a real session, so a page reload stays logged in and every
 * other part of the app works unchanged. Never shown in a real deployment.
 */
import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { getConfig } from '../lib/runtimeConfig';
import { getSignalingHttpUrl } from '../lib/getSignalingUrl';

const QUICK = [
  { username: 'rajani', displayName: 'Rajani' },
  { username: 'ravi', displayName: 'Ravi' },
  { username: 'priya', displayName: 'Priya' },
];

/** Puts the tokens where amazon-cognito-identity-js looks for a signed-in session. */
function storeAsCognitoSession(clientId: string, username: string, t: { accessToken: string; idToken: string; refreshToken: string }) {
  const k = `CognitoIdentityServiceProvider.${clientId}`;
  localStorage.setItem(`${k}.LastAuthUser`, username);
  localStorage.setItem(`${k}.${username}.idToken`, t.idToken);
  localStorage.setItem(`${k}.${username}.accessToken`, t.accessToken);
  localStorage.setItem(`${k}.${username}.refreshToken`, t.refreshToken);
  localStorage.setItem(`${k}.${username}.clockDrift`, '0');
}

export function LocalTestLogin() {
  const { signInWithTokens, setAuthenticated } = useAuthStore();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [known, setKnown] = useState<{ username: string; displayName: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = getSignalingHttpUrl();

  useEffect(() => {
    fetch(`${base}/dev-auth/users`).then((r) => r.json()).then((d) => setKnown(d?.users ?? [])).catch(() => {});
  }, [base]);

  const login = async (u: string, name?: string) => {
    const user = u.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,30}$/.test(user)) { setError('Username: 3–30 letters, numbers, _ or .'); return; }
    setBusy(true); setError('');
    try {
      const res = await fetch(`${base}/dev-auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user, displayName: name?.trim() || undefined }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d?.success) throw new Error(d?.error || `Login failed (${res.status}). Is the backend running?`);
      const cfg = await getConfig();
      storeAsCognitoSession(cfg.cognitoClientId, d.user.username, d);
      try {
        localStorage.setItem('skrimchat_user', JSON.stringify({ id: d.user.sub, username: d.user.username, displayName: d.user.displayName }));
      } catch { /* ignore */ }
      signInWithTokens({ accessToken: d.accessToken, idToken: d.idToken, refreshToken: d.refreshToken });
      setAuthenticated(true);
    } catch (e) {
      setError((e as Error).message || 'Login failed');
    } finally { setBusy(false); }
  };

  const picks = [...QUICK, ...known.filter((k) => !QUICK.some((q) => q.username === k.username))];
  return (
    // TRM-B34: the card scrolls, so LOG IN is always reachable on a phone.
    <div className="w-full h-full min-h-full overflow-y-auto bg-[#0A0A0A] flex items-start sm:items-center justify-center p-5">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <p className="text-4xl font-black bg-gradient-to-r from-[#B026FF] to-[#00F0FF] bg-clip-text text-transparent">SkrimChat</p>
          <p className="mt-2 inline-block px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-200 text-xs font-bold">🧪 Local test login — no password</p>
        </div>
        <div className="rounded-3xl bg-white/5 border border-white/10 p-5 flex flex-col gap-3">
          <p className="text-white/70 text-sm">Quick pick</p>
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {picks.map((p) => (
              <button key={p.username} disabled={busy} onClick={() => login(p.username, p.displayName)}
                className="min-h-11 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#B026FF]/30 to-[#00F0FF]/20 border border-white/15 text-white font-bold text-sm active:scale-95 disabled:opacity-50">
                {p.displayName} <span className="text-white/50 font-normal">@{p.username}</span>
              </button>
            ))}
          </div>
          <div className="h-px bg-white/10 my-1" />
          <p className="text-white/70 text-sm">Or any username (a new one makes a new account)</p>
          <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="username" autoCapitalize="none" autoCorrect="off"
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-3 text-white outline-none focus:border-[#00F0FF]/60" />
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display name (optional)"
            onKeyDown={(e) => e.key === 'Enter' && login(username, displayName)}
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-3 text-white outline-none focus:border-[#00F0FF]/60" />
          <button disabled={busy || !username} onClick={() => login(username, displayName)}
            className="py-3 rounded-xl font-black text-black bg-gradient-to-r from-[#B026FF] to-[#00F0FF] disabled:opacity-40 active:scale-95">
            {busy ? 'Logging in… (the first sign-in can take a while)' : 'LOG IN'}
          </button>
          {error && <p className="text-red-300 text-sm text-center">{error}</p>}
        </div>
        <p className="text-white/40 text-[11px] text-center mt-4 leading-relaxed">
          This only appears when SkrimChat runs on your own computer (LOCAL_TEST_LOGIN). Real deployments use the normal sign-in.
        </p>
      </div>
    </div>
  );
}

/** true when this build is running in local test login mode (config.json). */
export function useLocalTestLogin(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => { getConfig().then((c) => setOn(!!(c as { localTestLogin?: boolean }).localTestLogin)).catch(() => setOn(false)); }, []);
  return on;
}
