/**
 * Improvement round 5 (CALL-I06): a short "Ready?" check before going live.
 * Shows the camera, lets the host turn the mic or camera off first, and only
 * then starts the stream. Nothing is sent until "Go live" is pressed.
 */
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video, VideoOff, Radio } from "../../components/ui/icons";

export interface GoLiveChoice {
  micOn: boolean;
  cameraOn: boolean;
}

export function GoLiveCheck({
  title,
  busy,
  onGoLive,
  onCancel,
}: {
  title: string;
  busy?: boolean;
  onGoLive: (choice: GoLiveChoice) => void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [preview, setPreview] = useState<MediaStream | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);

  useEffect(() => {
    let stopped = false;
    let got: MediaStream | null = null;
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem("This browser can't show a camera preview. You can still go live.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: true })
      .then((s) => {
        if (stopped) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        got = s;
        setPreview(s);
      })
      .catch(() => setProblem("Allow camera and microphone for Skrim to go live."));
    return () => {
      stopped = true;
      got?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && preview) videoRef.current.srcObject = preview;
  }, [preview]);

  useEffect(() => {
    preview?.getVideoTracks().forEach((t) => (t.enabled = cameraOn));
    preview?.getAudioTracks().forEach((t) => (t.enabled = micOn));
  }, [preview, cameraOn, micOn]);

  const goLive = () => {
    // Free the camera so the live call can take it.
    preview?.getTracks().forEach((t) => t.stop());
    setPreview(null);
    onGoLive({ micOn, cameraOn });
  };

  return (
    <div className="fixed inset-0 z-[9000] bg-[#0A0A14] flex flex-col" data-testid="go-live-check" role="dialog" aria-label="Ready to go live?">
      <div className="relative flex-1 min-h-0 bg-black">
        {preview && cameraOn ? (
          <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover -scale-x-100" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
            <VideoOff className="w-10 h-10 text-white/25" />
            <p className="text-white/60 text-sm max-w-xs">{problem ?? (cameraOn ? "Starting camera…" : "Camera is off. People will hear you only.")}</p>
          </div>
        )}
        <div className="absolute top-4 left-4 right-4 flex items-center gap-2">
          <span className="bg-white/10 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full">Preview, not live yet</span>
        </div>
      </div>
      <div className="p-4 flex flex-col gap-3 border-t border-white/10" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        <div>
          <p className="text-white font-bold text-base">Ready?</p>
          <p className="text-white/60 text-sm truncate">{title}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMicOn((v) => !v)}
            aria-pressed={!micOn}
            className={`flex-1 min-h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold ${micOn ? "bg-white/10 text-white" : "bg-white text-black"}`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />} {micOn ? "Mic on" : "Mic off"}
          </button>
          <button
            type="button"
            onClick={() => setCameraOn((v) => !v)}
            aria-pressed={!cameraOn}
            className={`flex-1 min-h-11 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold ${cameraOn ? "bg-white/10 text-white" : "bg-white text-black"}`}
          >
            {cameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />} {cameraOn ? "Camera on" : "Camera off"}
          </button>
        </div>
        <p className="text-white/40 text-xs">Once you're live, tap Share at the top to send people the link.</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="min-h-11 px-4 rounded-xl bg-white/5 text-white/80 text-sm font-semibold">
            Not now
          </button>
          <button
            type="button"
            onClick={goLive}
            disabled={busy}
            data-testid="go-live-confirm"
            className="flex-1 min-h-11 rounded-xl bg-gradient-to-r from-[#B026FF] to-[#00F0FF] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Radio className="w-4 h-4" /> {busy ? "Starting…" : "Go live"}
          </button>
        </div>
      </div>
    </div>
  );
}
