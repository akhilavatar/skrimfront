import { COLORS } from '../constants/colors';
import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronLeft, Bell } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useWorlds, useWorldMembership } from "../hooks/useWorldMembership";
import * as worldsApi from "../lib/worldsApi";
import type { WorldNotificationSettings } from "../lib/worldsApi";
import { friendlyError } from "../lib/friendlyError";
import { Switch } from "../components/ui/Switch";

/**
 * Per-World notification settings — saved on the server and actually used
 * when notifications are sent (they used to reset every time you left).
 */
export function WorldSignalSettingsScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { communities: worlds = [] } = useWorlds();
  const world = worlds.find((w) => w.id === id);
  const { level } = useWorldMembership(id || "");
  const isManager = level === "admin";

  const [settings, setSettings] = useState<WorldNotificationSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<null | "forbidden" | "not_found">(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!id) return;
    worldsApi
      .getWorldNotificationSettings(id)
      .then(setSettings)
      .catch((err: any) => {
        // Low round 5 (WLD-B42): plain words for "not a member" and "gone".
        if (err?.code === "forbidden") setBlocked("forbidden");
        else if (err?.code === "not_found") setBlocked("not_found");
        else setError(friendlyError(err, "Couldn't load your settings."));
      });
  }, [id]);

  const update = async (patch: Partial<WorldNotificationSettings>) => {
    if (!id || !settings) return;
    const before = settings;
    setSettings({ ...settings, ...patch });
    setError(null);
    try {
      setSettings(await worldsApi.saveWorldNotificationSettings(id, patch));
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err: any) {
      setSettings(before);
      setError(friendlyError(err, "Couldn't save. Please try again."));
    }
  };

  const atmColor =
    world?.atmosphere === "solar"
      ? COLORS.semantic.warning
      : world?.atmosphere === "ocean"
        ? COLORS.semantic.info
        : world?.atmosphere === "crimson"
          ? COLORS.semantic.error
          : COLORS.primary.neonPurple;

  // Low round 5 (WLD-D03): the shared switch, 44px tap area.
  const ToggleSwitch = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
    <Switch checked={checked} onChange={onChange} label={label} />
  );

  const rows: { key: keyof WorldNotificationSettings; title: string; desc: string; show: boolean }[] = [
    { key: "announcements", title: "Announcements", desc: "When admins post an announcement", show: true },
    { key: "events", title: "Events", desc: "When a new event is posted", show: true },
    { key: "comments", title: "Comments on your posts", desc: "When someone comments on something you posted", show: true },
    { key: "joinRequests", title: "Join requests", desc: "When someone asks to join this World", show: isManager },
  ];

  return (
    <div className="flex flex-col h-full bg-skrim-surface-6 text-white" data-testid="world-notification-settings">
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/5 relative z-10 bg-skrim-surface-6/80 backdrop-blur-md">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="min-w-11 min-h-11 -ml-2 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[12px] font-bold tracking-widest uppercase text-white/90 truncate max-w-[220px]">
          {world?.name ?? "World"} notifications
        </h1>
        <div className="w-10 text-right text-[11px] text-green-400">{saved ? "Saved" : ""}</div>
      </div>

      <div className="flex-1 overflow-y-auto pb-safe-bottom">
        <div className="p-4 space-y-6">
          {error && <p className="text-[12px] text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">{error}</p>}
          {blocked ? (
            <div className="text-center py-12 px-6 flex flex-col items-center gap-3">
              <p className="text-white font-bold">{blocked === "forbidden" ? "Join this World to set its notifications" : "This World isn't available"}</p>
              <p className="text-white/60 text-sm">{blocked === "forbidden" ? "Only members can choose what they hear about." : "It may have been deleted."}</p>
              <button onClick={() => navigate(blocked === "forbidden" ? `/world/${id}` : "/worlds")} className="min-h-11 px-5 rounded-full bg-gradient-to-r from-[#B026FF] to-[#00F0FF] text-white text-sm font-bold">
                {blocked === "forbidden" ? "Go to World" : "Back to Worlds"}
              </button>
            </div>
          ) : !settings ? (
            !error && <p className="text-sm text-white/50 text-center py-8">Loading…</p>
          ) : (
            <>
              <div className="bg-skrim-surface-3 rounded-xl p-4 flex items-center justify-between border border-white/10 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-white/10" style={{ color: atmColor }}>
                    <Bell size={20} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-bold text-white">All notifications</h3>
                    <p className="text-[12px] text-skrim-muted">Turn everything from {world?.name ?? "this World"} on or off</p>
                  </div>
                </div>
                <ToggleSwitch label="All notifications" checked={settings.enabled} onChange={(v) => update({ enabled: v })} />
              </div>

              <div className={`space-y-1 transition-opacity duration-300 ${!settings.enabled ? "opacity-50 pointer-events-none" : ""}`}>
                {rows.filter((r) => r.show).map((r) => (
                  <div key={r.key} className="p-4 flex items-center justify-between hover:bg-white/5 rounded-xl transition-colors">
                    <div className="pr-4">
                      <h4 className="text-[14px] font-bold text-white mb-0.5">{r.title}</h4>
                      <p className="text-[12px] text-skrim-muted leading-tight">{r.desc}</p>
                    </div>
                    <ToggleSwitch label={r.title} checked={settings[r.key]} onChange={(v) => update({ [r.key]: v })} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
