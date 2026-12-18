import StoreKit
import SwiftUI

@main
struct LearnrithmClipApp: App {
  @StateObject private var model = ClipModel()

  var body: some Scene {
    WindowGroup {
      ClipRootView()
        .environmentObject(model)
        .tint(kitoBlue)
        .preferredColorScheme(.light)
        // QR / App Clip Code / NFC / Safari banner / Messages / default link.
        .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
          if let url = activity.webpageURL { model.handle(url: url) }
        }
        // Xcode's _XCAppClipURL test invocations arrive here on some runs.
        .onOpenURL { url in model.handle(url: url) }
    }
  }
}

struct ClipRootView: View {
  @EnvironmentObject var model: ClipModel
  @State private var showOverlay = false

  var body: some View {
    ZStack {
      Color(red: 0.96, green: 0.97, blue: 1.0).ignoresSafeArea()
      switch model.phase {
      case .pickSubject: SubjectPicker()
      case .loading: LoadingView()
      case .nickname: NicknameView()
      case .quiz: QuizView()
      case .grading: GradingView()
      case .result: ResultView()
      case .failed: FailedView()
      }
    }
    .animation(.easeInOut(duration: 0.2), value: model.phase)
    .onChange(of: model.phase) { phase in
      // Apple's own "get the full app" card, shown once the quiz is done.
      // Also when a live quiz is accounts only: the app is the way in.
      showOverlay = phase == .result || (phase == .failed && model.accountsOnly)
    }
    .appStoreOverlay(isPresented: $showOverlay) {
      SKOverlay.AppClipConfiguration(position: .bottom)
    }
  }
}

struct SpeechBubble: View {
  let text: String
  var body: some View {
    Text(text)
      .font(.system(.body, design: .rounded).weight(.medium))
      .foregroundColor(kitoInk)
      .multilineTextAlignment(.center)
      .padding(.horizontal, 18)
      .padding(.vertical, 12)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color.white))
      .shadow(color: .black.opacity(0.06), radius: 8, y: 3)
  }
}

struct PrimaryButtonStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(.headline, design: .rounded))
      .foregroundColor(.white)
      .frame(maxWidth: .infinity, minHeight: 54)
      .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(kitoBlue))
      .opacity(configuration.isPressed ? 0.85 : 1)
  }
}

struct SubjectPicker: View {
  @EnvironmentObject var model: ClipModel
  @State private var custom = ""
  private let subjects = ["Biology", "Mathematics", "Chemistry", "Physics", "English", "Economics"]

  var body: some View {
    ScrollView {
      VStack(spacing: 18) {
        KitoView().frame(width: 150, height: 150).padding(.top, 24)
        SpeechBubble(
          text: "Hi, I'm Kito, your AI tutor! Try 5 quick questions. Pick a subject."
        )
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible())], spacing: 12) {
          ForEach(subjects, id: \.self) { subject in
            Button { model.start(subject: subject) } label: {
              Text(subject)
                .font(.system(.headline, design: .rounded))
                .foregroundColor(kitoInk)
                .frame(maxWidth: .infinity, minHeight: 56)
                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.white))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(kitoBlue.opacity(0.25), lineWidth: 1.5))
            }
          }
        }
        HStack(spacing: 10) {
          TextField("Or type any subject", text: $custom)
            .textFieldStyle(.roundedBorder)
            .submitLabel(.go)
            .onSubmit(startCustom)
          Button("Go", action: startCustom)
            .font(.system(.headline, design: .rounded))
            .disabled(trimmed.isEmpty)
        }
      }
      .padding(20)
    }
  }

  private var trimmed: String { custom.trimmingCharacters(in: .whitespacesAndNewlines) }
  private func startCustom() {
    guard !trimmed.isEmpty else { return }
    model.start(subject: String(trimmed.prefix(60)))
  }
}

struct LoadingView: View {
  @EnvironmentObject var model: ClipModel
  var body: some View {
    VStack(spacing: 18) {
      KitoView().frame(width: 150, height: 150)
      SpeechBubble(text: text)
      ProgressView()
    }
    .padding(20)
  }

  private var text: String {
    switch model.route {
    case .demo: return "Writing your \(model.subject) questions..."
    case .live: return "Finding your live quiz..."
    case .challenge: return "Finding your challenge..."
    }
  }
}

