# AppsFlyer Integration Testing & Validation Checklist

**Project**: Learnrithm App - Mobile Attribution
**Date:** 2026-05-29
**Purpose:** Comprehensive testing checklist for AppsFlyer integration and partner postbacks

---

## 🧪 Phase 1: Mobile App Testing

### 1.1 SDK Installation Testing

**Basic Functionality:**
- [ ] AppsFlyer SDK initializes successfully
- [ ] No console errors during startup
- [ ] SDK version matches expected version
- [ ] Dev Key and App ID are valid
- [ ] Debug logging enabled in development

**Environment Variables:**
- [ ] `EXPO_PUBLIC_APPSFLYER_DEV_KEY` set correctly
- [ ] `EXPO_PUBLIC_APPSFLYER_APP_ID` set correctly
- [ ] Variables accessible in app runtime
- [ ] No hardcoded values in source code

### 1.2 User Identification Testing

**Login Flow:**
- [ ] `setCustomerUserId()` called after login
- [ ] User ID appears in AppsFlyer dashboard
- [ ] User identification persists across sessions
- [ ] Console shows successful user ID setting

**Logout Flow:**
- [ ] `unsetCustomerUserId()` called during logout
- [ ] User ID cleared from AppsFlyer
- [ ] New login assigns new user ID correctly

**RevenueCat Integration:**
- [ ] AppsFlyer ID included in RevenueCat attributes
- [ ] User matching works between platforms
- [ ] No conflicts with existing user IDs

### 1.3 ATT Testing (iOS 14+)

**Permission Request:**
- [ ] ATT permission dialog appears on iOS 14+
- [ ] Dialog timing is 2 seconds after login (soft ask)
- [ ] Dialog only appears once per install
- [ ] Permission status stored correctly

**ATT Authorized:**
- [ ] IDFA available when authorized
- [ ] Enhanced attribution working
- [ ] Console shows "authorized" status
- [ ] AppsFlyer receives IDFA

**ATT Denied:**
- [ ] App continues working when denied
- [ ] Probabilistic attribution enabled
- [ ] Console shows "denied" status
- [ ] SKAdNetwork fallback working

**Multiple Scenarios:**
- [ ] Test on physical iOS device (required)
- [ ] Test on iOS 14.0+
- [ ] Test with different ATT responses
- [ ] Test app reinstall behavior

### 1.4 Event Logging Testing

**Registration Events:**
- [ ] `af_complete_registration` fired after signup
- [ ] Event appears in AppsFlyer dashboard
- [ ] User ID associated with event
- [ ] Event timestamp correct
- [ ] Registration method parameter included

**Purchase Events:**
- [ ] `af_purchase` fired for one-time purchases
- [ ] Event revenue amount correct
- [ ] Currency code correct
- [ ] Transaction ID unique
- [ ] Product information included

**Subscription Events:**
- [ ] `af_subscribe` fired for new subscriptions
- [ ] `af_trial_started` fired for trials
- [ ] Revenue amount matches product price
- [ ] Plan name included in event
- [ ] Trial vs. paid distinction working

**Custom Events:**
- [ ] `lesson_completed` events firing
- [ ] `achievement_unlocked` events firing
- [ ] Custom event names consistent
- [ ] Event parameters included correctly

### 1.5 Deep Link Testing

**Standard Deep Links:**
- [ ] App opens from deep link
- [ ] Deep link parameters parsed correctly
- [ ] User navigated to correct screen
- [ ] AppsFlyer records deep link

**Deferred Deep Links:**
- [ ] Deferred deep linking works for new installs
- [ ] Deep link data available after install
- [ ] User routed to correct content
- [ ] Attribution data preserved

**Universal Links:**
- [ ] Universal links working on iOS
- [ ] App opens without redirect
- [ ] Deep linking continues to app
- [ ] AppsFlyer captures universal link data

---

## 🔄 Phase 2: Backend Integration Testing

### 2.1 AppsFlyer Revenue API Testing

**Server Configuration:**
- [ ] Backend environment variables set
- [ ] `APPSFLYER_DEV_KEY` valid
- [ ] `APPSFLYER_APP_ID` valid
- [ ] API credentials working

**Revenue Events:**
- [ ] Server sends events to AppsFlyer API
- [ ] HTTP responses successful (200)
- [ ] Event data formatted correctly
- [ ] Order IDs unique per event

**Webhook Integration:**
- [ ] RevenueCat webhook receives events
- [ ] AppsFlyer events dispatched from webhook
- [ ] Non-blocking to webhook response
- [ ] Error handling working correctly

### 2.2 RevenueCat Webhook Testing

**Event Types:**
- [ ] `INITIAL_PURCHASE` events processed
- [ ] `RENEWAL` events processed
- [ ] `CANCELLATION` events handled
- [ ] `EXPIRATION` events handled
- [ ] `TEST` events validated

**Subscription Detection:**
- [ ] Trial subscriptions identified correctly
- [ ] Monthly subscriptions identified correctly
- [ ] Annual subscriptions identified correctly
- [ ] Renewal vs. new purchase distinction working

