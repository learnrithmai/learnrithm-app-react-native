/**
 * Assignment detail screen — BUG-023 tap→screen chain states.
 *
 * The email/deep-link target is /assignments/<id>. Whatever the entry state,
 * a signed-in student with a valid id must SEE the assignment; a signed-out
 * student must get a sign-in gate (and the route HELD for after sign-in) —
 * never a fake "not found" or a silent dashboard bounce; a genuinely
 * invalid/not-mine id must get an honest error with a working back path.
 */

import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The global jest.setup.js react-native mock lacks KeyboardAvoidingView (which
// this screen renders), so re-declare the RN mock locally with it included.
jest.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  ScrollView: 'ScrollView',
  TouchableOpacity: 'TouchableOpacity',
  TextInput: 'TextInput',
  Image: 'Image',
  Modal: 'Modal',
  Pressable: 'Pressable',
  FlatList: 'FlatList',
  SectionList: 'SectionList',
  ActivityIndicator: 'ActivityIndicator',
  Switch: 'Switch',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  ViewStyle: {},
  TextStyle: {},
  ImageStyle: {},
  Alert: { alert: jest.fn(), prompt: jest.fn() },
  Platform: { OS: 'ios', select: jest.fn((o: any) => o.ios || o.default), Version: '0.0.1' },
  Performance: function MockPerformance() {},
  StyleSheet: {
    create: jest.fn((styles: any) => styles),
    flatten: jest.fn((style: any) => style),
    compose: jest.fn((...styles: any[]) => styles.flat()),
    hairlineWidth: 1,
  },
  Dimensions: { get: jest.fn(() => ({ width: 375, height: 812 })) },
  AppState: { currentState: 'active', addEventListener: jest.fn(), removeEventListener: jest.fn() },
  Linking: { openURL: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn() },
  InteractionManager: { runAfterInteractions: jest.fn((t: any) => Promise.resolve(t())) },
  Keyboard: { addListener: jest.fn(), removeEventListener: jest.fn(), dismiss: jest.fn() },
  PixelRatio: { get: jest.fn(() => 1), getPixelSizeForLayoutSize: jest.fn((s: number) => s), roundToNearestPixel: jest.fn((p: number) => p) },
  Share: { share: jest.fn() },
  Animated: {
    View: 'Animated.View',
    Text: 'Animated.Text',
    timing: () => ({ start: jest.fn() }),
    spring: () => ({ start: jest.fn() }),
    createAnimatedComponent: (c: any) => c,
  },
}));

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => false);

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: mockCanGoBack,
  }),
  useLocalSearchParams: jest.fn(() => ({ assignmentId: 'a-1' })),
}));

const mockGetAssignment = jest.fn();
const mockGetAssignmentQuestions = jest.fn();
const mockSubmitAssignment = jest.fn();
const mockGetResults = jest.fn();

jest.mock('@/lib/api/client', () => ({
  assignmentApi: {
    getAssignment: (...args: any[]) => mockGetAssignment(...args),
    getAssignmentQuestions: (...args: any[]) => mockGetAssignmentQuestions(...args),
    submitAssignment: (...args: any[]) => mockSubmitAssignment(...args),
    getResults: (...args: any[]) => mockGetResults(...args),
  },
}));

const mockHoldPendingRoute = jest.fn().mockResolvedValue(undefined);

jest.mock('@/services/deepLinkRouter', () => ({
  holdPendingRoute: (...args: any[]) => mockHoldPendingRoute(...args),
}));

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

import AssignmentDetailScreen from '../[assignmentId]';

// The ad slot loads a WebView; screens' own behaviour is what is tested here.
jest.mock('@/components/HolaAdSlot', () => () => null);

const VALID_ASSIGNMENT = {
  id: 'a-1',
  title: 'Algebra basics quiz',
  courseSubject: 'Mathematics',
  dueDate: '2026-10-20T00:00:00.000Z',
  status: 'assigned',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack.mockReturnValue(false);
  mockGetAssignmentQuestions.mockResolvedValue({ success: true, questions: [] });
});

afterEach(() => {
  jest.restoreAllMocks();
});

/**
 * Make the screen's auth-wait sleeps (1.5s real timers) resolve on the
 * microtask queue so tests can exhaust the 20-try poll instantly. jest fake
 * timers are NOT usable here — RNTL's auto-cleanup hangs when React's act
 * scheduler timers are faked in jsdom.
 */
function mockImmediateAuthWait() {
  return jest.spyOn(global, 'setTimeout').mockImplementation(((cb: any) => {
    Promise.resolve().then(cb);
    return 0 as unknown as ReturnType<typeof setTimeout>;
  }) as any);
}

/** Flush pending microtask chains (the poll loop + fetch) to completion. */
async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i++) {
    await act(async () => {});
  }
}

