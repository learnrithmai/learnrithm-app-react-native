// Mocks required because `../analytics` imports native modules
// (@react-native-firebase/analytics + react-native-appsflyer) at module load
// that are not transformed under the repo's ts-jest config. The helper under
// test is pure and does not touch these dependencies.
jest.mock('@react-native-firebase/analytics', () => ({
  getAnalytics: jest.fn(() => ({})),
  setUserId: jest.fn(),
  setUserProperty: jest.fn(),
  logEvent: jest.fn(),
  logSignUp: jest.fn(),
  logPurchase: jest.fn(),
}));
jest.mock('../appsflyer', () => ({
  appsFlyerService: {
    logRegistration: jest.fn(),
    logLessonCompleted: jest.fn(),
    logSubscription: jest.fn(),
    logTutorialCompleted: jest.fn(),
    logCompleteExercise: jest.fn(),
    logCourseCompleted: jest.fn(),
    logCertificateIssued: jest.fn(),
    logPurchase: jest.fn(),
  },
}));

import { getPurchaseErrorMessage } from '../analytics';

describe('getPurchaseErrorMessage', () => {
  it('detects network errors', () => {
    expect(getPurchaseErrorMessage(new Error('network connection lost'))).toMatch(/Network/i);
  });
  it('detects StoreKit errors', () => {
    expect(getPurchaseErrorMessage(new Error('StoreKit In-App Purchase failed'))).toMatch(/App Store/i);
  });
  it('falls back to a generic message', () => {
    expect(getPurchaseErrorMessage(new Error('something else'))).toMatch(/could not/i);
  });
});
