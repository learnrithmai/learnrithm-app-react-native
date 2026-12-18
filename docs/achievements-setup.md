# Achievements and leaderboards: setup

The app has one achievements system (`src/lib/achievements/`). It always works
in-app on iOS and Android. On iOS it can also mirror progress to **Game
Center**; that part is off until you switch it on for a build.

## Decision per platform

| Platform | What ships | Why |
| --- | --- | --- |
| iOS | In-app achievements always. Game Center achievements + 2 leaderboards, **opt-in per build**. | Apple does not ban Game Center in non-game apps, but reviews it under guideline 2.5.1 (use APIs for their intended purpose). An Apple engineer wrote that an app "tracking engagement in virtual challenges, but not a game" could be OK depending on the use; another developer reported a non-game app rejected for it. So it is allowed but carries review risk for an Education app. |
| Android | In-app achievements only. No Play Games Services. | Play Games Services is set up under *Grow users > Play Games Services* and Google's setup guide requires the app to be created in Play Console as a **game**. Learnrithm is published as an app in Education, so it is not eligible without re-categorising the listing. |

Sources:

- Apple Developer Forums, "Achievements and leaderboards for a non-game app": https://developer.apple.com/forums/thread/692268
- App Review Guidelines 2.5.1: https://developer.apple.com/app-store/review/guidelines/#software-requirements
- Submitting Game Center components for review: https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-game-center-components
- Play Games Services setup ("create an app and specify that it's a game"): https://developer.android.com/games/pgs/console/setup

Recommendation: ship the in-app system first. Turn Game Center on in a later
release, and say in the App Review notes that it is used for study streak
challenges and leaderboards between students. If Apple rejects it, turn the
flag off and resubmit; nothing else changes.

## Turning Game Center on (iOS)

1. App Store Connect > your app > **Services > Game Center**: enable it, then
   create the achievements and leaderboards below with exactly these ids.
2. developer.apple.com > Identifiers > `com.learnrithm.learnrithmai`: tick
   **Game Center**. EAS regenerates the provisioning profile on the next build.
3. Set the build variable `EXPO_PUBLIC_ENABLE_GAME_CENTER=true` for the build
   profile (in `eas.json` under that profile's `env`, or as an EAS environment
   variable). This one switch:
   - adds the `com.apple.developer.game-center` entitlement
     (`plugins/withGameCenter.js`), and
   - compiles the GameKit code in `modules/learnrithm-game-center`. Without it
     the app does not link GameKit at all.
4. Make a new store build (native code: this cannot ship as an OTA update).
5. Submit the achievements and leaderboards for review together with that app
   version (App Store Connect asks you to attach them to the version).

Behaviour: nothing Game Center related happens at launch. On the Achievements
screen a "Game Center" section appears; tapping it signs the student in (system
UI, only if needed), uploads everything already earned and opens the Game
Center dashboard. After that, progress is mirrored quietly.

## Achievements to create in App Store Connect

All: **Hidden = No**, **Achievable more than once = No**. Use the description
for both the "pre-earned" and "earned" text. Each needs a 512x512 or
1024x1024 image. Total points: 890 (limit 1000).

| # | Achievement ID | Reference name / Title | Description | Points | Shows progress |
| --- | --- | --- | --- | --- | --- |
| 1 | `learnrithm.ach.quiz_first` | Quiz Maker | Create your first quiz | 10 | No |
| 2 | `learnrithm.ach.quiz_5` | Getting Serious | Create 5 quizzes | 20 | Yes |
| 3 | `learnrithm.ach.quiz_25` | Quiz Machine | Create 25 quizzes | 40 | Yes |
| 4 | `learnrithm.ach.quiz_100` | Quiz Centurion | Create 100 quizzes | 80 | Yes |
| 5 | `learnrithm.ach.perfect_score` | Perfectionist | Score 100% on a quiz | 30 | No |
| 6 | `learnrithm.ach.course_first` | Course Creator | Create your first course | 20 | No |
| 7 | `learnrithm.ach.course_completed` | Finisher | Complete every topic in a course | 50 | No |
| 8 | `learnrithm.ach.exam_prep_streak_3` | Exam Warm-up | Do an exam-prep quiz 3 days in a row | 30 | Yes |
| 9 | `learnrithm.ach.exam_prep_streak_7` | Exam Ready | Do an exam-prep quiz 7 days in a row | 60 | Yes |
| 10 | `learnrithm.ach.streak_3` | On a Roll | Reach a 3-day streak | 10 | Yes |
| 11 | `learnrithm.ach.streak_7` | Full Week | Reach a 7-day streak | 20 | Yes |
| 12 | `learnrithm.ach.streak_14` | Two Weeks Strong | Reach a 14-day streak | 30 | Yes |
| 13 | `learnrithm.ach.streak_30` | Monthly Habit | Reach a 30-day streak | 50 | Yes |
| 14 | `learnrithm.ach.streak_50` | Unstoppable | Reach a 50-day streak | 70 | Yes |
| 15 | `learnrithm.ach.streak_100` | Hundred Club | Reach a 100-day streak | 90 | Yes |
| 16 | `learnrithm.ach.streak_365` | Year of Learning | Reach a 365-day streak | 100 | Yes |
| 17 | `learnrithm.ach.comeback` | Comeback | Return to studying after 3+ days away | 20 | No |
| 18 | `learnrithm.ach.assignment_on_time` | On Time | Submit an assignment before its deadline | 20 | No |
| 19 | `learnrithm.ach.qotd_streak_7` | Daily Thinker | Answer the question of the day 7 days in a row | 30 | Yes |
| 20 | `learnrithm.ach.qotd_streak_30` | Daily Genius | Answer the question of the day 30 days in a row | 60 | Yes |
| 21 | `learnrithm.ach.study_lock_first` | Locked In | Finish your first study-lock session | 10 | No |
| 22 | `learnrithm.ach.study_lock_10` | Deep Focus | Finish 10 study-lock sessions | 40 | Yes |

## Leaderboards to create in App Store Connect

| Leaderboard ID | Name | Type | Score format | Sort | Score range | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `learnrithm.lb.weekly_xp` | Weekly XP | **Recurring**, starts Monday 00:00, duration 7 days, repeats every 7 days | Integer, suffix " XP" | High to low, best score | 0 to 100000 | The app submits XP earned since the first sync of the week. |
| `learnrithm.lb.longest_streak` | Longest streak | Classic | Integer, suffix " days" | High to low, best score | 0 to 5000 | The app submits the student's best streak. |

## Android (if this is revisited)

Play Games Services v2 would need the Play listing changed to a game, a Play
Games project (its numeric **Project ID** goes in the manifest as
`com.google.android.gms.games.APP_ID`), an OAuth client for the app-signing
SHA-1, and the same catalogue created there. None of that is wired up; the
adapter in `src/lib/achievements/platform.ts` is the single place to add it.

## How progress is reported

`reportProgress(event)` is the only entry point:

| Event | Fired from |
| --- | --- |
| `quiz_created`, `quiz_completed`, `course_created`, `course_completed` | One axios response interceptor (`src/lib/achievements/apiEvents.ts`, attached in `src/lib/api/client.ts`) |
| `progress_synced` (streak, XP) | `src/hooks/useUserProgress.ts`, every progress fetch |
| `assignment_submitted` | `src/app/assignments/[assignmentId].tsx` |
| `qotd_answered`, `study_lock_session_completed` | Not wired yet: call `reportProgress` from those features when they land |

Progress is stored on the device per signed-in user. Streak achievements come
back from the server streak after a reinstall; the other counters start again
unless the backend later stores them.
