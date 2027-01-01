import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getVeilAccount, saveVeilIdentityOnServer } from '../lib/veilAccountApi';
import { VEIL_AVATARS, veilAvatarUrl, checkVeilName, isVeilAvatarId } from '../lib/veil/veilAvatars';
import { useEscapeKey } from '../hooks/useEscapeKey';

/**
 * Connect & Veil round 4: pick your Veil name and a built-in avatar. Inside
 * Veil, the people you talk to see these instead of your real name,
 * username and profile photo. (Invites still show your real name, so people
 * know who is inviting them.)
 */
export function VeilIdentitySheet({ isOpen, onClose, onSaved }: { isOpen: boolean; onClose: () => void; onSaved?: (name: string | null) => void }) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string>(VEIL_AVATARS[0].id);
  const [hadName, setHadName] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setError(null);
    setLoading(true);
    getVeilAccount()
      .then((a) => {
        if (cancelled) return;
        setName(a.veilName ?? '');
        setHadName(!!a.veilName);
        if (isVeilAvatarId(a.veilAvatar)) setAvatar(a.veilAvatar);
      })
      .catch(() => { if (!cancelled) setError("Couldn't load your Veil name. Check your connection."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isOpen]);

  if (!isOpen) return null;

  const save = async (clear = false) => {
    if (!clear) {
      const problem = checkVeilName(name);
      if (problem) { setError(problem); return; }
    }
    setSaving(true);
    setError(null);
    const r = await saveVeilIdentityOnServer(clear ? null : name.trim().replace(/\s+/g, ' '), clear ? null : avatar);
    setSaving(false);
    if (r.ok === false) { setError(r.message); return; }
    onSaved?.(r.veilName);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[10001] bg-black/70 flex items-end justify-center" onClick={onClose} data-testid="veil-identity-sheet">
      <div className="w-full max-w-md bg-[#0A0A10] border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-white text-[16px] font-medium">Your Veil name</h2>
          <button aria-label="Close" onClick={onClose} className="p-2 -mr-2 text-white/60 hover:text-white"><X size={20} /></button>
        </div>
        <p className="text-skrim-muted text-[13px] mb-4">Inside Veil, people see this name and picture, not your real name, username or photo.</p>

        <div className="flex items-center gap-3 mb-4">
          <img src={veilAvatarUrl(avatar) ?? undefined} alt="" className="w-14 h-14 rounded-full" />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder={loading ? 'Loading…' : 'e.g. Night Owl'}
            aria-label="Veil name"
            className="flex-1 bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-xl px-3 py-3 text-white text-[15px] outline-none focus:border-neon-purple"
          />
        </div>

        <div className="grid grid-cols-6 gap-2 mb-4" role="radiogroup" aria-label="Veil picture">
          {VEIL_AVATARS.map((a) => (
            <button
              key={a.id}
              role="radio"
              aria-checked={avatar === a.id}
              aria-label={a.id}
              onClick={() => setAvatar(a.id)}
              className={`rounded-full p-0.5 ${avatar === a.id ? 'ring-2 ring-neon-purple' : 'ring-1 ring-transparent'}`}
            >
              <img src={veilAvatarUrl(a.id) ?? undefined} alt="" className="w-full aspect-square rounded-full" />
            </button>
          ))}
        </div>

        {error && <p className="text-[#FF3B3B] text-[13px] mb-3" role="alert">{error}</p>}

        <button
          onClick={() => save(false)}
          disabled={saving || loading}
          className="w-full bg-white text-black py-3 rounded-xl font-medium text-[15px] disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        {hadName && (
          <button onClick={() => save(true)} disabled={saving} className="w-full mt-2 py-2 text-skrim-muted text-[13px]">
            Remove my Veil name (show my real profile)
          </button>
        )}
      </div>
    </div>
  );
}
