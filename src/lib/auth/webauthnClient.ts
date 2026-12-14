/**
 * src/lib/auth/webauthnClient.ts
 *
 * Thin, additive wrapper around @aws-sdk/client-cognito-identity-provider,
 * used ONLY for the WebAuthn/passkey operations (StartWebAuthnRegistration,
 * CompleteWebAuthnRegistration, ListWebAuthnCredentials,
 * DeleteWebAuthnCredential, and the WEB_AUTHN challenge inside the
 * USER_AUTH sign-in flow) that amazon-cognito-identity-js (cognitoClient.ts)
 * has no support for — confirmed via that package's source, it never wraps
 * any of these operations. cognitoClient.ts and its existing SRP
 * username/password sign-in path are completely untouched by this file.
 *
 * Credentials: every one of these operations' own AWS docs pages states
 * "Amazon Cognito doesn't evaluate AWS Identity and Access Management (IAM)
 * policies in requests for this API operation. For this operation, you
 * can't use IAM credentials to authorize requests" — the real authorization
 * is the AccessToken/ClientId carried in the request body, not the
 * transport-level SigV4 signature. But the JS SDK v3 client still runs
 * every request through its SigV4-signing middleware regardless of that,
 * and this package's own BROWSER runtime config (verified directly against
 * this exact installed version's shipped
 * node_modules/@aws-sdk/client-cognito-identity-provider/dist-es/runtimeConfig.browser.js)
 * defaults `credentialDefaultProvider` to a provider that immediately
 * rejects with "Credential is missing" if no credentials are supplied — so
 * a static placeholder credentials object is required here purely to
 * satisfy the SDK's own local signing step, not because Cognito checks it.
 * This is the same workaround AWS's own reference passwordless-auth sample
 * (aws-samples/amazon-cognito-passwordless-auth) uses for the same reason.
 */
import { CognitoIdentityProviderClient } from "@aws-sdk/client-cognito-identity-provider";
import { getConfig } from "../runtimeConfig";

let cachedClient: CognitoIdentityProviderClient | null = null;
let cachedClientPromise: Promise<CognitoIdentityProviderClient> | null = null;

export async function getCognitoIdpClient(): Promise<CognitoIdentityProviderClient> {
  if (cachedClient) return cachedClient;
  if (cachedClientPromise) return cachedClientPromise;

  cachedClientPromise = (async () => {
    const config = await getConfig();
    cachedClient = new CognitoIdentityProviderClient({
      region: config.awsRegion,
      credentials: {
        accessKeyId: "unused-cognito-public-api",
        secretAccessKey: "unused-cognito-public-api",
      },
    });
    return cachedClient;
  })();

  return cachedClientPromise;
}

export async function getCognitoClientId(): Promise<string> {
  const config = await getConfig();
  return config.cognitoClientId;
}

/**
 * Whether this browser can run a WebAuthn ceremony at all, checked BEFORE
 * ever calling Cognito or navigator.credentials — same "check capability
 * up front, fail clearly, never silently" pattern as mediaEncryption.ts's
 * detectInsertableStreamsCapability() (Phase 10).
 */
export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as any).PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.credentials !== "undefined"
  );
}

// ---- base64url <-> ArrayBuffer helpers ----
// Cognito's CredentialCreationOptions/CredentialRequestOptions and the
// WEB_AUTHN ChallengeParameters encode every binary field (challenge,
// user.id, credential ids) as base64url strings (the W3C
// PublicKeyCredentialCreationOptionsJSON/RequestOptionsJSON convention).
// The real navigator.credentials.create()/get() DOM API needs actual
// ArrayBuffers instead, and the reverse conversion is needed to send the
// resulting PublicKeyCredential back to Cognito.

export function base64UrlToBuffer(base64url: string): ArrayBuffer {
  let base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) base64 += "=";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export function bufferToBase64Url(buffer: ArrayBuffer | ArrayBufferView): string {
  const bytes =
    buffer instanceof ArrayBuffer
      ? new Uint8Array(buffer)
      : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
