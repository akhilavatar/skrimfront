/**
 * src/lib/streaming/StreamDiscovery.tsx
 *
 * Stream creation form + discovery list, calling streamApi.ts directly
 * (REST, not the WS signaling layer — discovery/creation aren't
 * real-time concerns). `authorizedCreatorIds` (who this viewer follows/
 * subscribes to/shares a community with) must be supplied by the app —
 * see streamApi.ts's doc comment for why this module can't resolve that
 * itself.
 */

import { useEffect, useState } from "react";
import { createStream, listStreams, startStream } from "./streamApi.js";
import type { CreateStreamInput, StreamSummary, StreamVisibility } from "./types.js";
import { DateTimePicker, isoToLocalInput } from '../../components/ui/SkrimDatePicker';
import { friendlyError } from '../friendlyError';

export interface StreamDiscoveryProps {
  authorizedCreatorIds?: string[];
  onSelectStream?: (stream: StreamSummary) => void;
}

const VISIBILITY_OPTIONS: { value: StreamVisibility; label: string }[] = [
  { value: "public", label: "Public" },
  { value: "followers_only", label: "Followers only" },
  { value: "subscribers", label: "Subscribers" },
  { value: "community", label: "Community" },
  { value: "private_invite", label: "Private (invite only)" },
];

export function StreamDiscovery({ authorizedCreatorIds, onSelectStream }: StreamDiscoveryProps) {
  const [streams, setStreams] = useState<StreamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("");

  const [title, setTitle] = useState("");
  const [visibility, setVisibility] = useState<StreamVisibility>("public");
  const [scheduledAt, setScheduledAt] = useState("");
  const [creating, setCreating] = useState(false);

  async function refresh(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const result = await listStreams({
        status: "live",
        sort: "trending",
        category: category || undefined,
        authorizedCreatorIds,
      });
      setStreams(result.streams);
    } catch (err) {
      setError(friendlyError(err, "Couldn't load live streams. Pull down or try again."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  async function handleCreate(): Promise<void> {
    setCreating(true);
    setError(null);
    try {
      const input: CreateStreamInput = {
        title: title || undefined,
        visibility,
        category: category || undefined,
        scheduledAt: scheduledAt || undefined,
      };
      const stream = await createStream(input);
      // Scheduled streams need an explicit /start once the broadcaster is
      // ready; immediate ones are already 'live' — see streamApi.ts.
      if (stream.status === "live") {
        onSelectStream?.(stream);
      }
      setTitle("");
      setScheduledAt("");
      await refresh();
    } catch (err) {
      setError(friendlyError(err, "Couldn't start your stream. Try again."));
    } finally {
      setCreating(false);
    }
  }

  async function handleGoLive(stream: StreamSummary): Promise<void> {
    try {
      const updated = await startStream(stream.room_id);
      onSelectStream?.(updated);
      await refresh();
    } catch (err) {
      setError(friendlyError(err, "Couldn't go live. Try again."));
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4" data-testid="stream-discovery">
      {/* CALL-B28: glass panels, friendly errors, and one clear start button. */}
      <div className="rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 p-4">
        <h3 className="mb-2 text-sm font-semibold text-white/80">Go live</h3>
        <div className="flex flex-col gap-2">
          <input
            className="rounded-md bg-white/5 border border-white/10 px-3 py-2 text-sm text-white"
            placeholder="Stream title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
          />
          <div className="flex gap-2">
            <select
              className="flex-1 rounded-md bg-white/5 border border-white/10 px-3 py-2 text-sm text-white"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as StreamVisibility)}
            >
              {VISIBILITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <DateTimePicker
              label="Schedule for later"
              placeholder="Schedule (optional)"
              clearable
              className="rounded-md bg-white/5 border border-white/10 px-3 py-2 text-sm text-white"
              value={scheduledAt ? isoToLocalInput(scheduledAt) : ""}
              onChange={(v) => setScheduledAt(v ? new Date(v).toISOString() : "")}
              title="Leave blank to go live immediately"
            />
          </div>
          <button
            type="button"
            className="min-h-11 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] px-3 py-2 text-sm font-bold text-white disabled:opacity-40"
            onClick={handleCreate}
            disabled={creating}
          >
            {creating ? "Creating…" : scheduledAt ? "Schedule stream" : "Go live now"}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white/80">Live now</h3>
        <input
          className="rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-xs text-white"
          placeholder="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-200">{error}</div>}
      {loading && <div className="text-xs text-neutral-500">Loading…</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {streams.map((stream) => (
          <button
            key={stream.room_id}
            type="button"
            className="flex flex-col gap-1 rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 p-3 text-left hover:bg-white/10"
            onClick={() => (stream.status === "scheduled" ? handleGoLive(stream) : onSelectStream?.(stream))}
            data-testid={`stream-card-${stream.room_id}`}
          >
            <span className="truncate text-sm font-medium text-neutral-100">
              {stream.metadata.title?.trim() || (stream.host_name ? `${stream.host_name}'s live` : "Live stream")}
            </span>
            {stream.host_name && stream.metadata.title?.trim() && (
              <span className="truncate text-xs text-neutral-400">{stream.host_name}</span>
            )}
            <span className="text-xs text-neutral-500">{stream.category ?? "Uncategorized"}</span>
            <span className="text-xs text-neon-blue">
              {stream.status === "scheduled" ? "Scheduled — tap to go live" : "● Live"}
            </span>
          </button>
        ))}
        {!loading && streams.length === 0 && <span className="text-xs text-neutral-500">No live streams right now.</span>}
      </div>
    </div>
  );
}
