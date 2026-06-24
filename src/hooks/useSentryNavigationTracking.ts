// src/hooks/useSentryNavigationTracking.ts
import { useEffect, useRef } from 'react';
import { usePathname } from 'expo-router';

// Make Sentry import optional
let Sentry: any = null;
try {
  Sentry = require('@sentry/react-native');
  console.log('[SentryNavigation] Sentry loaded successfully');
} catch (error) {
  console.warn('[SentryNavigation] Sentry not available:', error?.message || error);
}

/**
 * Hook to automatically track navigation with Sentry
 * Creates breadcrumbs and contexts for navigation events
 */
export const useSentryNavigationTracking = (): void => {
  const pathname = usePathname();
  const previousPathname = useRef<string | null>(null);

  useEffect(() => {
    // Skip if Sentry is not available
    if (!Sentry) {
      return;
    }

    // Skip initial mount (avoid logging the first screen twice)
    if (previousPathname.current === null) {
      previousPathname.current = pathname;
      return;
    }

    // Only log when pathname actually changes
    if (pathname !== previousPathname.current) {
      try {
        // Convert pathname to readable screen name
        const screenName = pathnameToScreenName(pathname);

        // Add breadcrumb
        if (Sentry.addBreadcrumb) {
          Sentry.addBreadcrumb({
            category: 'navigation',
            message: `Navigated from ${previousPathname.current || 'app start'} to ${screenName}`,
            level: 'info',
            data: {
              from: previousPathname.current || 'app start',
              to: pathname,
              screenName: screenName,
              timestamp: new Date().toISOString(),
            },
          });
        }

        // Set navigation context
        if (Sentry.setContext) {
          Sentry.setContext('navigation', {
            currentRoute: pathname,
            currentScreen: screenName,
            previousRoute: previousPathname.current,
            timestamp: new Date().toISOString(),
          });
        }

        // Update previous pathname
        previousPathname.current = pathname;
      } catch (error) {
        console.warn('[SentryNavigation] Error tracking navigation:', error);
      }
    }
  }, [pathname]);
};

/**
 * Convert pathname to human-readable screen name
 */
const pathnameToScreenName = (pathname: string): string => {
  if (pathname === '/' || pathname === '') {
    return 'HomeScreen';
  }

  const cleanPath = pathname.replace(/^\//, '');
  const segments = cleanPath.split('/');
  const lastSegment = segments[segments.length - 1];

  if (lastSegment.startsWith(':')) {
    return `${segments[segments.length - 2] || 'Screen'}_Detail`;
  }

  return lastSegment
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
};

/**
 * Hook to manually log navigation events
 * Use this for non-router navigation or special cases
 */
export const useManualNavigationTracking = (screenName: string, fromScreen?: string): void => {
  useEffect(() => {
    // Skip if Sentry is not available
    if (!Sentry) {
      return;
    }

    try {
      if (Sentry.addBreadcrumb) {
        Sentry.addBreadcrumb({
          category: 'navigation',
          message: `Navigated from ${fromScreen || 'unknown'} to ${screenName}`,
          level: 'info',
          data: {
            to: screenName,
            from: fromScreen || 'unknown',
            manual: true,
            timestamp: new Date().toISOString(),
          },
        });
      }

      if (Sentry.setContext) {
        Sentry.setContext('navigation', {
          currentScreen: screenName,
          previousScreen: fromScreen,
          timestamp: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.warn('[SentryNavigation] Error in manual tracking:', error);
    }
  }, [screenName, fromScreen]);
};