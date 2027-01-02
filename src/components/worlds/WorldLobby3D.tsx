/**
 * 3D round W1 — the World's lobby at the top of the World tab. Each place
 * does exactly what today's buttons do: the voice room opens the usual
 * pre-entry screen (start or join), the board shows the posts below, the
 * circle opens Members and the stone opens About. The same four choices are
 * real buttons under the view.
 *
 * 2.5D round 12: drawn flat with depth (SVG on a card that leans as you
 * drag) instead of 3D, so it shows on every phone and laptop. A floating
 * plaza in the World's colours with its name on a banner; the voice room is
 * a campfire, a round table or a stage to match its format, glowing with
 * little figures when live; the owner's look (plaza, garden, night) changes
 * the ground. No photos are drawn. (The file keeps its old name.)
 *
 * Sanatana Dharma round 1: a World with a built-in experience (only the
 * official Sanatana Dharma World today) gets a fifth place, the Yuga Yatra
 * temple gate, and a matching button under the view.
 */
import React, { useId, useState } from 'react';
import { useVoiceRoomStore } from '../../store/voiceRoomStore';
import { reducedMotion } from '../../lib/threeD';
import { DepthCard, DepthDefs, depthFilter, PickButtons } from '../depth';

type LobbyPlace = 'voice' | 'posts' | 'members' | 'about' | 'yatra' | 'kosha';
type LobbyTheme = 'plaza' | 'garden' | 'night';
const W = 400;
const H = 250;
/** The plaza's diamond (isometric), centre and half sizes. */
const PX = 200;
const PY = 140;
const HW = 170;
const HH = 78;
const SPOTS: Record<LobbyPlace, [number, number]> = { voice: [200, 104], posts: [96, 142], members: [304, 142], about: [200, 188], yatra: [296, 92], kosha: [104, 92] };
/** With the Yuga Yatra gate, the members circle steps down a little to make room. */
const MEMBERS_WITH_GATE: [number, number] = [312, 156];
/** With the library, the posts board steps down a little too. */
const POSTS_WITH_LIBRARY: [number, number] = [88, 156];
const GROUND: Record<LobbyTheme, [string, string, string]> = {
  plaza: ['#6b6a83', '#4b4a63', '#2e2d40'],
  garden: ['#3f8f4f', '#2f6e3c', '#1d4426'],
  night: ['#2a2b55', '#1c1d3d', '#0f1026'],
};

