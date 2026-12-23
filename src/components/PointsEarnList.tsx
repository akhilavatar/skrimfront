import { PenLine, Clapperboard, MessageCircle, Gamepad2, Zap } from 'lucide-react';

/** How Pulse Score points are earned. Shared by the Your Rank / Pulse sheets
 *  in the sidebar and the stat sheet so both show the same lines and icons. */
const POINT_RULES = [
  { Icon: PenLine, label: 'Post a Pulse', points: 10, color: 'text-neon-purple' },
  { Icon: Clapperboard, label: 'Share a Vibe', points: 10, color: 'text-pink-400' },
  { Icon: MessageCircle, label: 'Write a comment', points: 5, color: 'text-neon-blue' },
  { Icon: Gamepad2, label: 'Play a game', points: 3, color: 'text-green-400' },
  { Icon: Zap, label: 'Someone reacts to your post', points: 2, color: 'text-yellow-400' },
];

export function PointsEarnList({ suffix = '' }: { suffix?: string }) {
  return (
    <>
      {POINT_RULES.map(({ Icon, label, points, color }) => (
        <div key={label} className="flex justify-between items-center gap-3">
          <span className="flex items-center gap-2">
            <Icon className={`w-4 h-4 shrink-0 ${color}`} aria-hidden="true" />
            {label}
          </span>
          <span className="font-bold text-green-400">+{points}{suffix}</span>
        </div>
      ))}
    </>
  );
}
