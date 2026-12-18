// KEEP IN SYNC: this file is duplicated byte-for-byte in
//   modules/learnrithm-study-lock/ios/StudyLockShared.swift   (app module)
//   targets/study-lock-monitor/StudyLockShared.swift          (DeviceActivityMonitor extension)
//   targets/study-lock-shield/StudyLockShared.swift           (ShieldConfiguration extension)
// The app and both extensions talk only through the App Group defaults and
// the named ManagedSettingsStore below, so the keys must be identical. A jest
// test (src/lib/studyLock/__tests__/nativeSources.test.ts) fails if they drift.

import FamilyControls
import Foundation
import ManagedSettings

enum StudyLockShared {
  /// Must match ios.entitlements in app.json and APP_GROUP in src/lib/widgets/constants.ts.
  static let appGroup = "group.com.learnrithm.learnrithmai.widgets"
  static let selectionKey = "studyLock.selection"
  static let sessionIdKey = "studyLock.sessionId"
  static let startedAtKey = "studyLock.startedAt"
  static let endsAtKey = "studyLock.endsAt"
  static let courseKey = "studyLock.course"
  static let activityName = "learnrithmStudyLock"
  static let storeName = "learnrithmStudyLock"

  static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

  static var store: ManagedSettingsStore {
    ManagedSettingsStore(named: ManagedSettingsStore.Name(storeName))
  }

  static func loadSelection() -> FamilyActivitySelection? {
    guard let data = defaults?.data(forKey: selectionKey) else { return nil }
    return try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)
  }

  static func saveSelection(_ selection: FamilyActivitySelection) {
    guard let data = try? PropertyListEncoder().encode(selection) else { return }
    defaults?.set(data, forKey: selectionKey)
  }

  static func isEmpty(_ selection: FamilyActivitySelection) -> Bool {
    selection.applicationTokens.isEmpty && selection.categoryTokens.isEmpty && selection.webDomainTokens.isEmpty
  }

  /// End of the stored session, whether or not it has passed. nil = no session.
  static func sessionEndsAt() -> Date? {
    guard let d = defaults, d.string(forKey: sessionIdKey) != nil else { return nil }
    let endsAt = d.double(forKey: endsAtKey)
    return endsAt > 0 ? Date(timeIntervalSince1970: endsAt) : nil
  }

  static func isSessionRunning(now: Date = Date()) -> Bool {
    guard let end = sessionEndsAt() else { return false }
    return end > now
  }

  static func applyShield(_ selection: FamilyActivitySelection) {
    let s = store
    s.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
    s.shield.applicationCategories = selection.categoryTokens.isEmpty ? nil : .specific(selection.categoryTokens)
    s.shield.webDomains = selection.webDomainTokens.isEmpty ? nil : selection.webDomainTokens
    s.shield.webDomainCategories = selection.categoryTokens.isEmpty ? nil : .specific(selection.categoryTokens)
  }

  static func clearShield() {
    store.clearAllSettings()
  }

  static func clearSession() {
    guard let d = defaults else { return }
    [sessionIdKey, startedAtKey, endsAtKey, courseKey].forEach { d.removeObject(forKey: $0) }
  }

  /// The line under the shield title, e.g.
  /// "You're in a study session · 12 min left — back to Biology".
  static func shieldLine(now: Date = Date()) -> String {
    let course = (defaults?.string(forKey: courseKey) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let target = course.isEmpty ? "your lesson" : course
    guard let end = sessionEndsAt(), end > now else {
      return "Your study session is over. Open Learnrithm to unlock your apps."
    }
    let minutes = max(1, Int(ceil(end.timeIntervalSince(now) / 60)))
    return "You're in a study session · \(minutes) min left — back to \(target)"
  }
}
