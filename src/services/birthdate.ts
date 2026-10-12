/**
 * Date-of-birth validation for the Profile screen (BUG-015).
 *
 * Pure, timezone-safe helpers. All math is done in UTC on parsed parts so the
 * result never depends on the device timezone (previously `new Date('YYYY-MM-DD')`
 * shifted the date a day back in negative-UTC-offset timezones, skewing the
 * age check). Impossible calendar dates such as `1990-02-31` are rejected
 * instead of being silently normalized to March by the JS Date parser.
 *
 * The ISO string returned on success is what gets sent to the backend
 * (/user/update-info, zod-preprocessed into a Date), and its `YYYY-MM-DD`
 * prefix round-trips losslessly with how the profile screen renders an
 * existing birthDate.
 *
 * NOTE ON TYPES: the result is a FLAT object (`valid` boolean) on purpose.
 * The repo compiles TypeScript non-strict (strict:false) with TS 6.0.3,
 * which currently loses cross-module discriminated-union narrowing — a union
 * here would make `validated.error` in profile.tsx a TS2339 compile error.
 */

export type BirthdateValidation = {
  /** true when `iso`/`age` are usable; false when `error` explains why. */
  valid: boolean;
  /** ISO-8601 UTC-midnight string, set only when valid. */
  iso?: string;
  /** Completed years as of `today`, set only when valid. */
  age?: number;
  /** User-facing error message, set only when invalid. */
  error?: string;
};

/** Whole years between a UTC birth date and `today`, UTC-exact. */
export function yearsBetween(birthUtc: Date, today: Date): number {
  let age = today.getUTCFullYear() - birthUtc.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birthUtc.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birthUtc.getUTCDate())) {
    age--;
  }
  return age;
}

/**
 * Validate a `YYYY-MM-DD` birthdate string.
 *
 * @param input  raw text input from the user
 * @param today  injectable clock for tests; defaults to now
 */
export function validateBirthdate(
  input: string,
  today: Date = new Date()
): BirthdateValidation {
  const value = (input || '').trim();
  if (!value) {
    return { valid: false, error: 'Please enter your date of birth.' };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return {
      valid: false,
      error: 'Please enter date in YYYY-MM-DD format (e.g., 1990-01-15).',
    };
  }

  const [year, month, day] = value.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const roundTrips =
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day;
  if (!roundTrips) {
    return {
      valid: false,
      error: 'That date does not exist. Please check the day and month.',
    };
  }

  const age = yearsBetween(utcDate, today);
  if (age < 5 || age > 120) {
    return {
      valid: false,
      error:
        'Please enter a valid date of birth (age must be between 5 and 120 years).',
    };
  }

  return { valid: true, iso: utcDate.toISOString(), age };
}
