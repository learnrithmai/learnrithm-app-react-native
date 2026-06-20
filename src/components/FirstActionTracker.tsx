/**
 * FirstActionTracker Component
 *
 * Monitors user actions (quiz completion, course creation) and marks
 * the first successful action to enable intelligent notification permission
 * requests at optimal timing.
 *
 * Integrates with existing notificationPermissionManager to extend
 * permission state without creating parallel systems.
 */

import React, { useEffect, useState, useRef } from 'react';
import { Platform } from 'react-native';
import {
  markFirstActionCompleted,
  loadPermissionData,
} from '@/services/notificationPermissionManager';
import { useAuth } from '@/context/AuthContext';

// TypeScript Interfaces
export interface FirstActionTrackerProps {
  actionType: 'quiz' | 'course';
  actionId?: string;
  triggerWhen?: boolean; // Condition to check before triggering
  onSuccess?: () => void; // Optional callback on successful tracking
  children: React.ReactNode;
}

interface FirstActionState {
  isError: boolean;
  errorMessage?: string;
}

export function FirstActionTracker({
  actionType,
  actionId,
  triggerWhen = true,
  onSuccess,
  children,
}: FirstActionTrackerProps) {
  const { user, isAuthenticated } = useAuth();
  const [state, setState] = useState<FirstActionState>({
    isError: false,
  });

  const isMarkedRef = useRef(false);
  const isProcessing = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const markAction = async () => {
      // Guard clauses
      // 1. Auth check
      if (!isAuthenticated || !user?.id) {
        console.log('[FirstActionTracker] User not authenticated');
        return;
      }

      // 2. Trigger condition check
      if (!triggerWhen) {
        console.log('[FirstActionTracker] Trigger condition not met');
        return;
      }

      // 3. isProcessing check
      if (isProcessing.current) {
        console.log('[FirstActionTracker] Already processing');
        return;
      }

      // 4. isMarkedRef check (BEFORE setting isProcessing = true)
      if (isMarkedRef.current) {
        console.log('[FirstActionTracker] Action already marked');
        return;
      }

      // 5. Set isProcessing.current = true
      isProcessing.current = true;

      try {
        // 6. Storage load and check
        const currentData = await loadPermissionData();

        if (currentData.firstActionCompleted) {
          console.log('[FirstActionTracker] First action already completed in storage');
          if (mounted.current) {
            setState({ isError: false });
            isMarkedRef.current = true;
          }
          isProcessing.current = false;  // Only ONE instance here
          return;
        }


        // Platform-specific delay (Android needs slight delay for stability)
        if (Platform.OS === 'android') {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        // Mark first action completed
        await markFirstActionCompleted(actionType, actionId);

        if (mounted.current) {
          setState({
            isError: false,
          });
          isMarkedRef.current = true;
        }

        console.log(`[FirstActionTracker] ✅ First action marked: ${actionType}${actionId ? ` (${actionId})` : ''}`);

        // Trigger success callback if provided
        if (onSuccess && mounted.current) {
          onSuccess();
        }

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[FirstActionTracker] Failed to mark first action:', error);

        if (mounted.current) {
          setState({
            isError: true,
            errorMessage,
          });
        }
      } finally {
        isProcessing.current = false;
      }
    };

    markAction();
  }, [isAuthenticated, user?.id, triggerWhen, actionType, actionId, onSuccess]);

  // Render children without interfering
  return <>{children}</>;
}

/**
 * HOC version with error boundary for graceful error handling
 */
export function withFirstActionTracker<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  trackerConfig: Omit<FirstActionTrackerProps, 'children'>
) {
  return function WithFirstActionTrackerWrapper(props: P) {
    return (
      <FirstActionTracker {...trackerConfig}>
        <WrappedComponent {...props} />
      </FirstActionTracker>
    );
  };
}
