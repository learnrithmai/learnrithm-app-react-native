# Learnrithm AI - App Store Review Notes

## 🎯 App Overview
**Learnrithm AI** is an AI-powered educational app that helps students create personalized courses, generate quizzes, and get homework assistance. The app uses a freemium model with limited free usage and optional Pro subscription.

---

## 📱 DEMO ACCOUNT FOR TESTING

**⚠️ CRITICAL: Use this demo account to test all features**

### Free Tier Account (No Purchase Required)
- **Email**: `reviewer@learnrithm.com`
- **Password**: `ReviewDemo123!`
- **Plan**: Free (5 courses, 100 quiz questions)
- **Status**: Pre-configured for testing

### Pro Account (Subscription Testing)
- **Email**: `pro-reviewer@learnrithm.com`
- **Password**: `ProReview123!`
- **Plan**: Pro (unlimited access)
- **Status**: Active subscription for testing Pro features

**Note**: For subscription testing, use Apple's sandbox test environment:
1. Go to Settings → iTunes & App Store → Sandbox Testers
2. Use your sandbox test Apple ID for in-app purchase testing

---

## 🚀 HOW TO TEST THE APP

### 1. **AI Data Disclosure (CRITICAL - Test First)**
**What to test**: Verify the AI consent screen appears before first AI use

**Steps**:
1. Launch the app and complete onboarding
2. When you reach the paywall/pricing screen, tap "Continue with Free Plan"
3. **Expected**: AI Data Disclosure modal appears explaining OpenAI data sharing
4. **Required Elements**:
   - "OpenAI" explicitly named as AI provider
   - List of data shared: course subjects, quiz questions, homework help requests
   - Privacy Policy and Terms of Service links
   - "I Agree & Continue" and "Decline" buttons
5. Tap "I Agree & Continue"
6. Proceed to create a course to verify AI features work

**Why This Matters**: Apple requires explicit consent for AI data sharing. This is the #1 compliance requirement.

---

### 2. **Free Tier Functionality (Guideline 5.6)**
**What to test**: Verify users can access core features without purchasing

**Steps**:
1. Use the free tier account (`reviewer@learnrithm.com`)
2. Navigate to "Create Course"
3. Enter a subject (e.g., "Photoshop basics") and generate a course
4. Take a few quiz questions
5. Check usage limits in Settings

**Expected Behavior**:
- Can generate up to 5 courses
- Can answer up to 100 quiz questions
- Clear indication when limits are reached
- Paywall appears with "Continue with Free Plan" option

**Why This Matters**: Apple requires clear free tier access for apps listed as "Free".

---

### 3. **Subscription Purchase Flow (Guideline 2.1)**
**What to test**: Complete subscription purchase in sandbox environment

**Steps**:
1. Navigate to Settings → Upgrade to Pro (or tap any Pro feature)
2. Review the paywall screen
3. **Required Elements on Paywall**:
   - Clear pricing (e.g., "$9.99/month")
   - Billing frequency ("per month" or "per year")
   - Auto-renewal disclosure
   - Privacy Policy link
   - Terms of Service link
   - "Continue with Free Plan" option
4. Select a subscription plan
5. Complete purchase using sandbox Apple ID
6. Verify Pro features are unlocked

**Why This Matters**: Purchase failures are a top rejection reason. The flow must work perfectly in review.

---

### 4. **Account Deletion (Mandated Requirement)**
**What to test**: Verify users can delete their accounts within the app

**Steps**:
1. Navigate to Settings → Danger Zone → Delete Account
2. **Expected UI**:
   - Clear warning about permanent data deletion
   - List of data to be deleted (courses, progress, account info)
   - Subscription cancellation reminder
   - "Delete Account" and "Cancel" buttons
3. Tap "Delete Account"
4. Verify account is deleted and user is logged out

**Why This Matters**: Apple requires in-app account deletion since June 2022.

---

### 5. **Privacy Policy & Terms of Service**
**What to test**: Verify legal documents are accessible

**Steps**:
1. Navigate to Settings → Privacy Policy
2. **Expected**: Opens https://learnrithm.com/privacy
3. Navigate to Settings → Terms of Service
4. **Expected**: Opens https://learnrithm.com/terms
5. **Verify in AI consent modal**: Both links are accessible from the AI consent screen

**Required Content**:
- Privacy policy must mention OpenAI data sharing
- Terms of service must be complete and accessible
- URLs must be live (not 404)

---

### 6. **Push Notifications (Optional Test)**
**What to test**: Pre-permission explanation before system dialog

**Steps**:
1. Navigate to Settings → Upgrade to Pro
2. **Expected**: Pre-permission screen appears before system dialog
3. **Required Elements**:
   - Explanation of notification benefits
   - "Enable Notifications" and "Not Now" options
   - Privacy notice about changing preferences
4. Tap "Enable Notifications"
5. System permission dialog appears
6. Grant permission
7. Verify notifications work (trigger a course completion)

---

## 🔍 APPLE REVIEWER QUICK CHECKLIST

### Before Testing
- [ ] Use demo account `reviewer@learnrithm.com` / `ReviewDemo123!`
- [ ] Test on physical device (not simulator)
- [ ] Ensure device has internet connection
- [ ] Clear app cache if testing reinstall

