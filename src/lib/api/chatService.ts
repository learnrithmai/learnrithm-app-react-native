/**
 * Chat Service
 *
 * Handles all AI chat operations with the backend API.
 * Manages conversations, messages, and streaming chat responses.
 */

import apiClient from './client';

// Types matching backend
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number; // Optional - backend optimization removed this
}

export interface Message {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  files?: FilePreview[];
  chatId: string;
}

export interface FilePreview {
  id: string;
  name: string;
  size: number;
  type: string;
}

export interface StreamChatRequest {
  messages: ChatMessage[];
  mode?: string;
  conversationId?: string;
  extra?: {
    sourceContext?: string;
    selectedQuote?: string | null;
  };
}

export interface StreamChatEvent {
  type: 'text' | 'done' | 'error';
  delta?: string;
  fullContent?: string;
  conversationId?: string;
  ttftMs?: number;
  message?: string;
}

/**
 * Chat Service
 */
export const chatService = {
  /**
   * Stream chat response with SSE
   * Note: React Native has limited streaming support, so we use the non-streaming endpoint
   */
  async streamChat(
    request: StreamChatRequest,
    onChunk: (chunk: string) => void,
    onDone: (fullContent: string, conversationId: string) => void,
    onError: (error: string) => void
  ): Promise<void> {
    try {
      const token = await this.getStoredToken();

      // Use the chat completion endpoint with conversation memory
      const response = await apiClient.post('/chat/completion', {
        messages: request.messages,
        mode: request.mode || 'study',
        conversationId: request.conversationId,
      }, {
        timeout: 90000,
      });


      // The non-streaming endpoint returns the full response
      if (response.data) {
        const content = response.data.content || response.data.message || response.data.response || JSON.stringify(response.data);
        const returnedConversationId = response.data.conversationId || request.conversationId || '';

        if (!content || content === '' || content === 'null' || content === 'undefined') {
          console.error('Content is empty or invalid');
          throw new Error('Received empty response from AI');
        }

        // Simulate streaming by sending the full content at once
        onChunk(content);
        onDone(content, returnedConversationId);
      } else {
        console.error('No response data, full response:', response);
        throw new Error('No response data received');
      }
    } catch (error: any) {
      console.error('Stream chat error:', error);
      if (error.response) {
        console.error('Error response:', error.response);
        console.error('Error data:', error.response?.data);
      } else {
        console.error('Error message:', error.message);
      }
      onError(error.message || 'Failed to stream chat');
    }
  },

  /**
   * Get all conversations for the current user
   */
  async getConversations(): Promise<Conversation[]> {
    try {
      const response = await apiClient.get('/chat/conversations');
      return response.data;
    } catch (error: any) {
      console.error('[ChatService] Get conversations error:', error.message);
      throw error;
    }
  },

  /**
   * Create a new conversation
   */
  async createConversation(title?: string): Promise<Conversation> {
    try {
      const response = await apiClient.post('/chat/conversations', { title });
      return response.data;
    } catch (error: any) {
      console.error('Create conversation error:', error);
      throw error;
    }
  },

  /**
   * Get a specific conversation with messages
   */
  async getConversation(conversationId: string): Promise<any> {
    try {
      const response = await apiClient.get(`/chat/conversations/${conversationId}`);
      return response.data;
    } catch (error: any) {
      console.error('Get conversation error:', error);
      throw error;
    }
  },

  /**
   * Update conversation title
   */
  async updateConversation(conversationId: string, title: string): Promise<{ id: string; title: string }> {
    try {
      const response = await apiClient.patch(`/chat/conversations/${conversationId}`, { title });
      return response.data;
    } catch (error: any) {
      console.error('Update conversation error:', error);
      throw error;
    }
  },

  /**
   * Delete a conversation (soft delete)
   */
  async deleteConversation(conversationId: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await apiClient.delete(`/chat/conversations/${conversationId}`);
      return response.data;
    } catch (error: any) {
      console.error('Delete conversation error:', error);
      throw error;
    }
  },

  /**
   * Get messages for a conversation
   */
  async getMessages(conversationId: string): Promise<Message[]> {
    try {
      const response = await apiClient.get(`/chat/conversations/${conversationId}/messages`);
      return response.data;
    } catch (error: any) {
      console.error('Get messages error:', error);
      throw error;
    }
  },

  /**
   * Generate a title for a conversation
   */
  async generateTitle(conversationId: string): Promise<{ id: string; title: string }> {
    try {
      const response = await apiClient.post(`/chat/conversations/${conversationId}/title`);
      return response.data;
    } catch (error: any) {
      console.error('Generate title error:', error);
      throw error;
    }
  },

  /**
   * Upload file and extract text (for documents) or get image info (for images)
   */
  async uploadAndExtractFile(fileUri: string, fileName: string, mimeType: string): Promise<{
    success: boolean;
    fileName: string;
    fileType: string;
    isImage: boolean;
    extractedText: string | null;
    textLength: number;
    originalSize: number;
  }> {
    try {
      const token = await this.getStoredToken();

      // Create FormData for React Native
      const formData = new FormData();
      formData.append('document', {
        uri: fileUri,
        name: fileName,
        type: mimeType,
      } as any);

      const apiResponse = await apiClient.post('/quiz/upload-document', formData, {
        headers: {
          'Authorization': token ? `Bearer ${token}` : '',
          // KEEP this manual header: axios goes through RN's native XHR, where
          // {uri,name,type} FormData works — and the manual multipart header
          // stops axios's transformRequest from JSON.stringifying the FormData.
          // (The "Unsupported FormDataPart" error only comes from the new
          // expo/fetch converter — a different code path.)
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000,
      });

      return apiResponse.data;
    } catch (error: any) {
      console.error('Upload and extract error:', error);
      throw error;
    }
  },

  /**
   * Helper to get stored token (fallback for when apiClient.getAccessToken is not available)
   */
  async getStoredToken(): Promise<string | null> {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      return await AsyncStorage.getItem('auth_access_token');
    } catch (error) {
      console.error('Error getting stored token:', error);
      return null;
    }
  },
};

export default chatService;
