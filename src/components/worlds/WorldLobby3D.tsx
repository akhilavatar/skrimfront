/**
 * 3D round W1 — the World's 3D lobby at the top of the World tab. Each
 * place does exactly what today's buttons do: the voice room opens the usual
 * pre-entry screen (start or join), the board shows the posts below, the
 * circle opens Members and the stone opens About. The same four choices are
 * real buttons under the view. Nothing extra on phones without 3D.
 */
import React, { useMemo, useState } from 'react';
import { Scene3D, can3D } from '../three';
import { WORLDS_3D_KEY } from '../../lib/threeD';
import { useVoiceRoomStore } from '../../store/voiceRoomStore';
import type { LobbyData, LobbyPlace, LobbyTheme } from '../../lib/three/lobby';

const loadLobby = () => import('../../lib/three/lobby');

export function WorldLobby3D({ world, colors, joined, onVoice, onPosts, onMembers, onAbout }: {
  world: { id: string; name: string; members?: number; lobbyTheme?: string | null };
  colors: string[];
  joined: boolean;
  onVoice: () => void;
  onPosts: () => void;
  onMembers: () => void;
  onAbout: () => void;
}) {
  const [able] = useState(can3D);
  const remote = useVoiceRoomStore((s) => s.remoteSession);
  const active = useVoiceRoomStore((s) => s.activeRoom);
  const live = (active?.worldId === world.id && !!active?.isLive) || (remote?.worldId === world.id && !!remote?.session);
  const inRoom = remote?.worldId === world.id ? remote.participantCount : 0;
  const roomFormat = (remote?.worldId === world.id && remote.session?.roomFormat) || 'campfire';
  const theme: LobbyTheme = world.lobbyTheme === 'garden' || world.lobbyTheme === 'night' ? world.lobbyTheme : 'plaza';

  const words = { voice: live ? 'Voice room · live' : joined ? 'Voice room' : 'Voice room (members)', posts: 'Posts', members: 'Members', about: 'About' };
  const data = useMemo<LobbyData>(() => ({
    name: world.name,
    colors: [colors[0] || '#7B2FF7', colors[1] || colors[0] || '#B026FF'],
    roomFormat: roomFormat as LobbyData['roomFormat'],
    live,
    inRoom,
    members: world.members ?? 0,
    canVoice: joined,
    theme,
    words,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [world.name, colors[0], colors[1], roomFormat, live, inRoom, world.members, joined, theme]);

  const pick = (id: string) => {
    const p = id as LobbyPlace;
    if (p === 'voice') { if (joined) onVoice(); else onAbout(); }
    else if (p === 'posts') onPosts();
    else if (p === 'members') onMembers();
    else if (p === 'about') onAbout();
  };

  if (!able) return null;
  return (
    <div className="mb-4">
      <Scene3D<LobbyData>
        load={loadLobby}
        data={data}
        onPick={pick}
        prefKey={WORLDS_3D_KEY}
        height={250}
        bg={theme === 'night' ? '#03020c' : '#0b0a1c'}
        label={`${world.name} lobby. Voice room${live ? `, live with ${inRoom} ${inRoom === 1 ? 'person' : 'people'}` : ''}, posts board, members circle with ${(world.members ?? 0).toLocaleString()} members, and About stone.`}
        items={[
          { id: 'voice', label: live ? `Join voice room (${inRoom})` : joined ? 'Voice room' : 'Voice room (join the World first)' },
          { id: 'posts', label: 'Posts' },
          { id: 'members', label: 'Members' },
          { id: 'about', label: 'About' },
        ]}
        itemsLabel="Places in the lobby"
        fallback={null}
      />
    </div>
  );
}

export default WorldLobby3D;
