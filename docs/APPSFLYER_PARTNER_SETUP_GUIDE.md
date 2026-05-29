# AppsFlyer Partner Configuration Guide

**Project**: Learnrithm App - Mobile Attribution Setup
**Date**: 2026-05-29
**Purpose**: Complete guide for configuring partner integrations in AppsFlyer dashboard

---

## 🎯 Overview

This guide walks through configuring all major ad partners in AppsFlyer to enable unified postbacks and attribution across:
- Meta (Facebook/Instagram Ads)
- Google Ads
- TikTok For Business
- X (Twitter) Ads

---

## 📋 Prerequisites

Before starting partner configuration, ensure you have:
- [x] AppsFlyer SDK integrated in the mobile app
- [x] AppsFlyer app created and configured
- [x] Dev Key and App ID available
- [x] Mobile app events implemented (registration, purchase, subscription)
- [ ] Access to ad platform accounts (Meta, Google, TikTok, X)

---

## 🔗 Phase 1: Meta (Facebook/Instagram) Setup

### 1.1 Meta Business Manager Access

**Required:**
- Meta Business Manager account
- Facebook Pixel ID and Access Token
- Meta Ads Manager access

**Steps:**

1. **Navigate to AppsFlyer Dashboard**
   - Go to Partners → Meta (Facebook)

2. **Enable Meta Integration**
   - Toggle "Enable Partner" to ON
   - Enter your Facebook Pixel ID
   - Generate Access Token from Meta Business Suite

3. **Configure Conversions API (CAPI)**
   - In Meta Business Settings → Events → Conversions API
   - Create CAPI token with appropriate permissions
   - Copy token to AppsFlyer partner settings

4. **Event Mapping Configuration**
   ```
   AppsFlyer Event          → Meta Event
   ──────────────────────────────────────────────────
   af_complete_registration → CompleteRegistration
   af_purchase              → Purchase
   af_subscribe             → Subscribe
   af_trial_started         → StartTrial
   ```

5. **Postback Settings**
   - Enable both client-side and server-side postbacks
   - Set deduplication mode: "Both CAPI and SDK"
   - Enable value-based optimization for purchases
   - Set postback delay: 0 seconds (real-time)

6. **Advanced Settings**
   - Enable SKAdNetwork for iOS 14+
   - Configure cost export from Meta
   - Enable view-through attribution

### 1.2 Testing Meta Integration

**Verification Steps:**
1. Test purchase flow in mobile app
2. Check AppsFlyer dashboard → Meta Overview
3. Verify events appear in Meta Events Manager
4. Check deduplication is working

**Expected Results:**
- Events appear in AppsFlyer within 5 minutes
- Meta Events Manager shows conversions
- Deduplication prevents duplicate counting

---

## 🎯 Phase 2: Google Ads Setup

### 2.1 Google Ads Account Access

**Required:**
- Google Ads Manager Account (MCC) or individual account
- Google Ads Conversion Tracking configured
- Firebase Analytics linked to Google Ads

**Steps:**

1. **Navigate to AppsFlyer Dashboard**
   - Go to Partners → Google Ads

2. **Enable Google Ads Integration**
   - Toggle "Enable Partner" to ON
   - Link your Google Ads account
   - Grant AppsFlyer permission to manage conversions

3. **Conversion Action Setup**
   - In Google Ads → Tools → Conversions
   - Create conversion actions for:
     - App installs (automatically created)
     - Sign-ups/Registrations
     - Purchases
     - Subscriptions

4. **Event Mapping Configuration**
   ```
   AppsFlyer Event          → Google Ads Conversion
   ──────────────────────────────────────────────────
   af_complete_registration → Sign-up conversion
   af_purchase              → Purchase conversion
   af_subscribe             → Subscription conversion
   ```

5. **Postback Settings**
   - Enable postbacks for all key events
   - Set conversion value dynamic (from purchase amount)
   - Enable click-through and view-through attribution
   - Set attribution window: 30 days

6. **Firebase Integration**
   - Firebase Analytics automatically syncs with Google Ads
   - AppsFlyer events also sent to Firebase
   - Double-attribution protection enabled

### 2.2 Testing Google Ads Integration

**Verification Steps:**
1. Test registration flow in mobile app
2. Check AppsFlyer dashboard → Google Ads Overview
3. Verify conversions appear in Google Ads
4. Check Firebase Analytics events

**Expected Results:**
- Conversions appear in Google Ads within 24 hours
- Firebase shows real-time events
- Revenue tracking working correctly