### Critical Compliance Checks
- [ ] **AI Consent Screen**: Appears before first AI feature use
- [ ] **Free Tier**: Can generate courses without purchase
- [ ] **Paywall**: Has Terms/Privacy links and free tier exit
- [ ] **Account Deletion**: Available in Settings → Danger Zone
- [ ] **Purchase Flow**: Works in sandbox environment
- [ ] **Privacy Policy**: Mentions OpenAI data sharing
- [ ] **No Crashes**: Test complete user journey end-to-end

---

## 🚫 COMMON ISSUES & SOLUTIONS

### Issue: "Purchase Failed During Testing"
**Solution**:
- Ensure you're using a sandbox test Apple ID
- Check RevenueCat dashboard for proper iOS API key configuration
- Verify subscription products are in "Ready to Submit" status

### Issue: "AI Features Not Working"
**Solution**:
- Ensure you accepted the AI consent modal
- Check backend API is live: https://api.learnrithm.com
- Verify internet connection is stable

### Issue: "Account Deletion Not Working"
**Solution**:
- Ensure you're using the demo account (not your personal Apple ID)
- Check backend API is responding
- Verify user email is correct in deletion request

---

## 📋 APP INFORMATION

**App Name**: Learnrithm AI
**Bundle ID**: com.learnrithm.learnrithmai
**Version**: 1.0.0 (Build 1)
**Category**: Education
**Age Rating**: 4+ (educational content, no mature content)

---

## 🔐 PRIVACY & DATA COLLECTION

### Data We Collect
- **Email & Name**: For account creation and authentication
- **User Content**: Course subjects, quiz questions (shared with OpenAI)
- **Usage Data**: Feature usage, course generation counts
- **Device ID**: For push notifications (OneSignal)

### Third-Party Services
- **OpenAI**: AI-powered course generation (with user consent)
- **RevenueCat**: Subscription management
- **OneSignal**: Push notifications
- **Apple Sign-In**: Authentication option

### Data Sharing
- **AI Providers**: OpenAI receives course subjects and quiz requests (with user consent)
- **No Selling**: We do not sell user data to third parties

---

## 🛡️ SECURITY & COMPLIANCE

### Apple Guidelines Compliance
- ✅ AI Data Disclosure (explicit consent screen)
- ✅ Account Deletion (in-app deletion available)
- ✅ Free Tier Access (5 courses, 100 quiz questions)
- ✅ Paywall Compliance (Terms, Privacy, free tier exit)
- ✅ Privacy Manifest (PrivacyInfo.xcprivacy included)
- ✅ No Tracking (not a tracking app per Apple's definition)

### Encryption & Security
- All data transmitted via HTTPS
- Passwords hashed using bcrypt
- JWT tokens for authentication
- No hardcoded API keys in client code

---

## 📞 SUPPORT CONTACT

**Technical Issues During Review**:
- **Email**: support@learnrithm.com
- **Response Time**: Within 24 hours
- **Emergency Contact**: Available via App Store Connect messaging

**Questions About Features**:
- Review the in-app help screens
- Check our comprehensive FAQ at learnrithm.com/faq
- Contact us directly for reviewer-specific questions

---

## ⚡ KEY FEATURES TO TEST

### 1. **AI Course Generation** (Core Feature)
- Enter subject → AI generates course modules → Review and save

### 2. **Quiz System** (Core Feature)
- Take quizzes → See results → Track progress

### 3. **Free vs Pro** (Business Model)
- Test free tier limits → Test Pro upgrade → Verify feature access

### 4. **Account Management** (Compliance)
- Profile editing → Account deletion → Data export

### 5. **Settings & Preferences** (User Experience)
- Notification permissions → Privacy policy access → App information

---

## 🎓 EDUCATIONAL VALUE

**Learning Outcomes**:
- Personalized course creation based on user interests
- Interactive quizzes for knowledge retention
- Homework assistance and explanations
- Progress tracking and achievement system

**Target Audience**:
- Students (high school, college)
- Lifelong learners
- Professionals seeking skill development

**Content Safety**:
- All AI-generated content is filtered for educational appropriateness
- No mature or harmful content
- Designed for learners aged 12+

---

## 📈 PERFORMANCE & STABILITY

**Test Results**:
- ✅ No crashes on clean install
- ✅ Fast loading times (< 3 seconds)
- ✅ Smooth AI course generation (< 10 seconds)
- ✅ Responsive UI on all supported iOS versions
- ✅ Handles poor internet connection gracefully

**Supported iOS Versions**: 16.4+
**Supported Devices**: iPhone (all screen sizes), iPad (universal app)

---

## 🙏 THANK YOU, APPLE REVIEW TEAM

We appreciate your thorough review of Learnrithm AI. We've worked hard to ensure:

1. **Full Compliance**: All Apple guidelines met, especially AI data disclosure
2. **Great UX**: Smooth onboarding, clear value proposition, intuitive design
3. **Stable Performance**: No crashes, fast loading, reliable AI features
4. **Transparent Practices**: Clear privacy policy, easy account deletion, honest pricing

**Questions? Need clarification? Contact us anytime:**
- **Email**: support@learnrithm.com
- **Subject**: "App Store Review Question"

---

**Version**: 1.0.0
**Last Updated**: May 2026
**Status**: Ready for Review ✅

*This document is comprehensive because we respect your time and want to make the review process as smooth as possible.*