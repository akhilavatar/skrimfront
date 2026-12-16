/**
 * Medium round 11 (TRM-B10): the account password rules, checked in the app
 * before anything is sent (same rules as the sign-in service and the
 * server's backup-code check), so a weak password never uses up a backup
 * code and sign-up says what's wrong straight away.
 */
export const PASSWORD_HINT = "At least 8 characters with uppercase, lowercase, a number and a symbol.";

/** A message saying what's missing, or null when the password is fine. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Your password needs at least 8 characters.";
  if (!/[a-z]/.test(pw)) return "Add a lowercase letter to your password.";
  if (!/[A-Z]/.test(pw)) return "Add an uppercase letter to your password.";
  if (!/[0-9]/.test(pw)) return "Add a number to your password.";
  if (!/[^A-Za-z0-9]/.test(pw)) return "Add a symbol (like ! or #) to your password.";
  return null;
}
