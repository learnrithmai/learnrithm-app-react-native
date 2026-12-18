package expo.modules.learnrithmstudylock

import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LearnrithmStudyLockModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("LearnrithmStudyLock")

    Function("isSupported") { true }

    Function("canPostNotifications") { StudySession.canPost(context) }

    Function("hasDndAccess") { StudySession.hasDndAccess(context) }

    /** Opens the system "Do Not Disturb access" list so the student can allow the app. */
    Function("openDndSettings") {
      try {
        context.startActivity(
          Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
        true
      } catch (_: Exception) {
        false
      }
    }

    Function("start") { sessionId: String, minutes: Double, course: String?, useDnd: Boolean ->
      StudySession.start(context, sessionId, (minutes * 60_000).toLong(), course ?: "", useDnd, "app")
    }

    Function("end") { completed: Boolean ->
      StudySession.end(context, completed)
    }

    Function("getActive") { StudySession.active(context) }

    /** Android 13+: system dialog offering to add the tile. Resolves true if it was shown. */
    AsyncFunction("requestAddTile") { promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
        promise.resolve(false)
        return@AsyncFunction
      }
      try {
        val sbm = context.getSystemService(StatusBarManager::class.java)
        if (sbm == null) {
          promise.resolve(false)
          return@AsyncFunction
        }
        sbm.requestAddTileService(
          ComponentName(context, StudyLockTileService::class.java),
          context.getString(R.string.study_lock_tile_label),
          Icon.createWithResource(context, R.drawable.ic_study_lock_tile),
          context.mainExecutor
        ) { }
        promise.resolve(true)
      } catch (_: Exception) {
        promise.resolve(false)
      }
    }

    // Native lifecycle, so the reminder is armed even if JS is already paused.
    OnActivityEntersBackground {
      appContext.reactContext?.let { StudySession.onLeftApp(it) }
    }

    OnActivityEntersForeground {
      appContext.reactContext?.let { StudySession.onReturned(it) }
    }
  }
}
