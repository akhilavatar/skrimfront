/**
 * src/lib/streaming/StreamTasks.tsx
 *
 * Phase 12 (main-app Universal Collaboration Room): a lightweight shared
 * task/checklist for a group call or ad hoc collab room. Mirrors
 * StreamPoll.tsx's structure (same signaling/store wiring, same visual
 * language) but WITHOUT StreamPoll's isLocalHost gating — see
 * messageSchemas.ts's Phase 12 doc comment on the signaling side for why:
 * a checklist isn't a moderation action, so every participant can add,
 * toggle, and delete tasks, same authorization posture as reactions/votes.
 *
 * Known gap, honestly not fixed here (see streamSignaling.ts's Phase 12
 * doc comment): if this component mounts (i.e. a StreamSignaling instance
 * is constructed) AFTER the room's "joined"/"task-list-sync" response
 * already arrived, the initial sync is missed with no retry — the task
 * list will appear empty until the next task-created/updated/deleted
 * broadcast from someone else's action.
 */

import { useState } from "react";
import { useStreamStore } from "./streamStore.js";
import type { StreamSignaling } from "./streamSignaling.js";

export interface StreamTasksProps {
  signaling: StreamSignaling;
  /** The current viewer's own userId — used to label "Me" in the assignee picker and to highlight tasks assigned to them. */
  localUserId: string;
  /** Other room participants' userIds, for the assignee picker. No display names are available here (see callStore.participants' shape) — rendered as raw userIds. */
  participantUserIds?: string[];
  /** CALL-B20: turns a user id into a name to show. */
  nameOf?: (userId: string) => string;
}

const MAX_TASK_TEXT_LEN = 500;

export function StreamTasks({ signaling, localUserId, participantUserIds = [], nameOf = (id) => id }: StreamTasksProps) {
  const tasks = useStreamStore((state) => state.tasks);

  const [text, setText] = useState("");
  const [assigneeId, setAssigneeId] = useState("");

  const assigneeOptions = [localUserId, ...participantUserIds.filter((id) => id !== localUserId)];

  const handleAdd = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    signaling.createTask(trimmed, assigneeId || undefined);
    setText("");
    setAssigneeId("");
  };

  const pending = tasks.filter((t) => !t.completed);
  const completed = tasks.filter((t) => t.completed);

  return (
    <div className="flex flex-col gap-2 p-2" data-testid="stream-tasks">
      <div className="flex flex-col gap-2 rounded-lg bg-neutral-900 p-3">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
          placeholder="Add a task…"
          maxLength={MAX_TASK_TEXT_LEN}
          className="rounded bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder-neutral-500 outline-none"
        />
        <div className="flex gap-2">
          <select
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            className="flex-1 rounded bg-neutral-800 px-2 py-2 text-xs text-neutral-300 outline-none"
          >
            <option value="">Unassigned</option>
            {assigneeOptions.map((id) => (
              <option key={id} value={id}>
                {id === localUserId ? "Me" : nameOf(id)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!text.trim()}
            className="rounded bg-neon-purple px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <p className="px-1 py-2 text-center text-xs text-white/40">No tasks yet — add one above.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {[...pending, ...completed].map((task) => (
            <div
              key={task.id}
              className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2"
              data-testid={`stream-task-${task.id}`}
            >
              <input
                type="checkbox"
                checked={task.completed}
                onChange={(e) => signaling.toggleTask(task.id, e.target.checked)}
                className="h-4 w-4 shrink-0 accent-neon-purple"
              />
              <div className="min-w-0 flex-1">
                <p className={`truncate text-xs font-medium ${task.completed ? "text-white/30 line-through" : "text-white"}`}>
                  {task.text}
                </p>
                {task.assigneeId && (
                  <p className="truncate text-[10px] text-white/40">
                    {task.assigneeId === localUserId ? "Assigned to me" : `Assigned to ${nameOf(task.assigneeId)}`}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => signaling.deleteTask(task.id)}
                title="Delete task"
                className="shrink-0 text-white/30 hover:text-red-400"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
