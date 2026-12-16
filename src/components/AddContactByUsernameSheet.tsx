import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, UserPlus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { resolveAndSaveContact, type ResolvedContact } from '../lib/contactResolution';

interface Props {
  onClose: () => void;
  /** Fired after a username resolves to a real signalingUserId and is persisted, so the caller can navigate to the resulting chat. */
  onResolved: (contact: ResolvedContact) => void;
}

/**
 * "Add contact by username" — the entry point for turning a typed username
 * into a real skrimchat-signaling userId (GET /users/resolve), so 1:1
 * calling has an actual account to dial instead of a mock chatId. See
 * src/lib/contactResolution.ts for the resolve+persist logic and
 * callStore.ts's startCall for how a missing signalingUserId is handled.
 */
export function AddContactByUsernameSheet({ onClose, onResolved }: Props) {
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || loading) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const resolved = await resolveAndSaveContact(username);
      setSuccess(`Found @${resolved.username}. Opening your chat…`);
      setTimeout(() => onResolved(resolved), 500);
    } catch (e: any) {
      setError(e?.message || 'Failed to add contact.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10001] flex items-end justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="relative w-full max-w-md bg-[#0F0F16] border-t border-white/10 rounded-t-3xl px-5 pt-4 pb-8"
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4" />
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-white font-bold text-lg flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-neon-blue" /> Add Contact by Username
          </h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center">
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>
        <p className="text-white/50 text-sm mb-4">
          Enter their exact username. If you follow each other the chat opens; otherwise they get a message request.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="text"
            autoFocus
            value={username}
            onChange={e => { setUsername(e.target.value); setError(''); setSuccess(''); }}
            placeholder="username"
            disabled={loading}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-neon-blue/60 disabled:opacity-50"
          />

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <p className="text-xs text-red-300">{error}</p>
            </div>
          )}

          {success && (
            <div className="p-3 bg-neon-blue/10 border border-neon-blue/20 rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-neon-blue shrink-0" />
              <p className="text-xs text-neon-blue">{success}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={!username.trim() || loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-neon-blue to-[#00B8CC] text-black text-sm font-bold disabled:opacity-40 transition-opacity"
          >
            {loading ? 'Resolving…' : 'Add Contact'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
