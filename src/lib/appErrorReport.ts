import { getSignalingHttpUrl } from "./getSignalingUrl";
import { useAuthStore } from "../store/authStore";

/**
 * Improvements round 2 (TRM-I12): what the error screen copies or sends.
 * Only the screen's path (no ?query or #part, which can hold codes), the
 * error and the app version. Never message text or files.
 */
export interface AppErrorDetails {
  screen: string;
  message: string;
  details: string;
  appVersion: string;
}

export function screenPath(href: string): string {
  try {
    const u = new URL(href, "http://x");
    return (u.pathname || "/").slice(0, 200);
  } catch {
    return "/";
  }
}

export function buildErrorDetails(error: { name?: string; message?: string; stack?: string } | null | undefined, href: string, appVersion: string, componentStack?: string): AppErrorDetails {
  const name = error?.name || "Error";
  const message = `${name}: ${error?.message || "Unknown error"}`.slice(0, 500);
  const stack = (error?.stack || "").split("\n").slice(0, 12).join("\n");
  const comp = (componentStack || "").trim().split("\n").slice(0, 8).join("\n");
  const details = [stack, comp].filter(Boolean).join("\n---\n").slice(0, 4000);
  return { screen: screenPath(href), message, details, appVersion: appVersion.slice(0, 40) };
}

export function errorDetailsText(d: AppErrorDetails, when: Date = new Date()): string {
  return [`SkrimChat ${d.appVersion}`, `Screen: ${d.screen}`, `Time: ${when.toISOString()}`, d.message, d.details].filter(Boolean).join("\n");
}

export const APP_VERSION: string = (import.meta as any).env?.VITE_APP_VERSION || "web";

/** Sends the report. Resolves "sent", "signed_out" or "failed". */
export async function sendAppErrorReport(d: AppErrorDetails): Promise<"sent" | "signed_out" | "failed"> {
  const token = useAuthStore.getState().accessToken;
  const base = getSignalingHttpUrl();
  if (!token || !base) return "signed_out";
  try {
    const res = await fetch(`${base}/app-error-reports`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ screen: d.screen, message: d.message, details: d.details || undefined, appVersion: d.appVersion || undefined }),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
