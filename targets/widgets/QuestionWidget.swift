import AppIntents
import SwiftUI
import WidgetKit

/// "Question of the day": the question and four answers. On iOS 17+ each
/// answer is an AppIntent button, so tapping it answers from the Home Screen
/// without opening the app, then the widget shows correct / incorrect and the
/// streak. On iOS 16 the widget shows the question and opens the app.
///
/// App Group keys (must match src/lib/widgets/constants.ts):
///   "qotd"       JSON written by the app and by the intent (QotdWidgetData)
///   "qotdToken"  WIDGET token — valid only on the two question-of-the-day
///                routes; never the app session
///   "apiBaseUrl" e.g. https://api.learnrithm.com/api/v2
let learnrithmQotdKey = "qotd"
let learnrithmQotdTokenKey = "qotdToken"
let learnrithmApiBaseKey = "apiBaseUrl"
let learnrithmQuestionWidgetKind = "LearnrithmQuestionWidget"
let learnrithmStreakWidgetKind = "LearnrithmStreakWidget"

struct QotdWidgetData: Codable, Hashable {
  var id: String
  var question: String
  var options: [String]
  var topic: String?
  /// Device-local day (yyyy-MM-dd) the question was fetched on.
  var dayKey: String?
  var answered: Bool?
  var answerIndex: Int?
  var correct: Bool?
  var correctIndex: Int?
  var streakDays: Int?
  /// Set by the intent when an answer could not be sent ("auth" / "network").
  var failure: String?

  static let placeholder = QotdWidgetData(
    id: "", question: "Which organelle makes most of a cell's ATP?",
    options: ["Nucleus", "Mitochondria", "Ribosome", "Golgi body"],
    topic: "Biology", dayKey: nil, answered: false
  )
}

enum QotdStore {
  static var defaults: UserDefaults? { UserDefaults(suiteName: learnrithmAppGroup) }

  static func load() -> QotdWidgetData? {
    guard
      let raw = defaults?.string(forKey: learnrithmQotdKey),
      let data = raw.data(using: .utf8)
    else { return nil }
    return try? JSONDecoder().decode(QotdWidgetData.self, from: data)
  }

  static func save(_ value: QotdWidgetData) {
    guard let data = try? JSONEncoder().encode(value), let raw = String(data: data, encoding: .utf8) else { return }
    defaults?.set(raw, forKey: learnrithmQotdKey)
  }

  static var token: String? {
    let t = defaults?.string(forKey: learnrithmQotdTokenKey)
    return (t ?? "").isEmpty ? nil : t
  }

  static var baseURL: String? {
    let b = defaults?.string(forKey: learnrithmApiBaseKey)
    return (b ?? "").isEmpty ? nil : b
  }

  /// Answering keeps the streak: update the JSON the streak widget reads.
  static func markStreak(days: Int) {
    guard
      days > 0,
      let raw = defaults?.string(forKey: learnrithmWidgetDataKey),
      let data = raw.data(using: .utf8),
      var json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    else { return }
    json["streak"] = days
    json["streakDayKey"] = LearnrithmWidgetData.todayKey()
    guard
      let out = try? JSONSerialization.data(withJSONObject: json),
      let text = String(data: out, encoding: .utf8)
    else { return }
    defaults?.set(text, forKey: learnrithmWidgetDataKey)
  }
}

enum QotdFailure: Error {
  case auth
  case network
}

enum QotdAPI {
  private struct AnswerResponse: Codable {
    var correct: Bool
    var correctIndex: Int
    var streakDays: Int?
  }

  private static func request(path: String, method: String, body: [String: Any]?) async throws -> Data {
    guard let token = QotdStore.token, let base = QotdStore.baseURL, let url = URL(string: base + path) else {
      throw QotdFailure.auth
    }
    var request = URLRequest(url: url)
    request.httpMethod = method
    request.timeoutInterval = 15
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    if let body = body {
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
      request.httpBody = try? JSONSerialization.data(withJSONObject: body)
    }
    let result: (Data, URLResponse)
    do {
      result = try await URLSession.shared.data(for: request)
    } catch {
      throw QotdFailure.network
    }
    let status = (result.1 as? HTTPURLResponse)?.statusCode ?? 0
    if status == 401 || status == 403 { throw QotdFailure.auth }
    if status < 200 || status >= 300 { throw QotdFailure.network }
    return result.0
  }

