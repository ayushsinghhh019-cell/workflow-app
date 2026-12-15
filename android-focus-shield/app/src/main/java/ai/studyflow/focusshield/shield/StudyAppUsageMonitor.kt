package ai.studyflow.focusshield.shield

import android.app.usage.UsageStatsManager
import android.content.Context
import ai.studyflow.focusshield.data.prefs.ShieldPreferences
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.ZoneId

data class DetectedStudyAppUsage(
    val packageName: String,
    val label: String,
    val totalMinutesToday: Int,
    val claimedMinutesToday: Int,
    val unclaimedMinutes: Int
)

/**
 * Observes foreground minutes STRICTLY for student-attached study apps (e.g. PW, Unacademy,
 * PDF readers) via standard UsageStatsManager API when Usage Access is granted.
 * Never scans distracting or personal apps.
 */
class StudyAppUsageMonitor(
    private val context: Context,
    private val prefs: ShieldPreferences
) {
    suspend fun inspectAttachedStudyApps(apps: List<InstalledAppInfo>): List<DetectedStudyAppUsage> =
        withContext(Dispatchers.IO) {
            if (!PermissionChecker.hasUsageStatsPermission(context)) return@withContext emptyList()

            val attachedApps = apps.filter { it.isAttachedStudyApp && it.isAutoTrackEligible }
            if (attachedApps.isEmpty()) return@withContext emptyList()

            val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
                ?: return@withContext emptyList()

            val zone = ZoneId.systemDefault()
            val today = LocalDate.now(zone)
            val todayKey = today.toString()
            val startOfDayMs = today.atStartOfDay(zone).toInstant().toEpochMilli()
            val nowMs = System.currentTimeMillis()
            if (nowMs <= startOfDayMs) return@withContext emptyList()

            val stats = runCatching {
                usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startOfDayMs, nowMs)
            }.getOrNull().orEmpty()

            if (stats.isEmpty()) return@withContext emptyList()

            val fgByPkg = HashMap<String, Long>()
            for (entry in stats) {
                if (entry.lastTimeUsed < startOfDayMs) continue
                val current = fgByPkg[entry.packageName] ?: 0L
                fgByPkg[entry.packageName] = current + entry.totalTimeInForeground
            }

            attachedApps.mapNotNull { app ->
                val fgMs = fgByPkg[app.packageName] ?: 0L
                val totalMins = (fgMs / 60_000L).toInt()
                val claimed = prefs.getClaimedMinutesToday(app.packageName, todayKey)
                val claimable = computeClaimableMinutes(fgMs, claimed)
                if (claimable <= 0) {
                    null
                } else {
                    DetectedStudyAppUsage(
                        packageName = app.packageName,
                        label = app.label,
                        totalMinutesToday = totalMins,
                        claimedMinutesToday = claimed,
                        unclaimedMinutes = claimable
                    )
                }
            }.sortedByDescending { it.unclaimedMinutes }
        }

    fun markClaimedToday(packageName: String, minutes: Int) {
        val todayKey = LocalDate.now().toString()
        prefs.addClaimedMinutesToday(packageName, todayKey, minutes)
    }

    companion object {
        const val MIN_CLAIM_THRESHOLD_MINUTES = 5

        fun computeClaimableMinutes(
            totalForegroundMs: Long,
            claimedMinutesToday: Int,
            minThresholdMinutes: Int = MIN_CLAIM_THRESHOLD_MINUTES
        ): Int {
            if (totalForegroundMs <= 0L) return 0
            val totalMinutes = (totalForegroundMs / 60_000L).toInt()
            val unclaimed = (totalMinutes - claimedMinutesToday.coerceAtLeast(0)).coerceAtLeast(0)
            return if (unclaimed >= minThresholdMinutes) unclaimed else 0
        }
    }
}
