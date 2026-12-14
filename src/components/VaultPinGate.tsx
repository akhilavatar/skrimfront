import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock } from 'lucide-react';
import { hasVaultPin, setVaultPin, verifyVaultPin, unlockVaultForSession } from '../lib/chatLock';

interface Props {
  title?: string;
  description?: string;
  onUnlock: () => void;
  onCancel?: () => void;
}

/**
 * Full-screen PIN gate shared by the secret vault and per-chat lock
 * (Phase 4b) — deliberately the SAME mechanism for both rather than two
 * separate gates. First use creates the single vault PIN; every later use
 * just verifies it. Purely a UI access control — see chatLock.ts's doc
 * comment for why this never touches E2E key material.
 */
export function VaultPinGate({ title = 'Locked', description, onUnlock, onCancel }: Props) {
  const [isSettingUp] = useState(() => !hasVaultPin());
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSettingUp) {
      if (pin.length < 4) {
        setError('PIN must be at least 4 digits');
        return;
      }
      if (pin !== confirmPin) {
        setError('PINs don\'t match');
        return;
      }
      setBusy(true);
      await setVaultPin(pin);
      unlockVaultForSession();
      setBusy(false);
      onUnlock();
      return;
    }

    setBusy(true);
    const ok = await verifyVaultPin(pin);
    setBusy(false);
    if (!ok) {
      setError('Incorrect PIN');
      setPin('');
      return;
    }
    unlockVaultForSession();
    onUnlock();
  };

  return (
    <div className="fixed inset-0 z-[10001] bg-skrim-bg flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-xs flex flex-col items-center text-center"
      >
        <div className="w-16 h-16 rounded-full bg-neon-purple/15 border border-neon-purple/40 flex items-center justify-center mb-5">
          <Lock className="text-neon-purple" size={28} />
        </div>
        <h2 className="text-white text-lg font-bold mb-1">{isSettingUp ? 'Create a Vault PIN' : title}</h2>
        <p className="text-white/50 text-sm mb-6">
          {isSettingUp
            ? 'This PIN protects locked chats. It\'s stored only on this device and is separate from your account login.'
            : (description || 'Enter your PIN to continue')}
        </p>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="Enter PIN"
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-center text-lg tracking-[0.3em] outline-none focus:border-neon-purple/60"
          />
          {isSettingUp && (
            <input
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={e => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
              placeholder="Confirm PIN"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-center text-lg tracking-[0.3em] outline-none focus:border-neon-purple/60"
            />
          )}

          {error && <div className="text-red-400 text-xs font-medium">{error}</div>}

          <button
            type="submit"
            disabled={busy || pin.length < 4}
            className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-neon-purple-2 to-neon-purple text-white font-bold disabled:opacity-40 active:scale-[0.98] transition-transform"
          >
            {isSettingUp ? 'Set PIN & Unlock' : 'Unlock'}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="w-full py-2 text-white/50 hover:text-white text-sm font-medium">
              Cancel
            </button>
          )}
        </form>
      </motion.div>
    </div>
  );
}
