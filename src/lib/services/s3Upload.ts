import { getConfig } from '../runtimeConfig';
import { getS3UploadPath, S3Category } from '../s3Paths';
import { getSignalingHttpUrl } from '../getSignalingUrl';
import { useAuthStore } from '../../store/authStore';

export interface S3UploadResult {
  url: string;       // CloudFront CDN URL of the uploaded asset
  s3Key: string;     // Constructed S3 Key/Path
}

export class S3UploadError extends Error {
  code: 'network' | 'not_configured' | 'rate_limited' | 'invalid' | 'unknown';
  constructor(message: string, code: S3UploadError['code']) {
    super(message);
    this.code = code;
  }
}

/**
 * Robust, production-ready utility to upload a File or Blob directly to S3 via presigned PUT.
 * 1. Resolves S3 path/key based on category & sub-entities using getS3UploadPath
 * 2. Requests a presigned PUT URL from skrimchat-signaling's real
 *    `POST /media/presigned-url` (src/mediaRegistry.ts) — NOT via `apiClient`
 *    (that hits `config.apiBaseUrl`, an unrelated third backend, with the
 *    Cognito ID token; this route lives in skrimchat-signaling and is
 *    gated by `requireJwtAuth`, which checks the ACCESS token's `client_id`
 *    claim with no fallback to the ID token's `aud` — same recurring
 *    transport bug already fixed elsewhere in this app, e.g.
 *    savedItemsApi.ts/userProfileApi.ts/worldsApi.ts. Confirmed by reading
 *    src/mediaRegistry.ts/src/validators/mediaSchemas.ts directly: the
 *    request/response body shapes below (`{path, contentType}` /
 *    `{success, uploadUrl, publicUrl, key}`) already matched exactly —
 *    only the transport (base URL + token type) was wrong.
 * 3. PUTs raw binary file data directly to the S3 bucket using the presigned URL
 * 4. Resolves to the correct, non-hardcoded CloudFront CDN URL from runtimeConfig
 *    (the server's own `publicUrl` is additive/ignored here, per that
 *    route's own doc comment — this app builds its own CDN URL from a
 *    separate client-side config source, matching the server's documented
 *    expectation of what this client does).
 */
/** CON-B63: "h" + the first 32 hex of sha256(account id); the server checks the same. */
export async function mediaOwnerSegment(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId));
  const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `h${hex.slice(0, 32)}`;
}

/**
 * Round 11 (COI-I10): PUT with real progress. fetch() can't report upload
 * progress, so this one request uses XMLHttpRequest. Resolves to the status code.
 */
export function putWithProgress(url: string, file: File | Blob, contentType: string, onProgress: (loaded: number, total: number) => void): Promise<number> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded, e.total); };
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => reject(new Error('network'));
    xhr.onabort = () => reject(new Error('aborted'));
    xhr.send(file);
  });
}

export async function uploadToS3(
  file: File | Blob,
  category: S3Category,
  entityId?: string,
  fileName?: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<S3UploadResult> {
  const config = await getConfig();

  // 1. Get S3 path using getS3UploadPath
  let s3Key = getS3UploadPath(category, entityId, fileName || (file instanceof File ? file.name : undefined));
  // CON-B63: chat files and voice notes are seen by everyone in the chat, so
  // their folder is a one-way hash of the account id, not the id itself.
  if (category === 'chat-media' || category === 'voice-notes') {
    const [cat, owner, ...rest] = s3Key.split('/');
    s3Key = [cat, await mediaOwnerSegment(owner), ...rest].join('/');
  }

  // 2. Fetch presigned URL from skrimchat-signaling's real media backend
  const baseUrl = getSignalingHttpUrl();
  if (!baseUrl) {
    throw new S3UploadError('Media upload is not configured on this device yet (no signaling server URL).', 'not_configured');
  }
  const accessToken = useAuthStore.getState().accessToken;

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/media/presigned-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({
        path: s3Key,
        contentType: file.type || 'application/octet-stream',
        // BOK-B02: the server can then refuse oversized files up front (book PDFs).
        contentLength: file.size,
      }),
    });
  } catch (err) {
    throw new S3UploadError('Could not reach the media upload server. Check your connection and try again.', 'network');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.uploadUrl) {
    const code: S3UploadError['code'] =
      res.status === 503 ? 'not_configured' : res.status === 429 ? 'rate_limited' : res.status === 400 ? 'invalid' : 'unknown';
    throw new S3UploadError(data?.error || `Failed to retrieve a presigned upload URL (HTTP ${res.status}).`, code);
  }

  const { uploadUrl } = data;

  // 3. Upload raw binary data via PUT to presigned URL
  let uploadStatus: number;
  let uploadStatusText = '';
  try {
    if (onProgress && typeof XMLHttpRequest !== 'undefined') {
      uploadStatus = await putWithProgress(uploadUrl, file, file.type || 'application/octet-stream', onProgress);
    } else {
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
      });
      uploadStatus = uploadResponse.status;
      uploadStatusText = uploadResponse.statusText;
    }
  } catch (err) {
    throw new S3UploadError('Upload to storage failed. Check your connection and try again.', 'network');
  }

  if (uploadStatus < 200 || uploadStatus >= 300) {
    throw new S3UploadError(`Failed to upload file bytes directly to S3 storage bucket. Status: ${uploadStatus} ${uploadStatusText}`.trim(), 'unknown');
  }

  // 4. Construct the CDN distribution URL using non-hardcoded cloudfrontDomain
  const cdnDomain = config.cloudfrontDomain.replace(/^https?:\/\//, '');
  const url = `https://${cdnDomain}/${s3Key}`;

  return { url, s3Key };
}
