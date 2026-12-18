package expo.modules.learnrithmstudylock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Alarms for the running session: time is up, or "come back" after leaving the app. */
class StudySessionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      StudySession.ACTION_END -> StudySession.onTimeUp(context)
      StudySession.ACTION_REMIND -> StudySession.showReminder(context)
    }
  }
}
