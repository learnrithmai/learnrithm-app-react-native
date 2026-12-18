import { Platform } from 'react-native';

const mockSetItems = jest.fn((..._args: unknown[]) => Promise.resolve());
const mockRemove = jest.fn();
let mockListener: ((action: any) => void) | null = null;
const mockQuickActions: any = {
  initial: undefined,
  setItems: (...args: unknown[]) => mockSetItems(...args),
  addListener: jest.fn((listener: (action: any) => void) => {
    mockListener = listener;
    return { remove: mockRemove };
  }),
};
jest.mock('expo-quick-actions', () => mockQuickActions);

const mockStore: Record<string, string | undefined> = {};
let mockHasStorage = true;
jest.mock('@/lib/widgets/native', () => ({
  getIosExtensionStorage: () =>
    mockHasStorage
      ? class {
          get(key: string) {
            return mockStore[key] ?? null;
          }
          remove(key: string) {
            delete mockStore[key];
          }
          set(key: string, value: string | undefined) {
            mockStore[key] = value;
          }
        }
      : null,
}));

import { PENDING_INTENT_LINK_KEY, PENDING_INTENT_MAX_AGE_MS, QUICK_ACTION_IDS } from '../constants';
import { consumePendingIntentRoute, parsePendingIntentLink } from '../intentLinks';
import {
  __resetQuickActionsForTests,
  buildQuickActions,
  clearQuickActions,
  continueTitle,
  listenForQuickActions,
  syncQuickActions,
} from '../quickActions';
import { deepLinkToRoute, isAllowedRoute, quickActionToRoute } from '../routes';

// The static Android shortcuts must point at routes the app accepts.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { SHORTCUTS } = require('../../../../plugins/withAndroidStaticShortcuts');

beforeEach(() => {
  jest.clearAllMocks();
  __resetQuickActionsForTests();
  mockQuickActions.initial = undefined;
  mockListener = null;
  mockHasStorage = true;
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  (Platform as any).OS = 'ios';
});

describe('routing', () => {
  it('maps app deep links to routes', () => {
    expect(deepLinkToRoute('learnrithm://quiz?topic=Cell%20Biology')).toBe('/quiz?topic=Cell%20Biology');
    expect(deepLinkToRoute('learnrithm://course/detail/abc123')).toBe('/course/detail/abc123');
    expect(deepLinkToRoute('learnrithm://dashboard')).toBe('/dashboard');
    expect(deepLinkToRoute('learnrithm://study-lock')).toBe('/study-lock');
    expect(deepLinkToRoute('learnrithm://course/tutor?source=siri')).toBe('/course/tutor?source=siri');
    expect(deepLinkToRoute('/scan-notes')).toBe('/scan-notes');
  });

  it('refuses anything that is not one of our screens', () => {
    expect(deepLinkToRoute('https://evil.example/quiz')).toBeNull();
    expect(deepLinkToRoute('learnrithm://settings')).toBeNull();
    expect(deepLinkToRoute('learnrithm://course/detail/')).toBeNull();
    expect(deepLinkToRoute('//evil.example')).toBeNull();
    expect(deepLinkToRoute(undefined)).toBeNull();
    expect(isAllowedRoute('/quizzes')).toBe(false);
  });

  it('routes a quick action by href, then by id', () => {
    expect(quickActionToRoute({ id: 'x', params: { href: '/course/detail/c1' } })).toBe('/course/detail/c1');
    expect(quickActionToRoute({ id: QUICK_ACTION_IDS.newQuiz })).toBe('/quiz');
    expect(quickActionToRoute({ id: QUICK_ACTION_IDS.snapNotes, params: { href: 'https://x.y' } })).toBe('/scan-notes');
    expect(quickActionToRoute({ id: QUICK_ACTION_IDS.askKito, params: null })).toBe('/ai-helper');
    expect(quickActionToRoute({ id: QUICK_ACTION_IDS.learnOlivia })).toBe('/course/tutor?source=shortcut');
    expect(quickActionToRoute({ id: QUICK_ACTION_IDS.continueCourse })).toBe('/courses');
    expect(quickActionToRoute({ id: 'unknown' })).toBeNull();
    expect(quickActionToRoute(null)).toBeNull();
  });

  it('keeps the Android static shortcuts on routable links', () => {
    expect(SHORTCUTS.map((s: any) => s.id)).toEqual([
      QUICK_ACTION_IDS.newQuiz,
      QUICK_ACTION_IDS.snapNotes,
      QUICK_ACTION_IDS.learnOlivia,
    ]);
    SHORTCUTS.forEach((s: any) => expect(deepLinkToRoute(s.link)).not.toBeNull());
  });
});

