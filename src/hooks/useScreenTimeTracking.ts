import { useEffect, useRef } from 'react';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

/**
 * Tracks how long the user spent on an onboarding screen.
 * Call with the step number and snake_case step name — fires SCREEN_TIME
 * with the elapsed seconds when the screen unmounts (i.e. on advance/back).
 */
export function useScreenTimeTracking(stepNumber: number, stepName: string): void {
  const mountedAt = useRef(Date.now());

  useEffect(() => {
    mountedAt.current = Date.now();
    return () => {
      const seconds = Math.round((Date.now() - mountedAt.current) / 1000);
      if (seconds > 0) {
        logOnboardingEvent('SCREEN_TIME', {
          [ANALYTICS_PARAMS.STEP_NUMBER]: stepNumber,
          [ANALYTICS_PARAMS.STEP_NAME]: stepName,
          [ANALYTICS_PARAMS.SECONDS]: seconds,
        }).catch(() => {
          // Fire-and-forget: analytics must never break the onboarding funnel.
        });
      }
    };
  }, [stepNumber, stepName]);
}
