import SwiftUI
import WidgetKit

/// Small "Streak & daily goal": flame + streak days, ring of today's progress
/// toward the daily goal. Lock Screen variants (circular, inline, rectangular)
/// show the streak and whether today is done: "🔥 12 · done" / "🔥 12 · study today".
/// With an exam coming up they also carry its countdown ("Chemistry exam in 12 days").
struct StreakWidget: Widget {
  let kind = "LearnrithmStreakWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: LearnrithmProvider()) { entry in
      StreakWidgetView(entry: entry)
        .widgetURL(URL(string: "learnrithm://dashboard"))
    }
    .configurationDisplayName("Streak & daily goal")
    .description("Your streak and whether today is done. Add it to your Lock Screen.")
    .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryInline, .accessoryRectangular])
  }
}

struct DailyRing: View {
  let fraction: Double
  let lineWidth: CGFloat

  var body: some View {
    ZStack {
      Circle().stroke(learnrithmIndigo.opacity(0.15), lineWidth: lineWidth)
      Circle()
        .trim(from: 0, to: max(fraction, 0.001))
        .stroke(learnrithmIndigo, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
        .rotationEffect(.degrees(-90))
    }
  }
}

struct StreakWidgetView: View {
  let entry: LearnrithmEntry
  @Environment(\.widgetFamily) var family

  private var streak: Int { entry.data.streak ?? 0 }
  private var done: Int { entry.data.dailyDone(on: entry.date) }
  private var goal: Int { entry.data.dailyGoal ?? 0 }
  private var fraction: Double { entry.data.dailyFraction(on: entry.date) }
  private var signedIn: Bool { entry.data.signedIn ?? false }
  private var dayWord: String { streak == 1 ? "day" : "days" }
  private var doneToday: Bool { entry.data.streakDone(on: entry.date) }
  private var statusWord: String { doneToday ? "done" : "study today" }
  private var examLine: String? { entry.data.examLine(on: entry.date) }

  var body: some View {
    switch family {
    case .accessoryInline:
      Text(signedIn ? (examLine.map { "🔥 \(streak) · \($0)" } ?? "🔥 \(streak) · \(statusWord)") : "Learnrithm · Sign in")
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackgroundCompat()
        // Full ring once today is done; otherwise today's progress so far.
        Gauge(value: doneToday ? 1 : fraction) {
          Image(systemName: "flame.fill")
        } currentValueLabel: {
          VStack(spacing: -2) {
            Text("\(streak)")
              .font(.system(size: 17, weight: .bold, design: .rounded))
            Image(systemName: doneToday ? "checkmark" : "flame.fill")
              .font(.system(size: 8, weight: .bold))
          }
        }
        .gaugeStyle(.accessoryCircularCapacity)
      }
      .learnrithmWidgetBackground(.clear)
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 2) {
        Label("\(streak)-day streak", systemImage: "flame.fill")
          .font(.headline)
        Text(!signedIn ? "Open Learnrithm to start" : (examLine ?? (doneToday ? "Done for today" : "Study today to keep it")))
          .font(.caption)
          .lineLimit(1)
        Gauge(value: doneToday ? 1 : fraction) { EmptyView() }
          .gaugeStyle(.accessoryLinearCapacity)
      }
      .learnrithmWidgetBackground(.clear)
    default:
      small
    }
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 4) {
        Image(systemName: "flame.fill")
          .foregroundColor(streak > 0 ? learnrithmFlame : .gray)
        Text("\(streak)")
          .font(.system(size: 28, weight: .bold, design: .rounded))
        Text(dayWord)
          .font(.caption)
          .foregroundColor(.secondary)
      }
      if let examLine = examLine {
        Text(examLine)
          .font(.caption2.weight(.semibold))
          .foregroundColor(learnrithmIndigo)
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
      Spacer(minLength: 0)
      HStack(alignment: .center, spacing: 10) {
        ZStack {
          DailyRing(fraction: fraction, lineWidth: 7)
          Text(goal > 0 ? "\(done)/\(goal)" : "–")
            .font(.system(size: 13, weight: .semibold, design: .rounded))
        }
        .frame(width: 54, height: 54)
        VStack(alignment: .leading, spacing: 2) {
          Text("Today")
            .font(.caption.weight(.semibold))
          Text(signedIn ? (fraction >= 1 ? "Goal done!" : (doneToday ? "streak done" : "study today")) : "Sign in")
            .font(.caption2)
            .foregroundColor(.secondary)
        }
      }
    }
    .padding(2)
    .learnrithmWidgetBackground(Color("$widgetBackground"))
  }
}

/// AccessoryWidgetBackground exists on iOS 16+ (our minimum), kept in a
/// wrapper so the call site reads clearly.
struct AccessoryWidgetBackgroundCompat: View {
  var body: some View { AccessoryWidgetBackground() }
}
