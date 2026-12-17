import { createHash } from 'crypto';
import { sha256Hex, holaHashedEmail, needsAdConsent } from '../holaIdentity';
import { buildAdHtml } from '@/components/chatAdHtml';

const node = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

describe('Hola hashed email (mobile)', () => {
  it('matches Node crypto for ASCII, long and non-ASCII input', () => {
    for (const s of ['', 'test@example.com', 'a'.repeat(200), 'öğrenci@üni.edu.tr', '学生@例子.cn', 'x😀y@z.io']) {
      expect(sha256Hex(s)).toBe(node(s));
    }
  });
  it('EU users need a yes; a no is respected everywhere', () => {
    expect(holaHashedEmail('test@example.com', 'Germany', true)).toBe(node('test@example.com'));
    expect(holaHashedEmail('test@example.com', 'Nigeria', false)).toBeUndefined();
    expect(holaHashedEmail('test@example.com', 'Nigeria', null)).toBe(node('test@example.com'));
  });
  it('normalizes the address and respects consent countries', () => {
    expect(holaHashedEmail('  Test@Example.COM ', 'Nigeria')).toBe(node('test@example.com'));
    expect(holaHashedEmail('test@example.com', 'Germany')).toBeUndefined();
    expect(holaHashedEmail(undefined, 'Nigeria')).toBeUndefined();
    expect(needsAdConsent('GB')).toBe(true);
  });
  it('puts only a valid hash into the ad page request', () => {
    const hash = node('test@example.com');
    expect(buildAdHtml('z', 'https://b.js', { messages: [] }, { hashedEmail: hash })).toContain(hash);
    expect(buildAdHtml('z', 'https://b.js', { messages: [] }, { hashedEmail: 'test@example.com' })).not.toContain('test@example.com');
  });
});