  /// Today's question, or nil (signed out, offline, or nothing to ask yet).
  static func fetchQuestion() async -> QotdWidgetData? {
    guard
      let data = try? await request(path: "/quiz/question-of-the-day", method: "GET", body: nil),
      var question = try? JSONDecoder().decode(QotdWidgetData.self, from: data),
      question.options.count == 4
    else { return nil }
    question.dayKey = LearnrithmWidgetData.todayKey()
    return question
  }

  static func answer(_ current: QotdWidgetData, index: Int) async -> QotdWidgetData {
    var next = current
    do {
      let data = try await request(
        path: "/quiz/question-of-the-day/answer", method: "POST",
        body: ["id": current.id, "answerIndex": index]
      )
      let verdict = try JSONDecoder().decode(AnswerResponse.self, from: data)
      next.answered = true
      next.answerIndex = index
      next.correct = verdict.correct
      next.correctIndex = verdict.correctIndex
      next.streakDays = verdict.streakDays
      next.failure = nil
      QotdStore.markStreak(days: verdict.streakDays ?? 0)
    } catch QotdFailure.auth {
      next.failure = "auth"
    } catch {
      next.failure = "network"
    }
    return next
  }
}

@available(iOS 17.0, *)
struct AnswerQuestionIntent: AppIntent {
  static var title: LocalizedStringResource = "Answer question of the day"
  static var description = IntentDescription("Answers today's Learnrithm question.")
  static var isDiscoverable: Bool = false

  @Parameter(title: "Question")
  var questionId: String

  @Parameter(title: "Answer")
  var answerIndex: Int

  init() {}

  init(questionId: String, answerIndex: Int) {
    self.questionId = questionId
    self.answerIndex = answerIndex
  }

  func perform() async throws -> some IntentResult {
    guard let current = QotdStore.load(), current.id == questionId, current.answered != true else {
      return .result()
    }
    QotdStore.save(await QotdAPI.answer(current, index: answerIndex))
    WidgetCenter.shared.reloadTimelines(ofKind: learnrithmStreakWidgetKind)
    // WidgetKit reloads this widget's own timeline after perform() returns.
    return .result()
  }
}

struct QotdEntry: TimelineEntry {
  let date: Date
  let data: QotdWidgetData?
  let signedIn: Bool
}

struct QotdProvider: TimelineProvider {
  func placeholder(in context: Context) -> QotdEntry {
    QotdEntry(date: Date(), data: .placeholder, signedIn: true)
  }

  func getSnapshot(in context: Context, completion: @escaping (QotdEntry) -> Void) {
    let data = context.isPreview ? QotdWidgetData.placeholder : QotdStore.load()
    completion(QotdEntry(date: Date(), data: data, signedIn: context.isPreview || QotdStore.token != nil))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<QotdEntry>) -> Void) {
    Task {
      let now = Date()
      let today = LearnrithmWidgetData.todayKey(now)
      let signedIn = QotdStore.token != nil
      var data = QotdStore.load()
      if data?.dayKey != today {
        // New day (or first run): fetch today's question from the widget itself.
        if signedIn, let fresh = await QotdAPI.fetchQuestion() {
          QotdStore.save(fresh)
          data = fresh
        } else {
          data = nil
        }
      }
      let midnight = Calendar.current.startOfDay(for: now.addingTimeInterval(86_400))
      // With a question: next refresh just after midnight. Without: retry soon.
      let next = data == nil ? now.addingTimeInterval(30 * 60) : midnight.addingTimeInterval(120)
      completion(Timeline(entries: [QotdEntry(date: now, data: data, signedIn: signedIn)], policy: .after(min(next, midnight.addingTimeInterval(120)))))
    }
  }
}

struct QuestionWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: learnrithmQuestionWidgetKind, provider: QotdProvider()) { entry in
      QuestionWidgetView(entry: entry)
        .widgetURL(URL(string: "learnrithm://dashboard"))
    }
    .configurationDisplayName("Question of the day")
    .description("Answer today's question without opening the app.")
    .supportedFamilies([.systemMedium, .systemLarge])
  }
}

struct QuestionWidgetView: View {
  let entry: QotdEntry
  @Environment(\.widgetFamily) var family

