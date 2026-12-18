package expo.modules.learnrithmliveactivity

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat

/**
 * Where notification actions and audio-focus changes meet the JS session
 * (LearnrithmOliviaModule registers the listeners while the app is alive).
 */
object OliviaBus {
  @Volatile var onControl: ((String) -> Unit)? = null
  @Volatile var onInterruption: ((String) -> Unit)? = null
}

/**
 * Keeps a live Olivia session (two-way WebRTC audio) alive while the app is
 * in the background: a foreground service of type `microphone` with an
 * ongoing "Olivia · {topic}" notification, an elapsed-time chronometer and
 * Mute / End actions — the counterpart of the iOS Live Activity.
 *
 * Android 14+ only lets a microphone service start while the app is visible,
 * so JS starts it when the session goes live (not at the moment the app is
 * backgrounded) and stops it when the session ends.
 */
class OliviaSessionService : Service() {
  companion object {
    const val CHANNEL_ID = "olivia-live"
    const val NOTIFICATION_ID = 0x0711A
    const val ACTION_START = "expo.modules.learnrithmliveactivity.OLIVIA_START"
    const val ACTION_STOP = "expo.modules.learnrithmliveactivity.OLIVIA_STOP"
    const val ACTION_TOGGLE_MUTE = "expo.modules.learnrithmliveactivity.OLIVIA_TOGGLE_MUTE"
    const val ACTION_END = "expo.modules.learnrithmliveactivity.OLIVIA_END"
    const val EXTRA_TOPIC = "topic"
    const val EXTRA_STARTED = "startedAtMs"
    const val EXTRA_STATE = "state"
    const val EXTRA_MINUTES = "minutesLeft"
    /** App brand blue (Colors.primary). */
    private const val BRAND_BLUE = 0xFF0269E0.toInt()

    @Volatile var running = false

    fun canPost(context: Context): Boolean =
      NotificationManagerCompat.from(context).areNotificationsEnabled()

    private fun ensureChannel(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
      val nm = context.getSystemService(NotificationManager::class.java) ?: return
      if (nm.getNotificationChannel(CHANNEL_ID) != null) return
      val channel = NotificationChannel(CHANNEL_ID, "Live lesson with Olivia", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Shown while a live lesson with Olivia is running"
        setShowBadge(false)
        enableVibration(false)
        setSound(null, null)
      }
      nm.createNotificationChannel(channel)
    }

    private fun stateLine(state: String, minutesLeft: Int): String {
      val status = when (state) {
        "speaking" -> "Olivia is speaking…"
        "muted" -> "Muted"
        "paused" -> "Paused"
        else -> "Listening…"
      }
      val left = if (minutesLeft <= 0) "under a minute left" else "$minutesLeft min left"
      return "$status · $left"
    }

    private fun actionIntent(context: Context, action: String, requestCode: Int): PendingIntent {
      val intent = Intent(context, OliviaActionReceiver::class.java).setAction(action)
      return PendingIntent.getBroadcast(
        context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    fun buildNotification(context: Context, topic: String, startedAtMs: Long, state: String, minutesLeft: Int): Notification {
      ensureChannel(context)
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("learnrithm://course/tutor?resume=1")).apply {
        setPackage(context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      val contentIntent = PendingIntent.getActivity(
        context, NOTIFICATION_ID, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      val muted = state == "muted"
      val builder = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(context.applicationInfo.icon)
        .setColor(BRAND_BLUE)
        .setContentTitle(if (topic.isBlank()) "Olivia" else "Olivia · $topic")
        .setContentText(stateLine(state, minutesLeft))
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setSilent(true)
        .setCategory(NotificationCompat.CATEGORY_CALL)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        .setContentIntent(contentIntent)
        .addAction(0, if (muted) "Unmute" else "Mute", actionIntent(context, ACTION_TOGGLE_MUTE, 1))
        .addAction(0, "End", actionIntent(context, ACTION_END, 2))
      if (state != "paused") {
        builder.setWhen(startedAtMs).setShowWhen(true).setUsesChronometer(true)
      }
      return builder.build()
    }

    /** Refreshes the ongoing notification; no-op unless the service runs. */
    fun update(context: Context, topic: String, startedAtMs: Long, state: String, minutesLeft: Int) {
      if (!running) return
      try {
        NotificationManagerCompat.from(context)
          .notify(NOTIFICATION_ID, buildNotification(context, topic, startedAtMs, state, minutesLeft))
      } catch (_: SecurityException) {
      }
    }

    fun stop(context: Context) {
      if (!running) return
      try {
        context.startService(Intent(context, OliviaSessionService::class.java).setAction(ACTION_STOP))
      } catch (_: Exception) {
        context.stopService(Intent(context, OliviaSessionService::class.java))
      }
    }
  }

  private var focusRequest: AudioFocusRequest? = null
  private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
    when (change) {
      AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT ->
        OliviaBus.onInterruption?.invoke("began")
      AudioManager.AUDIOFOCUS_GAIN -> OliviaBus.onInterruption?.invoke("ended")
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent == null || intent.action == ACTION_STOP) {
      shutDown()
      return START_NOT_STICKY
    }
    val notification = buildNotification(
      this,
      intent.getStringExtra(EXTRA_TOPIC) ?: "",
      intent.getLongExtra(EXTRA_STARTED, System.currentTimeMillis()),
      intent.getStringExtra(EXTRA_STATE) ?: "listening",
      intent.getIntExtra(EXTRA_MINUTES, 0)
    )
    try {
      val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else 0
      ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
      running = true
      requestFocus()
    } catch (_: Exception) {
      // Not allowed right now (app not visible, mic permission missing): JS
      // sees running == false and keeps today's end-on-background behaviour.
      shutDown()
    }
    return START_NOT_STICKY
  }

  /** Swiped away from recents: nothing is left to drive the session. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    OliviaBus.onControl?.invoke("end")
    shutDown()
  }

  override fun onDestroy() {
    running = false
    abandonFocus()
    super.onDestroy()
  }

  private fun shutDown() {
    running = false
    abandonFocus()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  private fun requestFocus() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || focusRequest != null) return
    val am = getSystemService(AudioManager::class.java) ?: return
    val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build()
      )
      .setOnAudioFocusChangeListener(focusListener)
      .build()
    am.requestAudioFocus(request)
    focusRequest = request
  }

  private fun abandonFocus() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val request = focusRequest ?: return
    getSystemService(AudioManager::class.java)?.abandonAudioFocusRequest(request)
    focusRequest = null
  }
}

/** Mute / End taps on the ongoing notification. */
class OliviaActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = when (intent.action) {
      OliviaSessionService.ACTION_TOGGLE_MUTE -> "toggleMute"
      OliviaSessionService.ACTION_END -> "end"
      else -> return
    }
    val listener = OliviaBus.onControl
    if (listener != null) {
      listener(action)
    } else if (action == "end") {
      // JS is gone: stopping the service takes background mic access away.
      OliviaSessionService.stop(context)
    }
  }
}
