import ActivityKit
import SwiftUI
import WidgetKit

/// Lock Screen + Dynamic Island countdown for an assignment due today.
/// The countdown uses Text(timerInterval:) so it ticks without updates.
struct AssignmentDueLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LearnrithmAssignmentAttributes.self) { context in
      AssignmentLockScreenView(state: context.state)
        .padding(16)
        .activityBackgroundTint(Color.white)
        .activitySystemActionForegroundColor(learnrithmIndigo)
        .widgetURL(assignmentURL(context.attributes))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          AssignmentIcon(submitted: context.state.submitted)
            .font(.title2)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          AssignmentCountdown(state: context.state)
            .font(.title3.monospacedDigit().weight(.semibold))
            .frame(maxWidth: 90)
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(context.state.title)
            .font(.headline)
            .lineLimit(1)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(assignmentSubtitle(context.state))
            .font(.caption)
            .foregroundColor(.secondary)
            .lineLimit(1)
        }
      } compactLeading: {
        AssignmentIcon(submitted: context.state.submitted)
      } compactTrailing: {
        AssignmentCountdown(state: context.state)
          .font(.caption.monospacedDigit())
          .frame(maxWidth: 56)
      } minimal: {
        AssignmentIcon(submitted: context.state.submitted)
      }
      .widgetURL(assignmentURL(context.attributes))
      .keylineTint(learnrithmIndigo)
    }
  }
}

private func assignmentURL(_ attributes: LearnrithmAssignmentAttributes) -> URL? {
  let id = attributes.assignmentId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? attributes.assignmentId
  return URL(string: "learnrithm://assignments/\(id)")
}

private func dueDate(_ state: LearnrithmAssignmentAttributes.ContentState) -> Date {
  Date(timeIntervalSince1970: state.dueAt)
}

private func assignmentSubtitle(_ state: LearnrithmAssignmentAttributes.ContentState) -> String {
  if state.submitted { return "Submitted — nice work" }
  if dueDate(state) <= Date() { return "Overdue · submit now" }
  let f = DateFormatter()
  f.timeStyle = .short
  return "Due \(f.string(from: dueDate(state)))"
}

struct AssignmentIcon: View {
  let submitted: Bool
  var body: some View {
    Image(systemName: submitted ? "checkmark.circle.fill" : "clock.fill")
      .foregroundColor(submitted ? .green : learnrithmIndigo)
  }
}

/// Live countdown; once due, shows "Overdue" (or a check once submitted).
struct AssignmentCountdown: View {
  let state: LearnrithmAssignmentAttributes.ContentState
  var body: some View {
    let due = dueDate(state)
    if state.submitted {
      Text("Done")
    } else if due > Date() {
      Text(timerInterval: Date()...due, countsDown: true)
        .multilineTextAlignment(.trailing)
    } else {
      Text("Overdue").foregroundColor(.orange)
    }
  }
}

struct AssignmentLockScreenView: View {
  let state: LearnrithmAssignmentAttributes.ContentState
  var body: some View {
    HStack(spacing: 12) {
      AssignmentIcon(submitted: state.submitted).font(.title2)
      VStack(alignment: .leading, spacing: 4) {
        Text(state.title)
          .font(.headline)
          .foregroundColor(.black)
          .lineLimit(1)
        Text(assignmentSubtitle(state))
          .font(.subheadline)
          .foregroundColor(.gray)
          .lineLimit(1)
      }
      Spacer()
      AssignmentCountdown(state: state)
        .font(.title2.monospacedDigit().weight(.semibold))
        .foregroundColor(learnrithmIndigo)
        .frame(maxWidth: 110)
    }
  }
}
