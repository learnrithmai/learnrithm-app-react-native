/**
 * Guards the pieces that only fail inside an Xcode/Gradle build: the three
 * copies of StudyLockShared.swift must be identical, and the entitlements,
 * App Group, principal classes and Android manifest entries must line up.
 */
import * as fs from 'fs';
import * as path from 'path';
import { APP_GROUP } from '@/lib/widgets/constants';

const root = path.resolve(__dirname, '../../../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const ANDROID = 'modules/learnrithm-study-lock/android/src/main';
const KT = `${ANDROID}/java/expo/modules/learnrithmstudylock`;

describe('study lock native sources', () => {
  it('keeps the three StudyLockShared.swift copies identical, on the app group', () => {
    const shared = read('modules/learnrithm-study-lock/ios/StudyLockShared.swift');
    expect(read('targets/study-lock-monitor/StudyLockShared.swift')).toBe(shared);
    expect(read('targets/study-lock-shield/StudyLockShared.swift')).toBe(shared);
    expect(shared).toContain(`static let appGroup = "${APP_GROUP}"`);
  });

  it('declares Family Controls on the app and both extensions', () => {
    const app = JSON.parse(read('app.json'));
    expect(app.ios.entitlements['com.apple.developer.family-controls']).toBe(true);
    for (const [dir, type, id] of [
      ['study-lock-monitor', 'device-activity-monitor', '.studylockmonitor'],
      ['study-lock-shield', 'shield-config', '.studylockshield'],
    ]) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const target = require(path.join(root, 'targets', dir, 'expo-target.config.js'))({ ios: app.ios });
      expect(target.type).toBe(type);
      expect(target.bundleIdentifier).toBe(id);
      expect(target.entitlements['com.apple.developer.family-controls']).toBe(true);
      expect(target.entitlements['com.apple.security.application-groups']).toEqual([APP_GROUP]);
    }
  });

  it('names the extension classes the way the generated Info.plist expects', () => {
    expect(read('targets/study-lock-monitor/DeviceActivityMonitorExtension.swift')).toContain(
      'class DeviceActivityMonitorExtension: DeviceActivityMonitor'
    );
    const shield = read('targets/study-lock-shield/ShieldConfigurationExtension.swift');
    expect(shield).toContain('class ShieldConfigurationExtension: ShieldConfigurationDataSource');
    expect(shield).toContain('StudyLockShared.shieldLine()');
    expect(read('modules/learnrithm-study-lock/ios/StudyLockShared.swift')).toContain(
      'You\'re in a study session · \\(minutes) min left — back to \\(target)'
    );
  });

  it('uses individual authorization and never shields without a schedule to lift it', () => {
    const swift = read('modules/learnrithm-study-lock/ios/LearnrithmStudyLockModule.swift');
    expect(swift).toContain('requestAuthorization(for: .individual)');
    expect(swift).toContain('FamilyActivityPicker(selection:');
    expect(swift.indexOf('try center.startMonitoring')).toBeGreaterThan(-1);
    expect(swift.indexOf('try center.startMonitoring')).toBeLessThan(swift.indexOf('StudyLockShared.applyShield(selection)'));
  });

  it('registers the module on both platforms under one name', () => {
    const cfg = JSON.parse(read('modules/learnrithm-study-lock/expo-module.config.json'));
    expect(cfg.apple.modules).toEqual(['LearnrithmStudyLockModule']);
    expect(cfg.android.modules).toEqual(['expo.modules.learnrithmstudylock.LearnrithmStudyLockModule']);
    expect(read('modules/learnrithm-study-lock/ios/LearnrithmStudyLockModule.swift')).toContain('Name("LearnrithmStudyLock")');
    expect(read(`${KT}/LearnrithmStudyLockModule.kt`)).toContain('Name("LearnrithmStudyLock")');
  });

  it('Android: tile, pinned chronometer, DND access — and no app-blocking permissions', () => {
    const manifest = read(`${ANDROID}/AndroidManifest.xml`);
    expect(manifest).toContain('android.service.quicksettings.action.QS_TILE');
    expect(manifest).toContain('android.permission.BIND_QUICK_SETTINGS_TILE');
    expect(manifest).toContain('android.permission.ACCESS_NOTIFICATION_POLICY');
    const everything = manifest + read(`${KT}/StudySession.kt`) + read(`${KT}/StudyLockTileService.kt`) + read(`${KT}/LearnrithmStudyLockModule.kt`);
    ['AccessibilityService', 'SYSTEM_ALERT_WINDOW', 'PACKAGE_USAGE_STATS', 'USE_FULL_SCREEN_INTENT', 'setFullScreenIntent'].forEach(
      (risky) => expect(everything).not.toContain(risky)
    );
    const session = read(`${KT}/StudySession.kt`);
    expect(session).toContain('setChronometerCountDown(true)');
    expect(session).toContain('setOngoing(true)');
    expect(session).toContain('isNotificationPolicyAccessGranted');
    expect(read(`${KT}/LearnrithmStudyLockModule.kt`)).toContain('ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS');
  });

  it('the Live Activity has a study variant that opens the study screen', () => {
    expect(read('targets/widgets/AssignmentDueLiveActivity.swift')).toContain('learnrithm://study-lock');
    expect(read('modules/learnrithm-live-activity/ios/LearnrithmLiveActivityModule.swift')).toContain(
      'Function("startStudySession")'
    );
  });
});
