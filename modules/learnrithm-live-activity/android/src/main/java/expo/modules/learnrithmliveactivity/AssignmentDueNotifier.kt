package expo.modules.learnrithmliveactivity

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.text.format.DateFormat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Date

/**
 * Pinned "assignment due" notification for Android — the counterpart of the
 * iOS Live Activity. The countdown is a system chronometer counting down to
 * dueAt, so it ticks with no updates from the app. At due time an alarm
 * re-posts it as "Overdue · submit now"; it removes itself an hour later.
 */
object AssignmentDueNotifier {
  const val CHANNEL_ID = "assignment-due"
  private const val GRACE_MS = 60 * 60 * 1000L
  const val ACTION_OVERDUE = "expo.modules.learnrithmliveactivity.ASSIGNMENT_OVERDUE"
  const val EXTRA_ID = "assignmentId"
  const val EXTRA_TITLE = "title"
  const val EXTRA_DUE = "dueAtMs"

  fun notificationId(assignmentId: String) = ("assignment-due:$assignmentId").hashCode()

  fun canPost(context: Context): Boolean =
    NotificationManagerCompat.from(context).areNotificationsEnabled()

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java) ?: return
    if (nm.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(CHANNEL_ID, "Assignment due", NotificationManager.IMPORTANCE_LOW).apply {
      description = "A pinned countdown on the day an assignment is due"
      setShowBadge(false)
      enableVibration(false)
      setSound(null, null)
    }
    nm.createNotificationChannel(channel)
  }

  private fun openIntent(context: Context, assignmentId: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("learnrithm://assignments/${Uri.encode(assignmentId)}")).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    return PendingIntent.getActivity(
      context,
      notificationId(assignmentId),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun overdueAlarm(context: Context, assignmentId: String, title: String, dueAtMs: Long): PendingIntent {
    val intent = Intent(context, AssignmentDueReceiver::class.java).apply {
      action = ACTION_OVERDUE
      putExtra(EXTRA_ID, assignmentId)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_DUE, dueAtMs)
    }
    return PendingIntent.getBroadcast(
      context,
      notificationId(assignmentId),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  /** Posts (or refreshes) the pinned countdown. Returns false when it can't be shown. */
  fun show(context: Context, assignmentId: String, title: String, dueAtMs: Long): Boolean {
    if (!canPost(context)) return false
    val now = System.currentTimeMillis()
    if (now >= dueAtMs + GRACE_MS) {
      cancel(context, assignmentId)
      return false
    }
    ensureChannel(context)
    val overdue = now >= dueAtMs
    val time = DateFormat.getTimeFormat(context).format(Date(dueAtMs))
    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(if (overdue) "Overdue · submit now" else "Due $time")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(openIntent(context, assignmentId))
      .setTimeoutAfter(dueAtMs + GRACE_MS - now)
    if (!overdue) {
      builder.setWhen(dueAtMs)
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setChronometerCountDown(true)
    }
    try {
      NotificationManagerCompat.from(context).notify(notificationId(assignmentId), builder.build())
    } catch (e: SecurityException) {
      return false
    }
    if (!overdue) {
      val am = context.getSystemService(AlarmManager::class.java)
      // Inexact is fine: it only swaps the text to "Overdue"; needs no exact-alarm permission.
      am?.set(AlarmManager.RTC, dueAtMs, overdueAlarm(context, assignmentId, title, dueAtMs))
    }
    return true
  }

  /** Brief "Submitted ✓" (not pinned), removed after a few seconds. */
  fun markSubmitted(context: Context, assignmentId: String, title: String) {
    cancelAlarm(context, assignmentId)
    if (!canPost(context)) return
    ensureChannel(context)
    val n = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText("Submitted ✓")
      .setOngoing(false)
      .setAutoCancel(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(openIntent(context, assignmentId))
      .setTimeoutAfter(5_000)
      .build()
    try {
      NotificationManagerCompat.from(context).notify(notificationId(assignmentId), n)
    } catch (_: SecurityException) {
    }
  }

  fun cancel(context: Context, assignmentId: String) {
    cancelAlarm(context, assignmentId)
    NotificationManagerCompat.from(context).cancel(notificationId(assignmentId))
  }

  private fun cancelAlarm(context: Context, assignmentId: String) {
    val am = context.getSystemService(AlarmManager::class.java) ?: return
    am.cancel(overdueAlarm(context, assignmentId, "", 0))
  }
}
