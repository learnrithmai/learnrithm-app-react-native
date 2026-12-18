package expo.modules.learnrithmliveactivity

import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS bridge for the "Olivia live" foreground service (src/lib/olivia/native.ts). */
class LearnrithmOliviaModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("LearnrithmOlivia")

    Events("onOliviaControl", "onOliviaInterruption")

    OnCreate {
      OliviaBus.onControl = { action -> sendEvent("onOliviaControl", mapOf("action" to action)) }
      OliviaBus.onInterruption = { type ->
        sendEvent("onOliviaInterruption", mapOf("type" to type, "shouldResume" to (type == "ended")))
      }
    }

    OnDestroy {
      OliviaBus.onControl = null
      OliviaBus.onInterruption = null
      appContext.reactContext?.let { OliviaSessionService.stop(it) }
    }

    /** Call while the app is visible (Android 14+ rule for microphone services). */
    Function("start") { topic: String, startedAtMs: Double, state: String, minutesLeft: Int ->
      val intent = Intent(context, OliviaSessionService::class.java).apply {
        action = OliviaSessionService.ACTION_START
        putExtra(OliviaSessionService.EXTRA_TOPIC, topic)
        putExtra(OliviaSessionService.EXTRA_STARTED, startedAtMs.toLong())
        putExtra(OliviaSessionService.EXTRA_STATE, state)
        putExtra(OliviaSessionService.EXTRA_MINUTES, minutesLeft)
      }
      try {
        ContextCompat.startForegroundService(context, intent)
        true
      } catch (_: Exception) {
        false
      }
    }

    /** True when the service is up AND its notification (the controls) can be seen. */
    Function("isRunning") { OliviaSessionService.running && OliviaSessionService.canPost(context) }

    Function("update") { topic: String, startedAtMs: Double, state: String, minutesLeft: Int ->
      OliviaSessionService.update(context, topic, startedAtMs.toLong(), state, minutesLeft)
    }

    Function("stop") { OliviaSessionService.stop(context) }
  }
}
