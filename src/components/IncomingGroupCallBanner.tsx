import React, { useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Phone, Video, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCallStore } from "../store/callStore";

/** How long a group call ring stays up if nobody answers. */
const RING_MS = 45_000;

/**
 * Shows when someone starts a call in one of your group chats. "Join" opens
 * that group's chat and joins its call (the chat screen picks up
 * pendingGroupJoin); "Not now" hides it. It goes away on its own after
 * 45 seconds, like an unanswered 1:1 call.
 */
export function IncomingGroupCallBanner() {
  const ring = useCallStore((s) => s.incomingGroupRing);
  const answer = useCallStore((s) => s.answerGroupRing);
  const dismiss = useCallStore((s) => s.dismissGroupRing);
  const navigate = useNavigate();

  useEffect(() => {
    if (!ring) return;
    const timer = setTimeout(() => dismiss(), RING_MS);
    return () => clearTimeout(timer);
  }, [ring, dismiss]);

  const Icon = ring?.type === "audio" ? Phone : Video;

  return (
    <AnimatePresence>
      {ring && (
        <div className="fixed top-2 left-0 right-0 z-[10001] flex justify-center pointer-events-none px-4">
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className="pointer-events-auto bg-skrim-bg border border-green-500/40 rounded-2xl p-3 shadow-[0_10px_40px_rgba(0,0,0,0.8)] flex items-center gap-3 w-full max-w-[95vw] sm:max-w-md"
            data-testid="incoming-group-call"
          >
            <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center shrink-0 animate-pulse">
              <Icon size={18} className="text-green-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-bold text-white leading-tight truncate">{ring.groupName}</p>
              <p className="text-[12px] text-white/70">Group {ring.type === "audio" ? "voice" : "video"} call started</p>
            </div>
            <button
              onClick={dismiss}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80"
              aria-label="Not now"
            >
              <X size={16} />
            </button>
            <button
              onClick={() => {
                const joined = answer();
                if (joined) navigate(`/chat/${joined.roomId}`);
              }}
              className="px-4 h-9 rounded-full bg-green-500 hover:bg-green-600 text-white text-sm font-bold"
            >
              Join
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
