/**
 * src/lib/streaming/StreamPoll.tsx
 *
 * Signaling Phase 11: live stream polls — a SEPARATE, new, real networked
 * implementation from the three existing non-networked poll UIs (chat's
 * PollMessage in ChatThreadScreen.tsx/MessageBubble.tsx, GroupInfoScreen.tsx's
 * localStorage-backed group polls, PulseScreen.tsx's localStorage-backed
 * post polls) — those remain untouched and out of this phase's scope.
 * Visual style (the 📊 header, purple-fill percentage bars, checkmark on
 * your own vote) deliberately matches MessageBubble.tsx's existing chat
 * poll rendering for a familiar feel, even though the data-shape
 * convention is the only thing actually shared (see skrimchat-signaling's
 * pollStartMessageSchema doc comment) — this component's votes are real
 * userIds from a real WS broadcast, not a chat message's local array.
 *
 * Two views in one component, switched on `isLocalHost` — same pattern as
 * GuestRequestPanel.tsx:
 *   - Host/co-host: a "Start a poll" button (only when no poll is active)
 *     opening a small create form, PLUS an "End Poll" control while one is
 *     active — both call `canManageStreamChat`-gated actions; the server
 *     is the actual enforcement, this UI just doesn't show the controls to
 *     a non-host.
 *   - Everyone (host included — a poll's creator sees their own poll too,
 *     matching "poll-started" being broadcast with no excludeUserId, see
 *     that handler's doc comment): live vote buttons once a poll is
 *     active, with real-time percentage bars from `poll-vote-update`.
 */

import { useState } from "react";
import { useStreamStore } from "./streamStore.js";
import type { StreamSignaling } from "./streamSignaling.js";

export interface StreamPollProps {
  signaling: StreamSignaling;
  /** The current viewer's own userId — used to highlight which option(s) THEY voted for. */
  localUserId: string;
}

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;

export function StreamPoll({ signaling, localUserId }: StreamPollProps) {
  const isLocalHost = useStreamStore((state) => state.isLocalHost);
  const activePoll = useStreamStore((state) => state.activePoll);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiSelect, setMultiSelect] = useState(false);

  const resetForm = () => {
    setQuestion("");
    setOptions(["", ""]);
    setMultiSelect(false);
    setShowCreateForm(false);
  };

  const handleStartPoll = () => {
    const trimmedQuestion = question.trim();
    const trimmedOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!trimmedQuestion || trimmedOptions.length < MIN_OPTIONS) return;
    signaling.startPoll(trimmedQuestion, trimmedOptions, multiSelect);
    resetForm();
  };

  if (!activePoll) {
    if (!isLocalHost) return null;
    return (
      <div className="p-2" data-testid="stream-poll-host-empty">
        {!showCreateForm ? (
          <button
            type="button"
            className="w-full rounded-md bg-neon-purple px-3 py-2 text-sm font-medium text-white"
            onClick={() => setShowCreateForm(true)}
          >
            📊 Start a poll
          </button>
        ) : (
          <div className="flex flex-col gap-2 rounded-lg bg-neutral-900 p-3" data-testid="stream-poll-create-form">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question…"
              maxLength={2000}
              className="rounded bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder-neutral-500 outline-none"
            />
            <div className="flex flex-col gap-2">
              {options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...options];
                      next[i] = e.target.value;
                      setOptions(next);
                    }}
                    placeholder={`Option ${i + 1}`}
                    maxLength={200}
                    className="flex-1 rounded bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder-neutral-500 outline-none"
                  />
                  {options.length > MIN_OPTIONS && (
                    <button
                      type="button"
                      onClick={() => setOptions(options.filter((_, j) => j !== i))}
                      className="text-neutral-500 hover:text-neutral-200"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {options.length < MAX_OPTIONS && (
                <button
                  type="button"
                  onClick={() => setOptions([...options, ""])}
                  className="py-1 text-left text-xs font-medium text-neon-purple hover:text-[#c454ff]"
                >
                  + Add option
                </button>
              )}
            </div>
            <label className="flex items-center gap-2 text-xs text-neutral-400">
              <input type="checkbox" checked={multiSelect} onChange={(e) => setMultiSelect(e.target.checked)} />
              Allow multiple answers
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 rounded bg-neutral-700 px-3 py-2 text-xs font-medium text-neutral-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartPoll}
                disabled={!question.trim() || options.map((o) => o.trim()).filter(Boolean).length < MIN_OPTIONS}
                className="flex-1 rounded bg-neon-purple px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                Start Poll
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const totalVotes = activePoll.options.reduce((acc, o) => acc + o.votes.length, 0);
  const myVotes = activePoll.options.filter((o) => o.votes.includes(localUserId)).map((o) => o.id);
  const hasVoted = myVotes.length > 0;

  return (
    <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/10 w-full max-w-[320px]" data-testid="stream-poll-active">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">📊</span>
        <span className="text-white font-bold text-sm leading-snug flex-1">{activePoll.question}</span>
      </div>
      <div className="flex flex-col gap-2">
        {activePoll.options.map((opt) => {
          const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
          const voted = opt.votes.includes(localUserId);
          return (
            <div
              key={opt.id}
              onClick={() => signaling.votePoll(activePoll.pollId, opt.id)}
              className="relative rounded-lg overflow-hidden cursor-pointer group hover:bg-white/5 transition-colors"
              data-testid={`stream-poll-option-${opt.id}`}
            >
              <div
                className="absolute inset-0 rounded-lg"
                style={{
                  width: hasVoted ? `${pct}%` : "0%",
                  background: voted ? "rgba(176,38,255,0.25)" : "rgba(255,255,255,0.08)",
                  transition: "width 0.4s ease",
                }}
              />
              <div className="relative flex items-center justify-between px-3 py-2">
                <span className="text-white text-xs font-medium flex items-center gap-1.5">
                  {voted && <span className="text-purple-400">✓</span>}
                  {opt.text}
                </span>
                {hasVoted && <span className="text-white/60 text-xs font-mono">{pct}%</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between mt-3">
        <span className="text-white/40 text-[11px]">
          {totalVotes} vote{totalVotes === 1 ? "" : "s"} {activePoll.multiSelect ? "· multiple choice" : ""}
        </span>
        {isLocalHost && (
          <button
            type="button"
            onClick={() => signaling.endPoll(activePoll.pollId)}
            className="text-[11px] font-bold text-red-400 hover:text-red-300"
          >
            End poll
          </button>
        )}
      </div>
    </div>
  );
}
