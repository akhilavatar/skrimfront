import React, { useState } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ICEBREAKER_META, IcebreakerType } from '../../lib/mock/mockOrbit';
import type { OrbitUser, SendIcebreakerResult } from '../../hooks/useOrbit';

interface Props {
  user: OrbitUser | null;
  onClose: () => void;
  onSend: (type: IcebreakerType) => Promise<SendIcebreakerResult>;
  requestsRemaining: number;
  /** Low round 7 (ORB-B13): false until the server has said how many are left. */
  limitKnown?: boolean;
}

export function IcebreakerSheet({ user, onClose, onSend, requestsRemaining, limitKnown = true }: Props) {
  const [sentType, setSentType] = useState<IcebreakerType | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  if (!user) return null;

  const handleSend = async (type: IcebreakerType) => {
    setIsSending(true);
    setSendError(null);
    try {
      const result = await onSend(type);
      if (result.ok === true) {
        setSentType(type);
      } else if (result.ok === false) {
        setSendError(result.message);
      }
    } catch (err: any) {
      console.error("Failed to send icebreaker", err);
      setSendError(err?.message || 'Failed to send icebreaker.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        role="dialog" aria-modal="true" className="tap-targets-44 fixed inset-0 bg-black/60 z-[200] flex items-end justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="glass-panel fixed inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl p-5 pb-8"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-white">Send an icebreaker</h3>
            <button aria-label="Close" onClick={onClose} className="min-h-11 p-1 text-white/50 min-w-11 inline-flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>

          {sentType ? (
            <div className="text-center py-6">
              <p className="text-3xl mb-2">{ICEBREAKER_META[sentType].emoji}</p>
              <p className="text-white font-bold">Sent</p>
              <p className="text-white/50 text-sm mt-1">
                {user.nickname} will see "{ICEBREAKER_META[sentType].label}" without knowing it's from you yet.
              </p>
              <button
                onClick={onClose}
                className="min-h-11 mt-5 px-5 py-2 rounded-full bg-white/10 text-white text-sm font-bold"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <p className="text-white/50 text-xs mb-4">
                {user.nickname} will see your Orbit nickname and Orbit profile. Your real SkrimChat account stays hidden until they accept.
              </p>
              {sendError && (
                <div className="mb-4 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-[11px] text-red-300">
                  {sendError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(ICEBREAKER_META) as IcebreakerType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => handleSend(type)}
                    disabled={requestsRemaining <= 0 || isSending}
                    className="min-h-11 glass-panel rounded-xl p-3 flex items-center gap-2 active:scale-95 transition disabled:opacity-30 min-w-11"
                  >
                    <span className="text-xl">{ICEBREAKER_META[type].emoji}</span>
                    <span className="text-sm font-bold text-white">{ICEBREAKER_META[type].label}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-white/55 mt-4 text-center">
                {requestsRemaining > 0
                  ? (!limitKnown ? 'Checking icebreakers left…' : isFinite(requestsRemaining) ? `${requestsRemaining} ${requestsRemaining === 1 ? 'icebreaker' : 'icebreakers'} left today` : 'Unlimited icebreakers')
                  : 'Daily limit reached — verify your account for more'}
              </p>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
