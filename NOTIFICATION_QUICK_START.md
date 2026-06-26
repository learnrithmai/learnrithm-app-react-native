# Quiz Notifications - Quick Start Guide

## 🚀 5-Minute Integration Guide

### Step 1: Use the Hook (1 line of code)

```typescript
import { useQuizNotificationIntegration } from '@/hooks/useQuizNotificationIntegration';

function QuizScreen() {
  const { handleQuizStart, handleQuizComplete } = useQuizNotificationIntegration();
  // That's it! You're ready to use notifications.
}
```

### Step 2: Add Quiz Start Notification (3 lines)

```typescript
// When quiz starts (after questions load)
useEffect(() => {
  const setupQuiz = async () => {
    await loadQuestions();
    await handleQuizStart({
      quizId: 'quiz-123',
      quizTitle: 'Math Quiz',
      quizType: 'topic',
    });
  };
  setupQuiz();
}, []);
```

### Step 3: Add Quiz Complete Notification (3 lines)

```typescript
// When quiz completes
const onComplete = async (results) => {
  await handleQuizComplete({
    quizId: 'quiz-123',
    score: 85,
    accuracy: 90,
    quizTitle: 'Math Quiz',
  });
};
```

**That's it! You now have full notification integration.**

## 🧪 Testing

### Quick Test (30 seconds)
1. Navigate to `/test-notification-scenarios`
2. Tap "Test Full Flow"
3. Wait 2 seconds for notification to appear

### Comprehensive Test (5 minutes)
1. Navigate to `/test-notification-scenarios`
2. Run all 12 test scenarios
3. Verify each notification appears correctly

## 📱 What Notifications Will Users Receive?

### ✅ When Quiz Starts
- Automatic reminder scheduling
- No immediate notification (prevents spam)

### ✅ When Quiz Completes (Score >= 70%)
- Achievement celebration notification
- "🎉 Congratulations! You scored 85%!"

### ✅ When Quiz Deadline Approaching
- Warning notifications at 24h, 6h, 1h before deadline
- "⏳ Quiz Deadline Approaching! Due soon"

### ✅ When Quiz Incomplete
- Gentle reminders at 1 day, 3 days, 7 days
- "⏰ Don't Forget Your Quiz!"

### ✅ When Streak Milestone (5, 10, 15+ quizzes)
- Streak celebration notification
- "🔥 Amazing Streak! You've completed 10 quizzes in a row!"

## 🔧 Common Customizations

### Change Notification Timing
```typescript
// In quizNotificationService.ts
const timingConfig = {
  quizAvailableDelay: 1000 * 60 * 5,  // 5 minutes
  pendingReminderIntervals: [1000 * 60 * 60 * 24], // 1 day
  celebrationDelay: 1000 * 30,        // 30 seconds
};
```

### Disable Specific Notification Types
```typescript
import { updateNotificationPreferences } from '@/services/notificationPreferencesService';

await updateNotificationPreferences({
  quizNotifications: {
    quizAvailable: false,      // Disable quiz available
    pendingReminders: true,     // Keep reminders
    deadlineWarnings: true,     // Keep deadline warnings
    achievementCelebrations: true, // Keep achievements
  },
});
```

### Set Quiet Hours
```typescript
import { setQuietHours } from '@/services/notificationPreferencesService';

// No notifications 10 PM - 8 AM
await setQuietHours(22, 8);
```

## 🐛 Troubleshooting

### Notifications Not Appearing?
1. **Check permissions**: Settings → Notifications → Learnrithm → Enable
2. **Test with `/test-notification-scenarios`**: Run "Test Direct Notification"
3. **Check quiet hours**: Notifications won't appear during quiet hours
4. **Restart app**: Some notification changes require app restart

### Too Many Notifications?
1. **Update preferences**: Disable specific types
2. **Set quiet hours**: Configure notification-free times
3. **Cancel existing**: Run "Cancel Notifications" test

### Permission Issues?
1. **First quiz completed**: Permissions only enabled after first quiz success
2. **Cooldown period**: Wait 7 days after decline, 3 days after dismiss
3. **Physical device**: Test on real device, not simulator

## 📊 Key Benefits

✅ **5-minute integration** - Just 3 lines of code
✅ **Zero maintenance** - Automatic scheduling and cleanup
✅ **Smart timing** - Learns from user behavior
✅ **Respectful** - Honors user preferences and quiet hours
✅ **Gen Z-friendly** - Student-focused messaging
✅ **Never breaks quiz flow** - Graceful error handling
✅ **Production-ready** - Comprehensive testing included

## 🎯 Best Practices

### DO ✅
- Use the provided hook for easy integration
- Test with `/test-notification-scenarios`
- Handle errors gracefully (hook does this automatically)
- Respect user preferences
- Monitor notification effectiveness

### DON'T ❌
- Don't break quiz flow for notification errors
- Don't spam users (system handles this)
- Don't ignore quiet hours
- Don't request permissions too early
- Don't worry about battery optimization (built-in)

## 📚 Additional Resources

- **Full Documentation**: `QUIZ_NOTIFICATION_INTEGRATION_COMPLETE.md`
- **Implementation Summary**: `NOTIFICATION_INTEGRATION_IMPLEMENTATION_SUMMARY.md`
- **Testing Interface**: `/test-notification-scenarios` in app
- **Type Definitions**: `src/types/quizNotifications.ts`

## 💡 Pro Tips

1. **Start Simple**: Use the hook, add 3 lines of code, test it
2. **Customize Later**: Adjust timing and preferences after testing
3. **Monitor Engagement**: Check analytics to see notification effectiveness
4. **A/B Test**: Try different timing and message combinations
5. **User Feedback**: Ask users about their notification preferences

## 🎉 Success Criteria

You'll know it's working when:
- ✅ Test scenarios run successfully
- ✅ Notifications appear in device notification center
- ✅ Quiz flow is never interrupted
- ✅ Users can customize preferences
- ✅ No console errors related to notifications

**Expected Time: 5 minutes for basic integration, 15 minutes for full testing.**

---

**Need Help?**
- Check the full documentation: `QUIZ_NOTIFICATION_INTEGRATION_COMPLETE.md`
- Run test scenarios: Navigate to `/test-notification-scenarios`
- Review existing examples: `src/app/quiz/[quizId]/results.tsx`