**Revenue Accuracy:**
- [ ] Purchase amounts correct
- [ ] Currency codes correct
- [ ] Order IDs generated correctly
- [ ] User email included when available

---

## 🔗 Phase 3: Partner Postback Testing

### 3.1 Meta (Facebook) Testing

**Integration Status:**
- [ ] Meta partner enabled in AppsFlyer
- [ ] Pixel ID configured correctly
- [ ] Access token valid and working
- [ ] CAPI authentication successful

**Event Delivery:**
- [ ] Registration events reach Meta
- [ ] Purchase events reach Meta
- [ ] Subscription events reach Meta
- [ ] Events appear in Meta Events Manager

**Deduplication:**
- [ ] SDK and CAPI events deduplicated
- [ ] No duplicate conversions counted
- [ ] Deduplication window configured correctly
- [ ] Both server and client events working

**Conversion Tracking:**
- [ ] Conversions appear in Meta Ads Manager
- [ ] Attribution data accurate
- [ ] Revenue tracking working
- [ ] View-through attribution functioning

### 3.2 Google Ads Testing

**Integration Status:**
- [ ] Google Ads partner enabled
- [ ] Google Ads account linked
- [ ] Conversion actions configured
- [ ] Firebase Analytics connected

**Event Delivery:**
- [ ] Registration events reach Google Ads
- [ ] Purchase events reach Google Ads
- [ ] Subscription events reach Google Ads
- [ ] Conversions appear in Google Ads

**Firebase Integration:**
- [ ] Events appear in Firebase Analytics
- [ ] Firebase syncs with Google Ads
- [ ] Revenue data accurate
- [ ] User properties set correctly

**Attribution:**
- [ ] Attribution windows configured
- [ ] Click-through attribution working
- [ ] View-through attribution working
- [ ] Conversion values dynamic

### 3.3 TikTok Testing

**Integration Status:**
- [ ] TikTok partner enabled in AppsFlyer
- [ ] Pixel ID configured correctly
- [ ] Access token valid
- [ ] API authentication successful

**Event Delivery:**
- [ ] Registration events reach TikTok
- [ ] Purchase events reach TikTok
- [ ] Events appear in TikTok Ads Manager
- [ ] Attribution data available

**Deep Linking:**
- [ ] TikTok deep links working
- [ ] App opens from TikTok ads
- [ ] Deep link parameters parsed
- [ ] Attribution preserved

### 3.4 X (Twitter) Testing

**Integration Status:**
- [ ] X Ads partner enabled
- [ ] Pixel ID configured
- [ ] Access token working
- [ ] API authentication successful

**Event Delivery:**
- [ ] Registration events reach X
- [ ] Purchase events reach X
- [ ] Events appear in X Ads Manager
- [ ] Attribution tracking working

**Custom Events:**
- [ ] Custom event mappings configured
- [ ] Event parameters forwarded
- [ ] Revenue data included
- [ ] Data formatting correct

---

## 📱 Phase 4: SKAdNetwork Testing

### 4.1 Conversion Value Testing

**CV Updates:**
- [ ] CV updates function called correctly
- [ ] CV values increase monotonically
- [ ] CV updates respect 24-hour timer
- [ ] Final CV sent correctly

**CV Strategy:**
- [ ] Install CV (0) set correctly
- [ ] Registration CV (1) set correctly
- [ ] Subscription CVs (10-12) working
- [ ] Revenue CVs (30-35) accurate

**Coarse Values:**
- [ ] Coarse value mapping correct
- [ ] Low/Medium/High values set properly
- [ ] Coarse values match fine CVs
- [ ] Apple validation successful

### 4.2 Signature Testing

**Signature Generation:**
- [ ] SKAN signatures generated
- [ ] Signature format correct
- [ ] Signature validation passing
- [ ] No signature errors in logs

**Attribution Validation:**
- [ ] Apple validates signatures
- [ ] Attribution data accurate
- [ ] No validation failures
- [ ] Signature forwarding working

### 4.3 SKAN Performance

**Timing:**
- [ ] CV updates within 24-hour windows
- [ ] Final CV sent after app background
- [ ] Attribution data appears within 48 hours
- [ ] No premature CV sending

**Accuracy:**
- [ ] CV progression matches user journey
- [ ] Revenue estimation accurate
- [ ] User LTV prediction reasonable
- [ ] Attribution quality acceptable

---

## 📊 Phase 5: Dashboard Validation

### 5.1 AppsFlyer Dashboard

**Overview Dashboard:**
- [ ] Install attribution visible
- [ ] User journey tracking working
- [ ] Partner postback status green
- [ ] No critical errors in logs

**Event Dashboard:**
- [ ] All events appearing in dashboard
- [ ] Event counts accurate
- [ ] Revenue totals correct
- [ ] User IDs associated properly

**Partner Dashboard:**
- [ ] All partners showing active
- [ ] Postback delivery rates >95%
- [ ] Cost data imported correctly
- [ ] Attribution data synchronized

### 5.2 Partner Dashboards