  private let letters = ["A", "B", "C", "D"]
  private let green = Color(red: 5 / 255, green: 150 / 255, blue: 105 / 255)
  private let amber = Color(red: 180 / 255, green: 83 / 255, blue: 9 / 255)

  var body: some View {
    content
      .padding(2)
      .learnrithmWidgetBackground(Color("$widgetBackground"))
  }

  @ViewBuilder
  private var content: some View {
    if let data = entry.data, data.options.count == 4 {
      if data.answered == true {
        verdict(data)
      } else {
        question(data)
      }
    } else {
      VStack(alignment: .leading, spacing: 6) {
        header(nil)
        Text(entry.signedIn ? "Today's question is on its way. Open Learnrithm to get it now." : "Open Learnrithm and sign in to get a question every day.")
          .font(.subheadline)
          .foregroundColor(.secondary)
        Spacer(minLength: 0)
      }
    }
  }

  private func header(_ topic: String?) -> some View {
    Text(topic.map { "QUESTION OF THE DAY · \($0.uppercased())" } ?? "QUESTION OF THE DAY")
      .font(.system(size: 10, weight: .bold))
      .foregroundColor(learnrithmIndigo)
      .lineLimit(1)
  }

  private func question(_ data: QotdWidgetData) -> some View {
    VStack(alignment: .leading, spacing: 5) {
      header(data.topic)
      Text(data.question)
        .font(.system(size: family == .systemLarge ? 16 : 13, weight: .semibold))
        .lineLimit(family == .systemLarge ? 5 : 2)
        .minimumScaleFactor(0.85)
      if data.failure != nil {
        Text(data.failure == "auth" ? "Open Learnrithm to answer." : "Couldn't send. Try again.")
          .font(.caption2)
          .foregroundColor(amber)
      }
      Spacer(minLength: 0)
      if family == .systemLarge {
        VStack(spacing: 6) {
          ForEach(0..<4, id: \.self) { i in option(data, i) }
        }
      } else {
        VStack(spacing: 4) {
          HStack(spacing: 4) { option(data, 0); option(data, 1) }
          HStack(spacing: 4) { option(data, 2); option(data, 3) }
        }
      }
    }
  }

  private func optionLabel(_ data: QotdWidgetData, _ index: Int) -> some View {
    HStack(spacing: 6) {
      Text(letters[index])
        .font(.system(size: 12, weight: .bold))
        .foregroundColor(learnrithmIndigo)
      Text(data.options[index])
        .font(.system(size: 12))
        .foregroundColor(.primary)
        .lineLimit(family == .systemLarge ? 2 : 1)
        .minimumScaleFactor(0.8)
      Spacer(minLength: 0)
    }
    .padding(.horizontal, 8)
    .padding(.vertical, family == .systemLarge ? 8 : 5)
    .frame(maxWidth: .infinity)
    .background(learnrithmIndigo.opacity(0.1))
    .clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
  }

  @ViewBuilder
  private func option(_ data: QotdWidgetData, _ index: Int) -> some View {
    if #available(iOS 17.0, *) {
      Button(intent: AnswerQuestionIntent(questionId: data.id, answerIndex: index)) {
        optionLabel(data, index)
      }
      .buttonStyle(.plain)
    } else {
      // iOS 16: widgets cannot run code on tap — the tap opens the app.
      optionLabel(data, index)
    }
  }

  private func verdict(_ data: QotdWidgetData) -> some View {
    let correct = data.correct == true
    let index = data.correctIndex ?? 0
    let streak = data.streakDays ?? 0
    return VStack(alignment: .leading, spacing: 6) {
      header(data.topic)
      Label(correct ? "Correct!" : "Not quite", systemImage: correct ? "checkmark.circle.fill" : "xmark.circle.fill")
        .font(.system(size: 20, weight: .bold, design: .rounded))
        .foregroundColor(correct ? green : amber)
      if !correct, index >= 0, index < data.options.count {
        Text("It was \(letters[index]): \(data.options[index])")
          .font(.subheadline)
          .lineLimit(2)
      }
      if streak > 0 {
        Label("\(streak)-day streak", systemImage: "flame.fill")
          .font(.subheadline.weight(.semibold))
          .foregroundColor(learnrithmFlame)
      }
      Spacer(minLength: 0)
      Text(correct ? "New question tomorrow" : "Tap to see why")
        .font(.caption)
        .foregroundColor(.secondary)
    }
  }
}
