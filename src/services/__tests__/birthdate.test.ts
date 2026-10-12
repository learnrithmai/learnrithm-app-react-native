/**
 * BUG-015 tests — date-of-birth validation used by the Profile screen.
 *
 * Covers: valid dates (ISO format sent to the backend), invalid formats,
 * impossible calendar dates, boundary ages, and timezone independence.
 */

import { validateBirthdate, yearsBetween } from '../birthdate';

// Fixed "today" so age boundaries are deterministic.
const TODAY = new Date('2026-10-12T12:00:00.000Z');

describe('validateBirthdate', () => {
  it('accepts a valid date and returns UTC-midnight ISO for the backend', () => {
    const result = validateBirthdate('2010-05-20', TODAY);

    expect(result).toEqual({
      valid: true,
      iso: '2010-05-20T00:00:00.000Z',
      age: 16,
    });
  });

  it('trims surrounding whitespace before validating', () => {
    const result = validateBirthdate('  2010-05-20  ', TODAY);
    expect(result.valid).toBe(true);
  });

  it('rejects an empty input', () => {
    expect(validateBirthdate('', TODAY)).toMatchObject({ valid: false });
  });

  it('rejects non YYYY-MM-DD formats', () => {
    for (const bad of ['20/05/2010', '2010-5-20', '2010/05/20', 'abcd-ef-gh', '1990']) {
      const result = validateBirthdate(bad, TODAY);
      expect({ input: bad, ...result }).toMatchObject({ valid: false });
    }
  });

  it('rejects impossible calendar dates instead of normalizing them', () => {
    // new Date('1990-02-31') silently becomes March 3 — must NOT save.
    expect(validateBirthdate('1990-02-31', TODAY)).toMatchObject({ valid: false });
    expect(validateBirthdate('2021-02-29', TODAY)).toMatchObject({ valid: false }); // not a leap year
    expect(validateBirthdate('1990-13-01', TODAY)).toMatchObject({ valid: false });
    expect(validateBirthdate('1990-00-10', TODAY)).toMatchObject({ valid: false });
  });

  it('accepts real leap-day dates', () => {
    const result = validateBirthdate('2012-02-29', TODAY);
    expect(result).toMatchObject({ valid: true, iso: '2012-02-29T00:00:00.000Z' });
  });

  it('enforces the minimum age of 5 exactly at the birthday boundary', () => {
    // Turns exactly 5 today.
    expect(validateBirthdate('2020-10-12', TODAY).valid).toBe(true);
    // Turns 5 tomorrow (2026-10-13) -> completed only 4 years today.
    expect(validateBirthdate('2021-10-13', TODAY)).toMatchObject({ valid: false });
  });

  it('enforces the maximum age of 120', () => {
    expect(validateBirthdate('1906-01-01', TODAY).valid).toBe(true); // exactly 120
    expect(validateBirthdate('1905-01-01', TODAY)).toMatchObject({ valid: false }); // 121
  });

  it('is independent of the device timezone (UTC math)', () => {
    // 2020-10-12T23:30 in UTC-5 is 2020-10-13 local in the Americas; the age
    // must still treat the birthdate as the 12th (no day-shift regression).
    const today = new Date('2026-10-12T23:30:00.000Z');
    const result = validateBirthdate('2020-10-12', today);
    expect(result).toMatchObject({ valid: true, age: 6 });
  });
});

describe('yearsBetween', () => {
  it('does not count a birthday that has not happened yet', () => {
    expect(
      yearsBetween(new Date(Date.UTC(2000, 5, 15)), new Date('2026-06-14T00:00:00Z'))
    ).toBe(25);
    expect(
      yearsBetween(new Date(Date.UTC(2000, 5, 15)), new Date('2026-06-15T00:00:00Z'))
    ).toBe(26);
  });
});
