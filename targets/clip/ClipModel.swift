import Foundation
import SwiftUI

/// Must match APP_GROUP in src/lib/widgets/constants.ts.
let clipAppGroup = "group.com.learnrithm.learnrithmai.widgets"
/// Must match APP_CLIP_HANDOFF_KEY in src/lib/appClip/handoff.ts.
let clipHandoffKey = "appClipHandoff"
let clipApiBase = "https://backend.learnrithm.com/api/v2"
let clipSampleEndpoint = "\(clipApiBase)/quiz/onboarding-sample"
let clipQuestionCount = 5
let clipNicknameMax = 20

let kitoBlue = Color(red: 2 / 255, green: 105 / 255, blue: 224 / 255)
let kitoBlueDark = Color(red: 2 / 255, green: 84 / 255, blue: 179 / 255)
let kitoCream = Color(red: 255 / 255, green: 246 / 255, blue: 229 / 255)
let kitoInk = Color(red: 10 / 255, green: 9 / 255, blue: 16 / 255)
let kitoGreen = Color(red: 25 / 255, green: 135 / 255, blue: 84 / 255)
let kitoRed = Color(red: 220 / 255, green: 53 / 255, blue: 69 / 255)

/// A question on screen. `correctAnswer` is known up front for the /try demo
/// only; for a live quiz it arrives with each graded answer and for a
/// challenge with the final result, so the key never ships with the questions.
struct ClipQuestion: Decodable, Identifiable {
  let id: String
  let question: String
  let options: [String]
  var correctAnswer: Int?
  var explanation: String?

  enum CodingKeys: String, CodingKey { case id, index, question, options, correctAnswer, explanation }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    if let s = try? c.decode(String.self, forKey: .id) {
      id = s
    } else if let n = try? c.decode(Int.self, forKey: .id) {
      id = String(n)
    } else if let n = try? c.decode(Int.self, forKey: .index) {
      id = String(n)
    } else {
      id = UUID().uuidString
    }
    question = try c.decode(String.self, forKey: .question)
    options = try c.decode([String].self, forKey: .options)
    correctAnswer = try? c.decode(Int.self, forKey: .correctAnswer)
    explanation = try? c.decode(String.self, forKey: .explanation)
  }
}

/// What the invocation URL asked for:
///   https://app.learnrithm.com/try?subject=Biology&level=...   demo quiz
///   https://app.learnrithm.com/live/<code>                     join a live quiz
///   https://app.learnrithm.com/challenge/<id>                  a friend's challenge
/// Community redeem links are deliberately not a clip invocation: the web
/// redeem page and the full app own that flow.
struct ClipInvocation: Equatable {
  enum Route: Equatable {
    case demo
    case live(code: String)
    case challenge(id: String)
  }

  var route: Route = .demo
  var subject: String?
  var level: String?

  static func parse(_ url: URL) -> ClipInvocation {
    var out = ClipInvocation()
    let parts = url.path.split(separator: "/").map(String.init)
    if parts.count >= 2 {
      let value = parts[1].trimmingCharacters(in: .whitespacesAndNewlines)
      let safe = !value.isEmpty && value.count <= 32
        && value.unicodeScalars.allSatisfy { CharacterSet.alphanumerics.contains($0) || $0 == "-" || $0 == "_" }
      if safe {
        switch parts[0].lowercased() {
        case "live": out.route = .live(code: value.uppercased())
        case "challenge": out.route = .challenge(id: value)
        default: break
        }
      }
    }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    for item in items {
      guard let value = item.value?.trimmingCharacters(in: .whitespacesAndNewlines), !value.isEmpty else { continue }
      switch item.name.lowercased() {
      case "subject": out.subject = String(value.prefix(60))
      case "level": out.level = String(value.prefix(40))
      default: break
      }
    }
    return out
  }
}

/// Letters, digits, spaces and . _ ' - ; 20 characters (same rule as the backend).
func cleanNickname(_ raw: String) -> String {
  let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: " ._'-"))
  let kept = String(String.UnicodeScalarView(raw.unicodeScalars.filter { allowed.contains($0) }))
  let collapsed = kept.split(separator: " ").joined(separator: " ")
  return String(collapsed.prefix(clipNicknameMax)).trimmingCharacters(in: .whitespaces)
}

