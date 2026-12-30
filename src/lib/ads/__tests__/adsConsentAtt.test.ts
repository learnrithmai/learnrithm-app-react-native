jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => '1'), setItem: jest.fn(async () => undefined) }));
const mockPerm = { granted: false };
jest.mock('expo-tracking-transparency', () => ({ getTrackingPermissionsAsync: jest.fn(async () => mockPerm) }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('iOS ATT gates the personalised-ads choice (guideline 5.1.1(iv))', () => {
  beforeEach(() => jest.resetModules());

  it('ATT denied: no custom setting offered and consent forced off (even if previously "on")', async () => {
    mockPerm.granted = false;
    const m = require('../adsConsent');
    await flush(); await flush();
    expect(m.canAskAdsConsent()).toBe(false);
    expect(m.getAdsConsent()).toBe(false);
  });

  it('ATT allowed: the setting is offered and the stored choice applies', async () => {
    mockPerm.granted = true;
    const m = require('../adsConsent');
    await m.refreshTrackingStatus(); await flush();
    expect(m.canAskAdsConsent()).toBe(true);
    expect(m.getAdsConsent()).toBe(true);
  });
});
