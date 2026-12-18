import DeviceActivity
import ExpoModulesCore
import FamilyControls
import ManagedSettings
import SwiftUI
import UIKit

/// Study lock: the student picks apps to block, starts a timed session, and
/// the chosen apps are shielded until the timer ends.
///
/// - Authorization is `.individual` (the student authorizes their own device;
///   no parent/guardian account involved).
/// - The shield is applied here, in the app. It is lifted by the
///   DeviceActivityMonitor extension (targets/study-lock-monitor) when the
///   schedule's interval ends, so it comes off even if the app is not running.
/// - The picked apps are opaque tokens: they never leave the device and the
///   app cannot read which apps they are.
public class LearnrithmStudyLockModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LearnrithmStudyLock")

    Function("isSupported") { () -> Bool in true }

    /// "approved" | "denied" | "notDetermined"
    Function("authorizationStatus") { () -> String in
      LearnrithmStudyLockModule.statusString()
    }

    /// Shows the system Screen Time prompt (Face ID / passcode). Resolves with
    /// the resulting status; never rejects.
    AsyncFunction("requestAuthorization") { () async -> String in
      do {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
      } catch {
        // Cancelled, restricted, or the build lacks the Family Controls entitlement.
      }
      return LearnrithmStudyLockModule.statusString()
    }

    /// Counts only: the tokens themselves are opaque.
    Function("selectionSummary") { () -> [String: Int] in
      LearnrithmStudyLockModule.summary(StudyLockShared.loadSelection())
    }

    /// Presents FamilyActivityPicker. Resolves with the new counts, or nil if cancelled.
    AsyncFunction("pickApps") { (promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(nil)
        return
      }
      let initial = StudyLockShared.loadSelection() ?? FamilyActivitySelection()
      var host: UIViewController?
      let view = StudyLockPickerView(
        selection: initial,
        onDone: { selection in
          StudyLockShared.saveSelection(selection)
          host?.dismiss(animated: true)
          host = nil
          promise.resolve(LearnrithmStudyLockModule.summary(selection))
        },
        onCancel: {
          host?.dismiss(animated: true)
          host = nil
          promise.resolve(nil)
        }
      )
      let controller = UIHostingController(rootView: view)
      // No swipe-to-dismiss, so the promise always settles through Done/Cancel.
      controller.isModalInPresentation = true
      host = controller
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)

    /// Starts a session. Returns
    ///   ok: session stored · shielding: apps are blocked · endsAt: epoch seconds
    ///   reason: why shielding is false ("unauthorized" | "noSelection" | "schedule")
    Function("start") { (sessionId: String, minutes: Double, course: String?) -> [String: Any] in
      let now = Date()
      let end = now.addingTimeInterval(max(1, minutes) * 60)
      let center = DeviceActivityCenter()
      let name = DeviceActivityName(StudyLockShared.activityName)
      center.stopMonitoring([name])
      StudyLockShared.clearShield()

      if let d = StudyLockShared.defaults {
        d.set(sessionId, forKey: StudyLockShared.sessionIdKey)
        d.set(now.timeIntervalSince1970, forKey: StudyLockShared.startedAtKey)
        d.set(end.timeIntervalSince1970, forKey: StudyLockShared.endsAtKey)
        d.set(course ?? "", forKey: StudyLockShared.courseKey)
      }

      var result: [String: Any] = ["ok": true, "shielding": false, "endsAt": end.timeIntervalSince1970]
      guard AuthorizationCenter.shared.authorizationStatus == .approved else {
        result["reason"] = "unauthorized"
        return result
      }
      guard let selection = StudyLockShared.loadSelection(), !StudyLockShared.isEmpty(selection) else {
        result["reason"] = "noSelection"
        return result
      }

      // DeviceActivity refuses intervals shorter than 15 minutes, so a short
      // session's interval simply starts in the past; only its end matters.
      let minimum: TimeInterval = 15 * 60 + 30
      let start = min(now, end.addingTimeInterval(-minimum))
      let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
      let calendar = Calendar.current
      let schedule = DeviceActivitySchedule(
        intervalStart: calendar.dateComponents(parts, from: start),
        intervalEnd: calendar.dateComponents(parts, from: end),
        repeats: false
      )
      do {
        try center.startMonitoring(name, during: schedule)
      } catch {
        // Never shield without a schedule that is guaranteed to lift it.
        result["reason"] = "schedule"
        return result
      }
      StudyLockShared.applyShield(selection)
      result["shielding"] = true
      return result
    }

    /// Lifts the shield and forgets the session (finished, or "I give up").
    Function("end") { () -> Void in
      DeviceActivityCenter().stopMonitoring([DeviceActivityName(StudyLockShared.activityName)])
      StudyLockShared.clearShield()
      StudyLockShared.clearSession()
    }

    /// The stored session, including one that already ran out while the app
    /// was closed (so JS can credit it). nil when there is none.
    Function("getActive") { () -> [String: Any]? in
      guard let d = StudyLockShared.defaults,
            let sessionId = d.string(forKey: StudyLockShared.sessionIdKey),
            let end = StudyLockShared.sessionEndsAt() else { return nil }
      let expired = end <= Date()
      if expired {
        // Belt and braces in case the monitor extension did not run.
        StudyLockShared.clearShield()
      }
      return [
        "sessionId": sessionId,
        "startedAt": d.double(forKey: StudyLockShared.startedAtKey),
        "endsAt": end.timeIntervalSince1970,
        "course": d.string(forKey: StudyLockShared.courseKey) ?? "",
        "expired": expired,
      ]
    }
  }

  private static func statusString() -> String {
    switch AuthorizationCenter.shared.authorizationStatus {
    case .approved: return "approved"
    case .denied: return "denied"
    default: return "notDetermined"
    }
  }

  private static func summary(_ selection: FamilyActivitySelection?) -> [String: Int] {
    [
      "apps": selection?.applicationTokens.count ?? 0,
      "categories": selection?.categoryTokens.count ?? 0,
      "websites": selection?.webDomainTokens.count ?? 0,
    ]
  }
}

/// FamilyActivityPicker has no buttons of its own; wrap it with Cancel / Done.
struct StudyLockPickerView: View {
  @State var selection: FamilyActivitySelection
  let onDone: (FamilyActivitySelection) -> Void
  let onCancel: () -> Void

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("Apps to block")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel") { onCancel() }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("Done") { onDone(selection) }
          }
        }
    }
    .navigationViewStyle(.stack)
  }
}
