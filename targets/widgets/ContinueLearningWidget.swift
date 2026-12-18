import SwiftUI
import WidgetKit

/// Medium "Continue learning": current course + which lesson is next.
/// Tapping opens learnrithm://course/detail/<id>.
struct ContinueLearningWidget: Widget {
  let kind = "LearnrithmContinueLearningWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: LearnrithmProvider()) { entry in
      ContinueLearningView(entry: entry)
        .widgetURL(Self.url(for: entry.data.course))
    }
    .configurationDisplayName("Continue learning")
    .description("Jump back into your current course.")
    .supportedFamilies([.systemMedium])
  }

  static func url(for course: WidgetCourse?) -> URL? {
    guard let id = course?.id, !id.isEmpty,
          let escaped = id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed)
    else { return URL(string: "learnrithm://dashboard") }
    return URL(string: "learnrithm://course/detail/\(escaped)")
  }
}

struct ContinueLearningView: View {
  let entry: LearnrithmEntry

  var body: some View {
    let course = entry.data.course
    HStack(spacing: 14) {
      ZStack {
        RoundedRectangle(cornerRadius: 14, style: .continuous)
          .fill(learnrithmIndigo.opacity(0.12))
        Image(systemName: "book.fill")
          .font(.system(size: 26))
          .foregroundColor(learnrithmIndigo)
      }
      .frame(width: 64, height: 64)

      VStack(alignment: .leading, spacing: 4) {
        Text("CONTINUE LEARNING")
          .font(.caption2.weight(.semibold))
          .foregroundColor(learnrithmIndigo)
        if let course = course {
          Text(course.title)
            .font(.headline)
            .lineLimit(2)
          Text(nextLine(course))
            .font(.subheadline)
            .foregroundColor(.secondary)
          if let p = course.progress {
            ProgressView(value: Double(min(max(p, 0), 100)), total: 100)
              .tint(learnrithmIndigo)
          }
        } else {
          Text((entry.data.signedIn ?? false) ? "Create your first course" : "Sign in to Learnrithm")
            .font(.headline)
          Text("Your next lesson will show up here.")
            .font(.subheadline)
            .foregroundColor(.secondary)
        }
      }
      Spacer(minLength: 0)
    }
    .learnrithmWidgetBackground(Color("$widgetBackground"))
  }

  private func nextLine(_ course: WidgetCourse) -> String {
    if let p = course.progress, p >= 100 { return "Completed — review anytime" }
    if let n = course.nextLesson {
      if let t = course.totalLessons, t > 0 { return "Lesson \(n) of \(t) is next" }
      return "Lesson \(n) is next"
    }
    return "Tap to continue"
  }
}
