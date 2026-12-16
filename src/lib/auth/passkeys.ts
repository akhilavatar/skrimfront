/**
 * src/lib/auth/passkeys.ts
 *
 * Passkey ENROLLMENT + MANAGEMENT for an already-signed-in account
 * (StartWebAuthnRegistration / CompleteWebAuthnRegistration /
 * ListWebAuthnCredentials / DeleteWebAuthnCredential). See
 * webauthnClient.ts's doc comment for why these go through
 * @aws-sdk/client-cognito-identity-provider directly instead of
 * cognitoClient.ts. Signing IN with an existing passkey (no prior session)
 * is a separate flow — see passkeyAuth.ts.
 */
import {
  StartWebAuthnRegistrationCommand,
  CompleteWebAuthnRegistrationCommand,
  ListWebAuthnCredentialsCommand,
  DeleteWebAuthnCredentialCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import {
  getCognitoIdpClient,
  isWebAuthnSupported,
  base64UrlToBuffer,
  bufferToBase64Url,
} from "./webauthnClient";
import { useAuthStore } from "../../store/authStore";
import { shareRecent } from "../shareRecent";

export interface PasskeyDescriptor {
  credentialId: string;
  friendlyName: string;
  relyingPartyId: string;
  authenticatorAttachment?: string;
  transports: string[];
  createdAt: Date;
}

function requireAccessToken(): string {
  const token = useAuthStore.getState().accessToken;
  if (!token) {
    throw new Error("You must be signed in to manage passkeys.");
  }
  return token;
}

/**
 * Enrolls a new passkey for the CURRENTLY SIGNED-IN account.
 * StartWebAuthnRegistration/CompleteWebAuthnRegistration both require an
 * access token scoped with aws.cognito.signin.user.admin — authStore's
 * `accessToken` field is populated on every sign-in path (see
 * authStore.ts's `signIn`/`signInWithTokens`), matching the same
 * requirement Phase 2's getSignalingUrl token fix already relies on
 * elsewhere in this app.
 */
export async function enrollPasskey(): Promise<void> {
  if (!isWebAuthnSupported()) {
    throw new Error(
      "This browser doesn't support passkeys (WebAuthn). Try a recent version of Chrome, Edge, Safari, or Firefox."
    );
  }
  const accessToken = requireAccessToken();
  const client = await getCognitoIdpClient();

  const startResult = await client.send(
    new StartWebAuthnRegistrationCommand({ AccessToken: accessToken })
  );
  const creationOptions = startResult.CredentialCreationOptions as any;
  if (!creationOptions) {
    throw new Error("Cognito didn't return passkey registration options.");
  }

  const publicKey: PublicKeyCredentialCreationOptions = {
    ...creationOptions,
    challenge: base64UrlToBuffer(creationOptions.challenge),
    user: {
      ...creationOptions.user,
      id: base64UrlToBuffer(creationOptions.user.id),
    },
    excludeCredentials: (creationOptions.excludeCredentials || []).map((c: any) => ({
      ...c,
      id: base64UrlToBuffer(c.id),
    })),
  };

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  } catch (err: any) {
    throw new Error(err?.message || "Passkey registration was cancelled or failed.");
  }
  if (!credential) {
    throw new Error("Passkey registration was cancelled.");
  }

  const response = credential.response as AuthenticatorAttestationResponse;
  const registrationResponseJson = {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: (credential as any).authenticatorAttachment ?? undefined,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      transports:
        typeof response.getTransports === "function" ? response.getTransports() : undefined,
    },
    // getClientExtensionResults() returns a typed DOM interface, not a
    // plain-object index signature the SDK's DocumentType wants — round
    //-trip through JSON to get a plain JSON-safe object.
    clientExtensionResults: JSON.parse(JSON.stringify(credential.getClientExtensionResults())),
  };

  await client.send(
    new CompleteWebAuthnRegistrationCommand({
      AccessToken: accessToken,
      Credential: registrationResponseJson,
    })
  );  sharedPasskeyList.clear();
}

/** Each user can register up to 20 passkeys (Cognito's own hard limit) — one page is always enough, no pagination loop needed. */
const sharedPasskeyList = shareRecent(fetchPasskeys);

/** Calls close together share one request (SET-B17). */
export function listPasskeys(): Promise<PasskeyDescriptor[]> {
  return sharedPasskeyList.get();
}

async function fetchPasskeys(): Promise<PasskeyDescriptor[]> {
  const accessToken = requireAccessToken();
  const client = await getCognitoIdpClient();
  const result = await client.send(
    new ListWebAuthnCredentialsCommand({ AccessToken: accessToken, MaxResults: 20 })
  );
  return (result.Credentials || []).map((c) => ({
    credentialId: c.CredentialId!,
    friendlyName: c.FriendlyCredentialName || "Passkey",
    relyingPartyId: c.RelyingPartyId!,
    authenticatorAttachment: c.AuthenticatorAttachment,
    transports: c.AuthenticatorTransports || [],
    createdAt: c.CreatedAt!,
  }));
}

export async function deletePasskey(credentialId: string): Promise<void> {
  const accessToken = requireAccessToken();
  const client = await getCognitoIdpClient();
  await client.send(
    new DeleteWebAuthnCredentialCommand({ AccessToken: accessToken, CredentialId: credentialId })
  );  sharedPasskeyList.clear();
}
