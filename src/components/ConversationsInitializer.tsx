/**
 * Conversations Initializer Component
 *
 * Automatically loads conversations when user authenticates.
 * Must be rendered inside ConversationProvider.
 */

import { useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useConversations } from '@/context/ConversationContext';

export default function ConversationsInitializer() {
  const { isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const { refreshConversations, clearConversations } = useConversations();
  const hasLoaded = useRef(false);

  // Load conversations only once when user becomes authenticated
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && !hasLoaded.current) {
      console.log('[ConversationsInitializer] Loading conversations for authenticated user');
      refreshConversations(true); // Force refresh on auth
      hasLoaded.current = true;
    }

    // Reset the flag when user logs out
    if (!isAuthenticated) {
      hasLoaded.current = false;
      clearConversations();
    }
  }, [isAuthenticated, isAuthLoading, refreshConversations, clearConversations]);

  return null;
}