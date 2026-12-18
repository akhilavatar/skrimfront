import React from 'react';
import { useDataSaver } from '../store/dataModeStore';

/** Total real reactions on a Vibe (all reaction types). */
export function vibeReactionTotal(v: any): number {
  return Object.values(v?.reactions || {}).reduce<number>((sum, n) => sum + (Number(n) || 0), 0);
}

/** "Posted 5m ago" style label from a Vibe's real createdAt. */
export function postedAgo(createdAt: number | undefined): string {
  if (!createdAt) return '';
  const mins = Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/**
 * The Vibe's own picture: its video, its image/thumbnail, or (text Vibes)
 * its caption on its colour. Never the creator's profile photo.
 */
export function VibeCover({ vibe, className = '', autoPlay = false, dim = false }: { vibe: any; className?: string; autoPlay?: boolean; dim?: boolean }) {
  const cls = `w-full h-full object-cover ${dim ? 'opacity-60' : ''} ${className}`;
  const dataSaver = useDataSaver();
  if (vibe?.videoSrc) {
    // Improvements round 2 (SET-I01): where a cover would play by itself but
    // Data Saver holds it, show its still picture with a play sign and say why.
    const held = autoPlay && dataSaver;
    return (
      <>
      <video
        src={vibe.videoSrc}
        poster={vibe.thumbnail || undefined}
        className={`${cls} pointer-events-none`}
        muted
        loop
        playsInline
        autoPlay={autoPlay && !dataSaver}
        preload={dataSaver ? 'none' : 'metadata'}
      />
      {held && (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none" data-testid="vibe-cover-data-saver">
          <span className="w-12 h-12 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white text-lg" aria-hidden="true">▶</span>
          <span className="px-2.5 py-0.5 rounded-full bg-black/70 text-white text-[11px] font-semibold">🌱 Data Saver on</span>
        </span>
      )}
      </>
    );
  }
  if (vibe?.thumbnail) return <img src={vibe.thumbnail} alt="" className={cls} />;
  return (
    <div
      className={`w-full h-full flex items-center justify-center p-3 text-center ${className}`}
      style={{ background: vibe?.bgColor || 'linear-gradient(135deg, rgba(176,38,255,0.35), rgba(0,0,0,0.9))' }}
    >
      <span className="text-white text-xs font-semibold line-clamp-4">{vibe?.caption || ''}</span>
    </div>
  );
}
