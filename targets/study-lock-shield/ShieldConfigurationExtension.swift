import ManagedSettings
import ManagedSettingsUI
import UIKit

/// Class name must match NSExtensionPrincipalClass (set by @bacons/apple-targets).
/// Without a ShieldAction extension the button simply closes the blocked app.
class ShieldConfigurationExtension: ShieldConfigurationDataSource {
  private let brandBlue = UIColor(red: 2 / 255, green: 105 / 255, blue: 224 / 255, alpha: 1)
  private let cream = UIColor(red: 250 / 255, green: 249 / 255, blue: 246 / 255, alpha: 1)
  private let ink = UIColor(red: 10 / 255, green: 9 / 255, blue: 16 / 255, alpha: 1)
  private let body = UIColor(red: 108 / 255, green: 107 / 255, blue: 112 / 255, alpha: 1)

  private func studyShield() -> ShieldConfiguration {
    ShieldConfiguration(
      backgroundBlurStyle: .systemMaterialLight,
      backgroundColor: cream,
      icon: UIImage(named: "StudyLockIcon") ?? UIImage(systemName: "lock.fill"),
      title: ShieldConfiguration.Label(text: "Learnrithm Study lock", color: ink),
      subtitle: ShieldConfiguration.Label(text: StudyLockShared.shieldLine(), color: body),
      primaryButtonLabel: ShieldConfiguration.Label(text: "Back to studying", color: .white),
      primaryButtonBackgroundColor: brandBlue
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration {
    studyShield()
  }

  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
    studyShield()
  }

  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
    studyShield()
  }

  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
    studyShield()
  }
}
