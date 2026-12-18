/**
 * Orbit → Love mode (Compatibility vs Vibe Check). Talks to the SkrimChat
 * server's /love/* routes. The server enforces every safety rule (18+,
 * opt-in, anonymous until a match, blocks, safety modes, photo checks) —
 * this file only carries data.
 */
import { serverCall } from './identityExtrasApi';
import { uploadToS3 } from './services/s3Upload';

export type LoveGender = 'man' | 'woman' | 'nonbinary';
export type LoveDistance = 'nearby' | 'city' | 'india';
export type DiscoveryMode = 'compatibility' | 'vibe' | 'both';
export type SafetyMode = 'off' | 'women_only' | 'verified_only' | 'liked_only';

export interface LoveCatalog {
  questions: { id: string; dimension: string; text: string; sensitive: boolean; options: { id: string; label: string }[] }[];
  weights: Record<string, number>;
  vibePicks: { id: string; a: string; b: string }[];
  prompts: { id: string; text: string }[];
  intents: { id: string; label: string }[];
  experiment: {
    mind: { id: string; text: string; options: { id: string; label: string }[] }[];
    spark: { id: string; text: string }[];
    game: { id: string; a: string; b: string }[];
  };
  limits: { maxPhotos: number; maxPrompts: number; likesPerDay: number; minSharedAnswers: number; minSharedPicks: number };
  photoChecks: 'rekognition' | 'off';
}

export interface LovePhoto { id: string; url: string; status: 'pending' | 'approved' | 'rejected'; reason?: string }

export interface MyLoveProfile {
  publicId: string;
  enabled: boolean;
  paused: boolean;
  consentedAt: string | null;
  firstName: string;
  gender: LoveGender | null;
  interestedIn: LoveGender[];
  intent: string | null;
  bio: string;
  interests: string[];
  prompts: { promptId: string; answer: string }[];
  photos: LovePhoto[];
  video: { url: string; status: string; reason?: string } | null;
  vibePicks: Record<string, 'a' | 'b'>;
  ageMin: number;
  ageMax: number;
  distance: LoveDistance;
  discoveryMode: DiscoveryMode;
  safetyMode: SafetyMode;
  answers: { questionId: string; answer: string; importance: number }[];
  missing: string[];
  city: string;
  verified: boolean;
  hasOrbitPresence: boolean;
}

export interface Eligibility { hasDateOfBirth: boolean; age: number | null; eligible: boolean }

export interface LoveCard {
  publicId: string;
  firstName: string;
  age: number | null;
  gender: LoveGender | null;
  intent: string | null;
  bio: string;
  interests: string[];
  prompts: { promptId: string; question: string; answer: string }[];
  photos: { id: string; url: string }[];
  video: { url: string } | null;
  city: string;
  closeness: 'nearby' | 'city' | 'india';
  verified: boolean;
  compatibility: { score: number | null; reasons: string[]; differences: string[]; sharedCount: number };
  vibe: { score: number | null; reasons: string[] };
  matrix: { key: string; label: string; description: string };
  soulSync: { summary: string; strengths: string[]; differences: string[]; unknowns: string[] };
}

export interface LikeView { card: LoveCard; kind: string; targetRef: string | null; comment: string | null; likedAt: string }

export interface ExperimentView {
  id: string;
  matchId: string;
  status: 'invited' | 'active' | 'revealed' | 'done' | 'declined' | 'ended';
  invitedByMe: boolean;
  steps: Record<'mind' | 'spark' | 'game', { me: boolean; them: boolean }>;
  myChoice: 'continue' | 'stop' | null;
  reveal: null | {
    mind: { question: string; mine: string; theirs: string; same: boolean }[];
    mindAlignment: number;
    spark: { question: string; mine: string; theirs: string }[];
    game: { myCorrectGuesses: number; theirCorrectGuesses: number; total: number };
  };
  outcome: 'both_continue' | 'ended' | null;
}

export interface MatchView {
  matchId: string;
  matchedAt: string;
  conversationId: string;
  card: LoveCard;
  person: { userId: string; username: string | null; displayName: string | null; avatarUrl: string | null };
  experiment: { id: string; status: string; invitedByMe: boolean } | null;
  /** Round 9 (ORB-I10): the account shows only once both people choose to show it. */
  reveal?: { me: boolean; them: boolean };
}

export type ProfilePatch = Partial<Pick<MyLoveProfile, 'firstName' | 'gender' | 'interestedIn' | 'intent' | 'bio' | 'interests' | 'prompts' | 'ageMin' | 'ageMax' | 'distance' | 'discoveryMode' | 'safetyMode' | 'paused'>>;

let catalogCache: LoveCatalog | null = null;
export async function getLoveCatalog(): Promise<LoveCatalog> {
  if (!catalogCache) catalogCache = await serverCall<LoveCatalog>('GET', '/love/catalog');
  return catalogCache;
}

export const getLoveMe = () => serverCall<{ eligibility: Eligibility; profile: MyLoveProfile | null }>('GET', '/love/me');
export const enableLove = async () => (await serverCall<{ profile: MyLoveProfile }>('POST', '/love/enable', { consent: true })).profile;
export const updateLoveProfile = async (patch: ProfilePatch) => (await serverCall<{ profile: MyLoveProfile }>('PUT', '/love/me', patch)).profile;
export const deleteLoveData = async () => { await serverCall('DELETE', '/love/me'); };

