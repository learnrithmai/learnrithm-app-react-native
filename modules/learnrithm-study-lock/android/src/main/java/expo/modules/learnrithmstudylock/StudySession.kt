package expo.modules.learnrithmstudylock

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.text.format.DateFormat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Date

/**
 * Android study session. Nothing here blocks other apps (no accessibility
 * service, no overlay, no usage-stats access): it is a focus timer with
 *  - a pinned notification whose system chronometer counts down to the end
 *    (same approach as the assignment-due countdown),
 *  - optional Do Not Disturb, only if the student granted notification-policy
 *    access, restored to exactly what it was when the session ends,
 *  - a heads-up "Back to studying?" reminder shortly after they leave the app.
 *
 * State lives in SharedPreferences so the Quick Settings tile, the alarm
 * receiver and the React side all see the same session. A finished session is
 * kept (ended = true) until JS acknowledges it with end(), so a session that
 * ran out while the app was closed can still be credited.
 */
object StudySession {
  private const val PREFS = "learnrithm_study_lock"
  private const val K_ID = "sessionId"
  private const val K_START = "startedAtMs"
  private const val K_END = "endsAtMs"
  private const val K_TITLE = "title"
  private const val K_SOURCE = "source"
  private const val K_DND_PREV = "dndPrevFilter"

  const val CHANNEL_SESSION = "study-session"
  const val CHANNEL_REMINDER = "study-reminder"
  const val ACTION_END = "expo.modules.learnrithmstudylock.SESSION_END"
  const val ACTION_REMIND = "expo.modules.learnrithmstudylock.SESSION_REMIND"
  const val DEEP_LINK = "learnrithm://study-lock"

  private const val NOTIFICATION_SESSION = 0x57D1
  private const val NOTIFICATION_REMINDER = 0x57D2
  private const val REQUEST_END = 0x57D3
  private const val REQUEST_REMIND = 0x57D4
  private const val REQUEST_OPEN = 0x57D5

  /** How long after leaving the app the reminder appears. */
  private const val REMIND_AFTER_MS = 20_000L
  private const val NO_FILTER = -1

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun notificationManager(context: Context) =
    context.getSystemService(NotificationManager::class.java)

  fun canPost(context: Context): Boolean =
    NotificationManagerCompat.from(context).areNotificationsEnabled()

  fun hasDndAccess(context: Context): Boolean =
    notificationManager(context)?.isNotificationPolicyAccessGranted == true

  /** The stored session, or null. "expired" = its time is up but JS has not acknowledged it. */
  fun active(context: Context): Map<String, Any>? {
    val p = prefs(context)
    val id = p.getString(K_ID, null) ?: return null
    val endsAt = p.getLong(K_END, 0L)
    if (endsAt <= 0L) return null
    return mapOf(
      "sessionId" to id,
      "startedAt" to p.getLong(K_START, 0L) / 1000.0,
      "endsAt" to endsAt / 1000.0,
      "course" to (p.getString(K_TITLE, "") ?: ""),
      "source" to (p.getString(K_SOURCE, "app") ?: "app"),
      "expired" to (System.currentTimeMillis() >= endsAt),
      "dnd" to (p.getInt(K_DND_PREV, NO_FILTER) != NO_FILTER)
    )
  }

  private fun isRunning(context: Context): Boolean {
    val p = prefs(context)
    return p.getString(K_ID, null) != null && System.currentTimeMillis() < p.getLong(K_END, 0L)
  }

