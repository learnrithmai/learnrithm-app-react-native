/**
 * Countries data tests (BUG-003 cluster D, sprint 2026-10-12)
 *
 * Guards the country list fed to the course-creation wizard (Step5Country)
 * AND the signup country step:
 *  - Namibia must be present (Peter: "Namibia is not in the country dropdown")
 *  - every entry has the full { code, name, flag, dialCode } shape
 *  - no duplicate codes or names (a dupe silently breaks selection state,
 *    which reads to users as "cannot select country")
 */

import { countries, Country } from '../countries';

describe('countries list', () => {
  it('contains Namibia with the correct shape', () => {
    const namibia = countries.find((c) => c.code === 'NA');

    expect(namibia).toEqual({
      code: 'NA',
      name: 'Namibia',
      flag: '🇳🇦',
      dialCode: '+264',
    });
  });

  it('lists Namibia in its alphabetical position (Myanmar → Namibia → Nepal)', () => {
    const index = countries.findIndex((c) => c.code === 'NA');

    expect(countries[index - 1]?.name).toBe('Myanmar');
    expect(countries[index + 1]?.name).toBe('Nepal');
  });

  it('gives every entry the full Country shape', () => {
    const shape: Array<keyof Country> = ['code', 'name', 'flag', 'dialCode'];

    for (const country of countries) {
      for (const field of shape) {
        const value = country[field];
        expect(typeof value).toBe('string');
        expect((value as string).length).toBeGreaterThan(0);
      }
      // ISO-3166-1 alpha-2 codes are exactly two uppercase letters.
      expect(country.code).toMatch(/^[A-Z]{2}$/);
      // Dial codes are always "+" followed by digits.
      expect(country.dialCode).toMatch(/^\+\d+$/);
    }
  });

  it('has no duplicate country codes', () => {
    const codes = countries.map((c) => c.code);
    const unique = new Set(codes);

    expect(unique.size).toBe(codes.length);
  });

  it('has no duplicate country names', () => {
    const names = countries.map((c) => c.name);
    const unique = new Set(names);

    expect(unique.size).toBe(names.length);
  });

  it('has a searchable list of a useful size', () => {
    // The wizard renders this in a plain ScrollView; a sane lower bound
    // keeps the dropdown usable as a "country dropdown" rather than a stub.
    expect(countries.length).toBeGreaterThanOrEqual(120);
  });

  it('matches other major African countries the list already carries', () => {
    for (const name of ['Nigeria', 'Kenya', 'Ghana', 'South Africa', 'Zambia']) {
      expect(countries.some((c) => c.name === name)).toBe(true);
    }
  });
});
