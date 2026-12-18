import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// Class name must match NSExtensionPrincipalClass (set by @bacons/apple-targets).
///
/// The app applies the shield when a session starts; this extension is what
/// takes it off when the schedule ends. The session keys are left in the App
/// Group so the app can credit the finished session the next time it opens.
class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    guard activity.rawValue == StudyLockShared.activityName else { return }
    // Short sessions use an interval that began in the past, so this can fire
    // right away. Re-apply only while the session is really running.
    if StudyLockShared.isSessionRunning(), let selection = StudyLockShared.loadSelection() {
      StudyLockShared.applyShield(selection)
    }
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    guard activity.rawValue == StudyLockShared.activityName else { return }
    StudyLockShared.clearShield()
  }
}
