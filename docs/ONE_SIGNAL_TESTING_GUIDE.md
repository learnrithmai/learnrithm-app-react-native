# OneSignal Push Notification Testing Guide

This guide covers how to test OneSignal push notifications in the Learnrithm mobile app.

## Prerequisites

### 1. Development Build Required

OneSignal requires a **development build**, not Expo Go. Native modules are not available in Expo Go.

```bash
# Create a development build
npx expo run:ios     # For iOS
npx expo run:android # For Android
```

### 2. Environment Variables

Make sure these are set in your `.env` file:

```env
EXPO_PUBLIC_ONESIGNAL_APP_ID=54290f9b-1538-48b0-9262-d43cb7153c8a
```

### 3. OneSignal API Key (for backend testing)

For testing notifications from the backend, you need the OneSignal REST API Key:

1. Go to https://app.onesignal.com/apps
2. Select your app (Learnrithm)
3. Navigate to Settings > Keys & IDs
4. Copy your REST API Key
5. Set it as an environment variable:

```bash
export ONESIGNAL_REST_API_KEY=your_api_key_here
```

## Testing Methods

### Method 1: In-App Test Screen (Recommended)

The easiest way to test notifications is through the built-in test screen:

1. **Build and run the app** (development build required)
2. **Navigate to the test screen**:
   - Open the app
   - Navigate to `/test-notifications` (you may need to add a debug button to access this)
3. **Run tests**:
   - Tap "Run All Tests" to check OneSignal status
   - Tap "Request Permission" to enable notifications
   - Tap "Send Test Notification" to receive a test push

### Method 2: Backend Test Script

Test sending notifications from the backend using the test script:

```bash
# Interactive mode
cd learnrithm-mobile
npx tsx scripts/test-one-signal.ts

# Quick test with specific Player ID
PLAYER_ID=your-player-id npx tsx scripts/test-one-signal.ts

# Or pass as argument
npx tsx scripts/test-one-signal.ts your-player-id
```

### Method 3: Direct API Call

Test the notification endpoint directly:

```bash
curl -X POST https://onesignal.com/api/v1/notifications \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic YOUR_REST_API_KEY" \
  -d '{
    "app_id": "54290f9b-1538-48b0-9262-d43cb7153c8a",
    "include_player_ids": ["YOUR_PLAYER_ID"],
    "headings": {"en": "Test Notification"},
    "contents": {"en": "This is a test notification!"}
  }'
```

## Finding Your Player ID

### From the Test Screen

1. Open the test screen at `/test-notifications`
2. Look at the "Device State" card
3. Your Player ID will be displayed there

### From React Native Debugger

```javascript
// In app console
import OneSignal from 'react-native-onesignal';
const playerId = await OneSignal.User.getOnesignalId();
console.log('Player ID:', playerId);
```

### From OneSignal Dashboard

1. Go to https://app.onesignal.com/apps
2. Navigate to Audience > Subscriptions
3. Find your device in the list
4. The Player ID is shown as "OneSignal ID"

## Test Checklist

Use this checklist to ensure notifications are working properly:

### Initial Setup

- [ ] Development build is running (not Expo Go)
- [ ] `EXPO_PUBLIC_ONESIGNAL_APP_ID` is set in `.env`
- [ ] App has been granted notification permissions
- [ ] Player ID is displayed in test screen

### Testing Notifications

- [ ] **Permission Request**: Tap "Request Permission" and grant permission
- [ ] **Subscription Status**: Verify "Subscribed: ✅ Yes" in device state
- [ ] **Test Notification**: Tap "Send Test Notification" and verify receipt
- [ ] **Background Test**: Put app in background and send another test
- [ ] **Foreground Test**: Keep app open and send notification
- [ ] **Deep Link**: Tap notification and verify it opens the correct screen

### Notification Types to Test

- [ ] Basic test notification
- [ ] Course update notification
- [ ] Quiz reminder
- [ ] Streak alert
- [ ] Achievement unlock

## Troubleshooting

### Notifications Not Showing Up

1. **Check Permissions**
   - iOS: Settings > Notifications > Learnrithm
   - Android: Settings > Apps > Learnrithm > Notifications

2. **Check Device State**
   - Open test screen
   - Verify "Permission: ✅ Granted"
   - Verify "Subscribed: ✅ Yes"

3. **Check OneSignal Dashboard**
   - Go to Audience > Subscriptions
   - Verify your device appears as "Subscribed"

4. **Check Notification History**
   - iOS: Open Notification Center
   - Android: Pull down notification shade

### Player ID Not Showing

1. Restart the app
2. Check console logs for OneSignal initialization errors
3. Verify the app is using a development build (not Expo Go)

### Permission Not Granted

1. Reset permissions in device settings
2. Uninstall and reinstall the app
3. Check if system-level notification permissions are enabled

## Notification Templates

The app supports several notification templates:

| Type | Heading | Content | Use Case |
|------|---------|---------|----------|
| `basic` | Test Notification | Test message from Learnrithm | Testing |
| `course_update` | 📚 Course Updated! | New content available | Course updates |
| `quiz_reminder` | 🧠 Quiz Reminder! | Complete daily quiz | Daily reminders |
| `streak_alert` | 🔥 Keep Streak Alive! | Learning streak info | Gamification |
| `achievement` | 🏆 Achievement Unlocked! | Earned new badge | Milestones |

## Backend Integration

To send notifications from your backend:

```typescript
// Example backend API call
async function sendNotification(playerId: string, message: string) {
  const response = await fetch('https://onesignal.com/api/v1/notifications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Basic ${process.env.ONESIGNAL_REST_API_KEY}`,
    },
    body: JSON.stringify({
      app_id: process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID,
      include_player_ids: [playerId],
      headings: { en: 'Notification from Learnrithm' },
      contents: { en: message },
      data: { type: 'custom', screen: 'dashboard' },
    }),
  });

  return response.json();
}
```

## Production Considerations

Before deploying to production:

1. **Set correct OneSignal App IDs** for development and production
2. **Test on real devices**, not simulators
3. **Verify notification permissions** are properly requested
4. **Test deep linking** from notifications
5. **Set up notification categories** for iOS
6. **Configure notification channels** for Android (Oreo+)
7. **Test notification delivery times** and batching
8. **Set up error tracking** for failed notifications

## Additional Resources

- [OneSignal React Native SDK Docs](https://documentation.onesignal.com/docs/react-native-sdk)
- [OneSignal REST API Docs](https://documentation.onesignal.com/docs/onesignal-create-notification)
- [Expo Push Notifications](https://docs.expo.dev/push-notifications/overview/)
