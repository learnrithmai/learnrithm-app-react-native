# Configuration Issues Fixed - Next Steps Required

## ✅ What I've Fixed

### 1. Environment Configuration Files
I've updated your environment files to resolve the immediate configuration issues:

**Updated `.env`:**
- ✅ Added missing `EXPO_PUBLIC_ONESIGNAL_APP_ID` variable
- ✅ Fixed Google OAuth variable comments (changed from "Production" to "Development")
- ✅ Added clear documentation for OneSignal setup

**Updated `.env.production`:**
- ✅ Added missing `EXPO_PUBLIC_ONESIGNAL_APP_ID` variable
- ✅ Cleaned up formatting and added documentation

## 🔧 What You Need to Do Next

### Phase 1: Fix Immediate Warnings (30 minutes)

#### 1.1 Configure OneSignal
**Current Status:** The app ID variable exists but contains a placeholder.

**Steps:**
1. Go to https://onesignal.com and create an account (it's free)
2. Create a new app and select "React Native" as the platform
3. Copy your App ID from the OneSignal dashboard
4. Update your `.env` file:
   ```
   EXPO_PUBLIC_ONESIGNAL_APP_ID=your-actual-app-id-here
   ```
5. Restart your development server
6. The "EXPO_PUBLIC_ONESIGNAL_APP_ID not set" warning should disappear

#### 1.2 Configure RevenueCat Test Store
**Current Status:** You're using a Test Store API key but haven't configured any test products.

**Steps:**
1. Go to https://app.revenuecat.com (you should already have access)
2. Navigate to your project (the one with API key `test_wcpESZoebcpTwPjSXzPWXNxtwgn`)
3. Go to "Products" > "Offerings"
4. Create a "Monthly Plan" offering
5. Add packages to the offering (e.g., monthly subscription, annual subscription)
6. Make sure the offering has the identifier "monthly plan" (or update your code to match)
7. Save your changes
8. Restart your development server
9. The RevenueCat errors should be resolved

### Phase 2: Production Setup (When Ready)

#### 2.1 Obtain Production API Keys
You'll need to get these values before deploying to production:

**RevenueCat Production Keys:**
- Log into RevenueCat dashboard
- Go to Settings > API Keys
- Copy your production iOS and Android API keys
- Update `.env.production` with these values

**OneSignal Production App ID:**
- Create a separate app in OneSignal for production
- Copy the production App ID
- Update `.env.production` with this value

**Apple Team ID:**
- Log into your Apple Developer account
- Find your Team ID in the account details
- Update both `.env` and `.env.production` with this value

**Google OAuth Client IDs:**
- Go to Google Cloud Console
- Create OAuth 2.0 credentials for your app
- Update both environment files with the appropriate client IDs

## 📋 Environment Variable Reference

### Development (.env)
```bash
EXPO_PUBLIC_API_URL=http://127.0.0.1:5002/api/v2
EXPO_PUBLIC_API_TIMEOUT=30000
EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=test_wcpESZoebcpTwPjSXzPWXNxtwgn
EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=test_wcpESZoebcpTwPjSXzPWXNxtwgn
EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID=pro
EXPO_PUBLIC_ONESIGNAL_APP_ID=your-dev-onesignal-app-id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_APPLE_TEAM_ID=your-apple-team-id-here  # ⚠️ UPDATE THIS
EXPO_PUBLIC_APPLE_BUNDLE_ID=com.learnrithm.learnrithmai
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your-dev-web-client-id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your-dev-ios-client-id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://learnrithm.com/privacy
EXPO_PUBLIC_TERMS_OF_SERVICE_URL=https://learnrithm.com/terms
EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/learnrithm-ai/id123456789
EXPO_PUBLIC_SUPPORT_EMAIL=support@learnrithm.com
```

### Production (.env.production)
```bash
EXPO_PUBLIC_API_URL=https://api.learnrithm.com/api/v2
EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=your_production_ios_key_here  # ⚠️ UPDATE THIS
EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=your_production_android_key_here  # ⚠️ UPDATE THIS
EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID=pro
EXPO_PUBLIC_ONESIGNAL_APP_ID=your-production-onesignal-app-id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_APPLE_TEAM_ID=your-actual-apple-team-id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_APPLE_BUNDLE_ID=com.learnrithm.learnrithmai
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_production_web_client_id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your_production_ios_client_id  # ⚠️ UPDATE THIS
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://learnrithm.com/privacy
EXPO_PUBLIC_TERMS_OF_SERVICE_URL=https://learnrithm.com/terms
EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/learnrithm-ai/id123456789
EXPO_PUBLIC_SUPPORT_EMAIL=support@learnrithm.com
```

## 🎯 Success Criteria

Once you complete the above steps, you should see:

### Development Environment:
- ✅ No "EXPO_PUBLIC_ONESIGNAL_APP_ID not set" warning
- ✅ No RevenueCat "Test Store products not registered" errors
- ✅ RevenueCat connection test passes
- ✅ Both services initialize successfully

### Production Environment:
- ✅ All placeholder values replaced with real credentials
- ✅ App works in production builds
- ✅ Push notifications function correctly
- ✅ Subscription payments work properly

## 🚨 Important Notes

1. **OneSignal and RevenueCat only work in development builds**, not in Expo Go
2. **Test the changes after each update** by restarting your development server
3. **Keep your API keys secure** and never commit real credentials to version control
4. **Use different apps/keys for development and production** in both OneSignal and RevenueCat

## 📞 If You Need Help

- **OneSignal Documentation**: https://documentation.onesignal.com/docs/react-native-expo-sdk-setup
- **RevenueCat Documentation**: https://www.revenuecat.com/docs
- **Expo Environment Variables**: https://docs.expo.dev/guides/environment-variables/

The configuration files are now properly structured and ready for you to add your actual credentials. Start with the OneSignal App ID to resolve the immediate warnings!