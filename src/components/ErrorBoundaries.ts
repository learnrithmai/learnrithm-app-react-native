/**
 * Error Boundaries Index
 *
 * Centralized export point for all error boundary components.
 * Import error boundaries from this file for consistency.
 *
 * Usage:
 * ```tsx
 * import { QuizScreenErrorBoundary } from '@/components/ErrorBoundaries';
 *
 * <QuizScreenErrorBoundary quizId="123">
 *   <YourQuizScreen />
 * </QuizScreenErrorBoundary>
 * ```
 */

// Main quiz error boundaries
export { default as QuizScreenErrorBoundary } from './QuizScreenErrorBoundary';
export { default as QuizResultsErrorBoundary } from './QuizResultsErrorBoundary';
export { default as LessonScreenErrorBoundary } from './LessonScreenErrorBoundary';
export { default as LeaderboardErrorBoundary } from './LeaderboardErrorBoundary';
export { default as AnalyticsErrorBoundary } from './AnalyticsErrorBoundary';

// Generic/reusable error boundaries
export { default as QuizErrorBoundary } from './QuizErrorBoundary';
export { default as SentryErrorBoundary } from './SentryErrorBoundary';
export { default as MarkdownMathErrorBoundary } from './MarkdownMathErrorBoundary';

// Type exports for TypeScript
export type { default as QuizScreenErrorBoundaryProps } from './QuizScreenErrorBoundary';
export type { default as QuizResultsErrorBoundaryProps } from './QuizResultsErrorBoundary';
export type { default as LessonScreenErrorBoundaryProps } from './LessonScreenErrorBoundary';
export type { default as LeaderboardErrorBoundaryProps } from './LeaderboardErrorBoundary';
export type { default as AnalyticsErrorBoundaryProps } from './AnalyticsErrorBoundary';

/**
 * Error Boundary Usage Guide
 *
 * 1. Quiz Screen Error Boundary
 *    - Use for: Main quiz screens where users take quizzes
 *    - Features: Quiz state preservation, API retry, progress recovery
 *    - Props: quizId, onRetry, onReset, enableAutoRecovery
 *
 * 2. Quiz Results Error Boundary
 *    - Use for: Quiz results and summary screens
 *    - Features: Results data preservation, export error handling
 *    - Props: resultId, onRetry, onBack
 *
 * 3. Lesson Screen Error Boundary
 *    - Use for: Lesson content screens with text, video, and embedded quizzes
 *    - Features: Video error handling, navigation preservation, quiz integration
 *    - Props: lessonId, courseId, onRetry, onReset, onBack
 *
 * 4. Leaderboard Error Boundary
 *    - Use for: Leaderboard and ranking screens
 *    - Features: Ranking data preservation, API retry, cached data handling
 *    - Props: quizId, sessionCode, onRetry, onBack
 *
 * 5. Analytics Error Boundary
 *    - Use for: Statistics and analytics dashboards
 *    - Features: Statistics preservation, chart error handling, data assurance
 *    - Props: userId, onRetry, onReset
 *
 * Best Practices:
 * - Always provide meaningful IDs (quizId, lessonId, etc.) for better error tracking
 * - Implement retry callbacks for better user experience
 * - Enable auto-recovery for non-critical errors
 * - Monitor error logs in production
 * - Test error scenarios during development
 */

/**
 * Quick Implementation Examples
 */

// Quiz Screen Example
/**
 * ```tsx
 * import { QuizScreenErrorBoundary } from '@/components/ErrorBoundaries';
 *
 * export default function QuizScreen() {
 *   const handleRetry = () => {
 *     // Retry quiz loading logic
 *   };
 *
 *   return (
 *     <QuizScreenErrorBoundary
 *       quizId={quizId}
 *       onRetry={handleRetry}
 *       enableAutoRecovery={true}
 *     >
 *       <QuizContent />
 *     </QuizScreenErrorBoundary>
 *   );
 * }
 * ```
 */

// Quiz Results Example
/**
 * ```tsx
 * import { QuizResultsErrorBoundary } from '@/components/ErrorBoundaries';
 *
 * export default function ResultsScreen() {
 *   const handleRetry = () => {
 *     // Retry results loading
 *   };
 *
 *   return (
 *     <QuizResultsErrorBoundary
 *       resultId={resultId}
 *       onRetry={handleRetry}
 *     >
 *       <ResultsContent />
 *     </QuizResultsErrorBoundary>
 *   );
 * }
 * ```
 */

// Lesson Screen Example
/**
 * ```tsx
 * import { LessonScreenErrorBoundary } from '@/components/ErrorBoundaries';
 *
 * export default function LessonScreen() {
 *   const handleBack = () => {
 *     navigation.goBack();
 *   };
 *
 *   return (
 *     <LessonScreenErrorBoundary
 *       lessonId={lessonId}
 *       courseId={courseId}
 *       onBack={handleBack}
 *     >
 *       <LessonContent />
 *     </LessonScreenErrorBoundary>
 *   );
 * }
 * ```
 */

// Leaderboard Example
/**
 * ```tsx
 * import { LeaderboardErrorBoundary } from '@/components/ErrorBoundaries';
 *
 * export default function LeaderboardScreen() {
 *   const handleRetry = () => {
 *     fetchLeaderboard();
 *   };
 *
 *   return (
 *     <LeaderboardErrorBoundary
 *       sessionCode={sessionCode}
 *       onRetry={handleRetry}
 *     >
 *       <LeaderboardContent />
 *     </LeaderboardErrorBoundary>
 *   );
 * }
 * ```
 */

// Analytics Example
/**
 * ```tsx
 * import { AnalyticsErrorBoundary } from '@/components/ErrorBoundaries';
 *
 * export default function AnalyticsDashboard() {
 *   const handleReset = () => {
 *     // Reset dashboard to default state
 *   };
 *
 *   return (
 *     <AnalyticsErrorBoundary
 *       userId={user.id}
 *       onReset={handleReset}
 *     >
 *       <DashboardContent />
 *     </AnalyticsErrorBoundary>
 *   );
 * }
 * ```
 */