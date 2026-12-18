/**
 * Guards the pieces that only fail inside an Xcode/Gradle build: the two
 * copies of the ActivityKit attributes must be identical, and every place
 * naming the App Group / widget names must agree.
 */
import * as fs from 'fs';
import * as path from 'path';
import { ANDROID_WIDGETS, APP_GROUP, WIDGET_DATA_KEY } from '../constants';

const root = path.resolve(__dirname, '../../../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('native widget sources', () => {
  it('keeps the two LearnrithmProgressAttributes.swift copies identical', () => {
    expect(read('targets/widgets/LearnrithmProgressAttributes.swift')).toBe(
      read('modules/learnrithm-live-activity/ios/LearnrithmProgressAttributes.swift')
    );
  });

  it('uses one App Group everywhere', () => {
    const app = JSON.parse(read('app.json'));
    expect(app.ios.entitlements['com.apple.security.application-groups']).toEqual([APP_GROUP]);
    const swift = read('targets/widgets/WidgetData.swift');
    expect(swift).toContain(`let learnrithmAppGroup = "${APP_GROUP}"`);
    expect(swift).toContain(`let learnrithmWidgetDataKey = "${WIDGET_DATA_KEY}"`);
  });

  it('declares Live Activity support and both config plugins', () => {
    const app = JSON.parse(read('app.json'));
    expect(app.ios.infoPlist.NSSupportsLiveActivities).toBe(true);
    expect(app.plugins).toContain('@bacons/apple-targets');
    const android = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'react-native-android-widget');
    expect(android).toBeTruthy();
    const names = android[1].widgets.map((w: { name: string }) => w.name).sort();
    expect(names).toEqual(Object.values(ANDROID_WIDGETS).sort());
  });

  it('decodes every JSON field the app writes', () => {
    const swift = read('targets/widgets/WidgetData.swift');
    ['streak', 'dailyDone', 'dailyGoal', 'dayKey', 'course', 'signedIn', 'nextLesson', 'totalLessons'].forEach((f) =>
      expect(swift).toMatch(new RegExp(`var ${f}\\b`))
    );
  });
});

describe('assignment due native sources', () => {
  it('widget bundle registers the assignment activity, and both platforms declare the module', () => {
    expect(read('targets/widgets/index.swift')).toContain('AssignmentDueLiveActivity()');
    expect(read('targets/widgets/AssignmentDueLiveActivity.swift')).toContain('Text(timerInterval:');
    const cfg = JSON.parse(read('modules/learnrithm-live-activity/expo-module.config.json'));
    expect(cfg.platforms).toEqual(expect.arrayContaining(['apple', 'android']));
    const kt = read(
      'modules/learnrithm-live-activity/android/src/main/java/expo/modules/learnrithmliveactivity/AssignmentDueNotifier.kt'
    );
    expect(kt).toContain('setChronometerCountDown(true)');
    expect(kt).toContain('setOngoing(true)');
  });
});