---

## 🎵 Phase 3: TikTok Setup

### 3.1 TikTok For Business Access

**Required:**
- TikTok For Business account
- TikTok Pixel ID
- TikTok Access Token

**Steps:**

1. **Navigate to AppsFlyer Dashboard**
   - Go to Partners → TikTok

2. **Enable TikTok Integration**
   - Toggle "Enable Partner" to ON
   - Enter TikTok Pixel ID
   - Generate Access Token from TikTok Ads Manager

3. **Event Mapping Configuration**
   ```
   AppsFlyer Event          → TikTok Event
   ──────────────────────────────────────────────────
   af_complete_registration → CompleteRegistration
   af_purchase              → CompletePayment
   af_subscribe             → Subscribe
   ```

4. **Postback Settings**
   - Enable postbacks for key events
   - Set revenue value dynamic
   - Enable SKAdNetwork for iOS
   - Set attribution window: 7 days

5. **Advanced Settings**
   - Enable TikTok pixel sharing
   - Configure cost import
   - Set up audience building

### 3.2 Testing TikTok Integration

**Verification Steps:**
1. Test purchase flow in mobile app
2. Check AppsFlyer dashboard → TikTok Overview
3. Verify events appear in TikTok Ads Manager
4. Test deep linking from TikTok ads

**Expected Results:**
- Events appear in AppsFlyer within 5 minutes
- TikTok Ads Manager shows conversions
- Deep linking working from ads

---

## 🐦 Phase 4: X (Twitter) Ads Setup

### 4.1 X Ads Manager Access

**Required:**
- X Ads (Twitter) account
- X Pixel ID and Access Token
- Conversion tracking set up

**Steps:**

1. **Navigate to AppsFlyer Dashboard**
   - Go to Partners → X (Twitter)

2. **Enable X Ads Integration**
   - Toggle "Enable Partner" to ON
   - Enter X Pixel ID
   - Generate Access Token from X Ads Manager

3. **Event Mapping Configuration**
   ```
   AppsFlyer Event          → X Ads Event
   ──────────────────────────────────────────────────
   af_complete_registration → Download (or custom)
   af_purchase              → Purchase
   af_subscribe             → Subscribe
   ```

4. **Postback Settings**
   - Enable postbacks for key events
   - Set revenue value dynamic
   - Enable view-through attribution
   - Set attribution window: 14 days

5. **Advanced Settings**
   - Enable conversion tracking
   - Configure cost import
   - Set up custom event mappings

### 4.2 Testing X Ads Integration

**Verification Steps:**
1. Test registration flow in mobile app
2. Check AppsFlyer dashboard → X Ads Overview
3. Verify events appear in X Ads Manager
4. Test deep linking from X ads

**Expected Results:**
- Events appear in AppsFlyer within 5 minutes
- X Ads Manager shows conversions
- Deep linking working from ads

---

## 📱 Phase 5: SKAdNetwork Configuration (iOS 14+)

### 5.1 SKAdNetwork Setup

**Required:**
- iOS app with App Store Connect access
- AppsFlyer SDK integrated
- Conversion value strategy defined

**Steps:**

1. **Navigate to AppsFlyer Dashboard**
   - Go to Configuration → SKAdNetwork

2. **Enable SKAdNetwork**
   - Toggle "Enable SKAdNetwork" to ON
   - Configure conversion value strategy

3. **Conversion Value Strategy**
   ```
   Conversion Value Mapping:
   ──────────────────────────────────────────────────
   CV 0: Install (no action taken)
   CV 1: Registration completed
   CV 2: First lesson completed
   CV 3: Trial started
   CV 4: Subscription activated
   CV 5: Second lesson completed (engagement)
   CV 6-10: Revenue tiers:
     CV 6: $1-10 revenue
     CV 7: $10-50 revenue
     CV 8: $50-100 revenue
     CV 9: $100-500 revenue
     CV 10: $500+ revenue
   CV 60+: High-value LTV users (60+ days active)
   ```

4. **Coarse Conversion Values**
   ```
   Coarse Value Mapping:
   ──────────────────────────────────────────────────
   low: CV 0-2 (install, registration, first lesson)
   medium: CV 3-5 (trial, subscription, engagement)
   high: CV 6-10 (revenue tiers)
   ```

5. **Timer Configuration**
   - Set CV update timer: 24 hours
   - Enable fine-grained CV updates
   - Set CV cooldown period: 1 hour

