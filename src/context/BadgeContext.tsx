import React, { createContext, useContext, ReactNode } from 'react';
import { useBadgeNotifications, UseBadgeNotificationsReturn } from '@/hooks/useBadgeNotifications';

/**
 * Badge Context Interface
 */
interface BadgeContextType extends UseBadgeNotificationsReturn {
  // Additional context-specific properties can be added here
}

/**
 * Badge Context
 */
const BadgeContext = createContext<BadgeContextType | undefined>(undefined);

/**
 * Badge Provider Props
 */
interface BadgeProviderProps {
  children: ReactNode;
}

/**
 * Badge Provider Component
 * Provides badge notification functionality to the app
 */
export function BadgeProvider({ children }: BadgeProviderProps) {
  const badgeHook = useBadgeNotifications();

  return (
    <BadgeContext.Provider value={badgeHook}>
      {children}
    </BadgeContext.Provider>
  );
}

/**
 * Custom hook to use badge context
 * Throws error if used outside BadgeProvider
 */
export function useBadge(): BadgeContextType {
  const context = useContext(BadgeContext);

  if (context === undefined) {
    throw new Error('useBadge must be used within a BadgeProvider');
  }

  return context;
}