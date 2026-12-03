package ai.studyflow.focusshield.service

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import ai.studyflow.focusshield.FocusShieldApp
import ai.studyflow.focusshield.MainActivity
import ai.studyflow.focusshield.R
import ai.studyflow.focusshield.data.local.FocusSessionEntity
import ai.studyflow.focusshield.data.local.SessionCompletionStatus
import ai.studyflow.focusshield.data.local.SyncStatus
import ai.studyflow.focusshield.shield.TimerMath
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.Instant

/**
 * Ensures device reboots or app updates never leave Do Not Disturb stuck on
 * and accurately completes or resumes any interrupted Focus Shield session.
 */
class BootRecoveryReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) {
            return
        }

        val container = (context.applicationContext as FocusShieldApp).container
        val prefs = container.prefs
        val activeId = prefs.activeSessionId

        if (activeId == null) {
            // Safety recovery: restore DND if a prior filter was orphaned
            container.dndController.restorePriorDndState()
            return
        }

        val progress = TimerMath.calculateProgress(
            plannedDurationSeconds = prefs.plannedDurationSeconds,
            startWallClockMs = prefs.startWallClockMs,
            startElapsedRealtimeMs = 0L, // Force wall-clock elapsed calculation after reboot
            nowWallClockMs = System.currentTimeMillis(),
            nowElapsedRealtimeMs = 0L
        )

        if (progress.isFinished) {
            val pending = goAsync()
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    container.dndController.restorePriorDndState()
                    val plannedMinutes = (prefs.plannedDurationSeconds / 60).coerceAtLeast(1)
                    val recovered = FocusSessionEntity(
                        id = activeId,
                        userId = container.tokenStore.getSession()?.userId,
                        subject = prefs.activeSubject,
                        studyGoal = prefs.activeGoal,
                        environment = prefs.activeEnvironment,
                        plannedDurationMinutes = plannedMinutes,
                        actualDurationMinutes = plannedMinutes,
                        startTimestampIso = Instant.ofEpochMilli(prefs.startWallClockMs).toString(),
                        endTimestampIso = Instant.now().toString(),
                        completionStatus = SessionCompletionStatus.RECOVERED.name,
                        dndActivated = prefs.dndEnabledForSession,
                        appGuardActivated = prefs.appGuardEnabledForSession,
                        guardRedirectsCount = prefs.guardRedirectCount,
                        allowedAppsCount = 0,
                        restrictedAppsCount = 0,
                        syncStatus = SyncStatus.PENDING.name
                    )
                    prefs.clearActiveSessionSnapshot()
                    container.syncRepository.saveAndSyncSession(recovered)
                } finally {
                    pending.finish()
                }
            }
            return
        }

        // Remaining time still exists: try resuming foreground service safely (Android 14+ may restrict some BOOT FGS)
        val resumeIntent = Intent(context, FocusTimerService::class.java).apply {
            this.action = FocusTimerService.ACTION_RESUME
        }
        val started = runCatching {
            context.startForegroundService(resumeIntent)
            true
        }.getOrDefault(false)

        if (!started) {
            // Safe fallback if OS policy defers BOOT_COMPLETED foreground services: restore DND and nudge user
            container.dndController.restorePriorDndState()
            val openApp = PendingIntent.getActivity(
                context,
                505,
                Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val notif = NotificationCompat.Builder(context, FocusShieldApp.CHANNEL_ALERTS_ID)
                .setSmallIcon(R.drawable.ic_shield_notification)
                .setContentTitle("Resume your Focus Shield session")
                .setContentText("Tap to continue ${prefs.activeSubject} (${TimerMath.formatMmSs(progress.remainingSeconds)} left).")
                .setAutoCancel(true)
                .setContentIntent(openApp)
                .build()
            runCatching { nm.notify(505, notif) }
        }
    }
}