**Meta Business Suite:**
- [ ] Events appearing in Events Manager
- [ ] Conversion tracking active
- [ ] Pixel firing correctly
- [ ] CAPI events delivered

**Google Ads:**
- [ ] Conversions appearing in Google Ads
- [ ] Conversion tracking active
- [ ] Firebase events syncing
- [ ] Attribution data accurate

**TikTok Ads:**
- [ ] Events appearing in TikTok Manager
- [ ] Attribution tracking working
- [ ] Pixel firing correctly
- [ ] Deep linking functional

**X Ads:**
- [ ] Events appearing in X Ads Manager
- [ ] Conversion tracking active
- [ ] Pixel events delivered
- [ ] Attribution data available

---

## 🚨 Phase 6: Error Handling Testing

### 6.1 Network Error Testing

**Offline Scenarios:**
- [ ] App works without internet
- [ ] Events queued when offline
- [ ] Events sent when connection restored
- [ ] No data loss during offline period

**API Failures:**
- [ ] Graceful handling of API timeouts
- [ ] Retry logic working correctly
- [ ] Error logging functional
- [ ] User experience not affected

### 6.2 Data Validation Testing

**Invalid Data:**
- [ ] Handles missing user IDs gracefully
- [ ] Handles invalid revenue amounts
- [ ] Handles malformed event data
- [ ] App doesn't crash on bad data

**Edge Cases:**
- [ ] Very long user IDs handled
- [ ] Special characters in names handled
- [ ] Extreme revenue amounts handled
- [ ] Null/undefined values handled

---

## ✅ Phase 7: Production Readiness

### 7.1 Performance Testing

**App Performance:**
- [ ] No significant battery drain
- [ ] No excessive network usage
- [ ] No memory leaks from SDK
- [ ] App startup time not impacted

**Event Performance:**
- [ ] Events sent within reasonable time
- [ ] No UI blocking from event sending
- [ ] Batch events working efficiently
- [ ] Network usage optimized

### 7.2 Security Testing

**Data Privacy:**
- [ ] Sensitive data not logged
- [ ] PII properly hashed/encrypted
- [ ] GDPR compliance maintained
- [ ] No data leakage in logs

**API Security:**
- [ ] Access tokens stored securely
- [ ] API calls use HTTPS
- [ ] No hardcoded credentials
- [ ] Certificate pinning if needed

### 7.3 Compliance Testing

**App Store Compliance:**
- [ ] ATT privacy policy included
- [ ] Info.plist permissions correct
- [ ] No prohibited data collection
- [ ] Privacy policy up to date

**Partner Compliance:**
- [ ] Meta compliance verified
- [ ] Google Ads compliance verified
- [ ] TikTok compliance verified
- [ ] X Ads compliance verified

---

## 📋 Final Validation Checklist

### Production Go/No-Go

**Critical Items (Must Pass):**
- [ ] AppsFlyer SDK initialized successfully
- [ ] User identification working
- [ ] Registration events logged successfully
- [ ] Purchase events logged successfully
- [ ] Partner postbacks delivering >95%
- [ ] ATT implementation working correctly
- [ ] SKAdNetwork configured and tested
- [ ] No critical errors in production logs
- [ ] Dashboard showing real-time data
- [ ] All partner integrations validated

**Important Items (Should Pass):**
- [ ] Revenue tracking accurate (<5% variance)
- [ ] Deep linking functional
- [ ] Conversion value strategy working
- [ ] Error handling robust
- [ ] Performance acceptable
- [ ] Security measures in place
- [ ] Compliance verified

**Nice to Have (Can Pass Later):**
- [ ] Advanced features implemented
- [ ] Custom dashboards created
- [ ] Automated testing in place
- [ ] Monitoring alerts configured

---

## 🐛 Known Issues & Limitations

**Document Known Limitations:**
- ATT attribution accuracy vs. probabilistic
- SKAdNetwork 24-48 hour delay
- Platform-specific attribution differences
- Revenue estimation variances

**Planned Improvements:**
- Enhanced CV strategy based on data
- Additional custom event tracking
- Advanced audience segmentation
- Automated reporting and alerts

---

## 📞 Support & Escalation

**Testing Issues:**
- AppsFlyer Support: support@appsflyer.com
- Technical Documentation: Available in dashboard
- Community Forum: AppsFlyer Dev Community

**Partner Issues:**
- Meta: Meta Business Support
- Google Ads: Google Ads Help Center
- TikTok: TikTok Ads Support
- X Ads: X Ads Manager Support

---

**Testing Status:**
- [ ] Mobile app testing complete
- [ ] Backend integration testing complete
- [ ] Partner postback testing complete
- [ ] SKAdNetwork testing complete
- [ ] Dashboard validation complete
- [ ] Error handling testing complete
- [ ] Production readiness verified
- [ ] Go/No-Go decision made

**Test Results Summary:**
- Total Tests: _____
- Passed: _____
- Failed: _____
- Pass Rate: _____%

**Tester:** _______________
**Date:** _______________
**Environment:** _______________

**Last Updated:** 2026-05-29
**Version:** 1.0