# SKAdNetwork Configuration Guide

**Project**: Learnrithm App - iOS 14+ Attribution
**Date**: 2026-05-29
**Purpose**: Complete guide for SKAdNetwork implementation and conversion value strategy

---

## 🎯 Overview

SKAdNetwork (StoreKit Ad Network) is Apple's privacy-preserving attribution framework for iOS 14+. It provides basic attribution even when users deny ATT, while AppsFlyer enhances this with detailed user journey tracking.

---

## 📋 SKAdNetwork Basics

### What is SKAdNetwork?

**Purpose:** Attribution without requiring user permission (ATT)
- Works for both ATT authorized and denied users
- Provides delayed attribution data (24-48 hours)
- Limited to conversion values and coarse revenue data
- Required for App Store compliance

**Key Components:**
1. **Conversion Values (CV)**: 0-63 scale for user journey tracking
2. **Coarse Values**: low/medium/high for revenue ranges
3. **Timer**: 24-hour window for CV updates
4. **Signature**: Apple-validated attribution data

---

## 🔢 Conversion Value Strategy

### Recommended CV Mapping for Learnrithm

```
User Journey Conversion Values:
─────────────────────────────────────────────────
CV 0:    Install (no action taken)
CV 1:    Registration completed
CV 2:    First lesson started
CV 3:    First lesson completed
CV 4:    Tutorial completed
CV 5:    Trial started

Subscription Conversion Values:
─────────────────────────────────────────────────
CV 10:   Trial subscription activated
CV 11:   Monthly subscription activated
CV 12:   Annual subscription activated
CV 13:   Subscription renewal (month 1)
CV 14:   Subscription renewal (month 2-3)
CV 15:   Subscription renewal (month 4-6)

Engagement Conversion Values:
─────────────────────────────────────────────────
CV 20:   5 lessons completed
CV 21:   10 lessons completed
CV 22:   25 lessons completed
CV 23:   50 lessons completed
CV 24:   100 lessons completed

Revenue Tier Conversion Values:
─────────────────────────────────────────────────
CV 30:   Cumulative revenue $1-10
CV 31:   Cumulative revenue $10-50
CV 32:   Cumulative revenue $50-100
CV 33:   Cumulative revenue $100-250
CV 34:   Cumulative revenue $250-500
CV 35:   Cumulative revenue $500+
```

### Coarse Value Mapping

```
Coarse Conversion Values:
─────────────────────────────────────────────────
low:    CV 0-4 (early user journey)
medium: CV 5-15 (subscription and engagement)
high:   CV 20-35 (revenue and high LTV)
```

---

## ⚙️ AppsFlyer SKAdNetwork Setup

### Configuration Steps

1. **Navigate to AppsFlyer Dashboard**
   - Go to Configuration → SKAdNetwork

2. **Enable SKAdNetwork**
   - Toggle "Enable SKAdNetwork" to ON
   - Select iOS 14+ compatibility mode

3. **Conversion Value Settings**
   - Enable fine-grained conversion values
   - Set CV update timer: 24 hours
   - Enable coarse value reporting
   - Set SKAN version: 3.0+

4. **Signature Callback**
   - Enable signature validation
   - Configure callback URL (if needed)
   - Set up signature forwarding

5. **Advanced Settings**
   - Enable CV update countdown
   - Configure CV cooldown period: 1 hour
   - Enable SKAN to AppsFlyer user ID mapping

---

## 📱 Mobile Implementation

### Conversion Value Update Logic

**When to Update CV:**
1. Immediately after install (CV 0)
2. After user registration (CV 1)
3. After first lesson completion (CV 3)
4. After subscription activation (CV 10-12)
5. After revenue milestones (CV 30-35)

**Update Strategy:**
```typescript
// Update CV based on user milestones
async function updateConversionValue(milestone: string, userData: any) {
  let cv = 0;

  switch(milestone) {
    case 'install':
      cv = 0;
      break;
    case 'registration':
      cv = 1;
      break;
    case 'first_lesson':
      cv = 3;
      break;
    case 'trial_start':
      cv = 5;
      break;
    case 'subscription':
      if (userData.planType === 'annual') {
        cv = 12;
      } else if (userData.planType === 'monthly') {
        cv = 11;
      } else {
        cv = 10; // trial
      }
      break;
    case 'engagement_5_lessons':
      cv = 20;
      break;
    case 'engagement_10_lessons':
      cv = 21;
      break;
    case 'revenue_tier_1':
      cv = 30;
      break;
    // ... more milestones
  }

  await appsFlyerService.updateConversionValue(cv);
}
```

### CV Update Timing Rules

**Apple's Rules:**
1. Only one CV update per 24-hour window
2. CV can only increase, never decrease
3. Timer resets after each update
4. Final CV sent after app background or 24 hours

