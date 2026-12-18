import Foundation
import SwiftUI

/// Must match APP_GROUP in src/lib/widgets/constants.ts.
let clipAppGroup = "group.com.learnrithm.learnrithmai.widgets"
/// Must match APP_CLIP_HANDOFF_KEY in src/lib/appClip/handoff.ts.
let clipHandoffKey = "appClipHandoff"
let clipSampleEndpoint = "https://backend.learnrithm.com/api/v2/quiz/onboarding-sample"
let clipQuestionCount = 5

let kitoBlue = Color(red: 2 / 255, green: 105 / 255, blue: 224 / 255)
let kitoBlueDark = Color(red: 2 / 255, green: 84 / 255, blue: 179 / 255)
let kitoCream = Color(red: 255 / 255, green: 246 / 255, blue: 229 / 255)
let kitoInk = Color(red: 10 / 255, green: 9 / 255, blue: 16 / 255)
let kitoGreen = Color(red: 25 / 255, green: 135 / 255, blue: 84 / 255)
let kitoRed = Color(red: 220 / 255, green: 53 / 255, blue: 69 / 255)

struct ClipQuestion: Decodable, Identifiable {
  let id: String
  let question: String
  let options: [String]
  let correctAnswer: Int
  let explanation: String?

  enum CodingKeys: String, CodingKey { case id, question, options, correctAnswer, explanation }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    if let s = try? c.decode(String.self, forKey: .id) {
      id = s
    } else if let n = try? c.decode(Int.self, forKey: .id) {
      id = String(n)
    } else {
      id = UUID().uuidString
    }
    question = try c.decode(String.self, forKey: .question)
    options = try c.decode([String].self, forKey: .options)
    correctAnswer = try c.decode(Int.self, forKey: .correctAnswer)
    explanation = try? c.decode(String.self, forKey: .explanation)
  }
}

/// What the invocation URL asked for.
///   https://app.learnrithm.com/redeem/<code>
///   https://app.learnrithm.com/try?subject=Biology&level=...&code=<code>
struct ClipInvocation: Equatable {
  var redeemCode: String?
  var subject: String?
  var level: String?

  static func parse(_ url: URL) -> ClipInvocation {
    var out = ClipInvocation()
    let parts = url.pathComponents.filter { $0 != "/" }
    if parts.count >= 2, parts[0].lowercased() == "redeem" {
      out.redeemCode = cleanCode(parts[1])
    }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    for item in items {
      guard let value = item.value?.trimmingCharacters(in: .whitespacesAndNewlines), !value.isEmpty else { continue }
      switch item.name.lowercased() {
      case "subject": out.subject = String(value.prefix(60))
      case "level": out.level = String(value.prefix(40))
      case "code", "redeem": if out.redeemCode == nil { out.redeemCode = cleanCode(value) }
      default: break
      }
    }
    return out
  }

  /// Codes are short URL-safe tokens; anything else is dropped, never passed on.
  static func cleanCode(_ raw: String) -> String? {
    let trimmed = (raw.removingPercentEncoding ?? raw).trimmingCharacters(in: .whitespacesAndNewlines)
    let allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_")
    guard !trimmed.isEmpty, trimmed.count <= 64,
          trimmed.unicodeScalars.allSatisfy({ allowed.contains($0) }) else { return nil }
    return trimmed
  }
}

@MainActor
final class ClipModel: ObservableObject {
  enum Phase: Equatable { case pickSubject, loading, quiz, result, failed }

  @Published var phase: Phase = .pickSubject
  @Published var invocation = ClipInvocation()
  @Published var subject = ""
  @Published var questions: [ClipQuestion] = []
  @Published var index = 0
  /// Chosen option per question, in order.
  @Published var answers: [Int] = []
  /// Option picked for the current question, before "Next".
  @Published var picked: Int?

  var score: Int {
    zip(questions, answers).filter { $0.0.correctAnswer == $0.1 }.count
  }

  func handle(url: URL) {
    let parsed = ClipInvocation.parse(url)
    // A later invocation without a code must not drop one we already hold.
    if parsed.redeemCode != nil { invocation.redeemCode = parsed.redeemCode }
    if parsed.level != nil { invocation.level = parsed.level }
    writeHandoff()
    if let s = parsed.subject, phase == .pickSubject || phase == .failed {
      invocation.subject = s
      start(subject: s)
    }
  }

  func start(subject chosen: String) {
    subject = chosen
    phase = .loading
    Task { await load() }
  }

  func retry() { start(subject: subject) }

  private func load() async {
    var comps = URLComponents(string: clipSampleEndpoint)!
    var query = [
      URLQueryItem(name: "subject", value: subject),
      URLQueryItem(name: "count", value: String(clipQuestionCount)),
    ]
    if let level = invocation.level { query.append(URLQueryItem(name: "level", value: level)) }
    comps.queryItems = query
    guard let url = comps.url else { phase = .failed; return }
    var request = URLRequest(url: url)
    request.timeoutInterval = 25
    do {
      let (data, response) = try await URLSession.shared.data(for: request)
      guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        phase = .failed
        return
      }
      let decoded = try JSONDecoder().decode([ClipQuestion].self, from: data)
      // Only questions the UI can grade.
      let usable = decoded.filter { $0.options.count >= 2 && $0.options.indices.contains($0.correctAnswer) }
      guard !usable.isEmpty else { phase = .failed; return }
      questions = Array(usable.prefix(clipQuestionCount))
      index = 0
      answers = []
      picked = nil
      phase = .quiz
    } catch {
      phase = .failed
    }
  }

  func pick(_ option: Int) {
    guard picked == nil else { return }
    picked = option
  }

  func next() {
    guard let choice = picked else { return }
    answers.append(choice)
    picked = nil
    if index + 1 < questions.count {
      index += 1
    } else {
      phase = .result
    }
    writeHandoff()
  }

  /// Leaves the redeem code and the finished quiz in the shared App Group so
  /// the full app picks them up on first launch (src/lib/appClip/handoff.ts).
  /// A JSON string, because the app's bridge reads App Group values as strings.
  private func writeHandoff() {
    guard let defaults = UserDefaults(suiteName: clipAppGroup) else { return }
    var payload: [String: Any] = [
      "v": 1,
      "ts": Int(Date().timeIntervalSince1970 * 1000),
    ]
    if let code = invocation.redeemCode { payload["redeemCode"] = code }
    if phase == .result, !questions.isEmpty, answers.count == questions.count {
      let rows: [[String: Any]] = zip(questions, answers).map { q, a in
        [
          "id": q.id,
          "question": q.question,
          "options": q.options,
          "correctAnswer": q.correctAnswer,
          "userAnswer": a,
          "explanation": q.explanation ?? "",
        ]
      }
      payload["quiz"] = ["subject": subject, "answers": rows]
    }
    guard payload["redeemCode"] != nil || payload["quiz"] != nil,
          let data = try? JSONSerialization.data(withJSONObject: payload),
          let json = String(data: data, encoding: .utf8) else { return }
    defaults.set(json, forKey: clipHandoffKey)
  }
}