// ── backend payloads ────────────────────────────────────────────────────────

struct LiveInfo: Decodable {
  let code: String
  let title: String
  let hostFirstName: String
  let questionCount: Int
  let state: String
  /// False when the host chose "Accounts only".
  let guestsAllowed: Bool?
}
struct LiveJoin: Decodable {
  let guestId: String
  let guestToken: String
  let nickname: String
}
struct QuestionList: Decodable { let questions: [ClipQuestion] }
struct Verdict: Decodable {
  let correct: Bool
  let correctIndex: Int
  let explanation: String?
}
struct LiveBoard: Decodable {
  struct Row: Decodable, Identifiable {
    let rank: Int
    let name: String
    let score: Int
    let total: Int
    let you: Bool
    var id: String { "\(rank)-\(name)" }
  }
  let players: Int
  let rows: [Row]
  let you: Row?
}
struct ChallengeInfo: Decodable {
  let id: String
  let title: String
  let topic: String
  let challengerFirstName: String
  let challengerScore: Int
  let total: Int
  let questions: [ClipQuestion]
}
struct ChallengeResult: Decodable {
  let score: Int
  let total: Int
  let challengerScore: Int
  let challengerFirstName: String
  let perQuestion: [Verdict]
  let rank: Int
  let players: Int
}
struct ApiFailure: Decodable { let error: String? }

struct ClipApiError: Error {
  let status: Int
  let message: String
}

enum ClipApi {
  static func get<T: Decodable>(_ path: String, query: [URLQueryItem] = []) async throws -> T {
    var comps = URLComponents(string: clipApiBase + path)!
    if !query.isEmpty { comps.queryItems = query }
    return try await send(URLRequest(url: comps.url!))
  }

  static func post<T: Decodable>(_ path: String, body: [String: Any]) async throws -> T {
    var request = URLRequest(url: URL(string: clipApiBase + path)!)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try JSONSerialization.data(withJSONObject: body)
    return try await send(request)
  }

  private static func send<T: Decodable>(_ original: URLRequest) async throws -> T {
    var request = original
    request.timeoutInterval = 25
    let (data, response) = try await URLSession.shared.data(for: request)
    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard (200..<300).contains(status) else {
      let message = (try? JSONDecoder().decode(ApiFailure.self, from: data))?.error
      throw ClipApiError(status: status, message: message ?? "Something went wrong. Try again.")
    }
    return try JSONDecoder().decode(T.self, from: data)
  }
}

@MainActor
final class ClipModel: ObservableObject {
  enum Phase: Equatable { case pickSubject, loading, nickname, quiz, grading, result, failed }

  @Published var phase: Phase = .pickSubject
  @Published var invocation = ClipInvocation()
  /// Demo subject, live quiz title or challenge title: the heading over the questions.
  @Published var subject = ""
  @Published var questions: [ClipQuestion] = []
  @Published var index = 0
  /// Chosen option per question, in order.
  @Published var answers: [Int] = []
  /// Option picked for the current question, before "Next".
  @Published var picked: Int?
  /// True while a live answer is being graded by the server.
  @Published var checking = false
  @Published var failure = "I couldn't load your questions. Check your connection and try again."

  // Live quiz / challenge
  @Published var nickname = ""
  @Published var joining = false
  @Published var joinError: String?
  @Published var liveInfo: LiveInfo?
  @Published var board: LiveBoard?
  @Published var challenge: ChallengeInfo?
  @Published var challengeResult: ChallengeResult?
  /// The host only lets signed-in accounts join: show the app card, no retry.
  @Published var accountsOnly = false
  private var guestToken: String?

  var route: ClipInvocation.Route { invocation.route }

  var score: Int {
    zip(questions, answers).filter { $0.0.correctAnswer == $0.1 }.count
  }

  /// Whether the right answer is shown after each question (not for a challenge).
  var instantFeedback: Bool {
    if case .challenge = route { return false }
    return true
  }

