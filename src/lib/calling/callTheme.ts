/**
 * Improvement round 5 (CALL-I09): one dark neon look for every call screen
 * (voice, video, group, the ended card), so they read as one product.
 */
export const CALL_THEME = {
  /** Full-screen backdrop. */
  screen: "bg-[#07070F] bg-[radial-gradient(120%_80%_at_50%_0%,rgba(176,38,255,0.22),transparent_60%),radial-gradient(90%_60%_at_50%_100%,rgba(0,240,255,0.12),transparent_60%)]",
  /** The area behind a video while it loads or when the camera is off. */
  videoStage: "bg-gradient-to-br from-[#1d0b33] via-[#0d0820] to-[#06121f]",
  /** Bottom sheets and cards. */
  panel: "bg-[#0D0D19]/95 backdrop-blur-2xl border border-white/10 shadow-[0_0_50px_rgba(176,38,255,0.18)]",
  /** Round control buttons. */
  control: "bg-white/[0.08] border border-white/10 text-white hover:bg-white/[0.16]",
  controlOn: "bg-white text-black",
  end: "bg-gradient-to-br from-[#ff3b6b] to-[#d6153f] text-white shadow-[0_0_24px_rgba(255,59,107,0.45)]",
  accept: "bg-gradient-to-br from-[#2ee59d] to-[#12b76a] text-white shadow-[0_0_24px_rgba(46,229,157,0.45)]",
  accent: "text-neon-blue",
} as const;
