import ActivityKit
import SwiftUI
import WidgetKit

/// Lock Screen + Dynamic Island countdown for an assignment due today.
/// The countdown uses Text(timerInterval:) so it ticks without updates.
struct AssignmentDueLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LearnrithmAssignmentAttributes.self) { context in
      AssignmentLockScreenView(state: context.state, study: isStudy(context.attributes))
        .padding(16)
        .activityBackgroundTint(Color("$widgetBackground"))
        .activitySystemActionForegroundColor(learnrithmIndigo)
        .widgetURL(assignmentURL(context.attributes))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          AssignmentIcon(submitted: context.state.submitted, study: isStudy(context.attributes))
            .font(.title2)
            .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          AssignmentCountdown(state: context.state, study: isStudy(context.attributes))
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
          Text(assignmentSubtitle(context.state, study: isStudy(context.attributes)))
            .font(.caption)
            .foregroundColor(.secondary)
            .lineLimit(1)
        }
      } compactLeading: {
        AssignmentIcon(submitted: context.state.submitted, study: isStudy(context.attributes))
      } compactTrailing: {
        AssignmentCountdown(state: context.state, study: isStudy(context.attributes))
          .font(.caption.monospacedDigit())
          .frame(maxWidth: 56)
      } minimal: {
        AssignmentIcon(submitted: context.state.submitted, study: isStudy(context.attributes))
      }
      .widgetURL(assignmentURL(context.attributes))
      .keylineTint(learnrithmIndigo)
    }
  }
}

/// kind "study" = a Study lock session re-using this countdown layout.
private func isStudy(_ attributes: LearnrithmAssignmentAttributes) -> Bool {
  attributes.kind == "study"
}

private func assignmentURL(_ attributes: LearnrithmAssignmentAttributes) -> URL? {
  if isStudy(attributes) { return URL(string: "learnrithm://study-lock") }
  let id = attributes.assignmentId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? attributes.assignmentId
  return URL(string: "learnrithm://assignments/\(id)")
}

private func dueDate(_ state: LearnrithmAssignmentAttributes.ContentState) -> Date {
  Date(timeIntervalSince1970: state.dueAt)
}

private func assignmentSubtitle(_ state: LearnrithmAssignmentAttributes.ContentState, study: Bool = false) -> String {
  let f = DateFormatter()
  f.timeStyle = .short
  if study {
    if state.submitted { return "Session complete — nice focus" }
    if dueDate(state) <= Date() { return "Session over · open Learnrithm" }
    return "Study lock on until \(f.string(from: dueDate(state)))"
  }
  if state.submitted { return "Submitted — nice work" }
  if dueDate(state) <= Date() { return "Overdue · submit now" }
  return "Due \(f.string(from: dueDate(state)))"
}

struct AssignmentIcon: View {
  let submitted: Bool
  var study: Bool = false
  var body: some View {
    Image(systemName: submitted ? "checkmark.circle.fill" : (study ? "lock.fill" : "clock.fill"))
      .foregroundColor(submitted ? .green : learnrithmIndigo)
  }
}

/// Live countdown; once due, shows "Overdue" (or a check once submitted).
struct AssignmentCountdown: View {
  let state: LearnrithmAssignmentAttributes.ContentState
  var study: Bool = false
  var body: some View {
    let due = dueDate(state)
    if state.submitted {
      Text("Done")
    } else if due > Date() {
      Text(timerInterval: Date()...due, countsDown: true)
        .multilineTextAlignment(.trailing)
    } else {
      Text(study ? "Done" : "Overdue").foregroundColor(study ? .green : .orange)
    }
  }
}

struct AssignmentLockScreenView: View {
  let state: LearnrithmAssignmentAttributes.ContentState
  var study: Bool = false
  var body: some View {
    HStack(spacing: 12) {
      AssignmentIcon(submitted: state.submitted, study: study).font(.title2)
      VStack(alignment: .leading, spacing: 4) {
        Text(state.title)
          .font(.headline)
          .foregroundColor(.primary)
          .lineLimit(1)
        Text(assignmentSubtitle(state, study: study))
          .font(.subheadline)
          .foregroundColor(.gray)
          .lineLimit(1)
      }
      Spacer()
      AssignmentCountdown(state: state, study: study)
        .font(.title2.monospacedDigit().weight(.semibold))
        .foregroundColor(learnrithmIndigo)
        .frame(maxWidth: 110)
    }
  }
}