describe('quick action items', () => {
  const course = { id: 'c1', title: 'Introduction to Organic Chemistry and Reactions' };

  it('builds the four iOS actions with the current course first', () => {
    const items = buildQuickActions({ id: 'c1', title: 'Biology' }, 'ios');
    expect(items.map((i) => i.id)).toEqual(['continue_course', 'new_quiz', 'snap_notes', 'learn_olivia']);
    expect(items[0]).toMatchObject({ title: 'Continue Biology', params: { href: '/course/detail/c1' } });
    expect(items.map((i) => i.params.href).slice(1)).toEqual(['/quiz', '/scan-notes', '/course/tutor?source=shortcut']);
    items.forEach((i) => expect(quickActionToRoute(i)).toBe(i.params.href));
  });

  it('only sets the dynamic action on Android (the rest are static in the manifest)', () => {
    const items = buildQuickActions(course, 'android');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: 'continue_course', icon: 'shortcut_course' });
  });

  it('shortens long course titles and has a generic fallback', () => {
    expect(continueTitle(course).length).toBeLessThanOrEqual('Continue '.length + 28);
    expect(continueTitle(course).endsWith('…')).toBe(true);
    expect(continueTitle(null)).toBe('Continue course');
    expect(buildQuickActions(null, 'ios')[0].params.href).toBe('/courses');
  });

  it('republishes only when the course changes', async () => {
    expect(await syncQuickActions({ id: 'c1', title: 'Biology' })).toBe(true);
    expect(await syncQuickActions({ id: 'c1', title: 'Biology' })).toBe(false);
    expect(await syncQuickActions({ id: 'c2', title: 'Physics' })).toBe(true);
    expect(mockSetItems).toHaveBeenCalledTimes(2);
    expect((mockSetItems.mock.calls[1][0] as any[])[0].title).toBe('Continue Physics');
  });

  it('drops the course title on sign-out', async () => {
    await syncQuickActions({ id: 'c1', title: 'Biology' });
    await clearQuickActions();
    expect((mockSetItems.mock.calls[1][0] as any[])[0].title).toBe('Continue course');
  });

  it('does nothing on web', async () => {
    (Platform as any).OS = 'web';
    expect(await syncQuickActions({ id: 'c1', title: 'Biology' })).toBe(false);
    expect(mockSetItems).not.toHaveBeenCalled();
  });

  it('delivers the launch action and later taps, and unsubscribes', () => {
    mockQuickActions.initial = { id: 'new_quiz', params: { href: '/quiz' } };
    const seen: (string | null)[] = [];
    const stop = listenForQuickActions((a) => seen.push(quickActionToRoute(a)));
    mockListener?.({ id: 'ask_kito', params: { href: '/ai-helper' } });
    expect(seen).toEqual(['/quiz', '/ai-helper']);
    stop();
    expect(mockRemove).toHaveBeenCalled();
  });
});

describe('Siri hand-off', () => {
  const now = 1_800_000_000_000;
  const payload = (url: string, at = now - 1000) => JSON.stringify({ url, at });

  it('parses a fresh link', () => {
    expect(parsePendingIntentLink(payload('learnrithm://quiz?topic=Algebra'), now)).toBe('/quiz?topic=Algebra');
  });

  it('ignores stale, future, malformed or foreign links', () => {
    expect(parsePendingIntentLink(payload('learnrithm://quiz', now - PENDING_INTENT_MAX_AGE_MS - 1), now)).toBeNull();
    expect(parsePendingIntentLink(payload('learnrithm://quiz', now + 10 * 60_000), now)).toBeNull();
    expect(parsePendingIntentLink('not json', now)).toBeNull();
    expect(parsePendingIntentLink(payload('https://example.com'), now)).toBeNull();
    expect(parsePendingIntentLink(null, now)).toBeNull();
  });

  it('consumes the stored link exactly once', () => {
    mockStore[PENDING_INTENT_LINK_KEY] = payload('learnrithm://course/detail/c9');
    expect(consumePendingIntentRoute(now)).toBe('/course/detail/c9');
    expect(mockStore[PENDING_INTENT_LINK_KEY]).toBeUndefined();
    expect(consumePendingIntentRoute(now)).toBeNull();
  });

  it('returns null on binaries without the App Group bridge', () => {
    mockHasStorage = false;
    mockStore[PENDING_INTENT_LINK_KEY] = payload('learnrithm://quiz');
    expect(consumePendingIntentRoute(now)).toBeNull();
  });
});

describe('native sources', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path');
  const root = path.resolve(__dirname, '../../../..');
  const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

  it('shares the App Group, keys and links between Swift and JS', () => {
    const swift = read('targets/widgets/_shared/LearnrithmIntents.swift');
    const app = JSON.parse(read('app.json'));
    expect(swift).toContain(`"${app.ios.entitlements['com.apple.security.application-groups'][0]}"`);
    expect(swift).toContain(`intentPendingLinkKey = "${PENDING_INTENT_LINK_KEY}"`);
    const links = swift.match(/learnrithm:\/\/[a-z-]+(?=["/\\])/g) ?? [];
    expect(links.length).toBeGreaterThanOrEqual(4);
    links
      .filter((l: string) => !l.endsWith('course'))
      .forEach((l: string) => expect(deepLinkToRoute(l)).not.toBeNull());
    // Compiled into the widget extension too: must stay extension-safe.
    expect(swift).not.toContain('UIApplication');
  });

  it('registers the scanner module, shortcuts plugin and camera string', () => {
    const cfg = JSON.parse(read('modules/learnrithm-live-activity/expo-module.config.json'));
    expect(cfg.apple.modules).toContain('LearnrithmScannerModule');
    expect(cfg.android.modules).toContain('expo.modules.learnrithmliveactivity.LearnrithmScannerModule');
    const app = JSON.parse(read('app.json'));
    expect(app.plugins).toContain('./plugins/withAndroidStaticShortcuts.js');
    expect(app.ios.infoPlist.NSCameraUsageDescription).toMatch(/scan/i);
    expect(app.scheme).toBe('learnrithm');
  });
});
