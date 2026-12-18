// Round 11 (ADM-I05): read-only server health for the admin page.
import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

export interface SystemHealth {
  status: "ok" | "degraded";
  postgres: { ok: boolean; ms: number };
  redis: { ok: boolean; ms: number };
  uptimeSeconds: number;
  memoryMb: number;
  openSockets: number | null;
  checkedAt: string;
}

/** GET /admin/system. Returns null when this account isn't an admin on the server (404). */
export async function getSystemHealth(): Promise<SystemHealth | null> {
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) return null;
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${baseUrl}/admin/system`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (res.status === 404 || res.status === 401 || res.status === 403) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) throw new Error("Couldn't read system health.");
  return data.system as SystemHealth;
}

/** "3d 4h", "5h 12m", "8m". */
export function uptimeWords(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
