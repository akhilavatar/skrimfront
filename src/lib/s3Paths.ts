import { useAuthStore } from '../store/authStore';

export type S3Category =
  | 'pulse-media'
  | 'spark-media'
  | 'vibe-media'
  | 'books-media'
  | 'chat-media'
  | 'voice-notes'
  | 'world-media'
  | 'profile-pictures'
  | 'portfolio-media'
  | 'love-media'
  | 'vyapora-media';

/**
 * Constructs S3 upload paths conforming to the secure Cognito sub nesting convention:
 * {category}/{userId}/{entityId}/{fileName}
 * or {category}/{userId}/{fileName} for non-entity categories.
 * 
 * Always resolves to the real, authenticated Cognito userId (sub) from the session.
 */
export function getS3UploadPath(
  category: S3Category,
  entityId?: string,
  fileName?: string
): string {
  const user = useAuthStore.getState().user;
  // The account's real id (Cognito sub) — must match the server's JWT user id,
  // which the upload route checks against the path's {userId} segment.
  const userId = (user as any)?.id || (user as any)?.sub || (user as any)?.userId;

  if (!userId) {
    throw new Error(`Cannot construct S3 path: No authenticated Cognito session found for S3 category ${category}.`);
  }

  // Fallback for missing fileName
  const cleanFileName = fileName
    ? fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    : `file_${Date.now()}`;
  
  const cleanEntityId = entityId
    ? entityId.replace(/[^a-zA-Z0-9._-]/g, '_')
    : '';

  // Love mode: strangers see these before a match, so the folder is the
  // anonymous Love profile id (passed as entityId) — never the account id.
  if (category === 'love-media') {
    if (!cleanEntityId) throw new Error('Love mode uploads need your Love profile id.');
    return `love-media/${cleanEntityId}/${cleanFileName}`;
  }

  // Non-entity categories are nested directly under the userId:
  // e.g., voice-notes/{userId}/{fileName} or profile-pictures/{userId}/{fileName}
  if (category === 'voice-notes' || category === 'profile-pictures') {
    return `${category}/${userId}/${cleanFileName}`;
  }

  // Entity categories include the sub-entity ID:
  // e.g., pulse-media/{userId}/{postId}/{fileName}
  if (!cleanEntityId) {
    return `${category}/${userId}/${cleanFileName}`;
  }

  return `${category}/${userId}/${cleanEntityId}/${cleanFileName}`;
}
