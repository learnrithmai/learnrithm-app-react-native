import SwiftUI
import WidgetKit

/// Small "Streak & daily goal": flame + streak days, ring of today's progress
/// toward the daily goal. Lock Screen variants: circular, inline, rectangular.
struct StreakWidget: Widget {
  let kind = "LearnrithmStreakWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: LearnrithmProvider()) { entry in
      StreakWidgetView(entry: entry)
        .widgetURL(URL(string: "learnrithm://dashboard"))
    }
    .configurationDisplayName("Streak & daily goal")
    .description("Your learning streak and today's goal.")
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

  var body: some View {
    switch family {
    case .accessoryInline:
      Text(signedIn ? "🔥 \(streak) \(dayWord) · \(done)/\(goal) today" : "Learnrithm · Sign in")
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackgroundCompat()
        Gauge(value: fraction) {
          Image(systemName: "flame.fill")
        } currentValueLabel: {
          Text("\(streak)")
        }
        .gaugeStyle(.accessoryCircularCapacity)
      }
      .learnrithmWidgetBackground(.clear)
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 2) {
        Label("\(streak)-day streak", systemImage: "flame.fill")
          .font(.headline)
        Text(goal > 0 ? "\(done) of \(goal) daily tasks" : "Open Learnrithm to start")
          .font(.caption)
        Gauge(value: fraction) { EmptyView() }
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
          Text(signedIn ? (fraction >= 1 ? "Goal done!" : "daily goal") : "Sign in")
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
