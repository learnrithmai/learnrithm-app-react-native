# Authentication Debug Guide

## Problem
Users can't see their conversation history when clicking the history button.

## Root Cause
The frontend API client wasn't properly handling JWT authentication tokens, causing the backend to return "Authentication required" errors.

## Solution Implemented

### 1. Enhanced API Client Logging
- Added detailed logging to track token addition to requests
- Added warnings when tokens are missing
- Improved error messages for debugging

### 2. Better Error Handling in Chat Service
- Enhanced error logging for conversation operations
- Added detailed error response information
- Improved user-facing error messages

### 3. Authentication Helper Utilities
- Created `authHelper.ts` with authentication status checking
- Added user-friendly error message handling
- Implemented authentication alerts with login prompts

### 4. Enhanced UI Error Handling
- Added authentication checks before loading conversations
- Improved error messages in conversation loading
- Better debugging information in console logs

## Testing Steps

### 1. Start the Frontend App
```bash
cd learnrithm-app-expo-frontend
npm start
```

### 2. Monitor Console Logs
When you click the history button, you should see logs like:
```
🔄 [AI Helper] Loading conversations...
🔑 [API Client] Adding auth token to request: /chat/conversations
✅ [ChatService] Conversations fetched successfully: X conversations
✅ [AI Helper] Conversations loaded: X conversations
```

### 3. Check for Authentication Errors
If you see errors like:
```
⚠️  [API Client] No auth token found for request: /chat/conversations
❌ [ChatService] Get conversations error: Authentication required
```

This means:
- User is not logged in
- Token is not stored properly
- Token has expired

### 4. Verify Token Storage
The app should store tokens in AsyncStorage with these keys:
- `auth_access_token` - JWT access token
- `auth_refresh_token` - JWT refresh token
- `auth_user_data` - User information
- `auth_token_expires` - Token expiration time

### 5. Test API Directly
You can test the API endpoint directly:
```bash
curl -X GET "https://nonarticulative-atypical-jessi.ngrok-free.dev/api/v2/chat/conversations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Expected Behavior After Fix

1. **User clicks history button** → Shows loading state
2. **App checks authentication** → Verifies user is logged in
3. **API call made** → Token added to Authorization header
4. **Backend responds** → Returns user's conversations
5. **UI updates** → Shows conversation list in modal

## Troubleshooting

### If Still No Conversations Show:

1. **Check if user is logged in**:
   - Try logging out and logging back in
   - Check if token is stored in AsyncStorage

2. **Check network connectivity**:
   - Verify ngrok URL is accessible
   - Check backend is running

3. **Check console for specific errors**:
   - Look for authentication errors
   - Check for network errors
   - Verify token format

4. **Clear app data and retry**:
   - Clear AsyncStorage
   - Log in again
   - Try loading conversations

## Key Files Modified

1. **`src/lib/api/client.ts`** - Enhanced request interceptor with logging
2. **`src/lib/api/chatService.ts`** - Better error handling and logging
3. **`src/app/ai-helper/index.tsx`** - Improved conversation loading with auth checks
4. **`src/app/ai-helper/[chatId].tsx`** - Enhanced conversation loading
5. **`src/lib/utils/authHelper.ts`** - New authentication helper utilities
6. **`src/lib/utils/testAuth.ts`** - Authentication testing utilities

## Next Steps

1. Test the conversation history feature
2. Monitor console logs for any issues
3. Verify authentication flow works correctly
4. Test on both iOS and Android if needed

## Support

If issues persist, check the console logs and look for:
- 🔑 Token addition logs
- ⚠️  Missing token warnings
- ❌ Error messages with status codes
- 🔄 Loading state logs

These logs will help identify exactly where the authentication flow is breaking.