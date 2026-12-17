export type Theme = 'dark' | 'pink' | 'forest' | 'ocean' | 'fire' | 'midnight' | 'dark_space' | 'midnight_purple' | 'ocean_deep' | 'forest_night' | 'sunset_blaze' | 'rose_gold' | 'galaxy' | 'neon_city' | 'diwali' | 'monsoon' | 'holi' | 'minimal_white';

export type Mood = 'chill' | 'happy' | 'hype' | 'sad' | 'love' | 'savage' | 'excited' | 'sleepy' | null;

export interface BaseMessage {
  id: string;
  sender: 'me' | 'them';
  time: string;
  mood?: Mood;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'queued' | 'failed';
  reactions?: Record<string, string[]>;
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  uploadProgress?: number;
  /**
   * Real skrimchat-signaling userId of this message's sender — group
   * chat only (1:1 has no need, `sender: 'me'|'them'` already disambiguates
   * fully). Populated from the "live-chat-message"/"live-chat-attachment"
   * envelope's `data.userId` via groupChatMembership.ts's
   * resolveGroupSenderDisplay. Used both to key senderName/senderAvatar/
   * senderColor/senderIsAdmin below and, in MessageList.tsx, to keep
   * consecutive messages from two DIFFERENT real group members from being
   * visually merged just because both have `sender: 'them'`.
   */
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  senderIsAdmin?: boolean;
  senderColor?: string;
  pinned?: boolean;
  expiresAt?: number; // disappearing messages TTL timestamp
  createdAt?: number; // epoch ms — used by the Data Retention engine for Connect Messages expiry
  recalled?: boolean; // Phase 4a: sender deleted this message from all devices within the recall window
  recalledAt?: number; // epoch ms
  /** Group chats, my messages: account ids of members who have seen it (derived, not stored). */
  seenBy?: string[];
}

export interface LinkPreview {
  url: string;
  title: string;
  description?: string;
  image?: string;
  siteName?: string;
  favicon?: string;
}

export interface TextMessage extends BaseMessage {
  type: 'text';
  text: string;
  isPulsed?: boolean;
  linkPreview?: LinkPreview;
  editHistory?: { text: string; editedAt: number }[]; // Phase 4a: prior versions, oldest first, NOT including the current text
  editedAt?: number; // epoch ms of the most recent edit
  viewOnce?: boolean; // Phase 4b: recipient can view this once, then it's purged from their device
  viewOnceOpened?: boolean;
  /** Real group announcement (sent by an admin/owner — every receiver checks the sender's role). */
  announcement?: boolean;
  /** CON-I27: names written as "@Name" in this group message (coloured in the bubble). */
  mentionNames?: string[];
  /** CON-I27: this group message @mentioned you. */
  mentionsMe?: boolean;
}

/**
 * Phase 5: fields carried by an encrypted file/media attachment.
 * `cdnUrl` points at CIPHERTEXT ONLY (see fileEncryption.ts) — never
 * render it directly. `uri` (declared separately on each attachment type
 * below, pre-existing) is the LOCAL, already-decrypted object URL used
 * for actual rendering; it's absent until this device has fetched +
 * decrypted the ciphertext (or, for the sender's own message, until it's
 * re-derived after a reload, since blob: URLs don't survive one).
 * fileKeyB64/fileIvB64 never leave this device except wrapped inside the
 * E2E envelope sent once at share time (see ChatThreadScreen.tsx).
 */
export interface EncryptedAttachmentRef {
  cdnUrl?: string;
  fileKeyB64?: string;
  fileIvB64?: string;
  mimeType?: string;
}

export interface VoiceMessage extends BaseMessage, EncryptedAttachmentRef {
  type: 'voice';
  duration: number;
  waveform: number[];
  played?: boolean;
  uri?: string;
}

export interface ImageMessage extends BaseMessage {
  type: 'image';
  imageUrl: string;
  blurhash?: string;
}

/**
 * Real Giphy-backed GIF (skrimchat-signaling's GET /media/gif-search proxy
 * — see mediaApi.ts). `url`/`previewUrl` are real, public Giphy CDN image
 * URLs (never end-to-end encrypted — Giphy content is public by nature,
 * same posture as a shared web link).
 */
export interface GifMessage extends BaseMessage {
  type: 'gif';
  gif: {
    id: string;
    url: string;
    previewUrl: string;
  };
}

export interface StickerMessage extends BaseMessage {
  type: 'sticker';
  sticker: {
    id: string;
    emoji: string;
    label: string;
    bg: string;
  };
}

export interface GameChallengeMessage extends BaseMessage {
  type: 'challenge';
  game: string;
  gameLabel: string;
  gameEmoji: string;
  score?: number;
  challengeMessage: string;
  challengeStatus: 'pending' | 'accepted' | 'declined' | 'expired' | 'completed';
  expiresAt: number;
  /**
   * Real skrimchat-signaling game_challenges.id (see gameChallengesApi.ts)
   * — absent until POST /game-challenges confirms this challenge was
   * actually delivered server-side, or for a game with no server-side
   * equivalent (mapClientGameIdToServerGameType returns undefined). accept/
   * decline are keyed off this real id, never the message's own local id.
   */
  challengeId?: string;
  /** True once this challenge was genuinely delivered to the recipient (POST /game-challenges succeeded) — false/absent means it's local-only (no matching server game type, or the send failed) and the recipient never actually saw it. */
  delivered?: boolean;
}

