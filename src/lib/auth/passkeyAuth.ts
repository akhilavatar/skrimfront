/**
 * src/lib/auth/passkeyAuth.ts
 *
 * Passkey SIGN-IN: the USER_AUTH choice-based flow's WEB_AUTHN challenge.
 * Separate from passkeys.ts (enrollment/management, which needs an
 * existing signed-in session) — this flow signs a user in from scratch,
 * with no prior session, sitting alongside cognitoClient.ts's existing SRP
 * `signIn` without touching it.
 *
 * Requires the user pool's app client to have ALLOW_USER_AUTH in its
 * ExplicitAuthFlows and WEB_AUTHN in SignInPolicy.AllowedFirstAuthFactors —
 * both Essentials-tier-or-higher, console-side prerequisites (see this
 * task's tier-requirement note). If those aren't configured,
 * InitiateAuth's USER_AUTH flow itself will reject with
 * UnsupportedOperationException / InvalidParameterException before any of
 * this file's WebAuthn-specific logic even runs.
 */
import {
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
  type AuthenticationResultType,
} from "@aws-sdk/client-cognito-identity-provider";
import {
  getCognitoIdpClient,
  getCognitoClientId,
  isWebAuthnSupported,
  base64UrlToBuffer,
  bufferToBase64Url,
} from "./webauthnClient";

export async function signInWithPasskey(username: string): Promise<AuthenticationResultType> {
  if (!isWebAuthnSupported()) {
    throw new Error(
      "This browser doesn't support passkeys (WebAuthn). Try a recent version of Chrome, Edge, Safari, or Firefox."
    );
  }
  if (!username) {
    throw new Error("Enter your email/username first, then choose Sign in with a Passkey.");
  }

  const client = await getCognitoIdpClient();
  const clientId = await getCognitoClientId();

  const initiateResult = await client.send(
    new InitiateAuthCommand({
      AuthFlow: "USER_AUTH",
      ClientId: clientId,
      AuthParameters: {
        USERNAME: username,
        PREFERRED_CHALLENGE: "WEB_AUTHN",
      },
    })
  );

  if (initiateResult.AuthenticationResult) {
    // Not expected for a fresh sign-in with no prior session, but handle it
    // rather than assume a challenge always comes back.
    return initiateResult.AuthenticationResult;
  }

  if (initiateResult.ChallengeName !== "WEB_AUTHN" || !initiateResult.Session) {
    const available = initiateResult.AvailableChallenges?.join(", ") || "none";
    throw new Error(
      `This account isn't set up for passkey sign-in. Available sign-in options: ${available}.`
    );
  }

  const optionsJson = initiateResult.ChallengeParameters?.CREDENTIAL_REQUEST_OPTIONS;
  if (!optionsJson) {
    throw new Error("Cognito didn't return passkey sign-in options.");
  }
  const requestOptions = JSON.parse(optionsJson);

  const publicKey: PublicKeyCredentialRequestOptions = {
    ...requestOptions,
    challenge: base64UrlToBuffer(requestOptions.challenge),
    allowCredentials: (requestOptions.allowCredentials || []).map((c: any) => ({
      ...c,
      id: base64UrlToBuffer(c.id),
    })),
  };

  let credential: PublicKeyCredential | null;
  try {
    credential = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  } catch (err: any) {
    throw new Error(err?.message || "Passkey sign-in was cancelled or failed.");
  }
  if (!credential) {
    throw new Error("Passkey sign-in was cancelled.");
  }

  const response = credential.response as AuthenticatorAssertionResponse;
  const authenticationResponseJson = {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: (credential as any).authenticatorAttachment ?? undefined,
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      authenticatorData: bufferToBase64Url(response.authenticatorData),
      signature: bufferToBase64Url(response.signature),
      userHandle: response.userHandle ? bufferToBase64Url(response.userHandle) : undefined,
    },
    clientExtensionResults: credential.getClientExtensionResults(),
  };

  const respondResult = await client.send(
    new RespondToAuthChallengeCommand({
      ClientId: clientId,
      ChallengeName: "WEB_AUTHN",
      Session: initiateResult.Session,
      ChallengeResponses: {
        USERNAME: username,
        CREDENTIAL: JSON.stringify(authenticationResponseJson),
      },
    })
  );

  if (!respondResult.AuthenticationResult) {
    // Cognito doesn't allow traditional (required) MFA and passwordless
    // sign-in to be configured freely together — a pool with required
    // SMS_MFA/SOFTWARE_TOKEN_MFA layered on top of passkey sign-in (i.e.
    // NOT using FactorConfiguration: MULTI_FACTOR_WITH_USER_VERIFICATION,
    // where the passkey itself satisfies MFA) can respond to a completed
    // WEB_AUTHN challenge with a FURTHER challenge instead of tokens. This
    // flow doesn't chain a second challenge response — surface that
    // clearly rather than throwing a generic error.
    if (respondResult.ChallengeName) {
      throw new Error(
        `Passkey sign-in succeeded, but this account also requires an additional "${respondResult.ChallengeName}" step that isn't supported by passkey sign-in yet. Sign in with your password instead.`
      );
    }
    throw new Error("Passkey sign-in didn't complete.");
  }

  return respondResult.AuthenticationResult;
}
