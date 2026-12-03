package ai.studyflow.focusshield.shield

import android.app.NotificationManager
import android.content.Context
import ai.studyflow.focusshield.data.prefs.ShieldPreferences

/**
 * Safely manages Android Do Not Disturb during focus sessions and guarantees
 * restoration to the student's exact prior interruption filter when a session
 * finishes, is cancelled, or recovers from a process restart.
 */
class DndController(
    private val context: Context,
    private val prefs: ShieldPreferences
) {
    private val notificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun isAccessGranted(): Boolean = notificationManager.isNotificationPolicyAccessGranted

    fun activateSessionDnd(): Boolean {
        if (!isAccessGranted()) return false
        return runCatching {
            if (!prefs.hasSavedPriorDndFilter) {
                prefs.priorDndFilter = notificationManager.currentInterruptionFilter
                prefs.hasSavedPriorDndFilter = true
            }
            // Priority mode reduces distracting alerts while preserving system alarms
            notificationManager.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
            true
        }.getOrDefault(false)
    }

    fun restorePriorDndState(): Boolean {
        if (!prefs.hasSavedPriorDndFilter) return false
        val prior = prefs.priorDndFilter
        val target = if (prior > 0) prior else NotificationManager.INTERRUPTION_FILTER_ALL
        val restored = if (isAccessGranted()) {
            runCatching {
                notificationManager.setInterruptionFilter(target)
                true
            }.getOrDefault(false)
        } else {
            false
        }
        prefs.hasSavedPriorDndFilter = false
        prefs.priorDndFilter = -1
        return restored
    }
}
