/**
 * Home-screen quick actions (iOS long-press menu, Android app shortcuts)
 * through expo-quick-actions.
 *
 *  - iOS: all four are set from JS (they persist after the first launch).
 *    "Learn with Olivia" took the fourth slot from "Ask Kito" (iOS shows four;
 *    Kito is one tap away on the dashboard).
 *  - Android: "New quiz", "Snap notes" and "Learn with Olivia" are static shortcuts
 *    declared in the manifest (plugins/withAndroidStaticShortcuts.js), so
 *    only the dynamic "Continue {course}" is set here — setting the others
 *    too would list them twice.
 *
 * expo-quick-actions resolves setItems() as a no-op when its native module
 * is not in the binary, so this is safe on current store builds.
 */
import { Platform } from 'react-native';
import { courseRoute } from '@/lib/widgets/constants';
import { QUICK_ACTION_IDS, SHORTCUT_ROUTES } from './constants';

export interface QuickActionItem {
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  params: { href: string };
}

export interface ShortcutCourse {
  id: string;
  title: string;
}

const MAX_TITLE = 28;

export function continueTitle(course: ShortcutCourse | null | undefined): string {
  const title = course?.title?.trim();
  if (!title) return 'Continue course';
  const short = title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1).trimEnd()}…` : title;
  return `Continue ${short}`;
}

export function buildQuickActions(
  course: ShortcutCourse | null | undefined,
  platform: string = Platform.OS
): QuickActionItem[] {
  const ios = platform === 'ios';
  const continueItem: QuickActionItem = {
    id: QUICK_ACTION_IDS.continueCourse,
    title: continueTitle(course),
    ...(course?.id ? {} : { subtitle: 'Pick up where you left off' }),
    icon: ios ? 'symbol:book.fill' : 'shortcut_course',
    params: { href: course?.id ? courseRoute(course.id) : SHORTCUT_ROUTES.continueCourse },
  };
  if (!ios) return [continueItem];
  return [
    continueItem,
    {
      id: QUICK_ACTION_IDS.newQuiz,
      title: 'New quiz',
      icon: 'symbol:questionmark.circle.fill',
      params: { href: SHORTCUT_ROUTES.newQuiz },
    },
    {
      id: QUICK_ACTION_IDS.snapNotes,
      title: 'Snap notes',
      subtitle: 'Turn a page into a quiz',
      icon: 'symbol:doc.viewfinder',
      params: { href: SHORTCUT_ROUTES.snapNotes },
    },
    {
      id: QUICK_ACTION_IDS.learnOlivia,
      title: 'Learn with Olivia',
      subtitle: 'Live lesson with your AI teacher',
      icon: 'symbol:person.wave.2.fill',
      params: { href: SHORTCUT_ROUTES.learnOlivia },
    },
  ];
}

function getQuickActionsLib(): typeof import('expo-quick-actions') | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-quick-actions');
  } catch {
    return null;
  }
}

let lastKey = '';

/** Re-publish the menu; cheap to call whenever the current course changes. */
export async function syncQuickActions(course: ShortcutCourse | null | undefined): Promise<boolean> {
  const lib = getQuickActionsLib();
  if (!lib) return false;
  const items = buildQuickActions(course);
  const key = JSON.stringify(items);
  if (key === lastKey) return false;
  try {
    await lib.setItems(items as any);
    lastKey = key;
    return true;
  } catch (error) {
    console.warn('[shortcuts] quick actions update failed:', error);
    return false;
  }
}

/** Signed out: nothing personal on the home screen. */
export async function clearQuickActions(): Promise<void> {
  lastKey = '';
  const lib = getQuickActionsLib();
  if (!lib) return;
  try {
    await lib.setItems(buildQuickActions(null) as any);
  } catch {
    /* best effort */
  }
}

export function __resetQuickActionsForTests() {
  lastKey = '';
}

/** Listen for taps (cold start + while running). Returns an unsubscribe. */
export function listenForQuickActions(onAction: (action: { id?: string; params?: any }) => void): () => void {
  const lib = getQuickActionsLib();
  if (!lib) return () => {};
  try {
    if (lib.initial) onAction(lib.initial as any);
    const sub = lib.addListener((action: any) => onAction(action));
    return () => sub?.remove?.();
  } catch {
    return () => {};
  }
}
