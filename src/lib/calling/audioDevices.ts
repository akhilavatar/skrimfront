/**
 * Improvement round 5 (CALL-I03): pick where call sound plays (phone
 * speaker, earpiece, Bluetooth, headphones) and which microphone to use.
 */
import { useEffect, useState } from "react";

export interface AudioChoice {
  deviceId: string;
  label: string;
  kind: "speaker" | "earpiece" | "bluetooth" | "headphones" | "other";
}

/** A friendly name and kind from the device's own label. */
export function describeAudioDevice(label: string, index: number, input: boolean): Pick<AudioChoice, "label" | "kind"> {
  const l = label.toLowerCase();
  const kind: AudioChoice["kind"] =
    /bluetooth|airpods|buds|bt\b|hands-?free|wh-|wf-/.test(l) ? "bluetooth"
      : /earpiece|receiver/.test(l) ? "earpiece"
      : /headphone|headset|earphone|wired/.test(l) ? "headphones"
      : /speaker/.test(l) ? "speaker"
      : "other";
  const clean = label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").replace(/^default\s*-\s*/i, "").trim();
  return { kind, label: clean || (input ? `Microphone ${index + 1}` : `Sound output ${index + 1}`) };
}

/** Can this browser send call sound to a chosen output? (Chrome, Edge yes; Safari mostly no.) */
export function canPickOutput(): boolean {
  return typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;
}

export async function listAudioDevices(): Promise<{ outputs: AudioChoice[]; inputs: AudioChoice[] }> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return { outputs: [], inputs: [] };
  const all = await navigator.mediaDevices.enumerateDevices();
  const pick = (kind: MediaDeviceKind, input: boolean): AudioChoice[] =>
    all
      .filter((d) => d.kind === kind && d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications")
      .map((d, i) => ({ deviceId: d.deviceId, ...describeAudioDevice(d.label, i, input) }));
  return { outputs: pick("audiooutput", false), inputs: pick("audioinput", true) };
}

/** The current device list, refreshed when something is plugged in or paired. */
export function useAudioDevices(enabled: boolean): { outputs: AudioChoice[]; inputs: AudioChoice[] } {
  const [devices, setDevices] = useState<{ outputs: AudioChoice[]; inputs: AudioChoice[] }>({ outputs: [], inputs: [] });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => void listAudioDevices().then((d) => { if (alive) setDevices(d); }).catch(() => {});
    load();
    navigator.mediaDevices?.addEventListener?.("devicechange", load);
    return () => {
      alive = false;
      navigator.mediaDevices?.removeEventListener?.("devicechange", load);
    };
  }, [enabled]);
  return devices;
}

/** Sends a media element's sound to the chosen output, where the browser allows it. */
export function applyAudioOutput(el: HTMLMediaElement | null, deviceId: string): void {
  if (!el || !canPickOutput()) return;
  const target = deviceId || "";
  if ((el as any).sinkId === target) return;
  void (el as any).setSinkId(target).catch(() => {});
}
