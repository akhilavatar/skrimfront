/**
 * Creator round 3: every account is a creator, but money tools (charging
 * for a World, a payout UPI id, ads) need an 18+ date of birth on file.
 * The server answers those routes with 403 `code: "AGE_CHECK_NEEDED"`;
 * this is the one place the app recognises it and knows where to send
 * the person (Personal Details, the existing ?openSettings=personal link).
 */
export const AGE_CHECK_CODE = 'AGE_CHECK_NEEDED';
export const PERSONAL_DETAILS_PATH = '/identity?openSettings=personal';

export function isAgeCheckError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: unknown; serverCode?: unknown };
  return e.code === AGE_CHECK_CODE || e.serverCode === AGE_CHECK_CODE || e.code === 'age_check';
}

/** An Error that keeps the server's machine-readable code. */
export function errorWithServerCode(message: string, serverCode: unknown): Error {
  const e = new Error(message) as Error & { serverCode?: string };
  if (typeof serverCode === 'string') e.serverCode = serverCode;
  return e;
}
