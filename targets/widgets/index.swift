import SwiftUI
import WidgetKit

@main
struct LearnrithmWidgetBundle: WidgetBundle {
  var body: some Widget {
    StreakWidget()
    ContinueLearningWidget()
    ProgressLiveActivity()
    AssignmentDueLiveActivity()
  }
}
