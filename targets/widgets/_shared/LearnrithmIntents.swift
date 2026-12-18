import AppIntents
import Foundation

// Siri / Shortcuts / Spotlight actions.
//
// This file lives in `_shared`, so @bacons/apple-targets compiles it into the
// main app target as well as the widget extension — App Shortcuts are only
// discovered from the app target. It must therefore stay self-contained and
// extension-safe (no app-only UIKit APIs, nothing from WidgetData.swift).
//
// Intents that open the app do not open a URL themselves: they store the
// deep link in the App Group and let iOS foreground the app
// (`openAppWhenRun`); JS picks it up and routes with expo-router
// (src/lib/shortcuts/intentLinks.ts). Keys must match src/lib/shortcuts/constants.ts.

private let intentAppGroup = "group.com.learnrithm.learnrithmai.widgets"
private let intentWidgetDataKey = "widgetData"
private let intentPendingLinkKey = "pendingIntentLink"

private enum IntentStore {
  static var defaults: UserDefaults? { UserDefaults(suiteName: intentAppGroup) }

  /// The JSON the app writes for the widgets (src/lib/widgets/widgetData.ts).
  static func widgetData() -> [String: Any] {
    guard
      let raw = defaults?.string(forKey: intentWidgetDataKey),
      let data = raw.data(using: .utf8),
      let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    else { return [:] }
    return json
  }

  static func queue(link: String) {
    let payload: [String: Any] = ["url": link, "at": Date().timeIntervalSince1970 * 1000]
    guard
      let data = try? JSONSerialization.data(withJSONObject: payload),
      let json = String(data: data, encoding: .utf8)
    else { return }
    defaults?.set(json, forKey: intentPendingLinkKey)
  }
}

@available(iOS 16.0, *)
struct QuizMeIntent: AppIntent {
  static var title: LocalizedStringResource = "Quiz Me"
  static var description = IntentDescription("Start a quiz on a subject you choose.")
  static var openAppWhenRun: Bool = true

  @Parameter(title: "Subject", requestValueDialog: IntentDialog("What subject should I quiz you on?"))
  var subject: String

  static var parameterSummary: some ParameterSummary {
    Summary("Quiz me on \(\.$subject)")
  }

  func perform() async throws -> some IntentResult {
    let topic = subject.trimmingCharacters(in: .whitespacesAndNewlines)
    var components = URLComponents()
    components.scheme = "learnrithm"
    components.host = "quiz"
    if !topic.isEmpty {
      components.queryItems = [URLQueryItem(name: "topic", value: topic)]
    }
    IntentStore.queue(link: components.string ?? "learnrithm://quiz")
    return .result()
  }
}

@available(iOS 16.0, *)
struct ContinueCourseIntent: AppIntent {
  static var title: LocalizedStringResource = "Continue My Course"
  static var description = IntentDescription("Jump back into the course you were last studying.")
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult {
    let course = IntentStore.widgetData()["course"] as? [String: Any]
    if let id = course?["id"] as? String, !id.isEmpty,
       let encoded = id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) {
      IntentStore.queue(link: "learnrithm://course/detail/\(encoded)")
    } else {
      IntentStore.queue(link: "learnrithm://courses")
    }
    return .result()
  }
}

@available(iOS 16.0, *)
struct StartStudySessionIntent: AppIntent {
  static var title: LocalizedStringResource = "Start a Study Session"
  static var description = IntentDescription("Start a timed, distraction-free study session.")
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult {
    IntentStore.queue(link: "learnrithm://study-lock")
    return .result()
  }
}

@available(iOS 16.0, *)
struct SnapNotesIntent: AppIntent {
  static var title: LocalizedStringResource = "Snap Notes into a Quiz"
  static var description = IntentDescription("Scan your notes with the camera and get a quiz from them.")
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult {
    IntentStore.queue(link: "learnrithm://scan-notes")
    return .result()
  }
}