struct FailedView: View {
  @EnvironmentObject var model: ClipModel
  var body: some View {
    VStack(spacing: 18) {
      KitoView().frame(width: 150, height: 150)
      SpeechBubble(text: model.failure)
      if !model.accountsOnly {
        Button("Try again") { model.retry() }.buttonStyle(PrimaryButtonStyle())
      }
      Button(model.route == .demo ? "Pick another subject" : "Try a practice quiz instead") {
        model.invocation.route = .demo
        model.accountsOnly = false
        model.phase = .pickSubject
      }
    }
    .padding(20)
  }
}

/// Live quiz and challenge: who is inviting, and a nickname for the scoreboard.
struct NicknameView: View {
  @EnvironmentObject var model: ClipModel

  var body: some View {
    ScrollView {
      VStack(spacing: 18) {
        KitoView().frame(width: 150, height: 150).padding(.top, 24)
        SpeechBubble(text: invite)
        Text(model.subject)
          .font(.system(.title2, design: .rounded).weight(.bold))
          .foregroundColor(kitoInk)
          .multilineTextAlignment(.center)
        TextField("Your nickname", text: $model.nickname)
          .textFieldStyle(.roundedBorder)
          .textInputAutocapitalization(.words)
          .autocorrectionDisabled()
          .submitLabel(.go)
          .onSubmit { model.join() }
        Text("Shown on the scoreboard. No account needed.")
          .font(.system(.footnote, design: .rounded))
          .foregroundColor(.secondary)
        if let error = model.joinError {
          Text(error).font(.system(.footnote, design: .rounded)).foregroundColor(kitoRed)
        }
        Button(model.joining ? "Joining..." : cta) { model.join() }
          .buttonStyle(PrimaryButtonStyle())
          .disabled(cleanNickname(model.nickname).isEmpty || model.joining)
      }
      .padding(20)
    }
  }

  private var cta: String {
    if case .challenge = model.route { return "Start challenge" }
    return "Join quiz"
  }

  private var invite: String {
    if let c = model.challenge {
      return "\(c.challengerFirstName) scored \(c.challengerScore)/\(c.total). Same questions. Can you beat that?"
    }
    if let live = model.liveInfo {
      return "\(live.hostFirstName) invited you to a live quiz with \(live.questionCount) questions. Pick a nickname to join."
    }
    return "Pick a nickname to join."
  }
}

/// Challenge only: every answer is in, the server is grading.
struct GradingView: View {
  @EnvironmentObject var model: ClipModel
  var body: some View {
    VStack(spacing: 18) {
      KitoView().frame(width: 150, height: 150)
      if let error = model.joinError {
        SpeechBubble(text: error)
        Button("Try again") { model.submitChallenge() }.buttonStyle(PrimaryButtonStyle())
      } else {
        SpeechBubble(text: "Checking your answers...")
        ProgressView()
      }
    }
    .padding(20)
  }
}

struct QuizView: View {
  @EnvironmentObject var model: ClipModel

  var body: some View {
    let question = model.questions[model.index]
    VStack(spacing: 0) {
      VStack(alignment: .leading, spacing: 8) {
        Text("\(model.subject)  ·  Question \(model.index + 1) of \(model.questions.count)")
          .font(.system(.footnote, design: .rounded).weight(.semibold))
          .foregroundColor(.secondary)
        ProgressView(value: Double(model.index + (model.picked == nil ? 0 : 1)), total: Double(model.questions.count))
      }
      .padding([.horizontal, .top], 20)

      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          Text(question.question)
            .font(.system(.title3, design: .rounded).weight(.bold))
            .foregroundColor(kitoInk)
            .fixedSize(horizontal: false, vertical: true)

          ForEach(Array(question.options.enumerated()), id: \.offset) { offset, option in
            Button { model.pick(offset) } label: {
              OptionRow(text: option, state: state(for: offset, in: question))
            }
            .disabled(model.picked != nil || model.checking)
          }

          if model.checking { ProgressView().frame(maxWidth: .infinity) }
          if let error = model.joinError {
            Text(error).font(.system(.footnote, design: .rounded)).foregroundColor(kitoRed)
          }
          if !model.instantFeedback {
            Text("Answers are shown at the end.")
              .font(.system(.footnote, design: .rounded))
              .foregroundColor(.secondary)
          }

          if model.instantFeedback, let picked = model.picked {
            let right = picked == question.correctAnswer
            HStack(alignment: .top, spacing: 12) {
              KitoView(happy: right).frame(width: 64, height: 64)
              VStack(alignment: .leading, spacing: 4) {
                Text(right ? "Correct!" : "Not quite")
                  .font(.system(.headline, design: .rounded))
                  .foregroundColor(right ? kitoGreen : kitoRed)
                if let explanation = question.explanation, !explanation.isEmpty {
                  Text(explanation)
                    .font(.system(.subheadline, design: .rounded))
                    .foregroundColor(kitoInk)
                    .fixedSize(horizontal: false, vertical: true)
                }
              }
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.white))
          }
        }
        .padding(20)
      }

      if model.instantFeedback, model.picked != nil {
        Button(model.index + 1 < model.questions.count ? "Next question" : "See my score") { model.next() }
          .buttonStyle(PrimaryButtonStyle())
          .padding([.horizontal, .bottom], 20)
      }
    }
  }

  private func state(for offset: Int, in question: ClipQuestion) -> OptionRow.Mark {
    guard model.instantFeedback, let picked = model.picked else { return .idle }
    if offset == question.correctAnswer { return .correct }
    if offset == picked { return .wrong }
    return .dimmed
  }
}