6. **Advanced Settings**
   - Enable SKAN 3.0+ features
   - Configure signature callbacks
   - Set up cohort analysis

### 5.2 Testing SKAdNetwork

**Verification Steps:**
1. Test user journey from install to subscription
2. Check AppsFlyer dashboard → SKAdNetwork Overview
3. Verify CV updates are being sent
4. Test with ATT authorized and denied scenarios

**Expected Results:**
- CV updates appear in AppsFlyer dashboard
- SKAN signatures validated by Apple
- Attribution working for both ATT and non-ATT users

---

## 🧪 Phase 6: Testing & Validation

### 6.1 Integration Testing Checklist

**Mobile App Testing:**
- [ ] Test registration flow (logs to all platforms)
- [ ] Test purchase flow (logs to all platforms)
- [ ] Test subscription flow (logs to all platforms)
- [ ] Test with ATT authorized (iOS 14+)
- [ ] Test with ATT denied (iOS 14+)
- [ ] Test deep linking from all platforms
- [ ] Test event deduplication

**Dashboard Testing:**
- [ ] Verify events appear in AppsFlyer dashboard
- [ ] Check partner postbacks are sending
- [ ] Verify revenue tracking accuracy
- [ ] Test SKAdNetwork conversion values
- [ ] Check cost data import from partners

**Cross-Platform Testing:**
- [ ] Meta Events Manager shows conversions
- [ ] Google Ads shows conversions
- [ ] TikTok Ads Manager shows conversions
- [ ] X Ads Manager shows conversions

### 6.2 Troubleshooting Guide

**Common Issues:**

**Events not appearing in partner dashboards:**
1. Check partner integration is enabled in AppsFlyer
2. Verify access tokens are valid and not expired
3. Check event mapping configuration
4. Look for API errors in AppsFlyer logs

**Deduplication not working:**
1. Verify deduplication mode is set correctly
2. Check both SDK and CAPI are sending events
3. Ensure unique order IDs are being used
4. Check partner deduplication windows

**SKAdNetwork issues:**
1. Verify CV update logic is implemented
2. Check timer configuration
3. Test with both ATT authorized and denied
4. Verify Apple validation status

**Revenue tracking discrepancies:**
1. Check currency conversion settings
2. Verify price amounts are being sent correctly
3. Look for rounding differences
4. Check tax/shipping inclusion

---

## 📊 Phase 7: Monitoring & Optimization

### 7.1 Dashboard Setup

**AppsFlyer Dashboard Configuration:**
1. Create custom dashboards for key metrics
2. Set up alerts for event delivery failures
3. Configure cohort analysis dashboards
4. Create LTV analysis reports
5. Set up cost aggregation views

**Key Metrics to Monitor:**
- Install attribution by network
- User journey conversion rates
- Revenue per network
- LTV by acquisition source
- SKAdNetwork conversion rates
- Partner postback delivery rates

### 7.2 Ongoing Optimization

**Weekly Tasks:**
- Review event delivery success rates
- Check cost data import accuracy
- Monitor attribution accuracy
- Review SKAdNetwork performance
- Analyze revenue by partner

**Monthly Tasks:**
- Optimize conversion value strategy
- Review and update event mappings
- Analyze LTV trends by network
- Optimize ad spend based on performance
- Review partner postback settings

---

## 🎓 Additional Resources

### Documentation Links
- [AppsFlyer Partner Setup](https://dev.appsflyer.com/hc/en-us/articles/207032066-Partners-integration)
- [Meta Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api)
- [Google Ads Attribution](https://support.google.com/google-ads/answer/7474263)
- [TikTok Attribution](https://ads.tiktok.com/help/article/attribution-overview)
- [X Ads Measurement](https://help.x.com/en/using-twitter/measurement-and-analytics)

### Support Contacts
- AppsFlyer Support: support@appsflyer.com
- Meta Business Support: Available through Meta Business Suite
- Google Ads Support: Available through Google Ads Help Center
- TikTok Ads Support: Available through TikTok Ads Manager

---

**Configuration Status:**
- [ ] Meta integration configured
- [ ] Google Ads integration configured
- [ ] TikTok integration configured
- [ ] X Ads integration configured
- [ ] SKAdNetwork configured
- [ ] All partners tested and validated
- [ ] Monitoring dashboards set up
- [ ] Ongoing optimization plan in place

**Last Updated:** 2026-05-29
**Version:** 1.0
