/**
 * Guards the pieces that only fail inside an Xcode/Gradle build: the two
 * copies of the ActivityKit attributes must be identical, and every place
 * naming the App Group / widget names must agree.
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  ANDROID_WIDGETS,
  APP_GROUP,
  QOTD_API_BASE_KEY,
  QOTD_TOKEN_KEY,
  QOTD_WIDGET_KEY,
  WIDGET_DATA_KEY,
} from '../constants';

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
    ['streak', 'dailyDone', 'dailyGoal', 'dayKey', 'course', 'signedIn', 'nextLesson', 'totalLessons', 'exam', 'examDate', 'subject', 'readiness', 'todayMinutes', 'todayTitle', 'todayDoneKey'].forEach((f) =>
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

describe('question of the day + lock-screen streak native sources', () => {
  it('the interactive widget is in the bundle and reads the keys the app writes', () => {
    expect(read('targets/widgets/index.swift')).toContain('QuestionWidget()');
    const swift = read('targets/widgets/QuestionWidget.swift');
    expect(swift).toContain(`let learnrithmQotdKey = "${QOTD_WIDGET_KEY}"`);
    expect(swift).toContain(`let learnrithmQotdTokenKey = "${QOTD_TOKEN_KEY}"`);
    expect(swift).toContain(`let learnrithmApiBaseKey = "${QOTD_API_BASE_KEY}"`);
    expect(swift).toContain('let learnrithmQuestionWidgetKind = "LearnrithmQuestionWidget"');
    ['id', 'question', 'options', 'topic', 'dayKey', 'answered', 'answerIndex', 'correct', 'correctIndex', 'streakDays'].forEach((f) =>
      expect(swift).toMatch(new RegExp(`var ${f}\\b`))
    );
  });

  it('answers through an iOS 17 AppIntent button against the question-of-the-day routes only', () => {
    const swift = read('targets/widgets/QuestionWidget.swift');
    expect(swift).toMatch(/@available\(iOS 17\.0, \*\)\s+struct AnswerQuestionIntent: AppIntent/);
    expect(swift).toContain('Button(intent: AnswerQuestionIntent(');
    const paths = [...swift.matchAll(/path: "([^"]+)"/g)].map((m) => m[1]);
    expect(paths.sort()).toEqual(['/quiz/question-of-the-day', '/quiz/question-of-the-day/answer']);
    expect(swift).not.toContain('auth_access_token');
    expect(read('targets/widgets/expo-target.config.js')).toContain("'AppIntents'");
  });

  it('lock-screen streak shows done / study today and refreshes at local midnight', () => {
    const streak = read('targets/widgets/StreakWidget.swift');
    expect(streak).toContain('.accessoryCircular, .accessoryInline, .accessoryRectangular');
    expect(streak).toContain('"🔥 \\(streak) · \\(statusWord)"');
    expect(streak).toContain('doneToday ? "done" : "study today"');
    const data = read('targets/widgets/WidgetData.swift');
    expect(data).toMatch(/var streakDayKey\b/);
    expect(data).toContain('LearnrithmEntry(date: midnight, data: data)');
    expect(read('targets/widgets/QuestionWidget.swift')).toContain(`"${'LearnrithmStreakWidget'}"`);
    expect(streak).toContain('let kind = "LearnrithmStreakWidget"');
  });

  it('Android: streak widget opts in to the lock screen; the task dependency is declared', () => {
    const app = JSON.parse(read('app.json'));
    const android = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'react-native-android-widget');
    const streak = android[1].widgets.find((w: { name: string }) => w.name === ANDROID_WIDGETS.streak);
    expect(streak.widgetCategory).toBe('home_screen|keyguard');
    expect(JSON.parse(read('package.json')).dependencies['expo-task-manager']).toBeTruthy();
    expect(read('index.js')).toContain('setupInteractiveNotifications()');
  });
});
