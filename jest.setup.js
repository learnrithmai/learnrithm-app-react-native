/**
 * Jest Setup File - Simplified version without out-of-scope variables
 */

// Mock @sentry/react-native — the real module accesses NativeModules.RNSentry
// which doesn't exist in the jsdom/Node test env. A recursive Proxy returns a
// jest.fn() for ANY property access (Sentry.init, Sentry.captureException,
// Sentry.ReactNative.*, etc.) so anything that imports it (e.g. lib/api/client)
// works in tests without the native module.
jest.mock('@sentry/react-native', () => {
  const handler = {
    get: () => new Proxy(jest.fn(), handler),
  };
  return new Proxy({}, handler);
});

// Mock React Native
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
  // Add type exports
  ViewStyle: {},
  TextStyle: {},
  ImageStyle: {},
  Alert: {
    alert: jest.fn(),
    prompt: jest.fn(),
  },
  Platform: {
    OS: 'ios',
    select: jest.fn((obj) => obj.ios || obj.android || obj.default),
    Version: '0.0.1',
    isTesting: true,
  },
  // react-native exposes a Performance observer in newer RN; performanceMonitoring.ts
  // imports it. Stub it so the import resolves in the test env.
  Performance: function MockPerformance() {},
  StyleSheet: {
    create: jest.fn((styles) => styles),
    flatten: jest.fn((style) => style),
    compose: jest.fn((...styles) => styles.flat()),
    hairlineWidth: 1,
    NamedStyles: jest.fn(),
  },
  Dimensions: {
    get: jest.fn(() => ({ width: 375, height: 812 })),
  },
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
  // Add AppState export
  get AppState() {
    return {
      currentState: 'active',
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    };
  },
  Linking: {
    openURL: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
  InteractionManager: {
    runAfterInteractions: jest.fn((task) => Promise.resolve(task())),
  },
  Keyboard: {
    addListener: jest.fn(),
    removeListener: jest.fn(),
    dismiss: jest.fn(),
  },
  PixelRatio: {
    get: jest.fn(() => 1),
    getPixelSizeForLayoutSize: jest.fn((size) => size),
    getFontScale: jest.fn(() => 1),
    roundToNearestPixel: jest.fn((pixel) => pixel),
  },
  Share: {
    share: jest.fn(),
  },
  Animated: {
    View: 'Animated.View',
    Text: 'Animated.Text',
    Image: 'Animated.Image',
    ScrollView: 'Animated.ScrollView',
    Value: class MockValue {
      constructor(value = 0) {
        this._value = value;
      }
      setValue(value) { this._value = value; }
    },
    timing: () => ({ start: jest.fn() }),
    spring: () => ({ start: jest.fn() }),
    createAnimatedComponent: (component) => component,
  },
}));

// Mock AsyncStorage with proper structure
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  getAllKeys: jest.fn(),
  multiGet: jest.fn(),
  multiSet: jest.fn(),
  multiRemove: jest.fn(),
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  },
}));

// Mock react-native-reanimated
jest.mock('react-native-reanimated', () => {
  const React = require('react');

  // Mock animation builder
  const createMockAnimation = () => ({
    delay: jest.fn(() => createMockAnimation()),
    duration: jest.fn(() => createMockAnimation()),
    springify: jest.fn(() => createMockAnimation()),
    damping: jest.fn(() => createMockAnimation()),
    mass: jest.fn(() => createMockAnimation()),
    stiffness: jest.fn(() => createMockAnimation()),
    randomDelay: jest.fn(() => createMockAnimation()),
  });

  return {
    View: ({ children, ...props }) => React.createElement('reanimated-view', props, children),
    Text: ({ children, ...props }) => React.createElement('reanimated-text', props, children),
    createAnimatedComponent: (component) => component,
    useAnimatedStyle: jest.fn((style) => style),
    useSharedValue: jest.fn((value) => ({ value })),
    withTiming: jest.fn((toValue) => toValue),
    withSpring: jest.fn((toValue) => toValue),
    useAnimatedScrollHandler: jest.fn((handler) => handler),
    FadeIn: createMockAnimation(),
    FadeInDown: createMockAnimation(),
    FadeInUp: createMockAnimation(),
    FadeOut: createMockAnimation(),
    FadeOutDown: createMockAnimation(),
    FadeOutUp: createMockAnimation(),
    ZoomIn: createMockAnimation(),
    ZoomOut: createMockAnimation(),
    SlideInRight: createMockAnimation(),
    SlideInLeft: createMockAnimation(),
    SlideInUp: createMockAnimation(),
    SlideInDown: createMockAnimation(),
    SlideOutRight: createMockAnimation(),
    SlideOutLeft: createMockAnimation(),
    default: { call: () => {} },
  };
});

// Mock expo modules
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: 'LinearGradient',
}));

jest.mock('expo-device', () => ({
  isDevice: true,
}));

jest.mock('expo-constants', () => ({
  expoConfig: {
    extra: {
      eas: { projectId: 'test-project-id' },
    },
  },
}));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'test-token' })),
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  // The tap-response listener was missing from this mock, which made any
  // spyOn(Notifications, 'addNotificationResponseReceivedListener') throw
  // (property undefined) and two useExpoNotifications cleanup tests fail.
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
  clearLastNotificationResponse: jest.fn(),
}));

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: '/tmp/documents/',
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: 'SafeAreaProvider',
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: jest.fn(() => ({
    top: 44,
    bottom: 34,
    left: 0,
    right: 0,
  })),
}));

jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: 'GestureDetector',
  GestureHandlerRootView: 'GestureHandlerRootView',
  Gesture: {
    Tap: jest.fn(),
    Pan: jest.fn(),
    Pinch: jest.fn(),
  },
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
  MaterialIcons: 'MaterialIcons',
  FontAwesome: 'FontAwesome',
}));

// Global setup
global.__DEV__ = true;
process.env.EXPO_PUBLIC_API_URL = 'https://test-api.example.com/api/v2';
process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID = 'pro';
// The mascot is drawn with react-native-svg, which needs native Touchable
// internals that the per-test react-native mocks do not provide.
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Svg: 'Svg',
  Circle: 'Circle',
  Ellipse: 'Ellipse',
  Path: 'Path',
  G: 'G',
  Rect: 'Rect',
}));

// Tests care about what the mascot says, not how it is drawn or animated.
jest.mock('@/components/mascot/Mascot', () => ({ __esModule: true, default: 'Mascot' }));
jest.mock('@/components/mascot/MascotSays', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ text, detail }) =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement('Text', null, text),
        detail ? React.createElement('Text', null, detail) : null,
      ),
  };
});
