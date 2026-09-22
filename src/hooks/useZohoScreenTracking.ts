// src/hooks/useZohoScreenTracking.ts
import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { setZohoPageTitle } from '@/services/zohoSalesIQ';

/** Exact-route titles shown to agents in the SalesIQ console. */
const EXACT_TITLES: Record<string, string> = {
  '/': 'Welcome',
  '/auth/WelcomeScreen': 'Welcome',
  '/auth/SignInScreen': 'Sign In',
  '/auth/ForgotPasswordScreen': 'Forgot Password',
  '/auth/OAuthNameCollection': 'Profile Setup',
  '/dashboard': 'Dashboard',
  '/quiz': 'Quiz Home',
  '/leaderboard': 'Leaderboard',
  '/courses': 'Courses',
  '/ai-helper': 'AI Helper',
  '/assignments': 'Assignments',
  '/bookmarks': 'Bookmarks',
  '/bookmark-collections': 'Bookmark Collections',
  '/pricing': 'Pricing',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/streak': 'Streak',
};

/** Dynamic routes matched by prefix (order matters — first hit wins). */
const PREFIX_TITLES: [RegExp, string][] = [
  [/^\/onboarding/, 'Onboarding'],
  [/^\/auth\/signup/, 'Sign Up'],
  [/^\/quiz\/result\//, 'Quiz Result'],
  [/^\/quiz\/statistics/, 'Quiz Statistics'],
  [/^\/quiz\/group/, 'Group Quiz'],
  [/^\/quiz\/leaderboard/, 'Quiz Leaderboard'],
  [/^\/quiz\//, 'Quiz — Taking'],
  [/^\/course\//, 'Course'],
  [/^\/ai-helper\//, 'AI Helper — Chat'],
  [/^\/assignments\//, 'Assignment Detail'],
  [/^\/auth\//, 'Auth'],
];

/** Map an expo-router pathname to a human-readable screen title for the
 * SalesIQ visitor trail (agents see these as the pages the user visited). */
export function zohoScreenTitle(pathname: string): string {
  const path = (pathname || '').split('?')[0];
  const exact = EXACT_TITLES[path];
  if (exact) return exact;
  for (const [pattern, title] of PREFIX_TITLES) {
    if (pattern.test(path)) return title;
  }
  // Fallback: prettify the last segment ("/foo/bar-baz" → "Bar Baz")
  const last = path.split('/').filter(Boolean).pop();
  return last
    ? last.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'App';
}

/**
 * Report every screen change to Zoho SalesIQ as the visitor's current "page"
 * (mobile footprints — same shape as the web widget's page tracking, driven
 * by the Mobilisten setPageTitle bridge). Best-effort: the service drops
 * calls silently on web/Expo Go/unlinked builds, and awaits SDK init so the
 * cold-start screen is recorded even when it fires before init resolves.
 */
export const useZohoScreenTracking = (): void => {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    setZohoPageTitle(zohoScreenTitle(pathname));
  }, [pathname]);
};
