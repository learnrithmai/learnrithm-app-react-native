/**
 * Analytics Screen Tracking Hook
 *
 * Automatically tracks screen views using Expo Router's pathname.
 * Integrates with the centralized analytics service to log screen changes.
 *
 * Usage: Include in your root layout or specific screens to enable automatic tracking
 */

import { useEffect, useRef } from 'react';
import { usePathname } from 'expo-router';
import { logScreenView } from '../services/analytics';

/**
 * Hook to automatically track screen views
 * Logs screen changes to Firebase Analytics whenever the pathname changes
 */
export const useAnalyticsTracking = (): void => {
  const pathname = usePathname();
  const previousPathname = useRef<string | null>(null);

  useEffect(() => {
    // Skip initial mount (avoid logging the first screen twice)
    if (previousPathname.current === null) {
      previousPathname.current = pathname;
      return;
    }

    // Only log when pathname actually changes
    if (pathname !== previousPathname.current) {
      // Convert pathname to readable screen name
      const screenName = pathnameToScreenName(pathname);

      // Log the screen view
      logScreenView(screenName, pathname);

      // Update previous pathname
      previousPathname.current = pathname;
    }
  }, [pathname]);
};

/**
 * Convert pathname to human-readable screen name
 * @param pathname - The current pathname from expo-router
 * @returns A formatted screen name for analytics
 */
const pathnameToScreenName = (pathname: string): string => {
  // Handle root path
  if (pathname === '/' || pathname === '') {
    return 'HomeScreen';
  }

  // Remove leading slash and convert to title case
  const cleanPath = pathname.replace(/^\//, '');

  // Split by path segments
  const segments = cleanPath.split('/');

  // Get the last meaningful segment
  const lastSegment = segments[segments.length - 1];

  // Handle dynamic routes (starting with :)
  if (lastSegment.startsWith(':')) {
    return `${segments[segments.length - 2] || 'Screen'}_Detail`;
  }

  // Convert to title case
  return lastSegment
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
};

/**
 * Hook to manually log screen views (for non-router screens or special cases)
 * Use this when you need explicit control over screen tracking
 */
export const useManualScreenTracking = (screenName: string): void => {
  useEffect(() => {
    logScreenView(screenName);
  }, [screenName]);
};
