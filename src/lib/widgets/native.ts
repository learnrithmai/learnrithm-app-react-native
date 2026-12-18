/**
 * Feature detection for the native pieces. Every accessor returns null when
 * the running binary does not contain the module (current store builds,
 * Expo Go, web, tests), so callers simply no-op. Nothing here imports a
 * native library at module load: react-native-android-widget calls
 * TurboModuleRegistry.getEnforcing on import and would throw without it.
 */
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

export interface ExtensionStorageLike {
  set(key: string, value: string | number | undefined): void;
  /** Present on current @bacons/apple-targets; optional for older binaries. */
  get?(key: string): string | null;
  remove?(key: string): void;
}
export interface ExtensionStorageStatic {
  new (appGroup: string): ExtensionStorageLike;
  reloadWidget(name?: string): void;
}

/** iOS: @bacons/apple-targets' App Group UserDefaults bridge, if linked. */
export function getIosExtensionStorage(): ExtensionStorageStatic | null {
  if (Platform.OS !== 'ios') return null;
  try {
    const native = (globalThis as any)?.expo?.modules?.ExtensionStorage;
    if (!native) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@bacons/apple-targets').ExtensionStorage as ExtensionStorageStatic;
  } catch {
    return null;
  }
}

export interface ProgressStateRecord {
  progress: number;
  statusText: string;
  phase: string;
  deepLink: string;
  completed?: number;
  total?: number;
}

export interface LiveActivityNativeModule {
  areActivitiesEnabled(): boolean;
  listActivities(): { id: string; kind: string; refId: string }[];
  start(kind: string, refId: string, title: string, state: ProgressStateRecord): string | null;
  update(activityId: string, state: ProgressStateRecord): Promise<boolean>;
  end(activityId: string, state: ProgressStateRecord, dismissAfterSeconds: number): Promise<boolean>;
  endAll(kind: string | null): Promise<void>;
  /** Assignment-due countdown (newer binaries only). dueAt = epoch seconds. */
  startAssignment?(assignmentId: string, title: string, dueAt: number): string | null;
  endAssignment?(assignmentId: string, submitted: boolean): Promise<boolean>;
  listAssignmentActivities?(): { id: string; assignmentId: string; dueAt: number }[];
  /** Study lock countdown (newer binaries only). endsAt = epoch seconds. */
  startStudySession?(sessionId: string, title: string, endsAt: number): string | null;
  endStudySession?(completed: boolean): Promise<boolean>;
  addListener(
    event: 'onPushToken' | 'onActivityEnded',
    listener: (payload: { activityId: string; pushToken?: string; kind: string; refId: string }) => void
  ): { remove(): void };
}

/** iOS: the local modules/learnrithm-live-activity Expo module, if linked. */
export function getLiveActivityModule(): LiveActivityNativeModule | null {
  if (Platform.OS !== 'ios') return null;
  try {
    // Lazy so merely importing this file never touches expo-modules-core.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return requireOptionalNativeModule('LearnrithmLiveActivity') as LiveActivityNativeModule | null;
  } catch {
    return null;
  }
}

/** Android: true only when react-native-android-widget's native side is linked. */
export function hasAndroidWidgetNative(): boolean {
  if (Platform.OS !== 'android') return false;
  try {
    return Boolean(TurboModuleRegistry.get('AndroidWidget') || NativeModules.AndroidWidget);
  } catch {
    return false;
  }
}

/** Android: the widget library, loaded lazily and only when linked. */
export function getAndroidWidgetLib(): typeof import('react-native-android-widget') | null {
  if (!hasAndroidWidgetNative()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-android-widget');
  } catch {
    return null;
  }
}

export interface DueNotificationNativeModule {
  isEnabled(): boolean;
  /** dueAt = epoch seconds. Returns false when it could not be shown. */
  show(assignmentId: string, title: string, dueAt: number): boolean;
  markSubmitted(assignmentId: string, title: string): void;
  cancel(assignmentId: string): void;
}

/** Android: the pinned assignment-due countdown from the same local module, if linked. */
export function getDueNotificationModule(): DueNotificationNativeModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return requireOptionalNativeModule('LearnrithmDueNotification') as DueNotificationNativeModule | null;
  } catch {
    return null;
  }
}
