/**
 * Streak Action Types
 *
 * Action types for streak tracking state management.
 */

// ============================================================================
// STREAK TRACKING ACTIONS
// ============================================================================

export const STREAK_START = 'STREAK_START';
export const STREAK_END = 'STREAK_END';
export const STREAK_RESET = 'STREAK_RESET';
export const STREAK_UPDATE = 'STREAK_UPDATE';
export const STREAK_INCREMENT = 'STREAK_INCREMENT';
export const STREAK_DECREMENT = 'STREAK_DECREMENT';

// ============================================================================
// STREAK FREEZE ACTIONS
// ============================================================================

export const STREAK_FREEZE_ACTIVATE = 'STREAK_FREEZE_ACTIVATE';
export const STREAK_FREEZE_DEACTIVATE = 'STREAK_FREEZE_DEACTIVATE';
export const STREAK_FREEZE_ADD = 'STREAK_FREEZE_ADD';
export const STREAK_FREEZE_REMOVE = 'STREAK_FREEZE_REMOVE';
export const STREAK_FREEZE_UPDATE = 'STREAK_FREEZE_UPDATE';
export const STREAK_FREEZE_USE = 'STREAK_FREEZE_USE';
export const STREAK_FREEZE_EXPIRE = 'STREAK_FREEZE_EXPIRE';

// ============================================================================
// STREAK BONUS ACTIONS
// ============================================================================

export const STREAK_BONUS_CLAIM = 'STREAK_BONUS_CLAIM';
export const STREAK_BONUS_UPDATE = 'STREAK_BONUS_UPDATE';
export const STREAK_BONUS_UNLOCK = 'STREAK_BONUS_UNLOCK';

// ============================================================================
// STREAK TIER ACTIONS
// ============================================================================

export const STREAK_TIER_UPDATE = 'STREAK_TIER_UPDATE';
export const STREAK_TIER_UNLOCK = 'STREAK_TIER_UNLOCK';
export const STREAK_TIER_RESET = 'STREAK_TIER_RESET';

// ============================================================================
// STREAK HISTORY ACTIONS
// ============================================================================

export const STREAK_HISTORY_ADD = 'STREAK_HISTORY_ADD';
export const STREAK_HISTORY_CLEAR = 'STREAK_HISTORY_CLEAR';
export const STREAK_ANALYTICS_UPDATE = 'STREAK_ANALYTICS_UPDATE';

// ============================================================================
// STREAK INVENTORY ACTIONS
// ============================================================================

export const STREAK_INVENTORY_UPDATE = 'STREAK_INVENTORY_UPDATE';
export const STREAK_INVENTORY_CLEAR = 'STREAK_INVENTORY_CLEAR';

// ============================================================================
// STREAK SESSION ACTIONS
// ============================================================================

export const STREAK_SESSION_START = 'STREAK_SESSION_START';
export const STREAK_SESSION_END = 'STREAK_SESSION_END';
export const STREAK_SESSION_UPDATE = 'STREAK_SESSION_UPDATE';

// ============================================================================
// STREAK CONFIG ACTIONS
// ============================================================================

export const STREAK_CONFIG_UPDATE = 'STREAK_CONFIG_UPDATE';
export const STREAK_CONFIG_RESET = 'STREAK_CONFIG_RESET';

// ============================================================================
// STREAK ERROR ACTIONS
// ============================================================================

export const STREAK_ERROR_SET = 'STREAK_ERROR_SET';
export const STREAK_ERROR_CLEAR = 'STREAK_ERROR_CLEAR';

// ============================================================================
// STREAK PERSISTENCE ACTIONS
// ============================================================================

export const STREAK_STATE_LOAD = 'STREAK_STATE_LOAD';
export const STREAK_STATE_SAVE = 'STREAK_STATE_SAVE';
export const STREAK_STATE_CLEAR = 'STREAK_STATE_CLEAR';
