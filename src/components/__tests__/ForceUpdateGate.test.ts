/// <reference types="jest" />
/**
 * ForceUpdateGate — version-compare contract test.
 *
 * The gate's correctness lives entirely in `compareVersions`: a wrong compare
 * either never forces an update (silent outage) or locks every user out
 * (production incident). These tests lock the numeric component-wise
 * semantics — especially the lexicographic traps ('1.10.0' > '1.9.0').
 *
 * The native module chain (expo-updates / remoteConfig / react-native) is
 * mocked; the hook and UI are covered by the gate's fail-open design.
 */

jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.0.4',
}));

jest.mock('@/services/remoteConfig', () => ({
  remoteConfig: {
    initialize: jest.fn().mockResolvedValue(undefined),
    getString: jest.fn(() => '0.0.0'),
    getBoolean: jest.fn(() => true),
  },
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios },
  StyleSheet: { create: (s: unknown) => s },
  View: 'View',
  Text: 'Text',
  Linking: { openURL: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('@/styles/theme', () => ({
  Colors: {
    primary: '#0269E0',
    primaryLight: '#E8F1FC',
    primaryDark: '#0254B3',
    background: { primary: '#FAF9F6' },
    text: { primary: '#0A0910', secondary: '#6C6B70', inverse: '#FFFFFF' },
  },
}));

import { compareVersions } from '@/components/ForceUpdateGate';

describe('compareVersions (numeric component-wise semver)', () => {
  it('orders patch releases correctly', () => {
    expect(compareVersions('1.0.4', '1.0.5')).toBeLessThan(0);
    expect(compareVersions('1.0.5', '1.0.4')).toBeGreaterThan(0);
    expect(compareVersions('1.0.4', '1.0.4')).toBe(0);
  });

  it('sorts 1.10.0 ABOVE 1.9.0 (the lexicographic trap)', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.9.0', '1.10.0')).toBeLessThan(0);
  });

  it('compares major and minor components, not just the last', () => {
    expect(compareVersions('2.0.0', '1.99.99')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.3.0')).toBeLessThan(0);
  });

  it('treats missing components as 0 (1.2 === 1.2.0)', () => {
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('1', '1.0.0')).toBe(0);
    expect(compareVersions('1.2', '1.2.1')).toBeLessThan(0);
  });

  it('treats non-numeric parts as 0 instead of NaN-ing the compare', () => {
    expect(compareVersions('1.0.4-beta', '1.0.4')).toBe(0);
    expect(compareVersions('abc', '0.0.0')).toBe(0);
  });

  it('never forces on equal versions (gate requires strictly older)', () => {
    // The gate's rule: force only when compareVersions(current, min) < 0.
    // Equal must NOT force — publishing min === current version is a no-op.
    expect(compareVersions('1.0.4', '1.0.4')).not.toBeLessThan(0);
  });
});
