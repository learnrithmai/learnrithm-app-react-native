/**
 * Turns whatever a shortcut hands us (a learnrithm:// link from Siri, an
 * href or id from a home-screen quick action) into an in-app route, and
 * refuses anything that is not one of ours.
 */
import { APP_SCHEME, QUICK_ACTION_IDS, SHORTCUT_ROUTES } from './constants';

const ALLOWED_PREFIXES = ['/quiz', '/course/detail/', '/courses', '/dashboard', '/ai-helper', '/scan-notes', '/study-lock', '/streak', '/course/tutor'];

export function isAllowedRoute(route: string): boolean {
  if (!route.startsWith('/') || route.startsWith('//')) return false;
  const path = route.split('?')[0];
  return ALLOWED_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? path.startsWith(prefix) && path.length > prefix.length : path === prefix
  );
}

/** "learnrithm://quiz?topic=Biology" → "/quiz?topic=Biology"; null when not routable. */
export function deepLinkToRoute(link: unknown): string | null {
  if (typeof link !== 'string') return null;
  const trimmed = link.trim();
  if (!trimmed) return null;
  let route: string;
  if (trimmed.startsWith(`${APP_SCHEME}://`)) {
    route = `/${trimmed.slice(APP_SCHEME.length + 3).replace(/^\/+/, '')}`;
  } else if (trimmed.startsWith('/')) {
    route = trimmed;
  } else {
    return null;
  }
  return isAllowedRoute(route) ? route : null;
}

export interface QuickActionLike {
  id?: string;
  params?: Record<string, unknown> | null;
}

/** Route for a tapped quick action: its href when valid, else by id. */
export function quickActionToRoute(action: QuickActionLike | null | undefined): string | null {
  if (!action) return null;
  const fromHref = deepLinkToRoute(action.params?.href);
  if (fromHref) return fromHref;
  switch (action.id) {
    case QUICK_ACTION_IDS.continueCourse:
      return SHORTCUT_ROUTES.continueCourse;
    case QUICK_ACTION_IDS.newQuiz:
      return SHORTCUT_ROUTES.newQuiz;
    case QUICK_ACTION_IDS.snapNotes:
      return SHORTCUT_ROUTES.snapNotes;
    case QUICK_ACTION_IDS.askKito:
      return SHORTCUT_ROUTES.askKito;
    case QUICK_ACTION_IDS.learnOlivia:
      return SHORTCUT_ROUTES.learnOlivia;
    default:
      return null;
  }
}
