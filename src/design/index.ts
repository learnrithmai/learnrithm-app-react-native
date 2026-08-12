/**
 * Design-system barrel for the streak system.
 *
 * Re-exports the Duolingo-inspired design tokens and the Reanimated v4
 * animation helpers so consumers can import either surface from a single path:
 *
 *   import { StreakColors, useStreakFlameAnimation } from '@/design';
 *
 * Direct deep imports (`@/design/streakTokens`, `@/design/streakAnimations`)
 * remain supported and are what existing components use today.
 */

export * from './streakTokens';
export * from './streakAnimations';
