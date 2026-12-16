// Date of Birth validation helpers.
//
// Policy (DECISIONS.md #1): SkrimChat is 18+ for the whole app. Signup and
// every date-of-birth check use 18 as the minimum age; there is no 13+ mode
// and no parental-consent mode. No future dates, and no unrealistic dates
// (>120 years old).

export interface DOBValidationResult {
  valid: boolean;
  error?: string;
  age?: number;
  isMinor?: boolean; // always false for a valid date now that the minimum is 18
}

export const MIN_AGE = 18;
export const MINOR_UPPER_AGE = 18; // under this is a minor (DPDP Act, 2023)
export const MAX_AGE = 120;

/**
 * Low round 1 (TRM-B21): a date of birth is a plain calendar day. Reading
 * "YYYY-MM-DD" with `new Date()` gives UTC midnight, which is the day before
 * in the Americas, so ages were off by one around a birthday. Everything here
 * works on year / month / day numbers in the phone's own calendar.
 */
type Ymd = { y: number; m: number; d: number }; // m is 1-12

function parseYmd(dob: string | Date): Ymd | null {
  if (dob instanceof Date) {
    if (isNaN(dob.getTime())) return null;
    return { y: dob.getFullYear(), m: dob.getMonth() + 1, d: dob.getDate() };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob);
  if (!match) {
    const parsed = new Date(dob);
    return isNaN(parsed.getTime()) ? null : { y: parsed.getFullYear(), m: parsed.getMonth() + 1, d: parsed.getDate() };
  }
  const y = +match[1], m = +match[2], d = +match[3];
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) return null;
  return { y, m, d };
}

function todayYmd(): Ymd {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const fmtYmd = (v: Ymd) => `${v.y}-${pad2(v.m)}-${pad2(v.d)}`;

export function calculateAge(dob: string | Date): number {
  const b = parseYmd(dob);
  if (!b) return NaN;
  const t = todayYmd();
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age--;
  return age;
}

export function validateDOB(dobString: string): DOBValidationResult {
  if (!dobString) {
    return { valid: false, error: 'Please enter your date of birth' };
  }

  const dob = parseYmd(dobString);
  if (!dob) {
    return { valid: false, error: 'Please enter a valid date' };
  }

  if (fmtYmd(dob) > fmtYmd(todayYmd())) {
    return { valid: false, error: 'Date of birth cannot be in the future' };
  }

  const age = calculateAge(dobString);

  if (age > MAX_AGE) {
    return { valid: false, error: 'Please enter a valid date of birth' };
  }

  if (age < MIN_AGE) {
    return { valid: false, error: `You must be at least ${MIN_AGE} years old to use SkrimChat` };
  }

  const isMinor = age < MINOR_UPPER_AGE;
  return { valid: true, age, isMinor };
}

// YYYY-MM-DD bounds to hand straight to a <input type="date" min={} max={}>
// (local calendar days, not UTC).
export function dobInputBounds() {
  const t = todayYmd();
  const clampDay = (y: number) => Math.min(t.d, new Date(y, t.m, 0).getDate());
  const maxY = t.y - MIN_AGE;
  const minY = t.y - MAX_AGE;
  return { min: fmtYmd({ y: minY, m: t.m, d: clampDay(minY) }), max: fmtYmd({ y: maxY, m: t.m, d: clampDay(maxY) }) };
}