struct OptionRow: View {
  enum Mark { case idle, correct, wrong, dimmed }
  let text: String
  let state: Mark

  var body: some View {
    HStack {
      Text(text)
        .font(.system(.body, design: .rounded).weight(.medium))
        .foregroundColor(kitoInk)
        .multilineTextAlignment(.leading)
      Spacer(minLength: 8)
      if state == .correct { Image(systemName: "checkmark.circle.fill").foregroundColor(kitoGreen) }
      if state == .wrong { Image(systemName: "xmark.circle.fill").foregroundColor(kitoRed) }
    }
    .padding(16)
    .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(fill))
    .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(border, lineWidth: 1.5))
    .opacity(state == .dimmed ? 0.55 : 1)
  }

  private var fill: Color {
    switch state {
    case .correct: return kitoGreen.opacity(0.12)
    case .wrong: return kitoRed.opacity(0.10)
    default: return .white
    }
  }
  private var border: Color {
    switch state {
    case .correct: return kitoGreen
    case .wrong: return kitoRed
    default: return kitoBlue.opacity(0.25)
    }
  }
}

struct ResultView: View {
  @EnvironmentObject var model: ClipModel

  var body: some View {
    ScrollView {
      VStack(spacing: 16) {
        KitoView(happy: true).frame(width: 150, height: 150)
        Text("\(model.score) / \(model.questions.count)")
          .font(.system(size: 52, weight: .heavy, design: .rounded))
          .foregroundColor(kitoBlue)
        if let versus = versus {
          Text(versus)
            .font(.system(.headline, design: .rounded))
            .foregroundColor(kitoInk)
            .multilineTextAlignment(.center)
        }
        SpeechBubble(text: message)
        if let board = model.board, !board.rows.isEmpty {
          VStack(spacing: 0) {
            ForEach(board.rows.prefix(5)) { row in
              HStack {
                Text("\(row.rank)").foregroundColor(.secondary).frame(width: 28, alignment: .leading)
                Text(row.you ? "\(row.name) (you)" : row.name).lineLimit(1)
                Spacer()
                Text("\(row.score)/\(row.total)")
              }
              .font(.system(.subheadline, design: .rounded).weight(row.you ? .bold : .regular))
              .foregroundColor(kitoInk)
              .padding(.vertical, 8)
              .padding(.horizontal, 14)
            }
          }
          .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.white))
        }
        Text("Your score is saved for the app. Tap the card below to get it.")
          .font(.system(.footnote, design: .rounded))
          .foregroundColor(.secondary)
          .multilineTextAlignment(.center)
        // Room for Apple's app card.
        Spacer(minLength: 140)
      }
      .padding(20)
      .padding(.top, 16)
    }
  }

  /// "You 7/10 vs Ada 8/10" after a challenge; the rank after a live quiz.
  private var versus: String? {
    if let r = model.challengeResult {
      return "You \(r.score)/\(r.total) vs \(r.challengerFirstName) \(r.challengerScore)/\(r.total)"
    }
    if let you = model.board?.you, let players = model.board?.players {
      return "Rank \(you.rank) of \(players)"
    }
    return nil
  }

  private var message: String {
    if let r = model.challengeResult {
      let name = r.challengerFirstName
      if r.score > r.challengerScore { return "You beat \(name)! Get the app to send your own challenge back." }
      if r.score == r.challengerScore { return "A tie with \(name). Get the app for a rematch." }
      return "\(name) wins this one. Get the app for a rematch."
    }
    if case .live = model.route {
      return "Well played, \(model.nickname)! Get the app to keep this score and host your own live quizzes."
    }
    return "Nice work! Get the full app to keep your score, build a streak and make quizzes from your own notes."
  }
}
