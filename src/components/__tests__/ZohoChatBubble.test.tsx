/**
 * ZohoChatBubble tests (BUG-001 / BUG-009 quick wins).
 *
 * The SDK's native launcher has no size/label API, so our pill IS the
 * launcher. These tests pin its user-visible contract:
 *   - hidden until the SDK reports ready, then visibly + accessibly labeled
 *     as customer support (NOT an AI assistant)
 *   - SDK init config: native launcher hidden, chat window titled
 *     "Customer Support"
 *   - tap (no drag) opens the support chat; drag does not
 *   - ✕ dismisses the launcher for the session; a remount (new session)
 *     brings it back
 *
 * Harness notes:
 *   - The react-native mock here REPLACES the global one from jest.setup.js
 *     (which lacks useWindowDimensions/PixelRatio that the theme pipeline
 *     needs). Mock factories must not touch module-scope `let`s — factories
 *     run eagerly at first require, before module-scope initializers execute
 *     (TDZ); mutable state lives inside the factory closure (__mockState).
 *   - React, @testing-library/react-native and the component are all imported
 *     statically (ONE module registry). jest-circus forbids requiring RNTL
 *     inside tests (it registers hooks), and mixing a fresh component with a
 *     static RNTL crashes on two react copies ("dispatcher null"). No
 *     jest.resetModules(), therefore the service's init-once promise is
 *     shared across this file: mock-call assertions use toHaveBeenCalledWith
 *     (count-agnostic), and the "SDK unavailable → renders nothing" case
 *     lives in src/services/__tests__/zohoSalesIQ.test.ts (the component's
 *     !ready gate is the same `return null` path exercised in the first test).
 *
 * Usage: npm run test -- ZohoChatBubble.test.tsx
 */
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import ZohoChatBubble from '../ZohoChatBubble';

jest.mock('react-native', () => {
  const state = {
    os: 'ios',
    window: { width: 375, height: 812 },
  };
  return {
    __mockState: state,
    Platform: {
      get OS() {
        return state.os;
      },
      select: (obj: Record<string, unknown>) => obj[state.os] ?? obj.ios,
    },
    StyleSheet: {
      create: (s: unknown) => s,
      hairlineWidth: 1,
      flatten: (s: unknown) => s,
      compose: (...styles: unknown[]) => styles.flat(),
    },
    View: 'View',
    Text: 'Text',
    TouchableOpacity: 'TouchableOpacity',
    useWindowDimensions: () => ({ ...state.window }),
    Dimensions: { get: () => ({ ...state.window, scale: 1, fontScale: 1 }) },
    PixelRatio: { get: () => 2, getFontScale: () => 1 },
  };
});

// The global jest.setup.js AsyncStorage mock returns undefined from getItem,
// which crashes the component's `.then` chains — override with promise fns.
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve(undefined)),
    removeItem: jest.fn(() => Promise.resolve(undefined)),
  },
}));

// Only the native SDK is faked — the REAL service (and SUPPORT_WIDGET) is
// under test transitively, so its strings flow through untouched.
jest.mock('@react-native-zohosalesiq/mobilisten', () => ({
  ZohoSalesIQ: {
    initialize: jest.fn(() => Promise.resolve()),
    registerVisitor: jest.fn(),
    openChat: jest.fn(),
    setChatTitle: jest.fn(),
    setConversationListTitle: jest.fn(),
    setThemeColorforiOS: jest.fn(),
    Launcher: {
      show: jest.fn(),
      VisibilityMode: { NEVER: 'LAUNCHER_VISIBILITY_MODE_NEVER' },
    },
  },
}));

function sdk() {
  return require('@react-native-zohosalesiq/mobilisten').ZohoSalesIQ as {
    initialize: jest.Mock;
    openChat: jest.Mock;
    setChatTitle: jest.Mock;
    Launcher: { show: jest.Mock };
  };
}

const renderBubble = () => render(React.createElement(ZohoChatBubble));

const A11Y_LAUNCHER = 'Customer support';
const A11Y_DISMISS = 'Hide customer support chat button';

describe('ZohoChatBubble (custom support launcher)', () => {
  it('stays hidden until the SDK reports ready, and wires the BUG-001/009 init config', async () => {
    const { queryByLabelText, getByLabelText } = renderBubble();

    // Sync first paint: async SDK init hasn't resolved yet → nothing rendered.
    expect(queryByLabelText(A11Y_LAUNCHER)).toBeNull();

    await waitFor(() => {
      expect(getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });

    // BUG-001: the native launcher never renders — our pill is the launcher.
    expect(sdk().Launcher.show).toHaveBeenCalledWith('LAUNCHER_VISIBILITY_MODE_NEVER');
    // BUG-009: the opened chat window is titled "Customer Support".
    expect(sdk().setChatTitle).toHaveBeenCalledWith('Customer Support');
  });

  it('labels itself as support, visibly and accessibly (BUG-009)', async () => {
    const { getByText, getByLabelText } = renderBubble();

    await waitFor(() => {
      expect(getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });

    // Visible text is the unambiguous "Support", not a chatbot-ish label.
    expect(getByText('Support')).toBeTruthy();
    expect(getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
  });

  it('drag (release after movement) does not open the chat', async () => {
    const { getByLabelText } = renderBubble();

    await waitFor(() => {
      expect(getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });
    const pill = getByLabelText(A11Y_LAUNCHER);

    fireEvent(pill, 'responderGrant', { nativeEvent: { pageX: 100, pageY: 200 } });
    fireEvent(pill, 'responderRelease', { nativeEvent: { pageX: 100, pageY: 380 } });

    expect(sdk().openChat).not.toHaveBeenCalled();
  });

  it('tap (release without drag) opens the support chat', async () => {
    const { getByLabelText } = renderBubble();

    await waitFor(() => {
      expect(getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });
    const pill = getByLabelText(A11Y_LAUNCHER);

    fireEvent(pill, 'responderGrant', { nativeEvent: { pageX: 100, pageY: 200 } });
    fireEvent(pill, 'responderRelease', { nativeEvent: { pageX: 100, pageY: 200 } });

    expect(sdk().openChat).toHaveBeenCalledTimes(1);
  });

  it('✕ dismisses the launcher for the session (BUG-001/009 dismissibility)', async () => {
    const { getByLabelText, queryByLabelText } = renderBubble();

    await waitFor(() => {
      expect(getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByLabelText(A11Y_DISMISS));
    });

    expect(queryByLabelText(A11Y_LAUNCHER)).toBeNull();
    expect(queryByLabelText(A11Y_DISMISS)).toBeNull();
  });

  it('dismissal is session-scoped: a remount (new session) brings the launcher back', async () => {
    const first = renderBubble();
    await waitFor(() => {
      expect(first.getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });
    await act(async () => {
      fireEvent.press(first.getByLabelText(A11Y_DISMISS));
    });
    expect(first.queryByLabelText(A11Y_LAUNCHER)).toBeNull();
    first.unmount();

    // Fresh mount = fresh session state (dismissal is in-memory, not persisted).
    const second = renderBubble();
    await waitFor(() => {
      expect(second.getByLabelText(A11Y_LAUNCHER)).toBeTruthy();
    });
  });
});
