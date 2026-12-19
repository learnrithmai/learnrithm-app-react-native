import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/// "Olivia live": Lock Screen + Dynamic Island for a tutor session that keeps
/// running while the student is outside the app. It is started when the
/// session goes live (ActivityKit cannot start one from the background). The elapsed timer ticks by
/// itself (Text(timerInterval:)); the app only pushes state changes.
/// Mute / End are LiveActivityIntents (iOS 17+), which run in the app process
/// (targets/widgets/_shared/LearnrithmIntents.swift).

/// App brand blue (Colors.primary in src/styles/theme.ts).
private let oliviaBlue = Color(red: 2 / 255, green: 105 / 255, blue: 224 / 255)
private let oliviaRed = Color(red: 229 / 255, green: 72 / 255, blue: 77 / 255)
private let oliviaURL = URL(string: "learnrithm://course/tutor?resume=1")

struct OliviaLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LearnrithmOliviaAttributes.self) { context in
      OliviaLockScreenView(state: context.state)
        .padding(16)
        .activityBackgroundTint(Color("$widgetBackground"))
        .activitySystemActionForegroundColor(oliviaBlue)
        .widgetURL(oliviaURL)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          OliviaAvatar(size: 44, state: context.state.state)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          OliviaTimer(state: context.state)
            .font(.title3.monospacedDigit().weight(.semibold))
            .frame(maxWidth: 80)
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          VStack(alignment: .leading, spacing: 2) {
            Text("Olivia · \(context.state.topic)")
              .font(.subheadline.weight(.semibold))
              .lineLimit(1)
            Text(oliviaStateLine(context.state.state))
              .font(.caption)
              .foregroundColor(.secondary)
              .lineLimit(1)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack(spacing: 10) {
            Text(oliviaMinutesLine(context.state.minutesLeft))
              .font(.caption.monospacedDigit())
              .foregroundColor(.secondary)
            Spacer()
            OliviaControls(state: context.state.state, onDark: true)
          }
          .padding(.top, 4)
        }
      } compactLeading: {
        OliviaAvatar(size: 22, state: context.state.state)
      } compactTrailing: {
        OliviaTimer(state: context.state)
          .font(.caption.monospacedDigit())
          .frame(maxWidth: 48)
      } minimal: {
        OliviaAvatar(size: 22, state: context.state.state)
      }
      .widgetURL(oliviaURL)
      .keylineTint(oliviaBlue)
    }
  }
}

func oliviaStateLine(_ state: String) -> String {
  switch state {
  case "speaking": return "Olivia is speaking…"
  case "muted": return "Muted"
  case "paused": return "Paused"
  case "ended": return "Session ended"
  default: return "Listening…"
  }
}

func oliviaMinutesLine(_ minutes: Int) -> String {
  if minutes <= 0 { return "Under a minute left" }
  return "\(minutes) min left"
}

/// Her portrait (bundled `olivia` image) with a thin ring that shows the
/// state: blue while she speaks, grey otherwise, red when the mic is muted.
struct OliviaAvatar: View {
  let size: CGFloat
  let state: String

  private var ring: Color {
    switch state {
    case "speaking": return oliviaBlue
    case "muted": return oliviaRed
    default: return Color.gray.opacity(0.5)
    }
  }

  var body: some View {
    Image("olivia")
      .resizable()
      .aspectRatio(contentMode: .fill)
      .frame(width: size, height: size)
      .clipShape(Circle())
      .overlay(Circle().stroke(ring, lineWidth: size > 30 ? 2 : 1.5))
      .accessibilityLabel("Olivia")
  }
}

/// Elapsed session time, ticking without updates. Frozen text once it is over.
struct OliviaTimer: View {
  let state: LearnrithmOliviaAttributes.ContentState
  var body: some View {
    let start = Date(timeIntervalSince1970: state.startedAt)
    if state.state == "ended" || state.state == "paused" {
      Text(state.state == "ended" ? "Ended" : "Paused")
        .multilineTextAlignment(.trailing)
    } else {
      Text(timerInterval: start...start.addingTimeInterval(4 * 60 * 60), countsDown: false)
        .multilineTextAlignment(.trailing)
    }
  }
}

/// Mute/Unmute + End. Interactive from iOS 17; older systems open the app.
struct OliviaControls: View {
  let state: String
  var onDark: Bool = false

  var body: some View {
    if state == "ended" {
      EmptyView()
    } else if #available(iOS 17.0, *) {
      HStack(spacing: 8) {
        Button(intent: OliviaToggleMuteIntent()) {
          Label(state == "muted" ? "Unmute" : "Mute", systemImage: state == "muted" ? "mic.slash.fill" : "mic.fill")
            .font(.caption.weight(.semibold))
            .lineLimit(1)
        }
        .tint(state == "muted" ? oliviaRed : (onDark ? Color.white.opacity(0.9) : oliviaBlue))
        Button(intent: OliviaEndIntent()) {
          Label("End", systemImage: "phone.down.fill")
            .font(.caption.weight(.semibold))
            .lineLimit(1)
        }
        .tint(oliviaRed)
      }
      .buttonStyle(.bordered)
      .buttonBorderShape(.capsule)
    } else {
      Text("Open to mute or end")
        .font(.caption)
        .foregroundColor(.secondary)
    }
  }
}

struct OliviaLockScreenView: View {
  let state: LearnrithmOliviaAttributes.ContentState
  var body: some View {
    VStack(spacing: 12) {
      HStack(spacing: 12) {
        OliviaAvatar(size: 44, state: state.state)
        VStack(alignment: .leading, spacing: 3) {
          Text("Olivia · \(state.topic)")
            .font(.headline)
            .foregroundColor(.primary)
            .lineLimit(1)
          Text(oliviaStateLine(state.state))
            .font(.subheadline)
            .foregroundColor(.gray)
            .lineLimit(1)
        }
        Spacer()
        OliviaTimer(state: state)
          .font(.title2.monospacedDigit().weight(.semibold))
          .foregroundColor(oliviaBlue)
          .frame(maxWidth: 96)
      }
      HStack {
        Text(oliviaMinutesLine(state.minutesLeft))
          .font(.footnote.monospacedDigit())
          .foregroundColor(.gray)
        Spacer()
        OliviaControls(state: state.state)
      }
    }
  }
}