export interface ChallengeResultMessage extends BaseMessage {
  type: 'challenge_result';
  game: string;
  gameLabel: string;
  gameEmoji: string;
  /** The real game_challenges id this result belongs to (results come from the server). */
  challengeId?: string;
  /** 'me' or 'them' from this person's side. */
  challengerId: string;
  challengerName: string;
  /** Absent for match games, where there is no point total. */
  challengerScore?: number;
  opponentId: string;
  opponentName: string;
  opponentScore?: number;
  /** 'me', 'them' or 'tie', from this person's side. */
  winnerId: string | 'tie';
  resultMessage: string;
}

export interface PhotoMessage extends BaseMessage {
  type: 'photo';
  photo: { id: string; color: string; emoji: string; caption?: string; filter?: string; uri?: string; } & EncryptedAttachmentRef;
  uploadProgress?: number;
  viewOnce?: boolean;
  viewOnceOpened?: boolean;
}

export interface VideoMessage extends BaseMessage {
  type: 'video';
  video: { id: string; duration: string; color: string; emoji: string; uri?: string; } & EncryptedAttachmentRef;
  uploadProgress?: number;
  viewOnce?: boolean;
  viewOnceOpened?: boolean;
}

export interface FileMessage extends BaseMessage {
  type: 'file';
  file: { name: string; size: string; fileType: string; uri?: string; } & EncryptedAttachmentRef;
  uploadProgress?: number;
}

export interface SongMessage extends BaseMessage {
  type: 'song';
  song: {
    title: string;
    movie: string;
    artist: string;
    duration: string;
    color: string;
    uri?: string;
    /** Uploaded-audio path only — encrypted+uploaded like photo/video/file, decrypted on receipt into `uri`. Absent for a Trending Songs share (no file, see previewUrl instead). */
    isUpload?: boolean;
    /** Trending Songs path only — a real, public preview clip URL from skrimchat-signaling's curated catalog (GET /media/trending-songs), or null if none is configured. No fake preview is ever fabricated. */
    previewUrl?: string | null;
  } & Partial<EncryptedAttachmentRef>;
}

export interface LocationMessage extends BaseMessage {
  type: 'location';
  /**
   * Real device GPS coordinates (navigator.geolocation) — `name`/`country`
   * are now optional legacy fields (no reverse-geocoding backend exists in
   * this app, so a real share never fabricates a place name for
   * coordinates that don't actually correspond to it; see
   * AttachmentPicker.tsx's location step). `lat`/`lon` are the real,
   * current values for a share made via that flow.
   */
  location: { name?: string; country?: string; lat?: number; lon?: number };
}

export interface SparkShareMessage extends BaseMessage {
  type: 'spark_share';
  sparkId: string;
  sparkThumbnail: string;
  sparkCaption: string;
  sparkUser: { user: string; handle: string; avatar: string };
  sparkMood?: string;
  isRepost?: boolean;
  customMessage?: string;
}

export interface PostShareMessage extends BaseMessage {
  type: 'post_share';
  postId: string;
  postThumbnail: string | null;
  postCaption: string;
  postUser: { user: string; handle: string; avatar: string };
}

export type Message = SystemMessage | TextMessage | VoiceMessage | ImageMessage | GifMessage | StickerMessage | GameChallengeMessage | ChallengeResultMessage | PhotoMessage | VideoMessage | FileMessage | SongMessage | LocationMessage | SparkShareMessage | PostShareMessage | ContactShareMessage | PollMessage;

/**
 * Group messages Part 2: a centred notice in the chat ("Priya added Ravi").
 * Never sent by a person; built locally from the server's membership
 * notices (GET /groups/:id/events + live "group-member-event").
 */
export interface SystemMessage extends BaseMessage {
  type: 'system';
  text: string;
  notice: 'created' | 'added' | 'removed' | 'left' | 'role' | 'owner' | 'renamed' | 'photo' | 'info' | 'call';
}

export interface ContactShareMessage extends BaseMessage {
  type: 'contact_share';
  contact: {
    /** Old messages only: new contact cards carry no account id (CON-B55). */
    userId?: string;
    displayName: string;
    handle: string;
    avatar?: string;
    mutualFriends?: number;
  };
}

export interface PollMessage extends BaseMessage {
  type: 'poll';
  poll: {
    question: string;
    options: { id: string; text: string; votes: string[] }[];
    multiSelect?: boolean;
    endsAt?: number;
    // Real signaling poll id (see skrimchat-signaling's pollStartMessageSchema)
    // — absent until the "poll-started" broadcast confirms this poll actually
    // started server-side; poll-vote/poll-end are keyed off this, not the
    // message's own local `id`.
    pollId?: string;
    ended?: boolean;
  };
}

export interface GroupSettings {
  slowModeCooldown?: number; // seconds, 0 = off
  disappearingTTL?: number;  // ms, 0 = off
}
