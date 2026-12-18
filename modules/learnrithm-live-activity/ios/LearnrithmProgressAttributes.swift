// KEEP IN SYNC: this file is duplicated byte-for-byte in
//   targets/widgets/LearnrithmProgressAttributes.swift            (widget extension)
//   modules/learnrithm-live-activity/ios/LearnrithmProgressAttributes.swift (app module)
// ActivityKit matches the app's activity to the extension's UI by this type's
// name and Codable shape, so both copies must be identical. A jest test
// (src/lib/widgets/__tests__/nativeSources.test.ts) fails if they drift.
//
// The same shape is what the backend sends in an APNs `liveactivity` push
// ("content-state"), so renaming a field here also breaks remote updates.

import ActivityKit
import Foundation

struct LearnrithmProgressAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /// 0...1
    var progress: Double
    /// One short line, e.g. "Writing lesson 3 of 8".
    var statusText: String
    /// "building" | "ready" | "failed"
    var phase: String
    /// Where a tap goes, e.g. learnrithm://course/detail/<id>.
    var deepLink: String
    var completed: Int?
    var total: Int?
  }

  /// "course" | "quiz" | any other generic progress kind.
  var kind: String
  /// Job id (or course id) the activity tracks.
  var refId: String
  /// e.g. "Building your Biology course".
  var title: String
}

/// "Assignment due" Live Activity: title + a countdown to dueAt that the
/// system ticks itself (Text(timerInterval:)), so no updates are needed.
struct LearnrithmAssignmentAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var title: String
    /// Due time, epoch seconds.
    var dueAt: Double
    var submitted: Bool
  }

  /// Always "assignment"; lets the token upload say what it tracks.
  var kind: String
  var assignmentId: String
}

/// "Olivia live": the AI teacher session that keeps running after the
/// student leaves the app. Updated locally from JS on state changes only.
struct LearnrithmOliviaAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /// "{course}: {lesson}".
    var topic: String
    /// Session start, epoch seconds (the timer counts up from here).
    var startedAt: Double
    /// "speaking" | "listening" | "muted" | "paused" | "ended"
    var state: String
    /// Paid tutor minutes left in this session.
    var minutesLeft: Int
  }

  var sessionId: String
}
