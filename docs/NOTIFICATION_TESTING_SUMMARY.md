# Notification Testing Setup Summary

## What Was Created

### 1. Test Screen (`src/app/test-notifications.tsx`)
A comprehensive in-app test screen for OneSignal notifications that includes:
- **Device State Display**: Shows Player ID, push token, permission status, and subscription status
- **Quick Tests**: One-tap tests for SDK availability, initialization, and permissions
- **Permission Management**: Request/grant notification permissions
- **Test Notification**: Send a test notification via backend
- **Toggle Notifications**: Enable/disable notification subscription
- **Test Results**: Real-time display of all test results with color-coded status

### 2. Backend Test Script (`scripts/test-one-signal.ts`)
A Node.js script for testing notifications from the backend:
- **Interactive Mode**: Menu-driven interface for various tests
- **Quick Test Mode**: Command-line testing with specific Player IDs
- **Notification Templates**: Pre-built templates for different notification types
- **Broadcast Testing**: Send to all subscribers (with confirmation)

### 3. Updated Settings Screen (`src/app/settings.tsx`)
Added a "Developer Options" section in the settings screen (development only):
- **Notification Tests**: Direct link to the notification test screen
- **Auth Tests**: Direct link to the authentication test screen

### 4. Documentation (`docs/ONE_SIGNAL_TESTING_GUIDE.md`)
Comprehensive guide covering:
- Prerequisites and setup
- Testing methods (in-app, backend script, API)
- Troubleshooting common issues
- Notification templates
- Production considerations

## How to Use

### Method 1: In-App Test Screen (Recommended)

1. **Build and run the app** (development build required):
   ```bash
   npx expo run:ios     # iOS
   npx expo run:android # Android
   ```

2. **Navigate to the test screen**:
   - Open the app
   - Go to Settings
   - Tap "Notification Tests" under Developer Options

3. **Run tests**:
   - Tap "Run All Tests" for a comprehensive check
   - Tap "Request Permission" to enable notifications
   - Tap "Send Test Notification" to receive a test push

### Method 2: Backend Test Script

```bash
# Interactive mode
npx tsx scripts/test-one-signal.ts

# Quick test with Player ID
PLAYER_ID=your-player-id npx tsx scripts/test-one-signal.ts
```

## Configuration

### Required Environment Variables

In `.env`:
```env
EXPO_PUBLIC_ONESIGNAL_APP_ID=54290f9b-1538-48b0-9262-d43cb7153c8a
```

For backend testing:
```bash
export ONESIGNAL_REST_API_KEY=your_api_key_here
```

## Files Modified/Created

| File | Description |
|------|-------------|
| `src/app/test-notifications.tsx` | **NEW** - In-app notification test screen |
| `scripts/test-one-signal.ts` | **NEW** - Backend test script |
| `src/app/_layout.tsx` | **MODIFIED** - Added test screen routes |
| `src/app/settings.tsx` | **MODIFIED** - Added Developer Options section |
| `docs/ONE_SIGNAL_TESTING_GUIDE.md` | **NEW** - Comprehensive testing guide |
| `docs/NOTIFICATION_TESTING_SUMMARY.md` | **NEW** - This summary |

## Testing Checklist

- [ ] Development build is running (not Expo Go)
- [ ] EXPO_PUBLIC_ONESIGNAL_APP_ID is set
- [ ] Navigate to Settings → Notification Tests
- [ ] Run "Run All Tests" - verify all pass
- [ ] Tap "Request Permission" - grant permission
- [ ] Verify "Permission: ✅ Granted" in device state
- [ ] Tap "Send Test Notification" - verify receipt
- [ ] Test with app in background
- [ ] Test with app in foreground
- [ ] Tap notification - verify deep link works

## Quick Troubleshooting

**Notifications not showing up?**
1. Check device notification permissions
2. Verify Player ID is displayed
3. Check OneSignal Dashboard for device status

**Player ID not showing?**
1. Restart the app
2. Verify development build (not Expo Go)
3. Check console for OneSignal initialization errors

**Permission not granted?**
1. Reset permissions in device settings
2. Uninstall and reinstall app
3. Check system-level notification settings

## Next Steps

1. **Run the app** in development mode
2. **Navigate to Settings** → Developer Options → Notification Tests
3. **Run the tests** and verify OneSignal is working
4. **Send a test notification** to confirm delivery
5. **Check the documentation** for more advanced testing scenarios
