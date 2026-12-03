package ai.studyflow.focusshield.shield

import android.app.NotificationManager
import android.app.PendingIntent
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationCompat
import ai.studyflow.focusshield.FocusShieldApp
import ai.studyflow.focusshield.MainActivity
import ai.studyflow.focusshield.R

enum class EnforcementOutcome {
    ALLOWED_OR_IDLE,
    ESSENTIAL_PROTECTED,
    REDIRECTED_WITH_SHIELD,
    REMINDER_SENT_NO_OVERLAY,
    PERMISSION_UNAVAILABLE
}

data class GuardSnapshot(
    val subject: String,
    val studyGoal: String,
    val remainingFormatted: String,
    val restrictedPackages: Set<String>,
    val dynamicHomePackages: Set<String>
)

/**
 * Modular distraction-enforcement interface so stronger platform-privileged
 * enforcement (e.g., Managed DevicePolicyManager package suspension) can be
 * swapped in cleanly later without rewriting Focus Shield session management.
 */
interface DistractionEnforcer {
    fun evaluateAndEnforce(snapshot: GuardSnapshot, onRedirectTriggered: () -> Unit): EnforcementOutcome
    fun release()
}

/**
 * Google Play-compliant enforcer for ordinary consumer Android phones:
 * uses UsageStatsManager (with explicit user consent) + Overlay/Notification prompt.
 * Does NOT use AccessibilityService, hidden APIs, or kernel hooks.
 */
class StandardWellbeingEnforcer(
    private val context: Context
) : DistractionEnforcer {

    private val usageStatsManager =
        context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

    private var lastPromptedPackage: String? = null
    private var lastPromptTimeMs: Long = 0L

    override fun evaluateAndEnforce(
        snapshot: GuardSnapshot,
        onRedirectTriggered: () -> Unit
    ): EnforcementOutcome {
        if (!PermissionChecker.hasUsageStatsPermission(context)) {
            return EnforcementOutcome.PERMISSION_UNAVAILABLE
        }
        if (snapshot.restrictedPackages.isEmpty()) {
            return EnforcementOutcome.ALLOWED_OR_IDLE
        }

        val foregroundPkg = detectRecentForegroundPackage() ?: return EnforcementOutcome.ALLOWED_OR_IDLE

        if (EssentialAppsPolicy.isEssentialProtected(foregroundPkg, snapshot.dynamicHomePackages)) {
            return EnforcementOutcome.ESSENTIAL_PROTECTED
        }

        if (foregroundPkg !in snapshot.restrictedPackages) {
            return EnforcementOutcome.ALLOWED_OR_IDLE
        }

        val now = System.currentTimeMillis()
        if (foregroundPkg == lastPromptedPackage && now - lastPromptTimeMs < PROMPT_COOLDOWN_MS) {
            return EnforcementOutcome.ALLOWED_OR_IDLE
        }
        lastPromptedPackage = foregroundPkg
        lastPromptTimeMs = now

        val appLabel = resolveAppLabel(foregroundPkg)
        onRedirectTriggered()

        if (Settings.canDrawOverlays(context)) {
            val shieldIntent = Intent(context, ShieldInterstitialActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                putExtra(ShieldInterstitialActivity.EXTRA_BLOCKED_APP_NAME, appLabel)
                putExtra(ShieldInterstitialActivity.EXTRA_SUBJECT, snapshot.subject)
                putExtra(ShieldInterstitialActivity.EXTRA_GOAL, snapshot.studyGoal)
                putExtra(ShieldInterstitialActivity.EXTRA_REMAINING, snapshot.remainingFormatted)
            }
            val launched = runCatching {
                context.startActivity(shieldIntent)
                true
            }.getOrDefault(false)
            if (launched) {
                return EnforcementOutcome.REDIRECTED_WITH_SHIELD
            }
        }

        sendGentleRedirectNotification(appLabel, snapshot)
        return EnforcementOutcome.REMINDER_SENT_NO_OVERLAY
    }

    override fun release() {
        lastPromptedPackage = null
        lastPromptTimeMs = 0L
    }

    private fun detectRecentForegroundPackage(): String? {
        val now = System.currentTimeMillis()
        val events = runCatching {
            usageStatsManager.queryEvents(now - LOOKBACK_WINDOW_MS, now)
        }.getOrNull() ?: return null

        val event = UsageEvents.Event()
        var latestPackage: String? = null
        var latestTimestamp = 0L

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val isForegroundEvent =
                event.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
                    @Suppress("DEPRECATION")
                    (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND)
            if (isForegroundEvent && event.timeStamp >= latestTimestamp) {
                latestTimestamp = event.timeStamp
                latestPackage = event.packageName
            }
        }
        return latestPackage
    }

    private fun resolveAppLabel(packageName: String): String {
        return runCatching {
            val info = context.packageManager.getApplicationInfo(packageName, 0)
            context.packageManager.getApplicationLabel(info).toString()
        }.getOrDefault(packageName)
    }

    private fun sendGentleRedirectNotification(appLabel: String, snapshot: GuardSnapshot) {
        val openAppIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            402,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notification = NotificationCompat.Builder(context, FocusShieldApp.CHANNEL_ALERTS_ID)
            .setSmallIcon(R.drawable.ic_shield_notification)
            .setContentTitle("$appLabel paused by Focus Shield")
            .setContentText("You have ${snapshot.remainingFormatted} left on ${snapshot.subject}. Tap to return.")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()
        runCatching { nm.notify(402, notification) }
    }

    companion object {
        private const val LOOKBACK_WINDOW_MS = 10_000L
        private const val PROMPT_COOLDOWN_MS = 4_500L
    }
}

/**
 * Architectural extension stub for institutional / Device Owner deployments where
 * DevicePolicyManager.setPackagesSuspended() is legally authorized by device admin policy.
 * Not active on ordinary consumer student devices.
 */
@Suppress("unused")
class ManagedDeviceEnforcer : DistractionEnforcer {
    override fun evaluateAndEnforce(
        snapshot: GuardSnapshot,
        onRedirectTriggered: () -> Unit
    ): EnforcementOutcome = EnforcementOutcome.PERMISSION_UNAVAILABLE

    override fun release() = Unit
}
