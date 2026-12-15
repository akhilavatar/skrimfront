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

export function calculateAge(dob: string | Date): number {
  const birthDate = typeof dob === 'string' ? new Date(dob) : dob;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function validateDOB(dobString: string): DOBValidationResult {
  if (!dobString) {
    return { valid: false, error: 'Please enter your date of birth' };
  }

  const dob = new Date(dobString);
  if (isNaN(dob.getTime())) {
    return { valid: false, error: 'Please enter a valid date' };
  }

  const today = new Date();
  if (dob > today) {
    return { valid: false, error: 'Date of birth cannot be in the future' };
  }

  const age = calculateAge(dob);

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
export function dobInputBounds() {
  const today = new Date();
  const max = new Date(today.getFullYear() - MIN_AGE, today.getMonth(), today.getDate());
  const min = new Date(today.getFullYear() - MAX_AGE, today.getMonth(), today.getDate());
  const fmt = (d: Date) => d.toISOString().split('T')[0];
  return { min: fmt(min), max: fmt(max) };
}