**Best Practices:**
- Prioritize high-value milestones
- Batch minor updates together
- Reserve high CVs for revenue events
- Test timing on real devices

---

## 🧪 Testing SKAdNetwork

### Test Scenarios

**Scenario 1: Fresh Install (No ATT)**
1. Install app on fresh iOS 14+ device
2. Deny ATT permission
3. Complete registration
4. Verify CV updates in AppsFlyer
5. Check attribution after 48 hours

**Scenario 2: Fresh Install (With ATT)**
1. Install app on fresh iOS 14+ device
2. Allow ATT permission
3. Complete registration and purchase
4. Verify detailed attribution in AppsFlyer
5. Check CV updates and revenue data

**Scenario 3: Subscription Journey**
1. Install app and allow ATT
2. Start trial subscription
3. Complete 5 lessons
4. Let trial convert to paid
5. Verify CV progression: 0 → 1 → 5 → 10 → 20 → 30

### Verification Steps

**AppsFlyer Dashboard:**
1. Go to Overview → SKAdNetwork
2. Check CV distribution chart
3. Verify signature status
4. Review CV update timeline

**Expected Results:**
- CV updates appear within 24 hours
- Signatures validated by Apple
- Attribution data matches user journeys
- Revenue tracking accurate

---

## 📊 SKAdNetwork Performance Analysis

### Key Metrics to Track

**CV Distribution:**
- Percentage of users reaching each CV level
- Time to reach key CV milestones
- Drop-off points in user journey
- Most common CV paths

**Attribution Accuracy:**
- SKAN vs. AppsFlyer attribution comparison
- ATT authorized vs. denied attribution rates
- CV prediction accuracy
- Revenue estimation vs. actual

**Partner Performance:**
- SKAN conversions by ad network
- CV performance by campaign
- Cost per CV milestone
- LTV by initial CV

### Reporting Dashboards

**AppsFlyer Dashboard Setup:**
1. Create SKAdNetwork overview dashboard
2. Set up CV distribution charts
3. Configure cohort analysis by CV
4. Create revenue attribution reports

**Monthly Analysis:**
- Review CV progression rates
- Optimize CV strategy based on data
- Identify underperforming milestones
- Update CV mapping as needed

---

## 🔧 Troubleshooting Guide

### Common Issues

**CV Updates Not Appearing:**
1. Check AppsFlyer SDK initialization
2. Verify CV update function is being called
3. Check timer configuration
4. Test on physical iOS device (not simulator)

**Incorrect CV Values:**
1. Review CV update logic
2. Check for race conditions in updates
3. Verify CV values are increasing
4. Test user journey end-to-end

**Signature Validation Failing:**
1. Check AppsFlyer signature configuration
2. Verify Apple certificate setup
3. Review SKAN version compatibility
4. Check for iOS version compatibility

**Attribution Delays:**
1. Normal SKAN delay: 24-48 hours
2. Check timer reset configuration
3. Review CV update frequency
4. Consider optimal update timing

---

## 🎓 Advanced Topics

### SKAN 3.0+ Features

**Fine-Grained CV Updates:**
- Multiple CV updates per timer window
- More granular user journey tracking
- Better revenue estimation

**Crow Values:**
- Revenue range reporting
- Better privacy preservation
- Enhanced ad optimization

**Signature Callback:**
- Real-time signature notifications
- Better attribution timing
- Enhanced fraud detection

### CV Optimization Strategy

**Revenue Optimization:**
1. Map high LTV users to high CVs
2. Use CV data for ad optimization
3. Create lookalike audiences by CV
4. Optimize bids based on CV performance

**User Journey Optimization:**
1. Analyze CV drop-off points
2. Improve onboarding to reach higher CVs
3. Target users at specific CV milestones
4. Create re-engagement campaigns

---

## 📞 Support Resources

**Documentation:**
- [Apple SKAdNetwork Guide](https://developer.apple.com/documentation/storekit/ad_network)
- [AppsFlyer SKAN Documentation](https://dev.appsflyer.com/hc/en-us/articles/207032106-Apple-SKAdNetwork-integration)
- [SKAdNetwork Best Practices](https://developer.apple.com/videos/play/wwdc2021/10000/)

**Testing Tools:**
- AppsFlyer SKAdNetwork Tester
- Apple Search Ads Attribution Testing
- TestMyApp framework

---

**Configuration Status:**
- [ ] CV strategy defined and documented
- [ ] AppsFlyer SKAdNetwork configured
- [ ] Mobile implementation complete
- [ ] Testing scenarios validated
- [ ] Performance monitoring setup
- [ ] Optimization plan in place

**Last Updated:** 2026-05-29
**Version:** 1.0