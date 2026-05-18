/**
 * Shared Chat Types
 *
 * Common types used across chat service and components
 */

// Chat message roles
export type MessageRole = 'user' | 'assistant';

// Chat modes
export type ChatMode = 'study' | 'homework' | 'default';

// SSE event types
export type StreamEventType = 'text' | 'done' | 'error';

// Message sender for frontend display (maps 'assistant' to 'ai')
export type MessageSender = 'user' | 'ai';

/**
 * Chat message for API requests
 */
export interface ChatMessage {
  role: MessageRole;
  content: string;
}

/**
 * Conversation metadata
 */
export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

/**
 * Message stored in database/backend
 */
export interface BackendMessage {
  id: string;
  content: string;
  role: MessageRole;
  timestamp: Date;
  conversationId: string;
}

/**
 * Frontend message display format
 */
export interface Message {
  id: string;
  sender: MessageSender;
  content: string;
  timestamp: string;
  file?: UploadedFile;
}

/**
 * Uploaded file attachment
 */
export interface UploadedFile {
  name: string;
  size: number;
  type: string;
  uri?: string;
}

/**
 * File preview from API
 */
export interface FilePreview {
  id: string;
  name: string;
  size: number;
  type: string;
}

/**
 * Chat session for history display
 */
export interface ChatSession {
  id: string;
  title: string;
  mode: ChatMode;
  createdAt: string;
  messageCount: number;
  lastMessage: string;
}

/**
 * Stream chat request
 */
export interface StreamChatRequest {
  messages: ChatMessage[];
  mode?: ChatMode;
  conversationId?: string;
  extra?: {
    sourceContext?: string;
    selectedQuote?: string | null;
  };
}

/**
 * Stream chat event (SSE)
 */
export interface StreamChatEvent {
  type: StreamEventType;
  delta?: string;
  fullContent?: string;
  conversationId?: string;
  ttftMs?: number;
  message?: string;
  token?: string; // For ai-controller streaming
  done?: boolean; // For ai-controller streaming
  fullText?: string; // For ai-controller streaming
}

/**
 * Helper function to convert backend role to frontend sender
 */
export function roleToSender(role: MessageRole): MessageSender {
  return role === 'user' ? 'user' : 'ai';
}

/**
 * Helper function to convert frontend sender to backend role
 */
export function senderToRole(sender: MessageSender): MessageRole {
  return sender === 'user' ? 'user' : 'assistant';
}

/**
 * Helper function to convert backend message to frontend message
 */
export function mapBackendMessageToFrontend(msg: BackendMessage): Message {
  return {
    id: msg.id,
    sender: roleToSender(msg.role),
    content: msg.content,
    timestamp: msg.timestamp.toISOString(),
  };
}

/**
 * Helper function to convert frontend message to backend chat message
 */
export function mapFrontendMessageToChat(msg: Message): ChatMessage {
  return {
    role: senderToRole(msg.sender),
    content: msg.content,
  };
}