/**
 * src/lib/worldVoice/worldVoiceRoomId.ts
 *
 * Mirrors skrimchat-signaling's `worldVoiceRoomId`/`parseWorldVoiceRoomId`
 * (src/types/room.types.ts) field-for-field — a world has exactly ONE
 * deterministic voice-room roomId, reused by every session that world's
 * voice room ever has (the server auto-provisions/tears down `room_members`
 * rows for it, never the roomId itself). Kept as a tiny standalone module
 * (not derived from chatRoomId.ts/callEngine.ts's per-pair room derivation)
 * since a world-voice roomId has nothing to do with a user pair — it's 1:1
 * with the world.
 */

const WORLD_VOICE_ROOM_ID_PREFIX = "world-voice:";

export function worldVoiceRoomId(worldId: string): string {
  return `${WORLD_VOICE_ROOM_ID_PREFIX}${worldId}`;
}

export function parseWorldVoiceRoomId(roomId: string): string | null {
  if (!roomId.startsWith(WORLD_VOICE_ROOM_ID_PREFIX)) return null;
  const worldId = roomId.slice(WORLD_VOICE_ROOM_ID_PREFIX.length);
  return worldId.length > 0 ? worldId : null;
}
