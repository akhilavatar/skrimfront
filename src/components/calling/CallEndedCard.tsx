/**
 * Improvement round 5 (CALL-I05): after a 1:1 call ends, a small card says
 * how long it lasted (or that nobody answered) with Call back, Message and
 * Close. It closes itself after a while.
 */
import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router-dom";
import { useCallStore } from "../../store/callStore";
import { formatCallLength } from "../../lib/calling/callLog";
import { CALL_THEME } from "../../lib/calling/callTheme";
import { DEFAULT_AVATAR } from "../../lib/defaultAvatar";
import { MessageCircle, Phone, Video, X } from "../ui/icons";

const AUTO_CLOSE_MS = 12_000;

export function endedCardLine(c: { outcome: string; durationSec: number; type: "audio" | "video"; direction: "in" | "out" }): string {
  const kind = c.type === "video" ? "Video call" : "Voice call";
  if (c.outcome === "completed") return `${kind} ended · ${formatCallLength(c.durationSec)}`;
  if (c.outcome === "declined") return `${kind} declined`;
  if (c.direction === "out") return "No answer";
  return `Missed ${kind.toLowerCase()}`;
}

export function CallEndedCard() {
  const ended = useCallStore((s) => s.lastEndedCall);
  const busy = useCallStore((s) => s.isActive);
  const dismiss = useCallStore((s) => s.dismissEndedCall);
  const navigate = useNavigate();

  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(dismiss, AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [ended, dismiss]);

  const show = !!ended && !busy;
  const CallAgainIcon = ended?.type === "video" ? Video : Phone;

  return (
    <AnimatePresence>
      {show && ended && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[10000] flex justify-center px-4 pointer-events-none">
          <motion.div
            role="dialog"
            aria-label="Call ended"
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            className={`pointer-events-auto w-full max-w-sm rounded-3xl p-4 ${CALL_THEME.panel}`}
            data-testid="call-ended-card"
          >
            <div className="flex items-center gap-3">
              <img
                src={ended.contact.avatar || DEFAULT_AVATAR}
                alt=""
                className="w-12 h-12 rounded-full object-cover border border-white/15"
              />
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold truncate">{ended.contact.name}</p>
                <p className="text-white/60 text-[13px]">{endedCardLine(ended)}</p>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close"
                className="w-11 h-11 rounded-full flex items-center justify-center text-white/70 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const c = ended.contact;
                  dismiss();
                  useCallStore.getState().startCall(ended.type, c);
                }}
                className={`min-h-11 rounded-2xl flex items-center justify-center gap-2 text-sm font-bold ${CALL_THEME.accept}`}
              >
                <CallAgainIcon className="w-4 h-4" /> Call back
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = ended.contact.id;
                  dismiss();
                  navigate(`/chat/${encodeURIComponent(id)}`);
                }}
                className={`min-h-11 rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold ${CALL_THEME.control}`}
              >
                <MessageCircle className="w-4 h-4" /> Message
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default CallEndedCard;
