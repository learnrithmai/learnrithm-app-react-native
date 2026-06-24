/**
 * ConversationContext
 *
 * Manages chat conversation state across the app.
 * Loads conversations immediately on authentication for fast access.
 * Optimized for performance with parallel loading and smart caching.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import chatService, { Conversation } from '@/lib/api/chatService';

interface ConversationContextType {
  // State
  conversations: Conversation[];
  isLoadingConversations: boolean;
  conversationsError: string | null;
  lastFetched: number | null;

  // Actions
  refreshConversations: () => Promise<void>;
  clearConversations: () => void;
  getConversationById: (id: string) => Conversation | undefined;
}

const ConversationContext = createContext<ConversationContextType | undefined>(undefined);

export function ConversationProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  const [conversationsError, setConversationsError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<number | null>(null);

  // Cache duration: 5 minutes
  const CACHE_DURATION = 5 * 60 * 1000;

  /**
   * Refresh conversations from the server
   * Uses smart caching to avoid unnecessary API calls
   */
  const refreshConversations = useCallback(async (forceRefresh = false) => {
    console.log('[ConversationContext] refreshConversations called', { forceRefresh, lastFetched });

    // Check if we should use cached data
    if (!forceRefresh && lastFetched && Date.now() - lastFetched < CACHE_DURATION) {
      console.log('[ConversationContext] Using cached conversations (refreshed < 5 min ago)');
      return;
    }

    try {
      setIsLoadingConversations(true);
      setConversationsError(null);
      console.log('[ConversationContext] Refreshing conversations...');

      const convs = await chatService.getConversations();
      console.log('[ConversationContext] API returned', convs.length, 'conversations:', convs);
      setConversations(convs);
      setLastFetched(Date.now());
      console.log('[ConversationContext] State updated with', convs.length, 'conversations');
    } catch (error: any) {
      console.error('[ConversationContext] Failed to refresh conversations:', error);
      setConversationsError(error.message || 'Failed to load conversations');
      // Don't clear existing conversations on error - keep stale data available
    } finally {
      setIsLoadingConversations(false);
    }
  }, [lastFetched]);

  /**
   * Clear all conversations (useful for logout)
   */
  const clearConversations = useCallback(() => {
    setConversations([]);
    setLastFetched(null);
    setConversationsError(null);
  }, []);

  /**
   * Get a specific conversation by ID
   */
  const getConversationById = useCallback((id: string) => {
    return conversations.find(conv => conv.id === id);
  }, [conversations]);

  return (
    <ConversationContext.Provider
      value={{
        conversations,
        isLoadingConversations,
        conversationsError,
        lastFetched,
        refreshConversations,
        clearConversations,
        getConversationById,
      }}
    >
      {children}
    </ConversationContext.Provider>
  );
}

/**
 * Hook to access conversation context
 */
export function useConversations() {
  const context = useContext(ConversationContext);
  if (!context) {
    throw new Error('useConversations must be used within a ConversationProvider');
  }
  return context;
}