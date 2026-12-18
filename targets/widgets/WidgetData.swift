import Foundation
import SwiftUI
import WidgetKit

/// Must match APP_GROUP in src/lib/widgets/constants.ts.
let learnrithmAppGroup = "group.com.learnrithm.learnrithmai.widgets"
/// Must match WIDGET_DATA_KEY in src/lib/widgets/constants.ts.
let learnrithmWidgetDataKey = "widgetData"

let learnrithmIndigo = Color(red: 79 / 255, green: 70 / 255, blue: 229 / 255)
let learnrithmFlame = Color(red: 249 / 255, green: 115 / 255, blue: 22 / 255)

struct WidgetCourse: Codable, Hashable {
  var id: String
  var title: String
  var nextLesson: Int?
  var totalLessons: Int?
  var progress: Int?
}

/// Nearest upcoming exam (exam mode). The days left are counted here, per
/// timeline entry, so the countdown moves at midnight without the app.
/// Every field is optional so a newer/older app never breaks decoding.
struct WidgetExam: Codable, Hashable {
  var subject: String?
  /// Local calendar day (yyyy-MM-dd) of the exam.
  var examDate: String?
  var readiness: Int?
  var todayMinutes: Int?
  var todayTitle: String?
  /// Local calendar day (yyyy-MM-dd) today's session was finished on.
  var todayDoneKey: String?
}

/// JSON written by the app (src/lib/widgets/widgetData.ts). Every field is
/// optional so an older/newer app version never breaks decoding.
struct LearnrithmWidgetData: Codable, Hashable {
  var streak: Int?
  var streakActiveToday: Bool?
  /// Local calendar day (yyyy-MM-dd) the streak was last kept.
  var streakDayKey: String?
  var dailyDone: Int?
  var dailyGoal: Int?
  /// Local calendar day (yyyy-MM-dd) the daily numbers belong to.
  var dayKey: String?
  var course: WidgetCourse?
  var exam: WidgetExam?
  var signedIn: Bool?

  static let placeholder = LearnrithmWidgetData(
    streak: 7, streakActiveToday: true, streakDayKey: LearnrithmWidgetData.todayKey(), dailyDone: 3, dailyGoal: 5,
    dayKey: nil,
    course: WidgetCourse(id: "", title: "Introduction to Biology", nextLesson: 4, totalLessons: 12, progress: 25),
    exam: nil,
    signedIn: true
  )

  static func load() -> LearnrithmWidgetData {
    guard
      let raw = UserDefaults(suiteName: learnrithmAppGroup)?.string(forKey: learnrithmWidgetDataKey),
      let data = raw.data(using: .utf8),
      let decoded = try? JSONDecoder().decode(LearnrithmWidgetData.self, from: data)
    else {
      return LearnrithmWidgetData(signedIn: false)
    }
    return decoded
  }

  static func todayKey(_ date: Date = Date()) -> String {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
  }

  /// Streak kept today? Evaluated per timeline entry, so the midnight entry
  /// flips back to "study today" without the app running.
  func streakDone(on date: Date) -> Bool {
    guard let key = streakDayKey else { return false }
    return key == Self.todayKey(date)
  }

  /// Daily progress only counts if it was written today.
  func dailyDone(on date: Date) -> Int {
    guard let key = dayKey else { return dailyDone ?? 0 }
    return key == Self.todayKey(date) ? (dailyDone ?? 0) : 0
  }

  /// Whole local days until the exam (0 = today); nil with no exam or a past one.
  func examDaysLeft(on date: Date) -> Int? {
    guard let key = exam?.examDate else { return nil }
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    guard let day = f.date(from: key) else { return nil }
    let cal = Calendar.current
    let days = cal.dateComponents([.day], from: cal.startOfDay(for: date), to: cal.startOfDay(for: day)).day ?? -1
    return days >= 0 ? days : nil
  }

  /// "Chemistry exam in 12 days"; nil when there is nothing to show.
  func examLine(on date: Date) -> String? {
    guard (signedIn ?? false), let subject = exam?.subject, !subject.isEmpty, let days = examDaysLeft(on: date) else { return nil }
    let when = days == 0 ? "today" : days == 1 ? "tomorrow" : "in \(days) days"
    return "\(subject) exam \(when)"
  }

  /// "Today: 25 min" / "Today: done"; nil without an exam session.
  func examTodayLine(on date: Date) -> String? {
    guard let exam = exam, examDaysLeft(on: date) != nil else { return nil }
    if let key = exam.todayDoneKey, key == Self.todayKey(date) { return "Today: done" }
    if let m = exam.todayMinutes, m > 0 { return "Today: \(m) min" }
    return nil
  }

  func dailyFraction(on date: Date) -> Double {
    let goal = max(dailyGoal ?? 0, 0)
    guard goal > 0 else { return 0 }
    return min(Double(dailyDone(on: date)) / Double(goal), 1)
  }
}

struct LearnrithmEntry: TimelineEntry {
  let date: Date
  let data: LearnrithmWidgetData
}

struct LearnrithmProvider: TimelineProvider {
  func placeholder(in context: Context) -> LearnrithmEntry {
    LearnrithmEntry(date: Date(), data: .placeholder)
  }

  func getSnapshot(in context: Context, completion: @escaping (LearnrithmEntry) -> Void) {
    let data = context.isPreview ? LearnrithmWidgetData.placeholder : LearnrithmWidgetData.load()
    completion(LearnrithmEntry(date: Date(), data: data))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<LearnrithmEntry>) -> Void) {
    let now = Date()
    let data = LearnrithmWidgetData.load()
    // A second entry at midnight resets the daily ring; the app pushes fresh
    // data (and reloads timelines) whenever it changes.
    let midnight = Calendar.current.startOfDay(for: now.addingTimeInterval(86_400))
    let entries = [
      LearnrithmEntry(date: now, data: data),
      LearnrithmEntry(date: midnight, data: data),
    ]
    // Ask for a fresh timeline right after midnight; the midnight entry above
    // already shows the new day ("study today", empty ring) on time.
    completion(Timeline(entries: entries, policy: .after(midnight.addingTimeInterval(60))))
  }
}

extension View {
  /// iOS 17 requires containerBackground for widgets; older iOS uses background.
  @ViewBuilder
  func learnrithmWidgetBackground(_ color: Color) -> some View {
    if #available(iOS 17.0, *) {
      containerBackground(color, for: .widget)
    } else {
      background(color)
    }
  }
}
