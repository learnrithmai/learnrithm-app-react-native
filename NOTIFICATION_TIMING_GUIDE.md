# Quiz Notification Timing Guide

## Notification Types and When They Should Send

### 1. 🎯 QUIZ_AVAILABLE (Quiz Creation Notification)
- **Text**: "A new quiz is ready for you to attempt!"
- **When**: 5 minutes after quiz creation
- **Purpose**: Let user know a new quiz is available to take
- **Current Status**: ❌ SENDING AT WRONG TIME (when quiz completes)

### 2. ⏰ PENDING_REMINDER (Quiz Reminders)
- **Text**: "Don't Forget Your Quiz!"
- **When**: 1 day, 3 days, 7 days after quiz creation
- **Purpose**: Remind user about incomplete quizzes
- **Current Status**: ✅ Working correctly

### 3. ⏳ DEADLINE_APPROACHING (Deadline Warnings)
- **Text**: "Quiz is due soon"
- **When**: 24 hours, 6 hours, 1 hour before deadline
- **Purpose**: Warn user about upcoming deadlines
- **Current Status**: ✅ Working correctly

### 4. 🎉 ACHIEVEMENT_CELEBRATION (Quiz Completion)
- **Text**: "Congratulations! You scored X% with Y% accuracy!"
- **When**: 30 seconds after quiz completion
- **Purpose**: Celebrate quiz completion with performance results
- **Current Status**: ✅ Working correctly

### 5. 🔥 STREAK_MILESTONE (Streak Achievements)
- **Text**: "Amazing Streak! You've completed X quizzes in a row!"
- **When**: When user reaches streak milestones
- **Purpose**: Celebrate consistency achievements
- **Current Status**: ✅ Working correctly

## Current Problem

**ISSUE**: When you complete a quiz, you get the "quiz is ready" notification instead of the performance notification.

**Root Cause**: The QUIZ_AVAILABLE notification is being triggered when a quiz completes, not when it's created.

## Solution

The notification system needs to properly distinguish between:
- **Quiz Creation Events** → Should trigger QUIZ_AVAILABLE notifications
- **Quiz Completion Events** → Should trigger ACHIEVEMENT_CELEBRATION notifications

## Testing Steps

1. **Create a new quiz** → Should get "quiz is ready" notification 5 minutes later
2. **Complete the quiz** → Should get "Congratulations!" notification 30 seconds later
3. **Wait 1 day** → Should get "Don't Forget Your Quiz!" if not completed
4. **Approach deadline** → Should get "Quiz is due soon" warnings

## Files to Check

- `src/services/quizNotificationService.ts` - Main notification service
- `src/app/quiz/[quizId]/results.tsx` - Quiz completion notifications
- `src/services/quizEventNotificationIntegration.ts` - Event integration