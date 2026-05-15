/**
 * Chat Constants
 *
 * Shared constants for chat functionality
 */

// Chat modes
export const CHAT_MODES = {
  STUDY: 'study',
  HOMEWORK: 'homework',
  DEFAULT: 'default',
} as const;

export type ChatMode = typeof CHAT_MODES[keyof typeof CHAT_MODES];

// Message roles
export const MESSAGE_ROLES = {
  USER: 'user',
  ASSISTANT: 'assistant',
} as const;

export type MessageRole = typeof MESSAGE_ROLES[keyof typeof MESSAGE_ROLES];

// Frontend display roles (maps 'assistant' to 'ai')
export const MESSAGE_SENDER = {
  USER: 'user',
  AI: 'ai',
} as const;

export type MessageSender = typeof MESSAGE_SENDER[keyof typeof MESSAGE_SENDER];

// Storage keys
export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'auth_access_token',
  REFRESH_TOKEN: 'auth_refresh_token',
  USER_DATA: 'auth_user_data',
  TOKEN_EXPIRES: 'auth_token_expires',
} as const;

// API constants
export const API_TIMEOUT = 90000; // 90 seconds
export const CHAT_TIMEOUT = 120000; // 2 minutes
export const MAX_MESSAGES_IN_STATE = 100; // Cap messages to prevent memory issues

// SSE events
export const SSE_EVENT_TYPES = {
  TEXT: 'text',
  DONE: 'done',
  ERROR: 'error',
} as const;

export type SSEEventType = typeof SSE_EVENT_TYPES[keyof typeof SSE_EVENT_TYPES];

// Default conversation title
export const DEFAULT_CONVERSATION_TITLE = 'New Conversation';

// Default title length (truncation for auto-generated titles)
export const DEFAULT_TITLE_LENGTH = 30;

// Soft delete settings
export const SOFT_DELETE_DAYS = 30; // Days before permanent deletion