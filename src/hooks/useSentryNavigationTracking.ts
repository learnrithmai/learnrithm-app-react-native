// src/hooks/useSentryNavigationTracking.ts
import { useEffect, useRef } from 'react';
import { usePathname } from 'expo-router';
import * as Sentry from '@sentry/react-native';

/**
 * Hook to automatically track navigation with Sentry
 * Creates transactions and breadcrumbs for navigation events
 */
export const useSentryNavigationTracking = (): void => {
  const pathname = usePathname();
  const previousPathname = useRef<string | null>(null);
  const transactionRef = useRef<Sentry.Transaction | null>(null);

  useEffect(() => {
    // Skip initial mount (avoid logging the first screen twice)
    if (previousPathname.current === null) {
      previousPathname.current = pathname;
      return;
    }

    // Only log when pathname actually changes
    if (pathname !== previousPathname.current) {
      // Finish previous transaction if exists
      if (transactionRef.current) {
        transactionRef.current.finish();
      }

      // Create new navigation transaction
      const transaction = Sentry.startTransaction({
        op: 'navigation',
        name: `Navigate to ${pathname}`,
      });

      transactionRef.current = transaction;

      // Convert pathname to readable screen name
      const screenName = pathnameToScreenName(pathname);

      // Add breadcrumb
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

      // Set navigation context
      Sentry.setContext('navigation', {
        currentRoute: pathname,
        currentScreen: screenName,
        previousRoute: previousPathname.current,
        timestamp: new Date().toISOString(),
      });

      // Update previous pathname
      previousPathname.current = pathname;
    }
  }, [pathname]);

  // Cleanup transaction on unmount
  useEffect(() => {
    return () => {
      if (transactionRef.current) {
        transactionRef.current.finish();
      }
    };
  }, []);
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
    const transaction = Sentry.startTransaction({
      op: 'navigation',
      name: `Navigate to ${screenName}`,
    });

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

    Sentry.setContext('navigation', {
      currentScreen: screenName,
      previousScreen: fromScreen,
      timestamp: new Date().toISOString(),
    });

    return () => {
      transaction.finish();
    };
  }, [screenName, fromScreen]);
};