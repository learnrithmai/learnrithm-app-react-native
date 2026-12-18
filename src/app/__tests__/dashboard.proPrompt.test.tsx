/**
 * Dashboard "Go Pro" prompt gating tests (BUG-022).
 *
 * Bug: the dashboard header rendered the "Go Pro" upgrade button
 * unconditionally, so paying users kept seeing an upgrade prompt.
 *
 * Pinned behavior:
 *  - free user            → "Go Pro" prompt shown, no Pro badge
 *  - Pro user (AuthContext.isPro) → prompt hidden, Pro status badge shown
 *  - RevenueCat entitlement arriving mid-session (purchase/renewal/restore
 *    pushed through the customerInfo listener) → prompt hides WITHOUT a
 *    remount, and the backend-verified refresh runs.
 *
 * The RevenueCat service is NOT mocked here — only the native SDK under it —
 * so the customerInfo → subscribeToCustomerInfo → getSubscriptionStatus
 * chain is exercised for real.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

// ── Router: capture push, run useFocusEffect callbacks like a real focus ──
const mockRouterPush = jest.fn();

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useRouter: () => ({
      push: mockRouterPush,
      replace: jest.fn(),
      back: jest.fn(),
      dismiss: jest.fn(),
    }),
    useFocusEffect: (callback: () => void) => {
      React.useEffect(() => {
        callback();
      }, [callback]);
    },
  };
});

jest.mock('@/hooks/useProtectedRoute', () => ({
  useProtectedRoute: () => ({ isLoading: false, isAuthenticated: true }),
}));

// ── AuthContext: mutable Pro state + refresh spy ──────────────────────────
const mockRefreshSubscriptionStatus = jest.fn().mockResolvedValue(undefined);
const authState = { isPro: false };

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', name: 'Ada', email: 'ada@example.com' },
    isPro: authState.isPro,
    refreshSubscriptionStatus: mockRefreshSubscriptionStatus,
  }),
}));

// ── RevenueCat native SDK (the service itself stays real) ─────────────────
let sdkCustomerInfoListener: ((info: any) => void) | null = null;
let sdkCustomerInfo: any = { entitlements: { active: {} } };

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    setLogLevel: jest.fn(),
    configure: jest.fn(),
    getCustomerInfo: jest.fn(() => Promise.resolve(sdkCustomerInfo)),
    addCustomerInfoUpdateListener: jest.fn((listener: any) => {
      sdkCustomerInfoListener = listener;
    }),
    removeCustomerInfoUpdateListener: jest.fn(),
    logIn: jest.fn(),
    getOfferings: jest.fn().mockResolvedValue({ current: null }),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
  },
  LOG_LEVEL: { VERBOSE: 'VERBOSE', DEBUG: 'DEBUG', INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' },
}));

jest.mock('@/services/firebaseAnalytics', () => ({
  logPurchaseEvent: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/services/appsflyer', () => ({
  appsFlyerService: {
    getAppsFlyerUID: jest.fn().mockResolvedValue(null),
    setCustomerUserId: jest.fn().mockResolvedValue(undefined),
    unsetCustomerUserId: jest.fn().mockResolvedValue(undefined),
    logSubscription: jest.fn().mockResolvedValue(undefined),
    logPurchase: jest.fn().mockResolvedValue(undefined),
    logRegistration: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/services/usageLimitNotifications', () => ({
  sendProUpgradeNotification: jest.fn().mockResolvedValue(undefined),
}));

// ── Dashboard data + side-effect modules ──────────────────────────────────
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    getProgress: jest.fn().mockResolvedValue({ success: true, progress: { coursesGenerated: 0, quizzesGenerated: 0, averageScore: 0 } }),
    listDashboardCourses: jest.fn().mockResolvedValue({ success: true, courses: [] }),
    getDashboardResults: jest.fn().mockResolvedValue({ success: true, quizResults: [] }),
  },
}));

jest.mock('@/services/analytics', () => ({
  logEngagementEvent: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/services/dailyTasksNotificationService', () => ({
  scheduleDailyTasksReminder: jest.fn().mockResolvedValue(undefined),
}));

// ── Presentational children (irrelevant to the prompt logic) ──────────────
jest.mock('@/components/Logo', () => 'Logo');
jest.mock('@/components/RefreshAdBank', () => 'RefreshAdBank');
jest.mock('@/components/DailyTasksCard', () => 'DailyTasksCard');
jest.mock('@/components/QuestionOfTheDayCard', () => 'QuestionOfTheDayCard');
jest.mock('@/components/XpLevelHeader', () => 'XpLevelHeader');
jest.mock('@/components/StreakWeek', () => 'StreakWeek');
jest.mock('@/components/StreakBadge', () => 'StreakBadge');
jest.mock('@/components/StreakCelebration', () => 'StreakCelebration');
jest.mock('@/components/XpBadge', () => 'XpBadge');
jest.mock('@/components/xp/DashboardEconomy', () => ({ EconomyStatus: 'EconomyStatus', LeagueCard: 'LeagueCard', NextUnlockRow: 'NextUnlockRow' }));
jest.mock('@/components/WhatsAppJoinCard', () => 'WhatsAppJoinCard');
jest.mock('@/components/AppButton', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return function MockAppButton(props: any) {
    return (
      <TouchableOpacity onPress={props.onPress} disabled={props.disabled}>
        <Text>{props.title}</Text>
      </TouchableOpacity>
    );
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import Dashboard from '../dashboard';
import Purchases from 'react-native-purchases';

const mockGetCustomerInfo = Purchases.getCustomerInfo as jest.Mock;

const PRO_ENTITLEMENT_INFO = {
  entitlements: { active: { pro: { productIdentifier: 'learnrithm_yearly' } } },
};

beforeEach(() => {
  jest.clearAllMocks();
  authState.isPro = false;
  sdkCustomerInfo = { entitlements: { active: {} } };
  sdkCustomerInfoListener = null;
});

function renderDashboard() {
  return render(<Dashboard />);
}

describe('Dashboard Go Pro prompt (BUG-022)', () => {
  it('shows the upgrade prompt for a free user (no entitlement)', async () => {
    const utils = renderDashboard();

    await waitFor(() => {
      expect(utils.getByText('Go Pro')).toBeTruthy();
    });
    expect(utils.queryByText('Pro')).toBeNull();
  });

  it('hides the upgrade prompt and shows Pro status for a Pro user', async () => {
    authState.isPro = true;

    const utils = renderDashboard();

    await waitFor(() => {
      expect(utils.getByText('Pro')).toBeTruthy();
    });
    expect(utils.queryByText('Go Pro')).toBeNull();
  });

  it('hides the upgrade prompt when the RC entitlement is active even if backend flag lags', async () => {
    // Backend (AuthContext.isPro) hasn't caught up — webhook still in flight —
    // but the RC SDK already reports the entitlement as active.
    sdkCustomerInfo = PRO_ENTITLEMENT_INFO;

    const utils = renderDashboard();

    await waitFor(() => {
      expect(utils.getByText('Pro')).toBeTruthy();
    });
    expect(utils.queryByText('Go Pro')).toBeNull();
  });

  it('re-evaluates when RevenueCat pushes a customerInfo change (upgrade mid-session)', async () => {
    const utils = renderDashboard();

    // Starts free.
    await waitFor(() => {
      expect(utils.getByText('Go Pro')).toBeTruthy();
    });
    expect(mockGetCustomerInfo).toHaveBeenCalled();

    // User purchases: SDK pushes updated customer info through the listener.
    expect(sdkCustomerInfoListener).not.toBeNull();
    sdkCustomerInfo = PRO_ENTITLEMENT_INFO;
    sdkCustomerInfoListener!(sdkCustomerInfo);

    // Prompt disappears without any remount/navigation.
    await waitFor(() => {
      expect(utils.queryByText('Go Pro')).toBeNull();
    });
    expect(utils.getByText('Pro')).toBeTruthy();

    // And the backend-verified status was re-synced in the same tick.
    await waitFor(() => {
      expect(mockRefreshSubscriptionStatus).toHaveBeenCalled();
    });
  });

  it('revives the prompt if the entitlement goes away (refund/expiry pushed by RC)', async () => {
    sdkCustomerInfo = PRO_ENTITLEMENT_INFO;
    authState.isPro = true;

    const utils = renderDashboard();
    await waitFor(() => {
      expect(utils.getByText('Pro')).toBeTruthy();
    });

    // Entitlement expires: AuthContext flips false AND RC pushes the update.
    authState.isPro = false;
    sdkCustomerInfo = { entitlements: { active: {} } };
    sdkCustomerInfoListener!(sdkCustomerInfo);

    await waitFor(() => {
      expect(utils.getByText('Go Pro')).toBeTruthy();
    });
    expect(utils.queryByText('Pro')).toBeNull();
  });

  it('re-evaluates Pro status on screen focus (returning from the paywall)', async () => {
    const utils = renderDashboard();

    // Focus effect runs on mount (mocked router) — both the RC entitlement
    // check and the backend refresh must have been kicked off.
    await waitFor(() => {
      expect(mockGetCustomerInfo).toHaveBeenCalled();
      expect(mockRefreshSubscriptionStatus).toHaveBeenCalled();
    });
    expect(utils.getByText('Go Pro')).toBeTruthy();
  });

  it('keeps navigating to pricing when a free user taps Go Pro', async () => {
    const utils = renderDashboard();

    await waitFor(() => {
      expect(utils.getByText('Go Pro')).toBeTruthy();
    });

    fireEvent.press(utils.getByText('Go Pro'));

    expect(mockRouterPush).toHaveBeenCalledWith('/pricing');
  });
});