export function WorldLobby3D({ world, colors, joined, onVoice, onPosts, onMembers, onAbout, onYatra, onKosha }: {
  world: { id: string; name: string; members?: number; lobbyTheme?: string | null };
  colors: string[];
  joined: boolean;
  onVoice: () => void;
  onPosts: () => void;
  onMembers: () => void;
  onAbout: () => void;
  /** Sanatana Dharma round 1: opens the Yuga Yatra. The gate shows only when this is given. */
  onYatra?: () => void;
  /** Gyana Kosha: opens the library. Its building shows only when this is given. */
  onKosha?: () => void;
}) {
  const fid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [still] = useState(() => reducedMotion());
  const remote = useVoiceRoomStore((s) => s.remoteSession);
  const active = useVoiceRoomStore((s) => s.activeRoom);
  const live = (active?.worldId === world.id && !!active?.isLive) || (remote?.worldId === world.id && !!remote?.session);
  const inRoom = remote?.worldId === world.id ? remote.participantCount : 0;
  const roomFormat = ((remote?.worldId === world.id && remote.session?.roomFormat) || 'campfire') as 'campfire' | 'roundtable' | 'stage';
  const theme: LobbyTheme = world.lobbyTheme === 'garden' || world.lobbyTheme === 'night' ? world.lobbyTheme : 'plaza';
  const c0 = colors[0] || '#7B2FF7';
  const c1 = colors[1] || colors[0] || '#B026FF';
  const g = GROUND[theme];
  const figures = Math.max(0, Math.min(8, Math.floor(Number.isFinite(inRoom) ? inRoom : 0)));

  const pick = (p: LobbyPlace) => {
    if (p === 'voice') { if (joined) onVoice(); else onAbout(); }
    else if (p === 'posts') onPosts();
    else if (p === 'members') onMembers();
    else if (p === 'yatra') onYatra?.();
    else if (p === 'kosha') onKosha?.();
    else onAbout();
  };
  const spot = (p: LobbyPlace): [number, number] => (p === 'members' && onYatra ? MEMBERS_WITH_GATE : p === 'posts' && onKosha ? POSTS_WITH_LIBRARY : SPOTS[p]);
  const place = (p: LobbyPlace, label: string, body: React.ReactNode) => {
    const [x, y] = spot(p);
    return (
      <g
        role="button"
        tabIndex={0}
        aria-label={label}
        onClick={() => pick(p)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p); } }}
        style={{ cursor: 'pointer' }}
      >
        <ellipse cx={x} cy={y + 14} rx={28} ry={8} fill="#000" fillOpacity={0.35} />
        {body}
        <text x={x} y={y + 32} textAnchor="middle" fontSize={11} fontWeight={700} fill="#fff" filter={depthFilter(fid, 'shadow')}>{label}</text>
        <rect x={x - 40} y={y - 40} width={80} height={80} fill="transparent" />
      </g>
    );
  };
  const diamond = (dy: number) => `M${PX} ${PY - HH + dy} L${PX + HW} ${PY + dy} L${PX} ${PY + HH + dy} L${PX - HW} ${PY + dy} Z`;
  const [vx, vy] = SPOTS.voice;

  return (
    <div className="mb-4 flex flex-col gap-2">
      <DepthCard maxDeg={7} radius={24} askButton={false} ariaLabel={`${world.name} lobby`}>
        <div className="rounded-3xl overflow-hidden border border-white/10" style={{ background: theme === 'night' ? '#03020c' : `radial-gradient(ellipse at 50% 30%, ${c0}33, #0b0a1c 70%)` }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none" role="group" aria-label={`${world.name} lobby. Voice room${live ? `, live with ${inRoom} ${inRoom === 1 ? 'person' : 'people'}` : ''}, posts board, members circle with ${(world.members ?? 0).toLocaleString()} members, and About stone${onYatra ? ', the Yuga Yatra temple gate' : ''}${onKosha ? ', and the Gyana Kosha library' : ''}.`}>
            <DepthDefs id={fid} />
            {theme === 'night' && Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 97) % W} cy={(i * 53) % 80 + 6} r={i % 3 ? 0.9 : 1.5} fill="#fff" fillOpacity={0.7} />)}
            {/* Floating plaza: shadow, side, top */}
            <ellipse cx={PX} cy={PY + HH + 18} rx={HW * 0.8} ry={14} fill="#000" fillOpacity={0.45} />
            <path d={`M${PX - HW} ${PY} L${PX} ${PY + HH} L${PX + HW} ${PY} L${PX + HW} ${PY + 14} L${PX} ${PY + HH + 14} L${PX - HW} ${PY + 14} Z`} fill={g[2]} />
            <path d={diamond(0)} fill={g[0]} filter={depthFilter(fid, 'bevel')} />
            <path d={diamond(0)} fill="none" stroke={c1} strokeOpacity={0.6} strokeWidth={1.5} />
            {theme === 'plaza' && [0.33, 0.66].map((t) => (
              <g key={t} stroke="#fff" strokeOpacity={0.08}>
                <line x1={PX - HW + HW * t} y1={PY - HH * t} x2={PX + HW * t} y2={PY + HH - HH * t} />
                <line x1={PX + HW - HW * t} y1={PY - HH * t} x2={PX - HW * t} y2={PY + HH - HH * t} />
              </g>
            ))}
            {theme === 'garden' && [[120, 118], [280, 118], [150, 168], [250, 168], [200, 76]].map(([x, y], i) => (
              <g key={i}><ellipse cx={x} cy={y + 6} rx={8} ry={3} fill="#000" fillOpacity={0.3} /><circle cx={x} cy={y} r={7} fill="#2e8b3e" /><circle cx={x - 2} cy={y - 2} r={3} fill="#5fd06f" fillOpacity={0.6} /></g>
            ))}
            {theme === 'night' && [[60, 140], [340, 140], [200, 70]].map(([x, y], i) => (
              <g key={i}><line x1={x} y1={y} x2={x} y2={y - 22} stroke="#94a3b8" strokeWidth={1.5} /><circle cx={x} cy={y - 24} r={4} fill="#ffd98a" filter={depthFilter(fid, 'glow')} /></g>
            ))}
            {/* Banner with the World's name */}
            <g filter={depthFilter(fid, 'shadow')}>
              <line x1={PX} y1={PY - HH} x2={PX} y2={20} stroke="#cbd5e1" strokeWidth={2} />
              <path d={`M${PX} 20 L${PX + 120} 20 L${PX + 110} 33 L${PX + 120} 46 L${PX} 46 Z`} fill={c0} />
              <text x={PX + 8} y={37} fontSize={12} fontWeight={800} fill="#fff">{world.name.length > 16 ? `${world.name.slice(0, 15)}…` : world.name}</text>
            </g>
            {/* Voice room, shaped by its format */}
            {place('voice', live ? `Voice room · live` : joined ? 'Voice room' : 'Voice room (members)', (
              <g>
                {live && <circle cx={vx} cy={vy} r={34} fill={c1} fillOpacity={0.25} filter={depthFilter(fid, 'glow')} style={!still ? { animation: `${fid}pulse 2.4s ease-in-out infinite`, transformOrigin: `${vx}px ${vy}px` } : undefined} />}
                {roomFormat === 'campfire' && (
                  <g>
                    <ellipse cx={vx} cy={vy + 6} rx={18} ry={6} fill="#5b3a1e" />
                    <path d={`M${vx - 9} ${vy + 4} Q${vx} ${vy - 26} ${vx + 9} ${vy + 4} Z`} fill="#f97316" filter={depthFilter(fid, 'glow')} />
                    <path d={`M${vx - 5} ${vy + 4} Q${vx} ${vy - 14} ${vx + 5} ${vy + 4} Z`} fill="#fde047" />
                  </g>
                )}
                {roomFormat === 'roundtable' && (
                  <g filter={depthFilter(fid, 'shadow')}>
                    <ellipse cx={vx} cy={vy + 4} rx={24} ry={9} fill="#4a2f1c" />
                    <ellipse cx={vx} cy={vy} rx={24} ry={9} fill="#8b5e3c" />
                  </g>
                )}
                {roomFormat === 'stage' && (
                  <g filter={depthFilter(fid, 'shadow')}>
                    <path d={`M${vx - 28} ${vy + 2} L${vx + 28} ${vy + 2} L${vx + 28} ${vy + 10} L${vx - 28} ${vy + 10} Z`} fill="#1f1a2e" />
                    <ellipse cx={vx} cy={vy + 2} rx={28} ry={7} fill="#3a3156" />
                    <path d={`M${vx - 10} ${vy - 30} L${vx - 2} ${vy} L${vx - 22} ${vy} Z`} fill={c1} fillOpacity={0.35} />
                    <path d={`M${vx + 10} ${vy - 30} L${vx + 22} ${vy} L${vx + 2} ${vy} Z`} fill={c1} fillOpacity={0.35} />
                  </g>
                )}
                {live && Array.from({ length: figures }, (_, i) => {
                  const a = (i / Math.max(1, figures)) * Math.PI * 2;
                  const fx = vx + Math.cos(a) * 30;
                  const fy = vy + Math.sin(a) * 11;
                  return <g key={i}><circle cx={fx} cy={fy - 8} r={3.4} fill="#fff" /><rect x={fx - 3} y={fy - 5} width={6} height={8} rx={3} fill={c0} /></g>;
                })}
              </g>
            ))}
            {/* Posts board */}
            {place('posts', 'Posts', (
              <g filter={depthFilter(fid, 'shadow')}>
                <line x1={spot('posts')[0] - 14} y1={spot('posts')[1] + 12} x2={spot('posts')[0] - 14} y2={spot('posts')[1] - 8} stroke="#7c5a3c" strokeWidth={3} />
                <line x1={spot('posts')[0] + 14} y1={spot('posts')[1] + 12} x2={spot('posts')[0] + 14} y2={spot('posts')[1] - 8} stroke="#7c5a3c" strokeWidth={3} />
                <rect x={spot('posts')[0] - 22} y={spot('posts')[1] - 26} width={44} height={26} rx={3} fill="#f8fafc" />
                {[0, 1, 2].map((r) => <rect key={r} x={spot('posts')[0] - 17} y={spot('posts')[1] - 21 + r * 7} width={r === 2 ? 20 : 34} height={3} rx={1.5} fill={c0} fillOpacity={0.7} />)}
              </g>
            ))}
            {/* Members circle */}
            {place('members', `Members · ${(world.members ?? 0).toLocaleString()}`, (
              <g>
                {Array.from({ length: 8 }, (_, i) => {
                  const a = (i / 8) * Math.PI * 2;
                  return <circle key={i} cx={spot('members')[0] + Math.cos(a) * 18} cy={spot('members')[1] - 4 + Math.sin(a) * 7} r={4.5} fill={i % 2 ? c0 : c1} filter={depthFilter(fid, 'shadow')} />;
                })}
              </g>
            ))}
            {/* Yuga Yatra temple gate (Sanatana Dharma round 1) */}
            {onYatra && (() => {
              const [gx, gy] = SPOTS.yatra;
              return place('yatra', 'Yuga Yatra', (
                <g filter={depthFilter(fid, 'shadow')}>
                  <circle cx={gx} cy={gy - 6} r={26} fill="#FFB800" fillOpacity={0.18} filter={depthFilter(fid, 'glow')} />
                  <rect x={gx - 20} y={gy - 8} width={40} height={20} rx={2} fill="#b45309" />
                  <path d={`M${gx - 17} ${gy - 8} L${gx - 13} ${gy - 18} L${gx + 13} ${gy - 18} L${gx + 17} ${gy - 8} Z`} fill="#d97706" />
                  <path d={`M${gx - 12} ${gy - 18} L${gx - 9} ${gy - 27} L${gx + 9} ${gy - 27} L${gx + 12} ${gy - 18} Z`} fill="#f59e0b" />
                  <path d={`M${gx - 8} ${gy - 27} L${gx - 5} ${gy - 34} L${gx + 5} ${gy - 34} L${gx + 8} ${gy - 27} Z`} fill="#fbbf24" />
                  <circle cx={gx} cy={gy - 37} r={3} fill="#fde68a" />
                  <path d={`M${gx - 7} ${gy + 12} L${gx - 7} ${gy} Q${gx} ${gy - 9} ${gx + 7} ${gy} L${gx + 7} ${gy + 12} Z`} fill="#fde68a" filter={depthFilter(fid, 'glow')} />
                </g>
              ));
            })()}
            {/* Gyana Kosha library: a small pillared hall with a palm-leaf book */}
            {onKosha && (() => {
              const [lx, ly] = SPOTS.kosha;
              return place('kosha', 'Gyana Kosha', (
                <g filter={depthFilter(fid, 'shadow')}>
                  <circle cx={lx} cy={ly - 6} r={26} fill="#fde68a" fillOpacity={0.14} filter={depthFilter(fid, 'glow')} />
                  <rect x={lx - 22} y={ly + 6} width={44} height={6} rx={1} fill="#a16207" />
                  {[-16, -6, 4, 14].map((dx) => <rect key={dx} x={lx + dx} y={ly - 14} width={4} height={20} fill="#fef3c7" />)}
                  <path d={`M${lx - 24} ${ly - 14} L${lx} ${ly - 30} L${lx + 24} ${ly - 14} Z`} fill="#ca8a04" />
                  <rect x={lx - 9} y={ly - 24} width={18} height={5} rx={1} fill="#fef3c7" />
                  <line x1={lx - 7} y1={ly - 21.5} x2={lx + 7} y2={ly - 21.5} stroke="#a16207" strokeWidth={0.8} />
                </g>
              ));
            })()}
            {/* About stone */}
            {place('about', 'About', (
              <g filter={depthFilter(fid, 'shadow')}>
                <path d={`M${SPOTS.about[0] - 16} ${SPOTS.about[1] + 6} Q${SPOTS.about[0] - 18} ${SPOTS.about[1] - 18} ${SPOTS.about[0]} ${SPOTS.about[1] - 20} Q${SPOTS.about[0] + 18} ${SPOTS.about[1] - 18} ${SPOTS.about[0] + 16} ${SPOTS.about[1] + 6} Z`} fill="#94a3b8" />
                <text x={SPOTS.about[0]} y={SPOTS.about[1] - 2} textAnchor="middle" fontSize={14} fontWeight={800} fill="#1e293b">i</text>
              </g>
            ))}
            {!still && <style>{`@keyframes ${fid}pulse{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.12)}}`}</style>}
          </svg>
        </div>
      </DepthCard>
      <PickButtons
        label="Places in the lobby"
        items={[
          { id: 'voice', label: live ? `Join voice room (${inRoom})` : joined ? 'Voice room' : 'Voice room (join the World first)' },
          { id: 'posts', label: 'Posts' },
          { id: 'members', label: 'Members' },
          { id: 'about', label: 'About' },
          ...(onYatra ? [{ id: 'yatra', label: 'Yuga Yatra' }] : []),
          ...(onKosha ? [{ id: 'kosha', label: 'Gyana Kosha (library)' }] : []),
        ]}
        onPick={(id) => pick(id as LobbyPlace)}
      />
    </div>
  );
}

export default WorldLobby3D;
