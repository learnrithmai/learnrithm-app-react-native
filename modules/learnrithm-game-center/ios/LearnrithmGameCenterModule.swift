import ExpoModulesCore

#if LEARNRITHM_GAME_CENTER
import GameKit
import UIKit

/// Dismisses the Game Center dashboard when the player taps Done.
private final class GameCenterDashboardDelegate: NSObject, GKGameCenterControllerDelegate {
  func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
    gameCenterViewController.dismiss(animated: true)
  }
}

public class LearnrithmGameCenterModule: Module {
  private var handlerInstalled = false
  /// Sign-in screen GameKit handed us that we chose not to show yet.
  private var pendingLoginController: UIViewController?
  private var authWaiters: [(Bool) -> Void] = []
  private let dashboardDelegate = GameCenterDashboardDelegate()

  public func definition() -> ModuleDefinition {
    Name("LearnrithmGameCenter")

    Function("isSupported") { () -> Bool in
      return true
    }

    Function("isAuthenticated") { () -> Bool in
      return GKLocalPlayer.local.isAuthenticated
    }

    /// interactive == false never shows UI: it succeeds only when the player
    /// is already signed in to Game Center on this device.
    AsyncFunction("authenticate") { (interactive: Bool, promise: Promise) in
      self.authenticate(interactive: interactive) { ok in
        promise.resolve(ok)
      }
    }.runOnQueue(.main)

    AsyncFunction("reportAchievement") { (identifier: String, percent: Double, showBanner: Bool, promise: Promise) in
      guard GKLocalPlayer.local.isAuthenticated else {
        promise.resolve(false)
        return
      }
      let achievement = GKAchievement(identifier: identifier)
      achievement.percentComplete = min(max(percent, 0), 100)
      achievement.showsCompletionBanner = showBanner
      GKAchievement.report([achievement]) { error in
        promise.resolve(error == nil)
      }
    }

    AsyncFunction("submitScore") { (leaderboardId: String, score: Double, promise: Promise) in
      guard GKLocalPlayer.local.isAuthenticated else {
        promise.resolve(false)
        return
      }
      GKLeaderboard.submitScore(
        Int(score),
        context: 0,
        player: GKLocalPlayer.local,
        leaderboardIDs: [leaderboardId]
      ) { error in
        promise.resolve(error == nil)
      }
    }

    /// mode: "achievements" | "leaderboards" | "dashboard"
    AsyncFunction("showDashboard") { (mode: String, leaderboardId: String?, promise: Promise) in
      guard GKLocalPlayer.local.isAuthenticated,
            let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(false)
        return
      }
      let controller: GKGameCenterViewController
      switch mode {
      case "achievements":
        controller = GKGameCenterViewController(state: .achievements)
      case "leaderboards":
        if let leaderboardId = leaderboardId, !leaderboardId.isEmpty {
          controller = GKGameCenterViewController(
            leaderboardID: leaderboardId,
            playerScope: .global,
            timeScope: .allTime
          )
        } else {
          controller = GKGameCenterViewController(state: .leaderboards)
        }
      default:
        controller = GKGameCenterViewController(state: .dashboard)
      }
      controller.gameCenterDelegate = self.dashboardDelegate
      presenter.present(controller, animated: true) {
        promise.resolve(true)
      }
    }.runOnQueue(.main)
  }

  /// Must be called on the main queue.
  private func authenticate(interactive: Bool, completion: @escaping (Bool) -> Void) {
    let player = GKLocalPlayer.local
    if player.isAuthenticated {
      completion(true)
      return
    }

    if handlerInstalled {
      // GameKit already answered once. Show the sign-in screen it gave us if
      // the student is now asking for it; otherwise stay quiet.
      if interactive,
         let login = pendingLoginController,
         let presenter = appContext?.utilities?.currentViewController() {
        pendingLoginController = nil
        authWaiters.append(completion)
        presenter.present(login, animated: true)
      } else {
        completion(false)
      }
      return
    }

    handlerInstalled = true
    authWaiters.append(completion)
    var mayPresent = interactive

    player.authenticateHandler = { [weak self] viewController, _ in
      DispatchQueue.main.async {
        guard let self = self else { return }
        if let login = viewController {
          if mayPresent, let presenter = self.appContext?.utilities?.currentViewController() {
            // Waiters are resolved by the next callback, after sign-in.
            mayPresent = false
            presenter.present(login, animated: true)
          } else {
            self.pendingLoginController = login
            self.resolveWaiters(false)
          }
          return
        }
        self.pendingLoginController = nil
        self.resolveWaiters(GKLocalPlayer.local.isAuthenticated)
      }
    }
  }

  private func resolveWaiters(_ ok: Bool) {
    let waiters = authWaiters
    authWaiters = []
    waiters.forEach { $0(ok) }
  }
}

#else

/// Build without Game Center: the module exists so JS feature detection has
/// a definite answer, but nothing references GameKit.
public class LearnrithmGameCenterModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LearnrithmGameCenter")

    Function("isSupported") { () -> Bool in
      return false
    }

    Function("isAuthenticated") { () -> Bool in
      return false
    }

    AsyncFunction("authenticate") { (_: Bool) -> Bool in
      return false
    }

    AsyncFunction("reportAchievement") { (_: String, _: Double, _: Bool) -> Bool in
      return false
    }

    AsyncFunction("submitScore") { (_: String, _: Double) -> Bool in
      return false
    }

    AsyncFunction("showDashboard") { (_: String, _: String?) -> Bool in
      return false
    }
  }
}

#endif
