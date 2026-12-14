/**
 * Your real account email, straight from Cognito (the sign-in system):
 *   - getAccountEmail(): the email on your account and whether it's verified
 *   - startEmailChange(newEmail): Cognito emails a 6-digit code to the new address
 *   - confirmEmailChange(code): checks the code; only then does the email change
 * Uses your own sign-in token — nothing goes through the SkrimChat server.
 */
import {
  GetUserCommand,
  UpdateUserAttributesCommand,
  VerifyUserAttributeCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { getCognitoIdpClient } from "./webauthnClient";
import { useAuthStore } from "../../store/authStore";

function token(): string {
  const t = useAuthStore.getState().accessToken;
  if (!t) throw new Error("Please sign in again.");
  return t;
}

function friendly(err: any, fallback: string): Error {
  const name = err?.name || err?.__type || "";
  if (name === "CodeMismatchException") return new Error("That code isn't right. Check the email and try again.");
  if (name === "ExpiredCodeException") return new Error("That code has expired. Send a new one.");
  if (name === "AliasExistsException") return new Error("That email is already used by another account.");
  if (name === "InvalidParameterException") return new Error("Please enter a valid email address.");
  if (name === "LimitExceededException" || name === "TooManyRequestsException") return new Error("Too many tries. Please wait a few minutes.");
  if (name === "NotAuthorizedException") return new Error("Please sign in again.");
  return new Error(err?.message || fallback);
}

export async function getAccountEmail(): Promise<{ email: string; verified: boolean }> {
  try {
    const client = await getCognitoIdpClient();
    const res = await client.send(new GetUserCommand({ AccessToken: token() }));
    const attr = (n: string) => res.UserAttributes?.find((a) => a.Name === n)?.Value || "";
    return { email: attr("email"), verified: attr("email_verified") === "true" };
  } catch (err) {
    throw friendly(err, "Couldn't load your email.");
  }
}

export async function startEmailChange(newEmail: string): Promise<void> {
  try {
    const client = await getCognitoIdpClient();
    await client.send(new UpdateUserAttributesCommand({
      AccessToken: token(),
      UserAttributes: [{ Name: "email", Value: newEmail.trim() }],
    }));
  } catch (err) {
    throw friendly(err, "Couldn't send the code.");
  }
}

export async function confirmEmailChange(code: string): Promise<void> {
  try {
    const client = await getCognitoIdpClient();
    await client.send(new VerifyUserAttributeCommand({
      AccessToken: token(),
      AttributeName: "email",
      Code: code.trim(),
    }));
  } catch (err) {
    throw friendly(err, "Couldn't verify the code.");
  }
}
