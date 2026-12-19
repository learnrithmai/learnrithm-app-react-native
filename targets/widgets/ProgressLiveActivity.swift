import ActivityKit
import SwiftUI
import WidgetKit

/// Live Activity for long-running generation jobs: "Building your <subject>
/// course" (kind "course") and the same generic layout for quiz generation
/// (kind "quiz"). Phases: building -> ready ("Tap to open") | failed.
struct ProgressLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LearnrithmProgressAttributes.self) { context in
      LockScreenProgressView(attributes: context.attributes, state: context.state)
        .padding(16)
        .activityBackgroundTint(Color("$widgetBackground"))
        .activitySystemActionForegroundColor(learnrithmIndigo)
        .widgetURL(URL(string: context.state.deepLink))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          PhaseIcon(kind: context.attributes.kind, phase: context.state.phase)
            .font(.title2)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(percentText(context.state))
            .font(.title3.monospacedDigit().weight(.semibold))
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(context.attributes.title)
            .font(.headline)
            .lineLimit(1)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            if context.state.phase == "building" {
              ProgressView(value: context.state.progress)
                .tint(learnrithmIndigo)
            }
            Text(subtitle(context.state))
              .font(.caption)
              .foregroundColor(.secondary)
              .lineLimit(1)
          }
        }
      } compactLeading: {
        PhaseIcon(kind: context.attributes.kind, phase: context.state.phase)
      } compactTrailing: {
        if context.state.phase == "building" {
          Text(percentText(context.state))
            .font(.caption.monospacedDigit())
        } else {
          Text(context.state.phase == "ready" ? "Ready" : "Failed")
            .font(.caption)
        }
      } minimal: {
        if context.state.phase == "building" {
          ProgressView(value: context.state.progress)
            .progressViewStyle(.circular)
            .tint(learnrithmIndigo)
        } else {
          PhaseIcon(kind: context.attributes.kind, phase: context.state.phase)
        }
      }
      .widgetURL(URL(string: context.state.deepLink))
      .keylineTint(learnrithmIndigo)
    }
  }
}

private func percentText(_ state: LearnrithmProgressAttributes.ContentState) -> String {
  "\(Int((min(max(state.progress, 0), 1) * 100).rounded()))%"
}

private func subtitle(_ state: LearnrithmProgressAttributes.ContentState) -> String {
  switch state.phase {
  case "ready":
    return state.statusText.isEmpty ? "Ready — tap to open" : state.statusText
  case "failed":
    return state.statusText.isEmpty ? "Something went wrong — tap to retry" : state.statusText
  default:
    if let done = state.completed, let total = state.total, total > 0 {
      let base = "\(done) of \(total) topics"
      return state.statusText.isEmpty ? base : "\(base) · \(state.statusText)"
    }
    return state.statusText.isEmpty ? "Working on it…" : state.statusText
  }
}

struct PhaseIcon: View {
  let kind: String
  let phase: String

  var body: some View {
    switch phase {
    case "ready":
      Image(systemName: "checkmark.circle.fill").foregroundColor(.green)
    case "failed":
      Image(systemName: "exclamationmark.triangle.fill").foregroundColor(.orange)
    default:
      Image(systemName: kind == "quiz" ? "questionmark.circle.fill" : "sparkles")
        .foregroundColor(learnrithmIndigo)
    }
  }
}

struct LockScreenProgressView: View {
  let attributes: LearnrithmProgressAttributes
  let state: LearnrithmProgressAttributes.ContentState

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 8) {
        PhaseIcon(kind: attributes.kind, phase: state.phase)
          .font(.title3)
        Text(state.phase == "ready" ? readyTitle : attributes.title)
          .font(.headline)
          .foregroundColor(.primary)
          .lineLimit(1)
        Spacer()
        if state.phase == "building" {
          Text(percentText(state))
            .font(.headline.monospacedDigit())
            .foregroundColor(learnrithmIndigo)
        }
      }
      if state.phase == "building" {
        ProgressView(value: state.progress)
          .tint(learnrithmIndigo)
      }
      Text(subtitle(state))
        .font(.subheadline)
        .foregroundColor(.gray)
        .lineLimit(1)
    }
  }

  private var readyTitle: String {
    attributes.kind == "quiz" ? "Your quiz is ready" : "Your course is ready"
  }
}
