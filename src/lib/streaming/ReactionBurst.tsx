/**
 * src/lib/streaming/ReactionBurst.tsx
 *
 * Renders aggregated reaction-burst counts received from the server (see
 * streamSignaling.ts's "reaction-burst-update" handler) as a simple
 * floating-emoji burst — plain CSS keyframe animation, no custom
 * particle/animation framework, per this phase's explicit scope. Each
 * received aggregate becomes ONE animated element (not one per individual
 * reaction) — that's the whole point of server-side aggregation: a
 * thousand people tapping a reaction in the same second becomes a single
 * "emoji ×1000" burst here, not a thousand DOM nodes.
 */

import { useStreamStore } from "./streamStore.js";

export function ReactionBurst() {
  const reactionBursts = useStreamStore((state) => state.reactionBursts);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="reaction-burst-layer">
      <style>{`
        @keyframes skrim-reaction-float {
          0% { transform: translateY(0) scale(0.8); opacity: 0; }
          15% { opacity: 1; transform: translateY(-20px) scale(1.1); }
          100% { transform: translateY(-220px) scale(1); opacity: 0; }
        }
      `}</style>
      {reactionBursts.map((burst, index) => (
        <div
          key={burst.id}
          className="absolute bottom-4 flex select-none items-center gap-1 text-3xl"
          style={{
            left: `${10 + ((index * 37) % 70)}%`,
            animation: "skrim-reaction-float 3.5s ease-out forwards",
          }}
        >
          <span>{burst.emoji}</span>
          {burst.count > 1 && <span className="text-base font-semibold text-white/90">×{burst.count}</span>}
        </div>
      ))}
    </div>
  );
}