  func handle(url: URL) {
    let parsed = ClipInvocation.parse(url)
    // A quiz in progress is never replaced by a second invocation.
    guard phase == .pickSubject || phase == .failed else { return }
    if parsed.level != nil { invocation.level = parsed.level }
    switch parsed.route {
    case .live(let code):
      invocation.route = parsed.route
      phase = .loading
      Task { await loadLive(code) }
    case .challenge(let id):
      invocation.route = parsed.route
      phase = .loading
      Task { await loadChallenge(id) }
    case .demo:
      invocation.route = .demo
      if let s = parsed.subject {
        invocation.subject = s
        start(subject: s)
      }
    }
  }

  func start(subject chosen: String) {
    invocation.route = .demo
    subject = chosen
    phase = .loading
    Task { await loadDemo() }
  }

  func retry() {
    switch route {
    case .demo: start(subject: subject)
    case .live(let code):
      phase = .loading
      Task { await loadLive(code) }
    case .challenge(let id):
      phase = .loading
      Task { await loadChallenge(id) }
    }
  }

  private func fail(_ error: Error, fallback: String) {
    failure = (error as? ClipApiError)?.message ?? fallback
    phase = .failed
  }

  private func begin(_ list: [ClipQuestion]) -> Bool {
    let usable = list.filter { $0.options.count >= 2 }
    guard !usable.isEmpty else { return false }
    questions = usable
    index = 0
    answers = []
    picked = nil
    phase = .quiz
    return true
  }

  // ── /try ──────────────────────────────────────────────────────────────────

  private func loadDemo() async {
    var query = [
      URLQueryItem(name: "subject", value: subject),
      URLQueryItem(name: "count", value: String(clipQuestionCount)),
    ]
    if let level = invocation.level { query.append(URLQueryItem(name: "level", value: level)) }
    do {
      let decoded: [ClipQuestion] = try await ClipApi.get("/quiz/onboarding-sample", query: query)
      // Only questions the UI can grade.
      let gradable = decoded.filter { q in q.correctAnswer.map { q.options.indices.contains($0) } ?? false }
      if !begin(Array(gradable.prefix(clipQuestionCount))) {
        failure = "I couldn't load your questions. Check your connection and try again."
        phase = .failed
      }
    } catch {
      fail(error, fallback: "I couldn't load your questions. Check your connection and try again.")
    }
  }

  // ── /live/<code> ──────────────────────────────────────────────────────────

  private func loadLive(_ code: String) async {
    do {
      let info: LiveInfo = try await ClipApi.get("/quiz/live/\(code)")
      guard info.state == "open" else {
        failure = "\(info.title) has ended. Ask \(info.hostFirstName) for a new link."
        phase = .failed
        return
      }
      guard info.guestsAllowed != false else {
        // Accounts only: the clip cannot sign anyone in, so point at the app.
        accountsOnly = true
        failure = "\(info.hostFirstName) set this quiz to accounts only. Get the app, sign in and join with code \(info.code)."
        phase = .failed
        return
      }
      liveInfo = info
      subject = info.title
      phase = .nickname
    } catch {
      fail(error, fallback: "I can't find that quiz. Check the code with your host.")
    }
  }

  func join() {
    let name = cleanNickname(nickname)
    guard !name.isEmpty, !joining else { return }
    joinError = nil
    switch route {
    case .challenge:
      nickname = name
      if !begin(challenge?.questions ?? []) { phase = .failed }
    case .live(let code):
      joining = true
      Task {
        defer { joining = false }
        do {
          let joined: LiveJoin = try await ClipApi.post("/quiz/live/\(code)/join", body: ["nickname": name])
          let list: QuestionList = try await ClipApi.get("/quiz/live/\(code)/questions")
          guestToken = joined.guestToken
          nickname = joined.nickname
          if !begin(list.questions) { joinError = "This quiz has no questions to play." }
        } catch {
          joinError = (error as? ClipApiError)?.message ?? "Couldn't join. Check your connection and try again."
        }
      }
    case .demo: break
    }
  }

  // ── /challenge/<id> ───────────────────────────────────────────────────────

  private func loadChallenge(_ id: String) async {
    do {
      let info: ChallengeInfo = try await ClipApi.get("/quiz/challenges/\(id)")
      challenge = info
      subject = info.title
      phase = .nickname
    } catch {
      fail(error, fallback: "I can't find that challenge. Ask your friend for a new link.")
    }
  }

