package expo.modules.learnrithmliveactivity

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Fires at due time: re-posts the pinned notification as "Overdue · submit now". */
class AssignmentDueReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != AssignmentDueNotifier.ACTION_OVERDUE) return
    val id = intent.getStringExtra(AssignmentDueNotifier.EXTRA_ID) ?: return
    val title = intent.getStringExtra(AssignmentDueNotifier.EXTRA_TITLE) ?: return
    val due = intent.getLongExtra(AssignmentDueNotifier.EXTRA_DUE, 0L)
    if (due <= 0L) return
    AssignmentDueNotifier.show(context, id, title, due)
  }
}
