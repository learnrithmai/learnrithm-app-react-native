/**
 * Conversations Initializer Component
 *
 * Automatically loads conversations when user authenticates.
 * Must be rendered inside ConversationProvider.
 */

import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useConversations } from '@/context/ConversationContext';

export default function ConversationsInitializer() {
  const { isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const { refreshConversations, clearConversations } = useConversations();

  console.log('[ConversationsInitializer] Rendered', { isAuthLoading, isAuthenticated });

  // Load conversations as soon as user is authenticated
  useEffect(() => {
    console.log('[ConversationsInitializer] useEffect triggered', { isAuthLoading, isAuthenticated });
    if (!isAuthLoading && isAuthenticated) {
      console.log('[ConversationsInitializer] Auth state ready, loading conversations...');
      refreshConversations(true); // Force refresh on auth
    }
  }, [isAuthenticated, isAuthLoading, refreshConversations]);

  // Clear conversations on logout
  useEffect(() => {
    if (!isAuthenticated) {
      console.log('[ConversationsInitializer] User logged out, clearing conversations');
      clearConversations();
    }
  }, [isAuthenticated, clearConversations]);

  return null;
}