  func submitChallenge() {
    guard case .challenge(let id) = route else { return }
    phase = .grading
    joinError = nil
    Task {
      do {
        let result: ChallengeResult = try await ClipApi.post(
          "/quiz/challenges/\(id)/attempt", body: ["nickname": nickname, "answers": answers])
        for i in questions.indices where i < result.perQuestion.count {
          questions[i].correctAnswer = result.perQuestion[i].correctIndex
          questions[i].explanation = result.perQuestion[i].explanation
        }
        challengeResult = result
        phase = .result
        writeHandoff()
      } catch {
        // Answers are kept; GradingView offers "Try again".
        joinError = (error as? ClipApiError)?.message ?? "Couldn't check your answers. Try again."
      }
    }
  }

  // ── answering ─────────────────────────────────────────────────────────────

  func pick(_ option: Int) {
    guard picked == nil, !checking else { return }
    switch route {
    case .demo:
      picked = option
    case .challenge:
      // No verdict until the end: record and move on.
      picked = option
      next()
    case .live(let code):
      guard let token = guestToken else { return }
      checking = true
      let questionIndex = index
      Task {
        defer { checking = false }
        do {
          let verdict: Verdict = try await ClipApi.post(
            "/quiz/live/\(code)/answer",
            body: ["guestToken": token, "questionIndex": questionIndex, "selectedIndex": option])
          questions[questionIndex].correctAnswer = verdict.correctIndex
          questions[questionIndex].explanation = verdict.explanation
          picked = option
        } catch {
          joinError = (error as? ClipApiError)?.message ?? "Couldn't send your answer. Try again."
        }
      }
    }
  }

  func next() {
    guard let choice = picked else { return }
    answers.append(choice)
    picked = nil
    joinError = nil
    if index + 1 < questions.count {
      index += 1
      return
    }
    switch route {
    case .challenge:
      submitChallenge()
    case .live(let code):
      phase = .result
      writeHandoff()
      if let token = guestToken {
        Task {
          board = try? await ClipApi.get(
            "/quiz/live/\(code)/leaderboard", query: [URLQueryItem(name: "guestToken", value: token)])
        }
      }
    case .demo:
      phase = .result
      writeHandoff()
    }
  }

  /// Leaves the finished quiz, and where it came from, in the shared App Group
  /// so the full app picks it up on first launch (src/lib/appClip/handoff.ts):
  /// the quiz is saved to the new account's history, and after a challenge the
  /// app offers a rematch. A JSON string, because the app's bridge reads App
  /// Group values as strings.
  private func writeHandoff() {
    guard phase == .result, !questions.isEmpty, answers.count == questions.count,
          let defaults = UserDefaults(suiteName: clipAppGroup) else { return }
    let rows: [[String: Any]] = zip(questions, answers).compactMap { q, a in
      guard let correct = q.correctAnswer, q.options.indices.contains(correct), q.options.indices.contains(a) else { return nil }
      return [
        "id": q.id,
        "question": q.question,
        "options": q.options,
        "correctAnswer": correct,
        "userAnswer": a,
        "explanation": q.explanation ?? "",
      ]
    }
    guard !rows.isEmpty else { return }
    var payload: [String: Any] = [
      "v": 1,
      "ts": Int(Date().timeIntervalSince1970 * 1000),
      "quiz": ["subject": handoffSubject, "answers": rows],
    ]
    switch route {
    case .live(let code):
      payload["source"] = ["kind": "live", "id": code, "nickname": nickname, "score": score, "total": questions.count]
    case .challenge(let id):
      var source: [String: Any] = ["kind": "challenge", "id": id, "nickname": nickname, "score": score, "total": questions.count]
      if let c = challenge {
        source["opponentName"] = c.challengerFirstName
        source["opponentScore"] = c.challengerScore
      }
      payload["source"] = source
    case .demo: break
    }
    guard let data = try? JSONSerialization.data(withJSONObject: payload),
          let json = String(data: data, encoding: .utf8) else { return }
    defaults.set(json, forKey: clipHandoffKey)
  }

  /// The topic the saved quiz is filed under in the app.
  private var handoffSubject: String {
    if let topic = challenge?.topic, !topic.isEmpty { return topic }
    return subject
  }
}
