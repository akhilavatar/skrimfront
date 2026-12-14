/**
 * src/lib/streaming/StreamChat.tsx
 *
 * Chat UI for a live stream: message list, pinned-message banner, and a
 * slow-mode countdown on the send button. Purely a consumer of
 * `useStreamStore` — calls `StreamSignaling`'s methods to send, never
 * mutates the store directly (see streamStore.ts's doc comment).
 */

import { useEffect, useState } from "react";
import { useStreamStore } from "./streamStore.js";
import type { StreamSignaling } from "./streamSignaling.js";

export interface StreamChatProps {
  signaling: StreamSignaling;
}

function useCountdown(nextAllowedAt: number): number {
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, nextAllowedAt - Date.now()));

  useEffect(() => {
    setRemainingMs(Math.max(0, nextAllowedAt - Date.now()));
    if (nextAllowedAt <= Date.now()) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, nextAllowedAt - Date.now());
      setRemainingMs(remaining);
      if (remaining <= 0) clearInterval(interval);
    }, 250);
    return () => clearInterval(interval);
  }, [nextAllowedAt]);

  return remainingMs;
}

export function StreamChat({ signaling }: StreamChatProps) {
  const chatMessages = useStreamStore((state) => state.chatMessages);
  const pinnedMessageId = useStreamStore((state) => state.pinnedMessageId);
  const slowModeSeconds = useStreamStore((state) => state.slowModeSeconds);
  const nextChatAllowedAt = useStreamStore((state) => state.nextChatAllowedAt);
  const isLocalHost = useStreamStore((state) => state.isLocalHost);

  const [draft, setDraft] = useState("");
  const remainingMs = useCountdown(nextChatAllowedAt);
  const isSlowModeCoolingDown = slowModeSeconds > 0 && remainingMs > 0;

  const pinnedMessage = pinnedMessageId ? chatMessages.find((m) => m.messageId === pinnedMessageId) : undefined;

  function handleSend(): void {
    const text = draft.trim();
    if (!text || isSlowModeCoolingDown) return;
    signaling.sendChatMessage(text);
    setDraft("");
  }

  return (
    <div className="flex h-full flex-col" data-testid="stream-chat">
      {pinnedMessage && (
        <div className="flex items-start gap-2 border-b border-neon-purple/30 bg-neon-purple/10 px-3 py-2 text-sm">
          <span className="shrink-0">📌</span>
          <div className="min-w-0">
            <span className="font-medium text-neon-blue">{pinnedMessage.userId}: </span>
            <span className="text-neutral-100">{pinnedMessage.text}</span>
          </div>
          {isLocalHost && (
            <button
              type="button"
              className="ml-auto shrink-0 text-xs text-neutral-400 hover:text-neutral-200"
              onClick={() => signaling.unpinMessage()}
            >
              Unpin
            </button>
          )}
        </div>
      )}

      <div className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {chatMessages.map((message) => (
          <div key={message.messageId} className="flex items-start gap-1 text-sm" data-testid="chat-message">
            <span className="font-medium text-neon-blue">{message.userId}:</span>
            <span className="min-w-0 break-words text-neutral-100">{message.text}</span>
            {isLocalHost && (
              <button
                type="button"
                className="ml-auto shrink-0 text-xs text-neutral-500 hover:text-neutral-300"
                onClick={() => signaling.pinMessage(message.messageId)}
              >
                Pin
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 border-t border-neutral-800 p-2">
        <input
          className="flex-1 rounded-md bg-neutral-900 px-3 py-2 text-sm text-neutral-100 outline-none"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSend();
          }}
          placeholder={isSlowModeCoolingDown ? `Wait ${Math.ceil(remainingMs / 1000)}s…` : "Send a message"}
          disabled={isSlowModeCoolingDown}
          maxLength={2000}
        />
        <button
          type="button"
          className="shrink-0 rounded-md bg-neon-purple px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
          onClick={handleSend}
          disabled={isSlowModeCoolingDown || draft.trim().length === 0}
        >
          {isSlowModeCoolingDown ? `${Math.ceil(remainingMs / 1000)}s` : "Send"}
        </button>
      </div>
    </div>
  );
}