/// Opens the app straight into a live session with Olivia for the lesson the
/// student was last on (the tutor screen starts the session by itself and
/// shows the credits sheet when there are no tutor credits).
@available(iOS 16.0, *)
struct LearnWithOliviaIntent: AppIntent {
  static var title: LocalizedStringResource = "Learn with Olivia"
  static var description = IntentDescription("Start a live lesson with Olivia, your AI teacher.")
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult {
    IntentStore.queue(link: "learnrithm://course/tutor?source=siri")
    return .result()
  }
}

// "Olivia live" Live Activity buttons. LiveActivityIntents run in the APP
// process, where the live session lives: they post an in-process notification
// that modules/learnrithm-live-activity forwards to the JS session
// (src/lib/olivia). Names must match LearnrithmLiveActivityModule.swift.
let oliviaControlNotification = Notification.Name("LearnrithmOliviaControl")

private func sendOliviaControl(_ action: String) {
  NotificationCenter.default.post(name: oliviaControlNotification, object: nil, userInfo: ["action": action])
}

@available(iOS 17.0, *)
struct OliviaToggleMuteIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Mute or Unmute Olivia Session"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    sendOliviaControl("toggleMute")
    return .result()
  }
}

@available(iOS 17.0, *)
struct OliviaEndIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "End Olivia Session"
  static var isDiscoverable: Bool = false

  func perform() async throws -> some IntentResult {
    sendOliviaControl("end")
    return .result()
  }
}

/// Answered by Siri without opening the app.
@available(iOS 16.0, *)
struct StreakIntent: AppIntent {
  static var title: LocalizedStringResource = "What's My Streak?"
  static var description = IntentDescription("Hear your current learning streak.")
  static var openAppWhenRun: Bool = false

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let data = IntentStore.widgetData()
    guard (data["signedIn"] as? Bool) == true else {
      return .result(dialog: "Open Learnrithm and sign in to start your streak.")
    }
    let streak = (data["streak"] as? NSNumber)?.intValue ?? 0
    let activeToday = (data["streakActiveToday"] as? Bool) ?? false
    if streak <= 0 {
      return .result(dialog: "You don't have a streak yet. Finish one lesson or quiz today to start it.")
    }
    let days = streak == 1 ? "1 day" : "\(streak) days"
    if activeToday {
      return .result(dialog: "Your streak is \(days), and today is already done. Nice work.")
    }
    return .result(dialog: "Your streak is \(days). Study today to keep it alive.")
  }
}

@available(iOS 16.0, *)
struct LearnrithmShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: QuizMeIntent(),
      phrases: [
        "Quiz me in \(.applicationName)",
        "Quiz me with \(.applicationName)",
        "Start a \(.applicationName) quiz",
      ],
      shortTitle: "Quiz me",
      systemImageName: "questionmark.circle"
    )
    AppShortcut(
      intent: ContinueCourseIntent(),
      phrases: [
        "Continue my course in \(.applicationName)",
        "Continue my \(.applicationName) course",
        "Continue learning with \(.applicationName)",
      ],
      shortTitle: "Continue course",
      systemImageName: "book"
    )
    AppShortcut(
      intent: StartStudySessionIntent(),
      phrases: [
        "Start a study session in \(.applicationName)",
        "Start a \(.applicationName) study session",
        "Study with \(.applicationName)",
      ],
      shortTitle: "Study session",
      systemImageName: "timer"
    )
    AppShortcut(
      intent: LearnWithOliviaIntent(),
      phrases: [
        "Learn with Olivia in \(.applicationName)",
        "Talk to Olivia in \(.applicationName)",
        "Start a lesson with Olivia in \(.applicationName)",
      ],
      shortTitle: "Learn with Olivia",
      systemImageName: "person.wave.2"
    )
    AppShortcut(
      intent: StreakIntent(),
      phrases: [
        "What's my streak in \(.applicationName)",
        "What's my \(.applicationName) streak",
        "Check my \(.applicationName) streak",
      ],
      shortTitle: "My streak",
      systemImageName: "flame"
    )
    AppShortcut(
      intent: SnapNotesIntent(),
      phrases: [
        "Snap my notes in \(.applicationName)",
        "Scan my notes with \(.applicationName)",
      ],
      shortTitle: "Snap notes",
      systemImageName: "doc.viewfinder"
    )
  }
}
