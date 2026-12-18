import ActivityKit
import ExpoModulesCore
import Foundation

/// Content state as it arrives from JS.
struct ProgressStateRecord: Record {
  @Field var progress: Double = 0
  @Field var statusText: String = ""
  @Field var phase: String = "building"
  @Field var deepLink: String = "learnrithm://dashboard"
  @Field var completed: Int?
  @Field var total: Int?

  func toContentState() -> LearnrithmProgressAttributes.ContentState {
    LearnrithmProgressAttributes.ContentState(
      progress: min(max(progress, 0), 1),
      statusText: statusText,
      phase: phase,
      deepLink: deepLink,
      completed: completed,
      total: total
    )
  }
}

public class LearnrithmLiveActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LearnrithmLiveActivity")

    Events("onPushToken", "onActivityEnded")

    Function("areActivitiesEnabled") { () -> Bool in
      if #available(iOS 16.2, *) {
        return ActivityAuthorizationInfo().areActivitiesEnabled
      }
      return false
    }

    /// Running activities, so JS can re-attach after the app was killed.
    Function("listActivities") { () -> [[String: String]] in
      guard #available(iOS 16.2, *) else { return [] }
      return Activity<LearnrithmProgressAttributes>.activities.map {
        ["id": $0.id, "kind": $0.attributes.kind, "refId": $0.attributes.refId]
      }
    }

    /// Returns the activity id, or nil when Live Activities are unavailable
    /// or the user turned them off.
    Function("start") { (kind: String, refId: String, title: String, state: ProgressStateRecord) -> String? in
      guard #available(iOS 16.2, *) else { return nil }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }

      // Re-use an activity already tracking this job (e.g. screen re-mounted).
      if let existing = Activity<LearnrithmProgressAttributes>.activities.first(where: {
        $0.attributes.kind == kind && $0.attributes.refId == refId
      }) {
        self.observe(existing)
        return existing.id
      }

      let attributes = LearnrithmProgressAttributes(kind: kind, refId: refId, title: title)
      let content = ActivityContent(state: state.toContentState(), staleDate: nil)
      var activity: Activity<LearnrithmProgressAttributes>?
      do {
        // Push-token activity so the backend can update it while the app is closed.
        activity = try Activity.request(attributes: attributes, content: content, pushType: .token)
      } catch {
        // Builds without the push entitlement can't request a token; fall back
        // to a local-only activity rather than showing nothing.
        activity = try? Activity.request(attributes: attributes, content: content, pushType: nil)
      }
      guard let started = activity else { return nil }
      self.observe(started)
      return started.id
    }

    AsyncFunction("update") { (activityId: String, state: ProgressStateRecord) async -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      guard let activity = Activity<LearnrithmProgressAttributes>.activities.first(where: { $0.id == activityId }) else {
        return false
      }
      await activity.update(ActivityContent(state: state.toContentState(), staleDate: nil))
      return true
    }

    /// dismissAfterSeconds <= 0 removes it immediately; otherwise the final
    /// state stays on the Lock Screen for that long (iOS caps it at 4 hours).
    AsyncFunction("end") { (activityId: String, state: ProgressStateRecord, dismissAfterSeconds: Double) async -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      guard let activity = Activity<LearnrithmProgressAttributes>.activities.first(where: { $0.id == activityId }) else {
        return false
      }
      let policy: ActivityUIDismissalPolicy = dismissAfterSeconds <= 0
        ? .immediate
        : .after(Date().addingTimeInterval(dismissAfterSeconds))
      await activity.end(ActivityContent(state: state.toContentState(), staleDate: nil), dismissalPolicy: policy)
      return true
    }

    /// "Assignment due" countdown. Returns the activity id (re-using one that
    /// already tracks this assignment), or nil when unavailable.
    /// staleDate = due time, so the system re-renders it as "Overdue" then.
    Function("startAssignment") { (assignmentId: String, title: String, dueAt: Double) -> String? in
      guard #available(iOS 16.2, *) else { return nil }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
      if let existing = Activity<LearnrithmAssignmentAttributes>.activities.first(where: {
        $0.attributes.assignmentId == assignmentId
      }) {
        self.observeAssignment(existing)
        return existing.id
      }
      let attributes = LearnrithmAssignmentAttributes(kind: "assignment", assignmentId: assignmentId)
      let state = LearnrithmAssignmentAttributes.ContentState(title: title, dueAt: dueAt, submitted: false)
      let content = ActivityContent(state: state, staleDate: Date(timeIntervalSince1970: dueAt))
      var activity: Activity<LearnrithmAssignmentAttributes>?
      do {
        activity = try Activity.request(attributes: attributes, content: content, pushType: .token)
      } catch {
        activity = try? Activity.request(attributes: attributes, content: content, pushType: nil)
      }
      guard let started = activity else { return nil }
      self.observeAssignment(started)
      return started.id
    }

    /// submitted: show the "Submitted" state for a minute, then remove.
    /// Otherwise (expired) remove immediately.
    AsyncFunction("endAssignment") { (assignmentId: String, submitted: Bool) async -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      var ended = false
      for activity in Activity<LearnrithmAssignmentAttributes>.activities
      where activity.attributes.kind != "study" && activity.attributes.assignmentId == assignmentId {
        var state = activity.content.state
        state.submitted = submitted
        let policy: ActivityUIDismissalPolicy = submitted ? .after(Date().addingTimeInterval(60)) : .immediate
        await activity.end(ActivityContent(state: state, staleDate: nil), dismissalPolicy: policy)
        ended = true
      }
      return ended
    }

    /// Study lock countdown. Re-uses the assignment countdown activity with
    /// kind "study" (the widget switches its wording and deep link on kind).
    /// Local only: no push token, the timer ticks by itself. endsAt = epoch seconds.
    Function("startStudySession") { (sessionId: String, title: String, endsAt: Double) -> String? in
      guard #available(iOS 16.2, *) else { return nil }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
      if let existing = Activity<LearnrithmAssignmentAttributes>.activities.first(where: {
        $0.attributes.kind == "study" && $0.attributes.assignmentId == sessionId
      }) {
        return existing.id
      }
      let attributes = LearnrithmAssignmentAttributes(kind: "study", assignmentId: sessionId)
      let state = LearnrithmAssignmentAttributes.ContentState(title: title, dueAt: endsAt, submitted: false)
      let content = ActivityContent(state: state, staleDate: Date(timeIntervalSince1970: endsAt))
      let activity = try? Activity<LearnrithmAssignmentAttributes>.request(attributes: attributes, content: content, pushType: nil)
      return activity?.id
    }

    /// completed: show "Session complete" for a minute; otherwise remove now.
    AsyncFunction("endStudySession") { (completed: Bool) async -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      var ended = false
      for activity in Activity<LearnrithmAssignmentAttributes>.activities where activity.attributes.kind == "study" {
        var state = activity.content.state
        state.submitted = completed
        let policy: ActivityUIDismissalPolicy = completed ? .after(Date().addingTimeInterval(60)) : .immediate
        await activity.end(ActivityContent(state: state, staleDate: nil), dismissalPolicy: policy)
        ended = true
      }
      return ended
    }

    Function("listAssignmentActivities") { () -> [[String: Any]] in
      guard #available(iOS 16.2, *) else { return [] }
      return Activity<LearnrithmAssignmentAttributes>.activities.filter { $0.attributes.kind != "study" }.map {
        ["id": $0.id, "assignmentId": $0.attributes.assignmentId, "dueAt": $0.content.state.dueAt]
      }
    }

    /// Ends every activity, or only those of one kind (e.g. on logout).
    AsyncFunction("endAll") { (kind: String?) async -> Void in
      guard #available(iOS 16.2, *) else { return }
      for activity in Activity<LearnrithmProgressAttributes>.activities where kind == nil || activity.attributes.kind == kind {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      if kind == nil || kind == "assignment" || kind == "study" {
        for activity in Activity<LearnrithmAssignmentAttributes>.activities
        where kind == nil || (activity.attributes.kind == "study") == (kind == "study") {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
      }
    }
  }

  private var observed = Set<String>()

  @available(iOS 16.2, *)
  private func observe(_ activity: Activity<LearnrithmProgressAttributes>) {
    guard !observed.contains(activity.id) else { return }
    observed.insert(activity.id)
    let activityId = activity.id
    let kind = activity.attributes.kind
    let refId = activity.attributes.refId

    Task { [weak self] in
      for await tokenData in activity.pushTokenUpdates {
        let token = tokenData.map { String(format: "%02x", $0) }.joined()
        self?.sendEvent("onPushToken", [
          "activityId": activityId,
          "pushToken": token,
          "kind": kind,
          "refId": refId,
        ])
      }
    }

    Task { [weak self] in
      for await state in activity.activityStateUpdates {
        if state == .ended || state == .dismissed {
          self?.sendEvent("onActivityEnded", ["activityId": activityId, "kind": kind, "refId": refId])
          self?.observed.remove(activityId)
          break
        }
      }
    }
  }

  @available(iOS 16.2, *)
  private func observeAssignment(_ activity: Activity<LearnrithmAssignmentAttributes>) {
    guard !observed.contains(activity.id) else { return }
    observed.insert(activity.id)
    let activityId = activity.id
    let refId = activity.attributes.assignmentId

    Task { [weak self] in
      for await tokenData in activity.pushTokenUpdates {
        let token = tokenData.map { String(format: "%02x", $0) }.joined()
        self?.sendEvent("onPushToken", [
          "activityId": activityId,
          "pushToken": token,
          "kind": "assignment",
          "refId": refId,
        ])
      }
    }

    Task { [weak self] in
      for await state in activity.activityStateUpdates {
        if state == .ended || state == .dismissed {
          self?.sendEvent("onActivityEnded", ["activityId": activityId, "kind": "assignment", "refId": refId])
          self?.observed.remove(activityId)
          break
        }
      }
    }
  }
}
