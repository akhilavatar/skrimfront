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
import { LIVE_CATEGORIES, countdownLabel, liveTitle, viewerLabel } from "./liveCards";
import { GoLiveCheck, type GoLiveChoice } from "./GoLiveCheck";
import { Users } from "../../components/ui/icons";

export interface StreamDiscoveryProps {
  authorizedCreatorIds?: string[];
  /** Called with the stream to open, and the host's mic/camera choice when they just went live. */
  onSelectStream?: (stream: StreamSummary, choice?: GoLiveChoice) => void;
  /** Improvement round 5: used to tell the viewer's own scheduled streams apart. */
  myUserId?: string;
  /** Improvement round 5: open this stream once the list has it (from a shared link). */
  initialRoomId?: string | null;
}

const VISIBILITY_OPTIONS: { value: StreamVisibility; label: string }[] = [
  { value: "public", label: "Public" },
  { value: "followers_only", label: "Followers only" },
  // Creator round 3: "Subscribers" is hidden until subscriptions exist
  // (the server still treats old subscriber streams like followers-only).
  { value: "community", label: "Community" },
  { value: "private_invite", label: "Private (invite only)" },
];

type PendingGoLive = { kind: "new" } | { kind: "scheduled"; stream: StreamSummary };

export function StreamDiscovery({ authorizedCreatorIds, onSelectStream, myUserId, initialRoomId }: StreamDiscoveryProps) {
  const [streams, setStreams] = useState<StreamSummary[]>([]);
  const [upcoming, setUpcoming] = useState<StreamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const [title, setTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [visibility, setVisibility] = useState<StreamVisibility>("public");
  const [scheduledAt, setScheduledAt] = useState("");
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<PendingGoLive | null>(null);
  const [openedShared, setOpenedShared] = useState(false);

  async function refresh(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const [live, soon] = await Promise.all([
        listStreams({ status: "live", sort: "trending", category: category || undefined, authorizedCreatorIds }),
        listStreams({ status: "scheduled", category: category || undefined, authorizedCreatorIds }).catch(() => ({ streams: [] as StreamSummary[], total: 0 })),
      ]);
      setStreams(live.streams);
      setUpcoming(
        [...soon.streams].sort((a, b) => Date.parse(a.scheduled_at ?? "") - Date.parse(b.scheduled_at ?? "")),
      );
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

  // Keep countdowns fresh.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  // A shared link opens its stream once the list has it.
  useEffect(() => {
    if (!initialRoomId || openedShared || loading) return;
    const hit = streams.find((s) => s.room_id === initialRoomId);
    setOpenedShared(true);
    if (hit) onSelectStream?.(hit);
    else setError("That live has ended or isn't open to you.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomId, loading, streams]);

  async function handleCreate(choice?: GoLiveChoice): Promise<void> {
    setCreating(true);
    setError(null);
    try {
      const input: CreateStreamInput = {
        title: title || undefined,
        visibility,
        category: newCategory || undefined,
        scheduledAt: scheduledAt || undefined,
      };
      const stream = await createStream(input);
      // Scheduled streams need an explicit /start once the broadcaster is
      // ready; immediate ones are already 'live' — see streamApi.ts.
      if (stream.status === "live") {
        onSelectStream?.(stream, choice);
      }
      setTitle("");
      setScheduledAt("");
      setPending(null);
      await refresh();
    } catch (err) {
      setPending(null);
      setError(friendlyError(err, "Couldn't start your stream. Try again."));
    } finally {
      setCreating(false);
    }
  }

  async function handleGoLive(stream: StreamSummary, choice?: GoLiveChoice): Promise<void> {
    setCreating(true);
    try {
      const updated = await startStream(stream.room_id);
      setPending(null);
      onSelectStream?.(updated, choice);
      await refresh();
    } catch (err) {
      setPending(null);
      setError(friendlyError(err, "Couldn't go live. Try again."));
    } finally {
      setCreating(false);
    }
  }

  if (pending) {
    const checkTitle =
      pending.kind === "scheduled" ? liveTitle(pending.stream) : title.trim() || "Your live";
    return (
      <GoLiveCheck
        title={checkTitle}
        busy={creating}
        onCancel={() => setPending(null)}
        onGoLive={(choice) =>
          pending.kind === "scheduled" ? void handleGoLive(pending.stream, choice) : void handleCreate(choice)
        }
      />
    );
  }

  const chip = (value: string, label: string, selected: boolean, onPick: () => void) => (
    <button
      key={value || "all"}
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={`shrink-0 min-h-9 px-3 rounded-full text-xs font-semibold border ${selected ? "bg-white text-black border-white" : "bg-white/5 text-white/70 border-white/10"}`}
    >
      {label}
    </button>
  );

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
              aria-label="Who can watch"
            >
              {VISIBILITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              className="flex-1 rounded-md bg-white/5 border border-white/10 px-3 py-2 text-sm text-white"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              aria-label="Category"
            >
              <option value="">No category</option>
              {LIVE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <DateTimePicker
            label="Schedule for later"
            placeholder="Schedule (optional)"
            clearable
            className="rounded-md bg-white/5 border border-white/10 px-3 py-2 text-sm text-white"
            value={scheduledAt ? isoToLocalInput(scheduledAt) : ""}
            onChange={(v) => setScheduledAt(v ? new Date(v).toISOString() : "")}
            title="Leave blank to go live immediately"
          />
          <button
            type="button"
            className="min-h-11 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] px-3 py-2 text-sm font-bold text-white disabled:opacity-40"
            onClick={() => (scheduledAt ? void handleCreate() : setPending({ kind: "new" }))}
            disabled={creating}
          >
            {creating ? "Creating…" : scheduledAt ? "Schedule stream" : "Go live now"}
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1" role="group" aria-label="Filter by category">
        {chip("", "All", category === "", () => setCategory(""))}
        {LIVE_CATEGORIES.map((c) => chip(c, c, category === c, () => setCategory(category === c ? "" : c)))}
      </div>

      <h3 className="text-sm font-semibold text-white/80">Live now</h3>

      {error && <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-200">{error}</div>}
      {loading && <div className="text-xs text-neutral-500">Loading…</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {streams.map((stream) => (
          <button
            key={stream.room_id}
            type="button"
            className="flex flex-col overflow-hidden rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 text-left hover:bg-white/10"
            onClick={() => onSelectStream?.(stream)}
            data-testid={`stream-card-${stream.room_id}`}
          >
            <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-[#B026FF]/30 to-[#00F0FF]/20 flex items-center justify-center">
              {stream.host_avatar ? (
                <img src={stream.host_avatar} alt="" loading="lazy" className="w-16 h-16 rounded-full object-cover border-2 border-white/30" />
              ) : (
                <span className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center text-2xl font-bold text-white/80">
                  {(stream.host_name || "?").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" /> Live
              </span>
              {stream.category && (
                <span className="absolute top-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white/90">{stream.category}</span>
              )}
              <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white">
                <Users className="w-3 h-3" aria-hidden="true" /> {viewerLabel(stream.viewer_count)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 p-3">
              <span className="truncate text-sm font-medium text-neutral-100">{liveTitle(stream)}</span>
              {stream.host_name && stream.metadata.title?.trim() && (
                <span className="truncate text-xs text-neutral-400">{stream.host_name}</span>
              )}
            </div>
          </button>
        ))}
        {!loading && streams.length === 0 && <span className="text-xs text-neutral-500">No live streams right now.</span>}
      </div>

      {upcoming.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-white/80">Coming up</h3>
          <div className="flex flex-col gap-2" data-testid="upcoming-streams">
            {upcoming.map((stream) => {
              const mine = !!myUserId && stream.created_by === myUserId;
              return (
                <div key={stream.room_id} className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3">
                  {stream.host_avatar ? (
                    <img src={stream.host_avatar} alt="" loading="lazy" className="w-10 h-10 rounded-full object-cover" />
                  ) : (
                    <span className="w-10 h-10 shrink-0 rounded-full bg-white/10 flex items-center justify-center text-sm font-bold text-white/80">
                      {(stream.host_name || "?").slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">{liveTitle(stream)}</p>
                    <p className="text-xs text-neon-blue">{countdownLabel(stream.scheduled_at, now)}</p>
                  </div>
                  {mine && (
                    <button
                      type="button"
                      onClick={() => setPending({ kind: "scheduled", stream })}
                      className="min-h-11 px-3 rounded-xl bg-white text-black text-xs font-bold"
                    >
                      Go live
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
