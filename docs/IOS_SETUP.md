# iOS Development Setup Guide

This guide covers setting up local iOS development for the Learnrithm mobile app, including code signing, certificate management, and physical device testing.

## Prerequisites

1. **Active Apple Developer Account**
   - Enroll in Apple Developer Program ($99/year) at https://developer.apple.com/programs/
   - Wait for account activation (usually 24-48 hours)

2. **Mac Computer**
   - macOS Catalina (10.15) or later
   - Xcode 14.0 or later
   - iOS 15.1+ deployment target

3. **Development Tools**
   - Node.js 18+ 
   - Expo CLI (`npm install -g eas-cli`)
   - CocoaPods (`sudo gem install cocoapods`)

## Phase 1: Apple Developer Account Configuration

### 1.1 Register App Bundle ID

1. Log into [Apple Developer Portal](https://developer.apple.com/account)
2. Navigate to **Certificates, Identifiers & Profiles**
3. Go to **Identifiers** → **App IDs** → **Create App ID**
4. Choose **App IDs** and click **Continue**
5. Enter these details:
   - **Description**: `Learnrithm`
   - **Bundle ID**: `Explicit` → `com.learnrithm.learnrithmai`
   - **Capabilities**: Enable `Sign in with Apple`
6. Click **Continue** and **Register**

### 1.2 Create Development Certificate

1. Go to **Certificates** → **Development** → **Create Certificate**
2. Choose **Apple Development** certificate type
3. Click **Continue** to download the Certificate Signing Request (CSR) instructions
4. **Generate CSR on your Mac:**
   - Open **Keychain Access** (Applications → Utilities)
   - Go to **Keychain Access** → **Certificate Assistant** → **Request a Certificate from a Certificate Authority**
   - Enter your email address and common name
   - Choose **Saved to disk** for certificate format
   - Save the CSR file (e.g., `CertificateSigningRequest.certSigningRequest`)
5. Upload the CSR file to Apple Developer portal
6. Download the generated `.cer` certificate file
7. Double-click the `.cer` file to install it in Keychain Access
8. Verify installation in Keychain Access → **My Certificates**

### 1.3 Register Testing Devices

1. Connect your iOS device to your Mac via USB
2. Open **Xcode** → **Window** → **Devices and Simulators**
3. Select your device and copy the **UDID**
4. Go to **Devices** in Apple Developer Portal
5. Click **Add Device**
6. Enter device name and UDID
7. Click **Continue** and **Register**

### 1.4 Create Development Provisioning Profile

1. Go to **Profiles** → **Development** → **Create Profile**
2. Choose **iOS App Development** profile type
3. Select your app bundle ID: `com.learnrithm.learnrithmai`
4. Select your development certificate
5. Select all testing devices you want to include
6. Enter a profile name (e.g., `Learnrithm Development Profile`)
7. Download the `.mobileprovision` file
8. Double-click the file to install it on your Mac

## Phase 2: Xcode Project Configuration

### 2.1 Open Project in Xcode

```bash
cd learnrithm-mobile
open ios/learnrithmapp.xcodeproj
```

### 2.2 Configure Code Signing

1. In Xcode, select **learnrithmapp** target in the project navigator
2. Go to **Signing & Capabilities** tab
3. Check **Automatically manage signing** checkbox
4. Under **Team**, select your Apple Developer team
5. Verify:
   - **Bundle Identifier**: `com.learnrithm.learnrithmai`
   - **Signing Certificate**: Shows your development certificate
   - **Provisioning Profile**: Shows your development profile
6. Resolve any signing errors (red indicators)

### 2.3 Verify Entitlements

1. Make sure **Sign in with Apple** capability is enabled
2. Verify entitlements file points to correct team
3. Check that no additional entitlements are causing issues

## Phase 3: Environment Configuration

### 3.1 Update Environment Variables

Your `.env` file should include these iOS-specific variables:

```bash
# iOS Development Configuration
EXPO_PUBLIC_APPLE_TEAM_ID=NHDHS98R56
EXPO_PUBLIC_APPLE_BUNDLE_ID=com.learnrithm.learnrithmai
```

Replace `NHDHS98R56` with your actual Apple Team ID from the Apple Developer Portal.

### 3.2 Create Local Xcode Environment

The `ios/.xcode.env.local` file should contain:

```bash
export EXPO_IOS_TEAM_ID=YOUR_TEAM_ID
export EXPO_IOS_BUNDLE_ID=com.learnrithm.learnrithmai
```

This file is automatically loaded by Xcode during builds.

## Phase 4: Local Build Process

### 4.1 Install Dependencies

```bash
cd learnrithm-mobile
npm install
cd ios
pod install
cd ..
```

### 4.2 Build for Physical Device

```bash
# Start Metro bundler (if not running)
npm start

# In another terminal, build for iOS
npx expo run:ios --device
```

Xcode will open and guide you through the build process. Select your connected device from the scheme dropdown.

### 4.3 Build for Simulator

```bash
npx expo run:ios
```

This builds for the iOS simulator by default.

## Phase 5: Physical Device Testing

### 5.1 Enable Developer Mode on iOS

1. On your iOS device, go to **Settings** → **Privacy & Security**
2. Scroll down to **Developer Mode**
3. Enable Developer Mode (requires iOS 16+)
4. Follow the on-screen instructions

### 5.2 Trust Development Certificate

1. Go to **Settings** → **General** → **VPN & Device Management**
2. Find your development certificate
3. Tap it and **Trust** the certificate

### 5.3 Install and Test App

1. Once the build completes, the app should appear on your device
2. Launch the app and test all features:
   - Authentication (login/signup)
   - Camera permissions (if needed)
   - Photo library access (if needed)
   - Apple Sign-in
   - Google Sign-in

## Phase 6: Troubleshooting

### Common Issues

#### "No code signing certificates are available"

**Solution:**
- Verify certificate is installed in Keychain Access
- Check that certificate hasn't expired
- Ensure correct team is selected in Xcode

#### "Provisioning profile doesn't include device"

**Solution:**
- Add device UDID to provisioning profile in Apple Developer Portal
- Download and install updated profile
- Clean build folder: `rm -rf ios/build`

#### "Bundle identifier mismatch"

**Solution:**
- Ensure bundle ID matches across all files:
  - `app.json`
  - `eas.json`
  - Xcode project settings
  - Apple Developer Portal

#### "Entitlements file not found"

**Solution:**
- Verify `learnrithmapp.entitlements` file exists in `ios/learnrithmapp/`
- Check that file path in Xcode build settings is correct

#### Build succeeds but app won't launch

**Solution:**
- Enable Developer Mode on iOS device
- Trust the development certificate in Settings
- Check device compatibility (iOS 15.1+ required)

### Verification Commands

```bash
# Check installed certificates
security find-identity -v -p codesigning

# Check installed provisioning profiles
ls ~/Library/MobileDevice/Provisioning\ Profiles/

# Check Xcode signing status
xcrun codesign -dv --display entitlements \
  ~/Library/Developer/Xcode/DerivedData/*/Build/Products/Debug-iphoneos/learnrithmapp.app
```

## Phase 7: App Store Preparation (Future)

When you're ready to distribute to the App Store:

1. **Create Distribution Certificate**
   - Follow same process as development certificate
   - Choose **Apple Distribution** type

2. **Create App Store Provisioning Profile**
   - Choose **App Store** distribution type
   - Include distribution certificate and bundle ID

3. **Update Build Configuration**
   ```bash
   eas build --profile production --platform ios
   ```

4. **Submit to App Store**
   - Use **EAS Submit** or manual Xcode upload
   - Complete App Store Connect information
   - Wait for App Review

## Quick Reference

### Key Files

- **Bundle ID**: `com.learnrithm.learnrithmai`
- **Team ID**: Check Apple Developer Portal
- **Project**: `ios/learnrithmapp.xcodeproj`
- **Entitlements**: `ios/learnrithmapp/learnrithmapp.entitlements`

### Important Commands

```bash
# Clean build folder
rm -rf ios/build

# Install pods
cd ios && pod install && cd ..

# Development build
npx expo run:ios --device

# Production build (when ready)
eas build --profile production --platform ios
```

### Links

- [Apple Developer Portal](https://developer.apple.com)
- [Expo iOS Development Guide](https://docs.expo.dev/ios/introduction/)
- [React Native iOS Debugging](https://reactnative.dev/docs/running-on-device-ios)

## Support

If you encounter issues not covered in this guide:

1. Check [Expo Forums](https://forums.expo.dev/)
2. Review [Apple Developer Documentation](https://developer.apple.com/documentation/)
3. Contact the Learnrithm development team

---

**Last Updated**: 2026-05-07  
**For**: Learnrithm Mobile App (React Native + Expo)
**Target**: iOS 15.1+