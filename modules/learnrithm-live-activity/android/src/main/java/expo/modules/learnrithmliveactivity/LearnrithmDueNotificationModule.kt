package expo.modules.learnrithmliveactivity

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LearnrithmDueNotificationModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("LearnrithmDueNotification")

    Function("isEnabled") { AssignmentDueNotifier.canPost(context) }

    /** dueAt in epoch seconds. */
    Function("show") { assignmentId: String, title: String, dueAt: Double ->
      AssignmentDueNotifier.show(context, assignmentId, title, (dueAt * 1000).toLong())
    }

    Function("markSubmitted") { assignmentId: String, title: String ->
      AssignmentDueNotifier.markSubmitted(context, assignmentId, title)
    }

    Function("cancel") { assignmentId: String ->
      AssignmentDueNotifier.cancel(context, assignmentId)
    }
  }
}
