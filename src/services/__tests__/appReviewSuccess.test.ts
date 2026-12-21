jest.mock('expo-store-review', () => ({ isAvailableAsync: jest.fn(async () => true), requestReview: jest.fn(async () => undefined) }));
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.8' } }));
jest.mock('@react-native-async-storage/async-storage', () => {
  let m: Record<string, string> = {};
  return { getItem: jest.fn(async (k: string) => m[k] ?? null), setItem: jest.fn(async (k: string, v: string) => { m[k] = v; }), __reset: () => { m = {}; } };
});
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { maybePromptReviewAfterSuccess } from '../appReview';

beforeEach(() => { (AsyncStorage as any).__reset(); jest.clearAllMocks(); });

test('does not prompt below 80%', async () => {
  expect(await maybePromptReviewAfterSuccess(79)).toBe(false);
  expect(StoreReview.requestReview).not.toHaveBeenCalled();
});
test('prompts at 80%+ and then not again soon', async () => {
  expect(await maybePromptReviewAfterSuccess(85)).toBe(true);
  expect(await maybePromptReviewAfterSuccess(100)).toBe(false);
  expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
});
test('waits 3 days after the onboarding prompt', async () => {
  await AsyncStorage.setItem('app_review_last_prompted_at', new Date().toISOString());
  expect(await maybePromptReviewAfterSuccess(90)).toBe(false);
  await AsyncStorage.setItem('app_review_last_prompted_at', new Date(Date.now() - 4 * 86_400_000).toISOString());
  expect(await maybePromptReviewAfterSuccess(90)).toBe(true);
});
