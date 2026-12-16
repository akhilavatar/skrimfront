import React from 'react';
import { BellOff, Bell, X } from 'lucide-react';

export const MUTE_CHOICES: { label: string; hours?: number }[] = [
  { label: '8 hours', hours: 8 },
  { label: '1 week', hours: 24 * 7 },
  { label: 'Always' },
];

interface Props {
  isMuted: boolean;
  mutedUntil?: string | null;
  onChoose: (muted: boolean, hours?: number) => void;
  onClose: () => void;
}

/** Round 1 (CON-I06): mute a chat for 8 hours, a week or always. */
export function MuteChatSheet({ isMuted, mutedUntil, onChoose, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col justify-end" role="dialog" aria-label="Mute notifications" data-testid="mute-chat-sheet">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="sheet-panel relative w-full max-w-md mx-auto bg-[#0A0A12]/97 border-t border-white/10 rounded-t-3xl p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-white text-base font-bold">Mute notifications</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/70"><X size={18} /></button>
        </div>
        {isMuted && (
          <p className="text-white/55 text-xs">
            {mutedUntil ? `Muted until ${new Date(mutedUntil).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Muted until you turn it back on'}
          </p>
        )}
        {MUTE_CHOICES.map((c) => (
          <button key={c.label} type="button" onClick={() => onChoose(true, c.hours)} className="w-full flex items-center gap-3 px-3 min-h-[48px] rounded-xl bg-white/[0.05] hover:bg-white/10 text-white text-sm font-medium">
            <BellOff size={18} className="text-white/60" aria-hidden /> {c.label}
          </button>
        ))}
        {isMuted && (
          <button type="button" onClick={() => onChoose(false)} className="w-full flex items-center gap-3 px-3 min-h-[48px] rounded-xl bg-white/[0.05] hover:bg-white/10 text-neon-blue text-sm font-medium">
            <Bell size={18} aria-hidden /> Unmute
          </button>
        )}
      </div>
    </div>
  );
}