describe('AssignmentDetailScreen — signed-in with a valid id (BUG-023)', () => {
  it('fetches and renders the assignment', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('tok');
    mockGetAssignment.mockResolvedValue({
      success: true,
      assignment: VALID_ASSIGNMENT,
    });

    const screen = render(<AssignmentDetailScreen />);

    await screen.findByText('Algebra basics quiz');
    expect(mockGetAssignment).toHaveBeenCalledWith('a-1');
    // A working session never needs the pending-route hold.
    expect(mockHoldPendingRoute).not.toHaveBeenCalled();
  });

  it('shows the graded score when the assignment is graded', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('tok');
    mockGetAssignment.mockResolvedValue({
      success: true,
      assignment: {
        ...VALID_ASSIGNMENT,
        grade: { score: 85, questionResults: [] },
      },
    });

    const screen = render(<AssignmentDetailScreen />);

    await screen.findByText('85%');
  });

  it('retries the fetch when the token appears mid-wait (session restoring at cold start)', async () => {
    // First read: no token yet (auth still restoring). Then a token appears.
    (AsyncStorage.getItem as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValue('tok');
    mockGetAssignment.mockResolvedValue({
      success: true,
      assignment: VALID_ASSIGNMENT,
    });

    const sleepSpy = mockImmediateAuthWait();
    try {
      const screen = render(<AssignmentDetailScreen />);

      // The gate shows first, then the poll finds the session and the
      // assignment loads — all within the poll window.
      await screen.findByText('Algebra basics quiz');
      expect(mockGetAssignment).toHaveBeenCalledWith('a-1');
      // A session materialized, so the pending-route hold never engaged.
      expect(mockHoldPendingRoute).not.toHaveBeenCalled();
    } finally {
      sleepSpy.mockRestore();
      await settle();
    }
  });
});

describe('AssignmentDetailScreen — signed out (BUG-023)', () => {
  it('shows a sign-in gate and NEVER fetches or bounces to the dashboard', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    const sleepSpy = mockImmediateAuthWait();
    try {
      const screen = render(<AssignmentDetailScreen />);

      await screen.findByText('Sign in to view this assignment');
      expect(mockGetAssignment).not.toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();

      // Exhaust the poll window (~30s compressed to microtasks) — still no
      // fetch, still no bounce.
      await settle();
      expect(mockGetAssignment).not.toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
    } finally {
      sleepSpy.mockRestore();
      await settle();
    }
  });

  it('holds the route for the next launch once the sign-in wait expires', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    const sleepSpy = mockImmediateAuthWait();
    try {
      const screen = render(<AssignmentDetailScreen />);

      await screen.findByText('Sign in to view this assignment');
      await settle();

      // After the poll window expires the route is held exactly once...
      expect(mockHoldPendingRoute).toHaveBeenCalledTimes(1);
      expect(mockHoldPendingRoute).toHaveBeenCalledWith('/assignments/a-1');
      // ...the gate stays up (never auto-navigated) and nothing was fetched.
      expect(screen.getByText('Sign in to view this assignment')).toBeTruthy();
      expect(mockGetAssignment).not.toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
    } finally {
      sleepSpy.mockRestore();
      await settle();
    }
  });

  it('the Sign In button routes to the sign-in screen', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    const screen = render(<AssignmentDetailScreen />);

    await screen.findByText('Sign in to view this assignment');
    fireEvent.press(screen.getByText('Sign In'));
    expect(mockPush).toHaveBeenCalledWith('/auth/SignInScreen');
  });
});

describe('AssignmentDetailScreen — expired session (401/403)', () => {
  it('shows the sign-in gate and holds the route instead of a fake not-found', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('expired-tok');
    mockGetAssignment.mockRejectedValue({
      response: { status: 401 },
      message: 'Request failed with status code 401',
    });

    const screen = render(<AssignmentDetailScreen />);

    await screen.findByText('Sign in to view this assignment');
    expect(mockHoldPendingRoute).toHaveBeenCalledWith('/assignments/a-1');
  });
});

describe('AssignmentDetailScreen — invalid / not-mine assignment', () => {
  it('shows an honest error (never the dashboard) and does not hold the route', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('tok');
    mockGetAssignment.mockRejectedValue({
      response: { status: 404 },
      message: 'Request failed with status code 404',
    });

    const screen = render(<AssignmentDetailScreen />);

    await screen.findByText('Request failed with status code 404');
    expect(mockHoldPendingRoute).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('the error back button replaces to /dashboard when there is nothing to pop (cold deep-link start)', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('tok');
    mockGetAssignment.mockRejectedValue({
      response: { status: 404 },
      message: 'Request failed with status code 404',
    });
    mockCanGoBack.mockReturnValue(false);

    const screen = render(<AssignmentDetailScreen />);
    await screen.findByText('Go Back');

    fireEvent.press(screen.getByText('Go Back'));
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/dashboard');
  });

  it('the error back button pops the stack when history exists', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('tok');
    mockGetAssignment.mockRejectedValue({
      response: { status: 404 },
      message: 'Request failed with status code 404',
    });
    mockCanGoBack.mockReturnValue(true);

    const screen = render(<AssignmentDetailScreen />);
    await screen.findByText('Go Back');

    fireEvent.press(screen.getByText('Go Back'));
    expect(mockBack).toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
