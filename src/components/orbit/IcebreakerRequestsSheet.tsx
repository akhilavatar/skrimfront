import { OrbitAvatar } from './OrbitAvatar';
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ICEBREAKER_META } from '../../lib/mock/mockOrbit';
import type { OrbitRequestRow } from '../../lib/orbitApi';
import type { OrbitUser, RespondToIcebreakerResult } from '../../hooks/useOrbit';

interface Props {
  open: boolean;
  incoming: OrbitRequestRow[];
  /** Currently-loaded nearby candidates — used to resolve a real nickname/avatar when the sender happens to still be visible. */
  users: OrbitUser[];
  onAccept: (requestId: string) => Promise<RespondToIcebreakerResult>;
  onDecline: (requestId: string) => Promise<RespondToIcebreakerResult>;
  onClose: () => void;
  /** Low round 7 (ORB-B14): set when the last check for requests failed. */
  loadError?: string | null;
  onRetry?: () => void;
}

/**
 * There is no endpoint to fetch another user's Orbit profile by publicId
 * (only `GET /presence/orbit/profile` for the caller's OWN profile) — so a
 * sender who isn't currently in this device's nearby-candidates list (out
 * of range, presence expired, or filtered out by this device's own safety
 * mode) can only be shown a deterministic placeholder, never an invented
 * name. Mirrors groupChatMembership.ts's `resolveGroupSenderDisplay`
 * placeholder convention exactly (Member #<last 6 chars> + dicebear avatar
 * seeded by the id) for consistency with the rest of the app. `publicId`
 * here is never a real user_id — safe to use as a dicebear seed either way.
 */
function resolveSender(req: OrbitRequestRow, users: OrbitUser[]): { nickname: string; avatar: string } {
  const match = users.find((u) => u.publicId === req.counterpartPublicId);
  if (match) return { nickname: match.nickname, avatar: match.avatar };
  // The server now sends the sender's Orbit nickname/photo with the request,
  // so it shows even when they aren't nearby any more.
  return { nickname: req.counterpartNickname || 'Someone nearby', avatar: req.counterpartAvatar || '' };
}

export function IcebreakerRequestsSheet({ open, incoming, users, onAccept, onDecline, onClose, loadError, onRetry }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorFor, setErrorFor] = useState<Record<string, string>>({});

  // Round 9 (ORB-I03): a left swipe or Decline waits 5 seconds with Undo
  // before it is sent, so a slip of the thumb can be taken back.
  const [undoIds, setUndoIds] = useState<string[]>([]);
  const timers = useRef<Record<string, number>>({});
  useEffect(() => () => { Object.values(timers.current).forEach((t) => window.clearTimeout(t)); }, []);

  const pending = incoming.filter((r) => r.status === 'sent' && !undoIds.includes(r.id));
  const waitingUndo = incoming.filter((r) => r.status === 'sent' && undoIds.includes(r.id));

  const scheduleDecline = (id: string) => {
    setUndoIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    timers.current[id] = window.setTimeout(() => {
      delete timers.current[id];
      setUndoIds((prev) => prev.filter((x) => x !== id));
      void handleDecline(id);
    }, 5000);
  };
  const undoDecline = (id: string) => {
    if (timers.current[id]) window.clearTimeout(timers.current[id]);
    delete timers.current[id];
    setUndoIds((prev) => prev.filter((x) => x !== id));
  };

  const handleAccept = async (id: string) => {
    setBusyId(id);
    setErrorFor((prev) => ({ ...prev, [id]: '' }));
    try {
      const result = await onAccept(id);
      if (result.ok === false) setErrorFor((prev) => ({ ...prev, [id]: result.message }));
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (id: string) => {
    setBusyId(id);
    setErrorFor((prev) => ({ ...prev, [id]: '' }));
    try {
      const result = await onDecline(id);
      if (result.ok === false) setErrorFor((prev) => ({ ...prev, [id]: result.message }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog" aria-modal="true" className="tap-targets-44 fixed inset-0 bg-black/60 z-[200] flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="glass-panel fixed inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl p-5 pb-8 max-h-[80vh] overflow-y-auto"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-white">Icebreaker requests</h3>
              <button aria-label="Close" onClick={onClose} className="min-h-11 p-1 text-white/50 min-w-11 inline-flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadError && (
              <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2">
                <p className="text-xs text-red-300">{loadError}</p>
                {onRetry && (
                  <button onClick={onRetry} className="min-h-11 px-3 text-xs font-bold text-white rounded-full bg-white/10 hover:bg-white/20 shrink-0">Try again</button>
                )}
              </div>
            )}
            {waitingUndo.map((req) => (
              <div key={`undo-${req.id}`} className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
                <p className="text-xs text-white/60">Declining {resolveSender(req, users).nickname}…</p>
                <button onClick={() => undoDecline(req.id)} className="min-h-11 px-3 text-xs font-bold text-neon-blue">Undo</button>
              </div>
            ))}
            {pending.length > 0 && (
              <p className="text-[10px] text-white/35 mb-2">Swipe right to accept, left to decline.</p>
            )}
            {pending.length === 0 ? (
              <p className="text-white/40 text-sm text-center py-8">{loadError ? 'Your requests will show here once they load.' : 'No pending requests right now.'}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {pending.map((req) => {
                  const sender = resolveSender(req, users);
                  const meta = ICEBREAKER_META[req.type];
                  const isBusy = busyId === req.id;
                  return (
                    <motion.div
                      key={req.id}
                      drag={isBusy ? false : 'x'}
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.6}
                      onDragEnd={(_, info) => {
                        if (info.offset.x > 110) void handleAccept(req.id);
                        else if (info.offset.x < -110) scheduleDecline(req.id);
                      }}
                      className="glass-panel rounded-xl p-3 flex flex-col gap-2 touch-pan-y"
                    >
                      <div className="flex items-center gap-2">
                        <OrbitAvatar src={sender.avatar} name={sender.nickname} size={40} className="shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white truncate">{sender.nickname}</p>
                          <p className="text-[11px] text-white/50">{meta.emoji} {meta.label}</p>
                        </div>
                      </div>
                      {errorFor[req.id] && <p className="text-[11px] text-red-400">{errorFor[req.id]}</p>}
                      <div className="flex gap-2">
                        <button
                          onClick={() => scheduleDecline(req.id)}
                          disabled={isBusy}
                          className="min-h-11 flex-1 py-1.5 rounded-lg bg-white/10 text-white/60 text-[11px] font-bold disabled:opacity-50"
                        >
                          {isBusy ? '...' : 'Decline'}
                        </button>
                        <button
                          onClick={() => handleAccept(req.id)}
                          disabled={isBusy}
                          className="min-h-11 flex-1 py-1.5 rounded-lg bg-gradient-to-r from-neon-purple to-neon-blue text-black text-[11px] font-bold disabled:opacity-50"
                        >
                          {isBusy ? '...' : 'Accept'}
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