  fun start(
    context: Context,
    sessionId: String,
    durationMs: Long,
    title: String,
    useDnd: Boolean,
    source: String
  ): Map<String, Any> {
    // Replace any previous session cleanly (restores DND, clears alarms).
    end(context, completed = false)
    val now = System.currentTimeMillis()
    val endsAt = now + durationMs.coerceAtLeast(60_000L)
    prefs(context).edit()
      .putString(K_ID, sessionId)
      .putLong(K_START, now)
      .putLong(K_END, endsAt)
      .putString(K_TITLE, title)
      .putString(K_SOURCE, source)
      .putInt(K_DND_PREV, NO_FILTER)
      .apply()

    val dnd = useDnd && enableDnd(context)
    val pinned = showPinned(context, title, endsAt)
    val am = context.getSystemService(AlarmManager::class.java)
    // Inexact is fine (needs no exact-alarm permission): the chronometer shows
    // the real time; this only swaps the notification and restores DND.
    am?.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, receiverIntent(context, ACTION_END, REQUEST_END))
    return mapOf(
      "ok" to true,
      "endsAt" to endsAt / 1000.0,
      "pinned" to pinned,
      "dnd" to dnd
    )
  }

  /**
   * Time ran out (alarm): restore DND, swap the pinned countdown for a
   * "Session complete" notification. The session stays stored for JS.
   */
  fun onTimeUp(context: Context) {
    val p = prefs(context)
    if (p.getString(K_ID, null) == null) return
    if (System.currentTimeMillis() < p.getLong(K_END, 0L)) {
      // Inexact alarm fired early, or the session was restarted: re-arm.
      context.getSystemService(AlarmManager::class.java)?.setAndAllowWhileIdle(
        AlarmManager.RTC_WAKEUP,
        p.getLong(K_END, 0L),
        receiverIntent(context, ACTION_END, REQUEST_END)
      )
      return
    }
    restoreDnd(context)
    cancelReminder(context)
    if (!canPost(context)) return
    ensureChannels(context)
    val n = NotificationCompat.Builder(context, CHANNEL_REMINDER)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle("Study session complete")
      .setContentText("Nice focus. Tap to collect your XP.")
      .setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setContentIntent(openIntent(context))
      .build()
    try {
      NotificationManagerCompat.from(context).notify(NOTIFICATION_SESSION, n)
    } catch (_: SecurityException) {
    }
  }

  /** JS finished with the session (credited it, or the student gave up). */
  fun end(context: Context, completed: Boolean) {
    restoreDnd(context)
    cancelReminder(context)
    context.getSystemService(AlarmManager::class.java)?.cancel(receiverIntent(context, ACTION_END, REQUEST_END))
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_SESSION)
    prefs(context).edit().clear().apply()
  }

  /** The app went to the background mid-session: remind them shortly. */
  fun onLeftApp(context: Context) {
    if (!isRunning(context)) return
    val am = context.getSystemService(AlarmManager::class.java) ?: return
    am.set(
      AlarmManager.ELAPSED_REALTIME_WAKEUP,
      SystemClock.elapsedRealtime() + REMIND_AFTER_MS,
      receiverIntent(context, ACTION_REMIND, REQUEST_REMIND)
    )
  }

  fun onReturned(context: Context) = cancelReminder(context)

  /** Heads-up reminder. Not a full-screen intent and not an overlay: no special permission. */
  fun showReminder(context: Context) {
    if (!isRunning(context) || !canPost(context)) return
    ensureChannels(context)
    val p = prefs(context)
    val title = p.getString(K_TITLE, "") ?: ""
    val minutes = ((p.getLong(K_END, 0L) - System.currentTimeMillis() + 59_999L) / 60_000L).coerceAtLeast(1L)
    val target = if (title.isBlank()) "your lesson" else title
    val n = NotificationCompat.Builder(context, CHANNEL_REMINDER)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle("Back to studying?")
      .setContentText("$minutes min left in your study session — back to $target")
      .setStyle(
        NotificationCompat.BigTextStyle()
          .bigText("$minutes min left in your study session — back to $target")
      )
      .setAutoCancel(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setContentIntent(openIntent(context))
      .setTimeoutAfter((p.getLong(K_END, 0L) - System.currentTimeMillis()).coerceAtLeast(1_000L))
      .build()
    try {
      NotificationManagerCompat.from(context).notify(NOTIFICATION_REMINDER, n)
    } catch (_: SecurityException) {
    }
  }

  private fun cancelReminder(context: Context) {
    context.getSystemService(AlarmManager::class.java)?.cancel(receiverIntent(context, ACTION_REMIND, REQUEST_REMIND))
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_REMINDER)
  }

  // --- Do Not Disturb -------------------------------------------------------

  private fun enableDnd(context: Context): Boolean {
    val nm = notificationManager(context) ?: return false
    if (!nm.isNotificationPolicyAccessGranted) return false
    return try {
      val previous = nm.currentInterruptionFilter
      // Already in some DND mode: leave the student's own setting alone.
      if (previous != NotificationManager.INTERRUPTION_FILTER_ALL) return false
      prefs(context).edit().putInt(K_DND_PREV, previous).apply()
      nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
      true
    } catch (_: SecurityException) {
      false
    }
  }

  private fun restoreDnd(context: Context) {
    val p = prefs(context)
    val previous = p.getInt(K_DND_PREV, NO_FILTER)
    if (previous == NO_FILTER) return
    p.edit().putInt(K_DND_PREV, NO_FILTER).apply()
    val nm = notificationManager(context) ?: return
    try {
      if (nm.isNotificationPolicyAccessGranted) nm.setInterruptionFilter(previous)
    } catch (_: SecurityException) {
    }
  }

  // --- Notifications --------------------------------------------------------

  private fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = notificationManager(context) ?: return
    if (nm.getNotificationChannel(CHANNEL_SESSION) == null) {
      nm.createNotificationChannel(
        NotificationChannel(CHANNEL_SESSION, "Study session", NotificationManager.IMPORTANCE_LOW).apply {
          description = "A pinned countdown while a study session is running"
          setShowBadge(false)
          enableVibration(false)
          setSound(null, null)
        }
      )
    }
    if (nm.getNotificationChannel(CHANNEL_REMINDER) == null) {
      nm.createNotificationChannel(
        NotificationChannel(CHANNEL_REMINDER, "Study session reminders", NotificationManager.IMPORTANCE_HIGH).apply {
          description = "A nudge back to your study session, and when it finishes"
          setShowBadge(false)
        }
      )
    }
  }

  private fun showPinned(context: Context, title: String, endsAtMs: Long): Boolean {
    if (!canPost(context)) return false
    ensureChannels(context)
    val time = DateFormat.getTimeFormat(context).format(Date(endsAtMs))
    val n = NotificationCompat.Builder(context, CHANNEL_SESSION)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(if (title.isBlank()) "Study session" else "Studying $title")
      .setContentText("Stay with it until $time")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(openIntent(context))
      .setWhen(endsAtMs)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setTimeoutAfter((endsAtMs - System.currentTimeMillis()).coerceAtLeast(1_000L) + 60_000L)
      .build()
    return try {
      NotificationManagerCompat.from(context).notify(NOTIFICATION_SESSION, n)
      true
    } catch (_: SecurityException) {
      false
    }
  }

  fun launchIntent(context: Context): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse(DEEP_LINK)).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }

  fun openIntent(context: Context): PendingIntent =
    PendingIntent.getActivity(
      context,
      REQUEST_OPEN,
      launchIntent(context),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

  private fun receiverIntent(context: Context, action: String, requestCode: Int): PendingIntent =
    PendingIntent.getBroadcast(
      context,
      requestCode,
      Intent(context, StudySessionReceiver::class.java).setAction(action),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
}
