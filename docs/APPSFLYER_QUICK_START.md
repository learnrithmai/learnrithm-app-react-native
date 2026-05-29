# AppsFlyer Quick Start Guide

**Purpose**: Immediate steps to test and validate AppsFlyer integration
**Time to Complete**: 30-60 minutes
**Requirements**: AppsFlyer account + physical iOS device

---

## 🚀 Quick Setup (5 minutes)

### 1. Get AppsFlyer Credentials

1. **Create Account** (if you don't have one)
   - Go to https://dev.appsflyer.com/
   - Sign up for free account
   - Create new app: "Learnrithm App"

2. **Get Your Credentials**
   - Navigate to App Settings → Dev Key
   - Copy your Dev Key
   - Copy your App ID

3. **Add to Environment Variables**
   ```bash
   # Mobile App (.env)
   EXPO_PUBLIC_APPSFLYER_DEV_KEY=your_dev_key_here
   EXPO_PUBLIC_APPSFLYER_APP_ID=your_app_id_here

   # Backend (.env)
   APPSFLYER_DEV_KEY=your_dev_key_here
   APPSFLYER_APP_ID=your_app_id_here
   ```

### 2. Update Mobile App

1. **Install Dependencies** (already done)
   ```bash
   npm install react-native-appsflyer expo-tracking-transparency
   ```

2. **Update Environment Variables**
   - Add credentials to your `.env` file
   - Restart development server

3. **Initialize AppsFlyer** (add to app entry point)
   ```typescript
   import { initializeAppsFlyer } from '@/services/appsflyer';

   // In your app startup
   initializeAppsFlyer();
   ```

---

## 🧪 Quick Testing (15 minutes)

### Test 1: SDK Initialization

**Steps:**
1. Launch mobile app in development mode
2. Check console for AppsFlyer initialization logs
3. Look for: `[AppsFlyer] 🚀 Initializing AppsFlyer SDK...`
4. Verify: `[AppsFlyer] ✅ SDK initialized successfully`

**Expected Result:** ✅ SDK initializes without errors

### Test 2: User Identification

**Steps:**
1. Log in to the app
2. Check console for identification logs
3. Look for: `[AppsFlyer] 👤 Customer user ID set: [user_id]`
4. Check AppsFlyer dashboard → Overview

**Expected Result:** ✅ User appears in AppsFlyer dashboard

### Test 3: ATT Permission (iOS 14+ only)

**Steps:**
1. Install app on physical iOS device
2. Log in to the app
3. Wait 2 seconds (soft ask timing)
4. ATT permission dialog should appear
5. Allow or deny tracking

**Expected Result:** ✅ ATT dialog appears and status logged

### Test 4: Registration Event

**Steps:**
1. Sign up new user (or log in existing user)
2. Check console for registration event
3. Look for: `[AppsFlyer] 📝 Event logged: af_complete_registration`
4. Check AppsFlyer dashboard → Events Overview

**Expected Result:** ✅ Registration event appears in dashboard

### Test 5: Purchase Event

**Steps:**
1. Complete a purchase in the app
2. Check console for purchase event
3. Look for: `[AppsFlyer] 📝 Event logged: af_purchase` or `af_subscribe`
4. Check AppsFlyer dashboard → Events Overview
5. Verify revenue amount is correct

**Expected Result:** ✅ Purchase/subscription event with revenue appears

---

## 📊 Dashboard Verification (10 minutes)

### Check AppsFlyer Dashboard

1. **Overview Dashboard**
   - Go to https://hq.appsflyer.com/
   - Select your app: "Learnrithm App"
   - Check install attribution is working

2. **Events Dashboard**
   - Navigate to Events → Event Log
   - Verify events are appearing:
     - `af_complete_registration`
     - `af_purchase` or `af_subscribe`
   - Check event counts match your test actions

3. **User Dashboard**
   - Navigate to Users → User Profile
   - Verify test user appears
   - Check user journey is tracked

### Expected Results

**Within 5 minutes:**
- ✅ User appears in AppsFlyer dashboard
- ✅ Events appear in event log
- ✅ Revenue tracking shows correct amounts

**Within 15 minutes:**
- ✅ Install attribution visible
- ✅ User journey tracked
- ✅ No critical errors in logs

---

## 🔧 Basic Troubleshooting

### Issue: SDK Not Initializing

**Check:**
- Environment variables are set correctly
- Dev Key and App ID are valid
- Console shows initialization attempt

**Solution:**
```bash
# Restart development server
npm run start

# Clear cache and rebuild
npm run start -- --clear
```

### Issue: Events Not Appearing

**Check:**
- SDK is initialized first
- User identification completed
- Console shows event logged successfully

**Solution:**
- Wait 5-10 minutes for dashboard update
- Check network connection
- Verify event names are correct

### Issue: ATT Not Working

**Check:**
- Testing on physical iOS device (not simulator)
- iOS version is 14.0 or higher
- ATT permission description in Info.plist

**Solution:**
- Test on physical device
- Verify Info.plist configuration
- Check app.json has NSUserTrackingUsageDescription

---

## 📋 Minimal Partner Setup (10 minutes)

### Enable Basic Partner Postbacks

### Meta (Facebook)

**Steps:**
1. Go to AppsFlyer Dashboard → Partners → Meta
2. Toggle "Enable Partner" to ON
3. Enter your Facebook Pixel ID
4. Save and verify connection

**Verification:**
- Events appear in Meta Events Manager
- No error messages in AppsFlyer logs

### Google Ads

**Steps:**
1. Go to AppsFlyer Dashboard → Partners → Google Ads
2. Link your Google Ads account
3. Enable postbacks for key events
4. Save configuration

**Verification:**
- Conversions appear in Google Ads
- Firebase Analytics shows events

---

## ✅ Quick Success Criteria

**Minimum Viable Setup (30 minutes):**
- [ ] AppsFlyer SDK initializes
- [ ] User identification working
- [ ] Registration events logging
- [ ] Events appear in AppsFlyer dashboard
- [ ] No critical errors in console

**Production Ready Setup (60 minutes):**
- [ ] All above criteria met
- [ ] Purchase/subscription events working
- [ ] ATT implementation tested on iOS device
- [ ] At least one partner postback configured
- [ ] Dashboard validation complete

---

## 🚨 When to Request Help

**Contact Support If:**
- SDK fails to initialize after environment check
- Events not appearing in dashboard after 15 minutes
- ATT permission not showing on iOS device
- Partner postbacks failing repeatedly
- Critical errors in production logs

**Resources:**
- **AppsFlyer Support**: support@appsflyer.com
- **Documentation**: Available in AppsFlyer dashboard
- **Community**: AppsFlyer Dev Community

---

## 📞 Next Steps

**After Quick Start:**
1. **Complete Partner Setup**: Follow APPSFLYER_PARTNER_SETUP_GUIDE.md
2. **Configure SKAdNetwork**: Follow SKANNETWORK_CONFIGURATION_GUIDE.md
3. **Full Testing**: Follow APPSFLYER_TESTING_CHECKLIST.md
4. **Production Deployment**: Follow implementation plan

**Time Estimates:**
- Quick Start: 30-60 minutes
- Partner Setup: 2-4 hours
- Full Testing: 4-8 hours
- Production Deployment: 1-2 hours

---

**Quick Start Status:**
- [ ] AppsFlyer credentials obtained
- [ ] Environment variables configured
- [ ] SDK initialization tested
- [ ] User identification tested
- [ ] Basic events tested
- [ ] Dashboard verified
- [ ] Ready for full implementation

**Get Started Now:** Complete the 5-minute setup and run through the quick tests!

**Last Updated:** 2026-05-29
**Version:** 1.0