/** Uploads to your anonymous love-media/{publicId} folder, then the server checks the photo before anyone can see it. */
export async function addLovePhoto(publicId: string, file: File) {
  const { url } = await uploadToS3(file, 'love-media', publicId, `photo-${Date.now()}-${file.name}`);
  return serverCall<{ photo: LovePhoto; profile: MyLoveProfile }>('POST', '/love/photos', { url });
}
export const removeLovePhoto = async (id: string) => (await serverCall<{ profile: MyLoveProfile }>('DELETE', `/love/photos/${encodeURIComponent(id)}`)).profile;

/** Grabs 3 still frames from a short video so the server can check them like photos. */
async function grabFrames(file: File): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    await new Promise<void>((ok, bad) => { video.onloadedmetadata = () => ok(); video.onerror = () => bad(new Error("Couldn't read this video.")); });
    if (video.duration > 31) throw new Error('Keep your video to 30 seconds or less.');
    const canvas = document.createElement('canvas');
    const out: Blob[] = [];
    for (const t of [0.1, 0.5, 0.9]) {
      video.currentTime = Math.max(0, video.duration * t);
      await new Promise<void>((ok) => { video.onseeked = () => ok(); });
      canvas.width = Math.min(720, video.videoWidth || 720);
      canvas.height = Math.round(canvas.width * ((video.videoHeight || 1280) / (video.videoWidth || 720)));
      canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
      out.push(await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg', 0.8)));
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function setLoveVideo(publicId: string, file: File) {
  if (file.size > 50 * 1024 * 1024) throw new Error('Video is too big (max 50 MB).');
  const frames = await grabFrames(file);
  const stamp = Date.now();
  const { url } = await uploadToS3(file, 'love-media', publicId, `video-${stamp}-${file.name}`);
  const frameUrls: string[] = [];
  for (let i = 0; i < frames.length; i++) frameUrls.push((await uploadToS3(frames[i], 'love-media', publicId, `video-${stamp}-frame${i}.jpg`)).url);
  return serverCall<{ profile: MyLoveProfile }>('POST', '/love/video', { url, frames: frameUrls });
}
export const removeLoveVideo = async () => (await serverCall<{ profile: MyLoveProfile }>('DELETE', '/love/video')).profile;

export const saveLoveAnswers = async (answers: { questionId: string; answer: string | null; importance?: number }[]) =>
  (await serverCall<{ profile: MyLoveProfile }>('PUT', '/love/answers', { answers })).profile;
export const saveVibePicks = async (picks: Record<string, 'a' | 'b' | null>) =>
  (await serverCall<{ profile: MyLoveProfile }>('PUT', '/love/vibe-picks', { picks })).profile;

export const discoverLove = (mode?: DiscoveryMode) =>
  serverCall<{ cards: LoveCard[]; missing: string[]; mode?: DiscoveryMode }>('GET', `/love/discover${mode ? `?mode=${mode}` : ''}`);
export const likeLove = (publicId: string, opts: { targetKind?: 'profile' | 'photo' | 'prompt' | 'video'; targetRef?: string | null; comment?: string | null } = {}) =>
  serverCall<{ matched: boolean; matchId?: string; conversationId?: string; already?: boolean }>('POST', '/love/likes', { publicId, ...opts });
export const passLove = (publicId: string) => serverCall('POST', '/love/passes', { publicId });
export const listLoveLikes = () => serverCall<{ incoming: LikeView[]; outgoing: LikeView[] }>('GET', '/love/likes');
export const listLoveMatches = async () => (await serverCall<{ matches: MatchView[] }>('GET', '/love/matches')).matches;
export const revealLoveMatch = async (matchId: string) => (await serverCall<{ match: MatchView | null }>('POST', `/love/matches/${matchId}/reveal`)).match;
export const unmatchLove = (matchId: string) => serverCall('DELETE', `/love/matches/${matchId}`);
export const reportLove = (publicId: string, reason: string, details: string, block: boolean) => serverCall('POST', '/love/report', { publicId, reason, details: details || null, block });
export const blockLove = (publicId: string) => serverCall('POST', '/love/block', { publicId });

export const inviteExperiment = async (matchId: string) => (await serverCall<{ experiment: ExperimentView }>('POST', `/love/matches/${matchId}/experiment`)).experiment;
export const getExperiment = async (id: string) => (await serverCall<{ experiment: ExperimentView }>('GET', `/love/experiments/${id}`)).experiment;
export const respondExperiment = async (id: string, accept: boolean) => (await serverCall<{ experiment: ExperimentView }>('POST', `/love/experiments/${id}/respond`, { accept })).experiment;
export const submitExperimentStep = async (id: string, step: 'mind' | 'spark' | 'game', data: unknown) =>
  (await serverCall<{ experiment: ExperimentView }>('POST', `/love/experiments/${id}/${step}`, data)).experiment;
export const chooseExperiment = async (id: string, choice: 'continue' | 'stop') =>
  (await serverCall<{ experiment: ExperimentView }>('POST', `/love/experiments/${id}/choice`, { choice })).experiment;
